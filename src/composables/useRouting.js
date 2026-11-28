import { computed, ref } from 'vue'
import { TRANSFER_POINTS } from '../data/transferPoints'
import { KNOWN_ROUTES } from '../data/knownRoutes'
import { DROP_OFF_POINTS, NO_STOP_POINTS } from '../data/dropOffPoints'
import { useSchools } from './useSchools'
import { useAuth } from './useAuth'
import {
  describeSpot,
  fetchCampusRings,
  roadClassAt,
  metersBetween,
  nearestPlaceName,
  osmSearchPlaces,
  parseCoordinates,
  pointInRings,
} from '../utils/geo'
import {
  BUS_TERMINAL_RADIUS_M,
  DETOUR,
  LONG_DISTANCE_M,
  RAIL_DETOUR,
  SPEED_KMH,
  classifyStation,
  connectorMode,
  dedupeStations,
  estimateMinutes,
  nearestBusTerminal,
  planRailTrip,
  stationLabel,
} from '../utils/transit'

const rawBase = import.meta.env.VITE_API_BASE_URL || '/api'
const API_BASE = rawBase.endsWith('/api') ? rawBase : `${rawBase.replace(/\/+$/, '')}/api`

const OVERPASS_URLS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
]
const ROUTING_BASE = {
  car: 'https://routing.openstreetmap.de/routed-car/route/v1',
  foot: 'https://routing.openstreetmap.de/routed-foot/route/v1',
}

const MIN_LONG_BUS_LEG_M = 5000
const ACCESS_WALK_MAX_M = 250
const ON_ROAD_M = 60
const GATE_DROP_M = 150
const ROAD_TRIP_MIN_M = 500
const TRICYCLE_ONLY_MAX_M = 2000
const SECONDARY_PENALTY_M = 400
const ROAD_RADIUS_M = 2500
const ROAD_LIMIT = 60
const ROAD_CACHE_MS = 7 * 24 * 60 * 60 * 1000
const HUB_SNAP_M = 400
const OVERPASS_TIMEOUT_MS = 20000
const TRIM_END_M = 150
const TERMINAL_MARKER_RADIUS_M = 1500
const DROP_TERMINAL_RADIUS_M = 400
// A jeepney ride that would end within this distance of a team-chosen drop-off point ends there.
const DROP_OFF_SNAP_M = 500
const RECOMPUTE_MOVE_M = 200
const RECOMPUTE_MIN_MS = 20000

const startMode = ref('current')
const currentPos = ref(null)
// Text for the search box while live location is on: "14.30889, 121.10904 (near Labas, Santa Rosa)".
const currentLabel = ref('')
const trackingStatus = ref('idle')
const customStart = ref(null)
const startQuery = ref('')
const startResults = ref([])
const startError = ref('')
const isSearchingStart = ref(false)

const terminals = ref([])
const terminalsError = ref('')
const suggestedRoutes = ref([])
const verifiedRoutes = ref([])
const verifiedRaw = ref([])
const selectedRouteId = ref(null)
const isLoadingRoutes = ref(false)
const routesError = ref('')
const manageError = ref('')

let watchId = null
let computeId = 0
let lastComputed = null
let activeSchoolId = null
const terminalCache = new Map()

function authHeaders(json = false) {
  const headers = { Accept: 'application/json' }
  if (json) headers['Content-Type'] = 'application/json'
  const token = typeof localStorage !== 'undefined' ? localStorage.getItem('token') : null
  if (token) headers.Authorization = `Bearer ${token}`
  return headers
}

async function apiRequest(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: authHeaders(!!options.body),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const firstError = data.errors ? Object.values(data.errors)[0]?.[0] : null
    throw new Error(firstError || data.message || `Request failed (${res.status})`)
  }
  return data
}

export function formatDistance(meters) {
  if (meters == null) return ''
  if (meters < 1000) return `${Math.max(10, Math.round(meters / 10) * 10)} m`
  return `${(meters / 1000).toFixed(1)} km`
}

export function formatMinutes(minutes) {
  if (minutes == null) return ''
  if (minutes < 60) return `${minutes} min`
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return m ? `${h} hr ${m} min` : `${h} hr`
}

function hasCoords(p) {
  return p && Number.isFinite(p.lat) && Number.isFinite(p.lng)
}

function schoolPoint(school) {
  if (!school || school.latitude == null || school.longitude == null) return null
  return { lat: school.latitude, lng: school.longitude, name: school.name }
}

function describeLeg(leg) {
  const dist = formatDistance(leg.meters)
  if (leg.mode === 'walk') return `Walk to ${leg.to_name} (~${dist}).`
  if (leg.mode === 'tricycle') return `Take a tricycle to ${leg.to_name} (~${dist}).`
  if (leg.mode === 'train') return `Ride the ${leg.line || 'train'} to ${leg.to_name} (~${dist}).`
  if (leg.mode === 'bus') return `Ride a bus or UV to ${leg.to_name} (~${dist}).`
  if (leg.mode === 'jeepney') return `Ride a jeepney toward ${leg.to_name} (~${dist}).`
  return `Travel to ${leg.to_name} (~${dist}).`
}

function makeLeg(mode, from, to, extra = {}) {
  const meters = Math.round(metersBetween(from.lat, from.lng, to.lat, to.lng) * (extra.detour ?? DETOUR))
  const leg = {
    mode,
    line: extra.line || null,
    from_name: from.name,
    from_lat: from.lat,
    from_lng: from.lng,
    to_name: to.name,
    to_lat: to.lat,
    to_lng: to.lng,
    meters,
    minutes: extra.minutes ?? estimateMinutes(mode, meters),
    fare: extra.fare || null,
    coords: [
      [from.lat, from.lng],
      [to.lat, to.lng],
    ],
    detailed: false,
    fixedMinutes: extra.minutes != null,
    customInstructions: extra.instructions || null,
    trimEndM: extra.trimEndM || 0,
    via: extra.via || null,
  }
  leg.instructions = leg.customInstructions || describeLeg(leg)
  return leg
}

function accessLeg(from, to) {
  const meters = metersBetween(from.lat, from.lng, to.lat, to.lng) * DETOUR
  return makeLeg(connectorMode(meters), from, to)
}

function finishRoute(route) {
  const legs = route.legs
  route.total_minutes = route.fixedTotal ?? legs.reduce((sum, l) => sum + (l.minutes || 0), 0)
  route.total_meters = legs.reduce((sum, l) => sum + (l.meters || 0), 0)
  route.rides = legs.filter((l) => l.mode !== 'walk').length
  return route
}

function classifyTerminal(el) {
  const tags = el.tags || {}
  if (tags.railway || tags.aeroway) return null
  const name = (tags.name || '').trim()
  const lower = name.toLowerCase()
  let kind = null
  if (/tricycle|trike|\btoda\b/.test(lower)) kind = 'tricycle'
  else if (/jeep/.test(lower)) kind = 'jeepney'
  else if (tags.amenity === 'bus_station' || /\bbus\b|\buv\b|\bvan\b|\bfx\b/.test(lower)) kind = 'terminal'
  else if (/terminal/.test(lower)) kind = 'terminal'
  if (!kind) return null
  const lat = el.lat ?? el.center?.lat
  const lng = el.lon ?? el.center?.lon
  if (lat == null || lng == null) return null
  return { id: `${el.type}${el.id}`, name: name || 'Unnamed terminal', kind, lat, lng }
}

async function overpassPost(query) {
  const attempts = OVERPASS_URLS.map(async (url) => {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), OVERPASS_TIMEOUT_MS)
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `data=${encodeURIComponent(query)}`,
        signal: controller.signal,
      })
      if (!res.ok) throw new Error(`Map data lookup failed (${res.status})`)
      const data = await res.json()
      if (data.remark && !(data.elements || []).length) throw new Error('Map data server was busy')
      return data
    } finally {
      clearTimeout(timer)
    }
  })
  return Promise.any(attempts)
}

async function fetchTerminals(center, radius) {
  const key = `${center.lat.toFixed(2)},${center.lng.toFixed(2)},${radius}`
  if (!terminalCache.has(key)) {
    const query = `[out:json][timeout:25];(nwr["amenity"="bus_station"](around:${radius},${center.lat},${center.lng});nwr["name"~"jeep|tricycle|trike|toda|terminal|uv express",i](around:${radius},${center.lat},${center.lng}););out center tags 80;`
    const promise = overpassPost(query)
      .then((data) => {
        const seen = new Set()
        const list = []
        for (const el of data.elements || []) {
          const t = classifyTerminal(el)
          if (!t) continue
          const dedupe = `${t.name.toLowerCase()}|${t.lat.toFixed(3)}|${t.lng.toFixed(3)}`
          if (seen.has(dedupe)) continue
          seen.add(dedupe)
          list.push(t)
        }
        return list
      })
    terminalCache.set(key, promise)
    promise.catch(() => terminalCache.delete(key))
  }
  const all = await terminalCache.get(key)
  return all.filter((t) => metersBetween(center.lat, center.lng, t.lat, t.lng) <= radius)
}

const stationCache = new Map()

// All rail stations in the box that covers the start and the school (plus a margin),
// so trains that pass between the two are found, not only stations near each end.
async function fetchRailStationsBetween(a, b) {
  const pad = 0.08
  const south = Math.floor((Math.min(a.lat, b.lat) - pad) * 10) / 10
  const north = Math.ceil((Math.max(a.lat, b.lat) + pad) * 10) / 10
  const west = Math.floor((Math.min(a.lng, b.lng) - pad) * 10) / 10
  const east = Math.ceil((Math.max(a.lng, b.lng) + pad) * 10) / 10
  const key = `${south},${west},${north},${east}`
  if (!stationCache.has(key)) {
    const query = `[out:json][timeout:25][bbox:${south},${west},${north},${east}];(nwr["railway"~"^(station|halt)$"]["station"~"^(subway|light_rail|train)$"];nwr["railway"~"^(station|halt)$"]["network"~"LRT|MRT|PNR",i];nwr["railway"~"^(station|halt)$"]["name"~"LRT|MRT|PNR",i];);out center tags 600;`
    const promise = overpassPost(query).then((data) =>
      dedupeStations((data.elements || []).map(classifyStation).filter(Boolean)),
    )
    stationCache.set(key, promise)
    promise.catch(() => stationCache.delete(key))
  }
  return stationCache.get(key)
}

let campusPromise = Promise.resolve(null)
const roadCache = new Map()

function readStoredRoads(key) {
  try {
    const raw = localStorage.getItem(`kyRoads:${key}`)
    if (!raw) return null
    const saved = JSON.parse(raw)
    if (!saved || Date.now() - saved.time > ROAD_CACHE_MS || !Array.isArray(saved.roads)) return null
    return saved.roads
  } catch {
    return null
  }
}

function storeRoads(key, roads) {
  try {
    localStorage.setItem(`kyRoads:${key}`, JSON.stringify({ time: Date.now(), roads }))
  } catch {
    return
  }
}

async function fetchMainRoads(center, radius, limit) {
  const key = `${center.lat.toFixed(3)},${center.lng.toFixed(3)},${radius},${limit}`
  if (!roadCache.has(key)) {
    const stored = readStoredRoads(key)
    if (stored) {
      roadCache.set(key, Promise.resolve(stored))
      return roadCache.get(key)
    }
    const query = `[out:json][timeout:25];way["highway"~"^(trunk|primary|secondary)$"](around:${radius},${center.lat},${center.lng});out geom ${limit};`
    const promise = overpassPost(query).then((data) =>
      (data.elements || [])
        .filter((el) => Array.isArray(el.geometry) && el.geometry.length > 1)
        .map((el) => ({
          name: (el.tags?.name || el.tags?.ref || '').trim(),
          key: (el.tags?.name || el.tags?.ref || '').trim().toLowerCase(),
          penalty: el.tags?.highway === 'secondary' ? SECONDARY_PENALTY_M : 0,
          points: el.geometry.map((g) => [g.lat, g.lon]),
        })),
    ).then((roads) => {
      if (roads.length) storeRoads(key, roads)
      return roads
    })
    roadCache.set(key, promise)
    promise.catch(() => roadCache.delete(key))
  }
  return roadCache.get(key)
}

function closestOnRoads(roads, point) {
  const kx = 111320 * Math.cos((point.lat * Math.PI) / 180)
  const ky = 110540
  let best = null
  for (const road of roads) {
    for (let i = 0; i < road.points.length - 1; i++) {
      const [aLat, aLng] = road.points[i]
      const [bLat, bLng] = road.points[i + 1]
      const ax = (aLng - point.lng) * kx
      const ay = (aLat - point.lat) * ky
      const bx = (bLng - point.lng) * kx
      const by = (bLat - point.lat) * ky
      const dx = bx - ax
      const dy = by - ay
      const len2 = dx * dx + dy * dy
      const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len2))
      const px = ax + t * dx
      const py = ay + t * dy
      const away = Math.hypot(px, py)
      const score = away + road.penalty
      if (!best || score < best.score) {
        best = { lat: point.lat + py / ky, lng: point.lng + px / kx, away, score, name: road.name, key: road.key }
      }
    }
  }
  return best
}

// True when a stop (board, change or get-off point) sits on a place the team ruled out.
function isNoStop(point, startPt) {
  return NO_STOP_POINTS.some((p) => {
    if (metersBetween(point.lat, point.lng, p.lat, p.lng) > (p.radius ?? 150)) return false
    if (!p.whenStartNear) return true
    return !!startPt && metersBetween(startPt.lat, startPt.lng, p.whenStartNear.lat, p.whenStartNear.lng) <= (p.whenStartNear.radius ?? 1500)
  })
}

function nearestDropOff(kind, point, maxMeters) {
  let best = null
  for (const d of DROP_OFF_POINTS) {
    if (d.kind !== kind) continue
    const dist = metersBetween(point.lat, point.lng, d.lat, d.lng)
    if (dist <= maxMeters && (!best || dist < best.dist)) best = { point: d, dist }
  }
  return best ? best.point : null
}

// A jeepney ride that ends close to a team-chosen drop-off point ends exactly there.
function snapToDropOff(point) {
  const drop = nearestDropOff('jeepney', point, DROP_OFF_SNAP_M)
  return drop ? { lat: drop.lat, lng: drop.lng, name: drop.name, snapped: true } : point
}

function frontOfSchool(destPt, destRoad) {
  if (!destRoad) return { point: destPt, trim: TRIM_END_M, walkMeters: 0, far: false, terminal: null }
  const far = destRoad.away > GATE_DROP_M
  if (!far) {
    return { point: { lat: destRoad.lat, lng: destRoad.lng, name: `In front of ${destPt.name}` }, trim: 0, walkMeters: 0, far: false, terminal: null }
  }
  // The main road is not next to the school. Get off at the main road (or at the tricycle
  // terminal beside it) and finish the trip by tricycle.
  const terminal = destRoad.terminal || null
  const roadLabel = destRoad.name || 'the main road'
  const roadName = destRoad.place ? `${roadLabel} (near ${destRoad.place})` : roadLabel
  const point = terminal
    ? { lat: terminal.lat, lng: terminal.lng, name: terminal.name }
    : { lat: destRoad.lat, lng: destRoad.lng, name: roadName }
  return {
    point,
    trim: 0,
    walkMeters: metersBetween(point.lat, point.lng, destPt.lat, destPt.lng) * DETOUR,
    far: true,
    terminal,
    roadName,
  }
}

// The last stretch from the main road to the school: a tricycle (from the terminal when we know one).
function finalStretchLeg(front, destPt) {
  const meters = front.walkMeters
  const mode = meters <= 700 ? 'walk' : meters <= 6000 ? 'tricycle' : connectorMode(meters)
  const from = front.terminal ? `the ${front.terminal.name}` : front.point.name
  const text =
    mode === 'tricycle'
      ? `Take a tricycle from ${from} to ${destPt.name} (~${formatDistance(meters)}).`
      : undefined
  return makeLeg(mode, front.point, destPt, { instructions: text })
}

const DROP_TEXT = 'Ask to be dropped off in front of the school.'

// Only the first part of a long place label, so the instructions stay short.
function shortPlace(place) {
  return String(place || '').split(',')[0].trim()
}

// The jeepney part of a trip. Where the route turns onto another long main road, the
// passenger is told to change to another jeepney at that corner.
function jeepneyRide(boardPt, endPt, boardRoad, endAlong, lead, destPt, endText, trimEndM) {
  const stops = (boardRoad.transfers || [])
    .filter(
      (t) =>
        t.along + TRANSFER_END_MARGIN_M < endAlong &&
        metersBetween(t.lat, t.lng, endPt.lat, endPt.lng) > TRANSFER_END_MARGIN_M &&
        metersBetween(t.lat, t.lng, boardPt.lat, boardPt.lng) > TRANSFER_END_MARGIN_M,
    )
    .map((t) => ({
      ...t,
      name: `${t.fromLabel} / ${t.label} corner`,
    }))
  const points = [boardPt, ...stops, endPt]
  const legs = []
  for (let k = 0; k < points.length - 1; k++) {
    const last = k === points.length - 2
    const road = k === 0 ? boardRoad.firstRoad || boardRoad.name : stops[k - 1].label
    const text = []
    text.push(k === 0 ? `Ride a jeepney along ${road}.` : `Change to a jeepney along ${road}.`)
    text.push(last ? endText : `Get off at ${points[k + 1].name}.`)
    legs.push(makeLeg('jeepney', points[k], points[k + 1], { instructions: text.join(' '), trimEndM: last ? trimEndM : 0 }))
  }
  return legs
}

function buildRoadRoute(startPt, destPt, boardRoad, destRoad, id, note) {
  if (!boardRoad) return null
  const direct = metersBetween(startPt.lat, startPt.lng, destPt.lat, destPt.lng) * DETOUR
  if (direct < ROAD_TRIP_MIN_M) return null

  const onRoad = boardRoad.away <= ON_ROAD_M + Math.min(startPt.accuracy || 0, 120) / 2
  const baseName = boardRoad.name || 'the main road'
  const roadName = boardRoad.place ? `${baseName} (near ${shortPlace(boardRoad.place)})` : baseName
  const boardPt = onRoad ? startPt : { lat: boardRoad.lat, lng: boardRoad.lng, name: roadName }
  const exit = boardRoad.exit
  const exitPt = exit
    ? snapToDropOff({ lat: exit.lat, lng: exit.lng, name: exit.place ? `${exit.name} (near ${shortPlace(exit.place)})` : exit.name })
    : null
  const front = frontOfSchool(destPt, destRoad)
  const jeepEnd = exitPt || front.point
  if ((boardPt !== startPt && isNoStop(boardPt, startPt)) || isNoStop(jeepEnd, startPt) || isNoStop(front.point, startPt)) return null

  if (metersBetween(boardPt.lat, boardPt.lng, jeepEnd.lat, jeepEnd.lng) < (exitPt ? MIN_JEEPNEY_LEG_M : 80)) return null

  const legs = []
  if (!onRoad) {
    const access = boardRoad.away * DETOUR
    const walkable = access <= ACCESS_WALK_MAX_M
    legs.push(
      makeLeg(walkable ? 'walk' : 'tricycle', startPt, boardPt, {
        instructions: walkable
          ? `Walk to ${roadName} (~${formatDistance(access)}).`
          : `Take a tricycle to ${roadName} (~${formatDistance(access)}).`,
      }),
    )
  }
  const lead = ''
  // If the part after the jeepney is too long for a tricycle, it would be a second
  // jeepney in a row. Show it as one jeepney ride instead.
  let exitLastMode = null
  if (exitPt) {
    const last = metersBetween(exitPt.lat, exitPt.lng, destPt.lat, destPt.lng) * DETOUR
    exitLastMode = last <= LAST_LEG_WALK_M ? 'walk' : connectorMode(last) === 'walk' ? 'tricycle' : connectorMode(last)
  }
  const useExit = exitLastMode === 'walk' || exitLastMode === 'tricycle'
  if (useExit) {
    legs.push(
      ...jeepneyRide(
        boardPt,
        exitPt,
        boardRoad,
        exit.along ?? Infinity,
        lead,
        destPt,
        exitPt.snapped ? `Get off at ${exitPt.name}.` : 'Get off where the route leaves the main road.',
        0,
      ),
    )
    const lastMode = exitLastMode
    legs.push(
      makeLeg(lastMode, exitPt, destPt, {
        instructions:
          lastMode === 'walk' || lastMode === 'tricycle'
            ? `${lastMode === 'walk' ? 'Walk' : 'Take a tricycle'} to the front of ${destPt.name}.`
            : undefined,
        trimEndM: TRIM_END_M,
      }),
    )
  } else {
    legs.push(
      ...jeepneyRide(
        boardPt,
        front.point,
        boardRoad,
        destRoad?.along ?? Infinity,
        lead,
        destPt,
        front.far ? `Get off at ${front.point.name}.` : DROP_TEXT,
        front.trim,
      ),
    )
    if (front.far) legs.push(finalStretchLeg(front, destPt))
  }

  const jeepCount = legs.filter((l) => l.mode === 'jeepney').length
  const jeeps = jeepCount > 1 ? `${jeepCount} jeepneys` : 'jeepney'
  const jeepsCap = jeeps.charAt(0).toUpperCase() + jeeps.slice(1)
  let title
  if (useExit) {
    title = onRoad
      ? `${jeepsCap} on ${baseName}, then tricycle to ${destPt.name}`
      : `Tricycle to ${roadName}, ${jeeps}, then tricycle to ${destPt.name}`
  } else {
    const tail = front.far ? `, then tricycle to ${destPt.name}` : ` to ${destPt.name}`
    title = onRoad ? `${jeepsCap} along ${roadName}${tail}` : `Tricycle to ${roadName}, then ${jeeps}${tail}`
  }

  return finishRoute({ id, source: 'osm', title, note, legs })
}

// A short trip: one ride along the road in front of the school (the road next to the
// school, e.g. Sto. Tomas Road), dropping the passenger in front of the school. The route
// is forced through that road, so it does not cut through subdivision streets instead.
// One tricycle from the start straight to the front of the school, with no stop on the way.
function buildStraightRide(startPt, destPt) {
  return finishRoute({
    id: 'osm-direct-road',
    source: 'osm',
    title: `Tricycle to ${destPt.name}`,
    note: 'The school is close. Confirm the fare with the driver.',
    legs: [
      makeLeg('tricycle', startPt, destPt, {
        instructions: `Take a tricycle to the front of ${destPt.name}.`,
        trimEndM: TRIM_END_M,
      }),
    ],
  })
}

function buildDirectRoute(startPt, destPt, drive, front) {
  const road = front || drive?.road
  if (!front && road && isNoStop(road, startPt)) return buildStraightRide(startPt, destPt)
  if (!road || !drive || drive.meters > SHORT_DRIVE_M || drive.meters < ROAD_TRIP_MIN_M) return null
  const via = front ? [[front.lat, front.lng]] : null
  const rideM = metersBetween(road.lat, road.lng, destPt.lat, destPt.lng) * DETOUR
  const access = road.accessMeters
  const offRoad = access > ON_ROAD_M + Math.min(startPt.accuracy || 0, 120) / 2
  const jeep = road.main && rideM > 1500
  const dropText = DROP_TEXT
  const legs = []
  const boardPt = { lat: road.lat, lng: road.lng, name: road.name }
  const walkable = access <= ACCESS_WALK_MAX_M
  // The ride ends ON the road in front of the school (not wherever the car router can
  // reach the campus from), then it is a short walk in.
  const endPt = front ? { lat: front.endLat, lng: front.endLng, name: `In front of ${destPt.name}` } : destPt

  if (offRoad && walkable) {
    legs.push(makeLeg('walk', startPt, boardPt, { instructions: `Walk to ${road.name} (~${formatDistance(access)}).` }))
  }
  if (offRoad && !walkable && jeep) {
    legs.push(
      makeLeg('tricycle', startPt, boardPt, {
        instructions: `Take a tricycle to ${road.name} (~${formatDistance(access)}).`,
      }),
    )
  }
  const from = offRoad && (walkable || jeep) ? boardPt : startPt
  const lead = ''
  legs.push(
    makeLeg(jeep ? 'jeepney' : 'tricycle', from, endPt, {
      via: from === startPt ? via : null,
      instructions: jeep
        ? `Ride a jeepney along ${road.name}. ${dropText}`
        : `Take a tricycle along ${road.name}. ${dropText}`,
      trimEndM: front ? 0 : TRIM_END_M,
    }),
  )
  const vehicle = jeep ? 'Jeepney' : 'Tricycle'
  const first = legs[0].mode
  const title =
    legs.length > 1
      ? `${first === 'walk' ? 'Walk' : 'Tricycle'} to ${road.name}, then ${vehicle.toLowerCase()} to ${destPt.name}`
      : `${vehicle} along ${road.name} to ${destPt.name}`
  return finishRoute({
    id: 'osm-direct-road',
    source: 'osm',
    title,
    note: 'The school is close. Confirm the line and fare with locals.',
    legs,
  })
}

// The named road right next to the school (the one the school fronts), and the point on it
// that is closest to the student.
async function fetchFrontRoad(dest, start) {
  const query = `[out:json][timeout:25];way["highway"~"^(trunk|primary|secondary|tertiary|unclassified)$"]["name"](around:300,${dest.lat},${dest.lng});out geom 30;`
  const data = await overpassPost(query)
  const roads = (data.elements || [])
    .filter((el) => Array.isArray(el.geometry) && el.geometry.length > 1)
    .map((el) => ({
      name: (el.tags?.name || '').trim(),
      key: (el.tags?.name || '').trim().toLowerCase(),
      highway: el.tags?.highway,
      penalty: 0,
      points: el.geometry.map((g) => [g.lat, g.lon]),
    }))
  for (const r of roads) if (r.highway === 'unclassified') r.penalty = 100
  const front = closestOnRoads(roads, dest)
  if (!front || front.away > 200) return null
  // Santo Tomas Road is often split into several map ways: use all of them.
  const sameRoad = roads.filter((r) => r.key === front.key)
  const near = closestOnRoads(sameRoad, start)
  if (!near) return null
  const main = sameRoad.some((r) => ['trunk', 'primary', 'secondary', 'tertiary'].includes(r.highway))
  return {
    name: sameRoad[0].name,
    main,
    lat: near.lat,
    lng: near.lng,
    accessMeters: near.away * DETOUR,
    endLat: front.lat,
    endLng: front.lng,
  }
}

function generalRoute(startPt, destPt) {
  const directMeters = metersBetween(startPt.lat, startPt.lng, destPt.lat, destPt.lng) * DETOUR
  if (directMeters <= TRICYCLE_ONLY_MAX_M) {
    return finishRoute({
      id: 'osm-direct',
      source: 'osm',
      general: true,
      title: `Ride a tricycle to ${destPt.name}`,
      note: 'The school is close. Confirm the fare with the driver.',
      legs: [
        makeLeg('tricycle', startPt, destPt, {
          instructions: `Take a tricycle to the front of ${destPt.name}.`,
          trimEndM: TRIM_END_M,
        }),
      ],
    })
  }
  const share = Math.min(0.3, 1200 / directMeters)
  const boardPt = {
    lat: startPt.lat + (destPt.lat - startPt.lat) * share,
    lng: startPt.lng + (destPt.lng - startPt.lng) * share,
    name: 'the nearest main road',
  }
  return finishRoute({
    id: 'osm-direct',
    source: 'osm',
    general: true,
    title: `Tricycle to the main road, then jeepney to ${destPt.name}`,
    note: 'Road data could not be loaded, so the transfer point is an estimate. Ask locals where jeepneys pass.',
    legs: [
      makeLeg('tricycle', startPt, boardPt, {
        instructions: 'Take a tricycle to the nearest main road.',
      }),
      makeLeg('jeepney', boardPt, destPt, {
        instructions: `Ride a jeepney toward ${destPt.name}. ${DROP_TEXT}`,
        trimEndM: TRIM_END_M,
      }),
    ],
  })
}

const MAIN_NAME = /\b(national|highway|boulevard|bypass|diversion|expressway|maharlika)\b/i
const ROUTE_HOSTS = [ROUTING_BASE.car, 'https://router.project-osrm.org/route/v1']

function isMainStep(step) {
  return Boolean((step.ref || '').trim()) || MAIN_NAME.test(step.name || '')
}

// Jeepneys also run on secondary and tertiary roads (e.g. Sto. Tomas Road), not only on highways.
const MAIN_TYPES = new Set(['trunk', 'primary', 'secondary', 'tertiary', 'trunk_link', 'primary_link', 'secondary_link', 'tertiary_link'])
// If the whole road trip to the school is this short, it is one ride straight to the school.
const SHORT_DRIVE_M = 5000
const MAX_ROAD_LOOKUPS = 9
const MIN_JEEPNEY_LEG_M = 150
const LAST_LEG_WALK_M = 300
const MIN_LOOKUP_STEP_M = 40
// Jeepneys run fixed lines, so when the route turns from one main road onto another
// after a long ride, the passenger usually changes to another jeepney at that corner.
const MIN_TRANSFER_SEG_M = 1500
const MAX_JEEP_TRANSFERS = 2
const TRANSFER_END_MARGIN_M = 1000

function stepMidpoint(step) {
  const coords = step.geometry?.coordinates
  if (coords && coords.length) {
    const [lng, lat] = coords[Math.floor(coords.length / 2)]
    return { lat, lng }
  }
  const [lng, lat] = step.maneuver.location
  return { lat, lng }
}

const SHARP_TURNS = new Set(['left', 'right', 'sharp left', 'sharp right', 'uturn'])

// Corners where the route turns from one long main road onto another one.
function findJeepneyTransfers(steps, cum, fromIdx, exitIdx) {
  const stop = exitIdx ?? steps.length
  const segs = []
  for (let j = fromIdx; j < stop; j++) {
    const st = steps[j]
    if (j !== fromIdx && !isMainStep(st)) continue
    const label = (st.name || st.ref || '').trim()
    if (!label) continue
    const key = label.toLowerCase()
    const last = segs[segs.length - 1]
    if (last && last.key === key) {
      last.meters += st.distance || 0
      continue
    }
    const type = st.maneuver?.type
    const turn = j === fromIdx || ['turn', 'end of road', 'fork', 'roundabout', 'rotary', 'roundabout turn'].includes(type)
    const sharp = j === fromIdx || !st.maneuver?.modifier || SHARP_TURNS.has(st.maneuver.modifier)
    const [lng, lat] = st.maneuver.location
    // A change of name without a real turn is the same road continuing: no transfer.
    if (last && !(turn && sharp)) {
      last.meters += st.distance || 0
      continue
    }
    segs.push({ key, label, lat, lng, along: cum[j], meters: st.distance || 0 })
  }
  // Short stretches belong to the road before them.
  const merged = []
  for (const sg of segs) {
    const prev = merged[merged.length - 1]
    if (prev && sg.meters < MIN_TRANSFER_SEG_M) {
      prev.meters += sg.meters
      continue
    }
    merged.push({ ...sg })
  }
  const transfers = []
  for (let k = 1; k < merged.length; k++) {
    if (merged[k - 1].meters >= MIN_TRANSFER_SEG_M) transfers.push({ ...merged[k], fromLabel: merged[k - 1].label })
  }
  return transfers.slice(0, MAX_JEEP_TRANSFERS)
}

// The road the driving route uses the most, and how far it is from the start to that road.
async function summariseDrive(steps) {
  const totals = new Map()
  let meters = 0
  for (const st of steps) {
    const dist = st.distance || 0
    meters += dist
    const name = (st.name || '').trim()
    if (name) totals.set(name, (totals.get(name) || 0) + dist)
  }
  let top = null
  for (const [name, dist] of totals) if (!top || dist > top.meters) top = { name, meters: dist }
  if (!top) return { meters, road: null }
  let accessMeters = 0
  let first = null
  let longest = null
  for (const st of steps) {
    if ((st.name || '').trim() !== top.name) {
      if (!first) accessMeters += st.distance || 0
      continue
    }
    if (!first) first = st
    if (!longest || (st.distance || 0) > (longest.distance || 0)) longest = st
  }
  const main = isMainStep(longest)
  const [lng, lat] = first.maneuver.location
  return { meters, road: { name: top.name, meters: top.meters, main, lat, lng, accessMeters } }
}

async function fetchEntryToMainRoad(startPt, destPt, driveOut) {
  const path = `driving/${startPt.lng},${startPt.lat};${destPt.lng},${destPt.lat}?overview=false&steps=true&geometries=geojson`
  const attempts = ROUTE_HOSTS.map(async (host) => {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 9000)
    try {
      const res = await fetch(`${host}/${path}`, { signal: controller.signal })
      if (!res.ok) throw new Error(`Route lookup failed (${res.status})`)
      const data = await res.json()
      const steps = (data.routes?.[0]?.legs || []).flatMap((l) => l.steps || [])
      if (!steps.length) throw new Error('No route steps')
      return steps
    } finally {
      clearTimeout(timer)
    }
  })
  const steps = await Promise.any(attempts)
  if (driveOut) {
    driveOut.drive = await summariseDrive(steps)
    // The caller already knows a short direct route will be used: skip the slow road lookups.
    if (driveOut.onDrive && (await driveOut.onDrive(driveOut.drive))) return null
  }
  const tolerance = ON_ROAD_M + Math.min(startPt.accuracy || 0, 120) / 2
  let travelled = 0
  let lookups = 0
  const checked = new Set()
  const cum = []
  let acc = 0
  for (const st of steps) {
    cum.push(acc)
    acc += st.distance || 0
  }
  for (let i = 0; i < steps.length; i++) {
    const step = steps[i]
    let main = isMainStep(step)
    const label = (step.name || '').trim().toLowerCase()
    if (!main && lookups < MAX_ROAD_LOOKUPS && label && !checked.has(label) && (i === 0 || (step.distance || 0) >= MIN_LOOKUP_STEP_M)) {
      checked.add(label)
      lookups += 1
      try {
        const mid = stepMidpoint(step)
        main = MAIN_TYPES.has(await roadClassAt(mid.lat, mid.lng, step.name))
      } catch {
        main = false
      }
    }
    if (main) {
      const [lng, lat] = step.maneuver.location
      const onRoad = i === 0 || travelled <= tolerance
      let exit = null
      let exitIdx = null
      let roadLabel = step.name || step.ref || 'the main road'
      for (let j = i + 1; j < steps.length; j++) {
        const next = steps[j]
        if (next.maneuver?.type === 'arrive') break
        let nextMain = isMainStep(next)
        const nextLabel = (next.name || '').trim().toLowerCase()
        if (!nextMain && (next.distance || 0) < MIN_LOOKUP_STEP_M) continue
        if (!nextMain && nextLabel && lookups < MAX_ROAD_LOOKUPS) {
          lookups += 1
          try {
            const mid = stepMidpoint(next)
            nextMain = MAIN_TYPES.has(await roadClassAt(mid.lat, mid.lng, next.name))
          } catch {
            nextMain = false
          }
        }
        if (nextMain) {
          roadLabel = next.name || next.ref || roadLabel
          continue
        }
        const [exLng, exLat] = next.maneuver.location
        exit = { lat: exLat, lng: exLng, name: roadLabel, along: cum[j] }
        exitIdx = j
        break
      }
      // Where the driving route comes closest to the school while still on a main road.
      // The jeepney / bus should stop there, not at some main road off to the side that
      // the route never uses (which would make the passenger overshoot and ride back).
      let dropOff = null
      for (let j = i; j < steps.length; j++) {
        if (!isMainStep(steps[j])) continue
        for (const [pLng, pLat] of steps[j].geometry?.coordinates || []) {
          const d = metersBetween(pLat, pLng, destPt.lat, destPt.lng)
          if (!dropOff || d < dropOff.away) {
            dropOff = { lat: pLat, lng: pLng, name: steps[j].name || steps[j].ref || 'the main road', away: d, along: cum[j] }
          }
        }
      }
      const transfers = findJeepneyTransfers(steps, cum, i, exitIdx)
      return {
        lat,
        lng,
        name: step.name || step.ref || 'the main road',
        away: onRoad ? 0 : metersBetween(startPt.lat, startPt.lng, lat, lng),
        exit,
        dropOff,
        transfers,
        firstRoad: step.name || step.ref || 'the main road',
      }
    }
    travelled += step.distance || 0
  }
  return null
}

function snapToTransferPoint(entry) {
  if (!entry) return entry
  for (const hub of TRANSFER_POINTS) {
    if (metersBetween(entry.lat, entry.lng, hub.lat, hub.lng) <= HUB_SNAP_M) {
      return { ...entry, lat: hub.lat, lng: hub.lng, name: hub.name, place: null, snapped: true, away: entry.away === 0 ? 0 : metersBetween(entry.lat, entry.lng, hub.lat, hub.lng) + entry.away }
    }
  }
  return entry
}

function isLongDistance(startPt, destPt) {
  return metersBetween(startPt.lat, startPt.lng, destPt.lat, destPt.lng) * DETOUR >= LONG_DISTANCE_M
}

async function loadLongDistanceInfo(startPt, destPt) {
  const [terminalsResult, stationsResult] = await Promise.allSettled([
    fetchTerminals(startPt, BUS_TERMINAL_RADIUS_M),
    fetchRailStationsBetween(startPt, destPt),
  ])
  const busTerminal = terminalsResult.status === 'fulfilled' ? nearestBusTerminal(terminalsResult.value, startPt) : null
  const fromMap = stationsResult.status === 'fulfilled' ? stationsResult.value : []
  const stations = fromMap
  const rail = planRailTrip(stations, startPt, destPt)
  console.debug(
    '[commute] rail stations found:',
    stationsResult.status === 'fulfilled' ? stations.length : stationsResult.reason?.message,
    '| train trip:',
    rail ? `${rail.lines.join(' > ')} (${rail.access.station.name} to ${rail.egress.station.name})` : 'none',
    '| bus terminal:',
    busTerminal ? busTerminal.name : 'none',
  )
  return { busTerminal, rail }
}

function buildLongBusRoute(startPt, destPt, roadInfo) {
  const front = frontOfSchool(destPt, roadInfo.destRoad)
  const legs = []
  let boardPt = startPt
  let boardName = null

  const terminal = roadInfo.busTerminal
  const entry = roadInfo.entry
  if (terminal) {
    boardPt = { lat: terminal.lat, lng: terminal.lng, name: terminal.name }
    boardName = terminal.name
  } else if (entry && entry.away > ON_ROAD_M) {
    const baseName = entry.name || 'the main road'
    boardName = entry.place ? `${baseName} (near ${entry.place})` : baseName
    boardPt = { lat: entry.lat, lng: entry.lng, name: boardName }
  }

  if (boardPt !== startPt && metersBetween(startPt.lat, startPt.lng, boardPt.lat, boardPt.lng) > 150) {
    legs.push(accessLeg(startPt, boardPt))
  } else {
    boardPt = startPt
  }

  if (metersBetween(boardPt.lat, boardPt.lng, front.point.lat, front.point.lng) * DETOUR < MIN_LONG_BUS_LEG_M) return null

  legs.push(
    makeLeg('bus', boardPt, front.point, {
      instructions: `Ride a bus or UV Express toward ${destPt.name}. ${front.far ? `Get off at ${front.point.name}.` : DROP_TEXT}`,
      trimEndM: front.trim,
    }),
  )
  if (front.far) legs.push(finalStretchLeg(front, destPt))

  return finishRoute({
    id: 'osm-long-bus',
    source: 'osm',
    title: boardName ? `Bus from ${boardName} to ${destPt.name}` : `Bus along the highway to ${destPt.name}`,
    note: terminal
      ? 'Board at the nearest bus terminal. Times depend on traffic; confirm the fare with the conductor.'
      : 'Flag down a bus on the main road. Times depend on traffic; confirm the fare with the conductor.',
    legs,
  })
}

function stationPoint(station) {
  return { lat: station.lat, lng: station.lng, name: stationLabel(station) }
}

function buildLongTrainRoute(startPt, destPt, plan) {
  if (!plan) return null
  const legs = []

  const first = stationPoint(plan.access.station)
  if (plan.access.meters > 150) legs.push(accessLeg(startPt, first))

  for (const step of plan.steps) {
    const from = stationPoint(step.from)
    const to = stationPoint(step.to)
    if (step.type === 'ride') {
      legs.push(
        makeLeg('train', from, to, {
          line: step.line,
          detour: RAIL_DETOUR,
          instructions: `Ride the ${step.line} to ${to.name}.`,
        }),
      )
    } else {
      legs.push(
        makeLeg('walk', from, to, {
          instructions: `Walk to ${to.name} (~${formatDistance(step.meters * DETOUR)}).`,
        }),
      )
    }
  }

  const last = stationPoint(plan.egress.station)
  if (plan.egress.meters > 150) {
    const egress = accessLeg(last, destPt)
    if (egress.mode !== 'walk') egress.trimEndM = TRIM_END_M
    legs.push(egress)
  }

  const via = plan.lines.join(' then ')
  return finishRoute({
    id: 'osm-long-train',
    source: 'osm',
    title: `${via} from ${plan.access.station.name} to ${plan.egress.station.name}, then on to ${destPt.name}`,
    note:
      'Times use average train speeds. ' +
      (plan.lines.length > 1 ? 'You change lines on the way, so allow extra time. ' : '') +
      'Check hours and fares with the operator.',
    legs,
  })
}

function buildLongDistanceRoutes(startPt, destPt, roadInfo) {
  const routes = [
    buildLongBusRoute(startPt, destPt, roadInfo),
    buildLongTrainRoute(startPt, destPt, roadInfo.rail),
  ].filter(Boolean)
  return routes.sort((a, b) => a.total_minutes - b.total_minutes)
}

// Local routes from data/knownRoutes.js that match this school and start.
function buildKnownRoutes(startPt, destPt) {
  const schoolName = (destPt.name || '').toLowerCase()
  const routes = []
  for (const known of KNOWN_ROUTES) {
    if (!known.school.every((word) => schoolName.includes(word.toLowerCase()))) continue
    if ((known.excludeSchool || []).some((word) => schoolName.includes(word.toLowerCase()))) continue
    const stops = []
    let valid = true
    known.legs.forEach((leg, i) => {
      if (i === 0) {
        if (!hasCoords(leg.from)) valid = false
        else stops.push(leg.from)
      }
      const to = leg.to || (i === known.legs.length - 1 ? destPt : null)
      if (!hasCoords(to)) valid = false
      else stops.push(to)
    })
    if (!valid) continue
    const first = stops[0]
    if (metersBetween(startPt.lat, startPt.lng, first.lat, first.lng) > (known.maxStartMeters ?? 4000)) continue

    const legs = []
    if (metersBetween(startPt.lat, startPt.lng, first.lat, first.lng) > 150) {
      legs.push(accessLeg(startPt, { lat: first.lat, lng: first.lng, name: first.name }))
    }
    known.legs.forEach((leg, i) => {
      const from = { lat: stops[i].lat, lng: stops[i].lng, name: stops[i].name }
      const to = { lat: stops[i + 1].lat, lng: stops[i + 1].lng, name: stops[i + 1].name }
      legs.push(makeLeg(leg.mode, from, to, { minutes: leg.minutes, fare: leg.fare, instructions: leg.text, line: leg.line, via: (leg.via || []).filter(hasCoords).map((v) => [v.lat, v.lng, v.road || null]) }))
    })
    routes.push(finishRoute({ id: `known-${known.id}`, source: 'osm', title: known.title, note: known.note, legs }))
  }
  return routes
}

function buildSuggestions(start, dest, roadInfo) {
  const startPt = { lat: start.lat, lng: start.lng, name: start.label || 'Your starting point', accuracy: start.accuracy || 0 }
  const destPt = { lat: dest.lat, lng: dest.lng, name: dest.name }
  const known = buildKnownRoutes(startPt, destPt)
  const routes = []
  const direct = buildDirectRoute(startPt, destPt, roadInfo.drive, roadInfo.frontRoad)
  if (direct) return [...known, direct].slice(0, known.length ? 3 : 1)
  const entryRoute = buildRoadRoute(
    startPt,
    destPt,
    roadInfo.entry,
    roadInfo.destRoad,
    'osm-road-entry',
    'Tricycles cover side streets; jeepneys run on main roads. Confirm the line and fare with locals.',
  )
  if (entryRoute) routes.push(entryRoute)
  const onMainRoad = roadInfo.entry && roadInfo.entry.away === 0
  if (!onMainRoad && roadInfo.nearest && (!roadInfo.entry || metersBetween(roadInfo.nearest.lat, roadInfo.nearest.lng, roadInfo.entry.lat, roadInfo.entry.lng) > 300)) {
    const nearestRoute = buildRoadRoute(
      startPt,
      destPt,
      roadInfo.nearest,
      roadInfo.destRoad,
      'osm-road-nearest',
      'Uses the closest main road to you. Confirm the line and fare with locals.',
    )
    if (nearestRoute) routes.push(nearestRoute)
  }
  if (!routes.length) routes.push(generalRoute(startPt, destPt))
  if (isLongDistance(startPt, destPt)) {
    const longRoutes = buildLongDistanceRoutes(startPt, destPt, roadInfo)
    // Far away: a tricycle / jeepney-only trip is not realistic, so only bus and train are suggested.
    if (longRoutes.length) return [...known, ...longRoutes].slice(0, 3)
  }
  return [...known, ...routes].slice(0, known.length ? 3 : 2)
}

function decorateVerified(rawRoutes, start, dest) {
  const startPt = { lat: start.lat, lng: start.lng, name: start.label || 'Your starting point', accuracy: start.accuracy || 0 }
  const list = rawRoutes.map((r) => {
    const legs = r.legs.map((l) =>
      makeLeg(
        l.mode,
        { lat: l.from_lat, lng: l.from_lng, name: l.from_name },
        { lat: l.to_lat, lng: l.to_lng, name: l.to_name },
        { minutes: l.minutes ?? undefined, fare: l.fare, line: l.line || undefined, instructions: l.instructions || undefined },
      ),
    )
    const baseMinutes = r.total_minutes ?? legs.reduce((sum, l) => sum + (l.minutes || 0), 0)
    let extraMinutes = 0
    const first = legs[0]
    const startAway = metersBetween(startPt.lat, startPt.lng, first.from_lat, first.from_lng)
    if (startAway > 150) {
      const access = accessLeg(startPt, { lat: first.from_lat, lng: first.from_lng, name: first.from_name })
      extraMinutes += access.minutes
      legs.unshift(access)
    }
    const last = legs[legs.length - 1]
    if (dest && metersBetween(last.to_lat, last.to_lng, dest.lat, dest.lng) > 200) {
      const egress = accessLeg({ lat: last.to_lat, lng: last.to_lng, name: last.to_name }, dest)
      extraMinutes += egress.minutes
      legs.push(egress)
    }
    return finishRoute({
      id: `verified-${r.id}`,
      dbId: r.id,
      source: 'verified',
      title: r.title,
      note: r.notes,
      fare: r.total_fare,
      fixedTotal: r.total_minutes != null ? baseMinutes + extraMinutes : null,
      startAway,
      legs,
    })
  })
  return list.sort((a, b) => a.startAway - b.startAway)
}

// A waypoint written as rough coordinates can land on a side street, which makes the line
// run in and out of it. When the waypoint names its road, move it onto that road.
const namedRoadCache = new Map()
async function snapToNamedRoad(lat, lng, roadName) {
  const key = `${roadName.toLowerCase()}|${lat.toFixed(3)},${lng.toFixed(3)}`
  if (!namedRoadCache.has(key)) {
    const escaped = roadName.replace(/["\\]/g, '')
    const query = `[out:json][timeout:25];way["name"="${escaped}"](around:350,${lat},${lng});out geom;`
    namedRoadCache.set(
      key,
      overpassPost(query)
        .then((data) => {
          const roads = (data.elements || [])
            .filter((el) => Array.isArray(el.geometry) && el.geometry.length > 1)
            .map((el) => ({ name: roadName, key: roadName.toLowerCase(), penalty: 0, points: el.geometry.map((g) => [g.lat, g.lng ?? g.lon]) }))
          const hit = closestOnRoads(roads, { lat, lng })
          return hit && hit.away <= 350 ? { lat: hit.lat, lng: hit.lng } : { lat, lng }
        })
        .catch(() => ({ lat, lng })),
    )
  }
  return namedRoadCache.get(key)
}

async function fetchGeometry(leg) {
  const viaPoints = await Promise.all(
    (leg.via || []).map(async ([lat, lng, road]) => (road ? snapToNamedRoad(lat, lng, road) : { lat, lng })),
  )
  const profile = leg.mode === 'walk' ? 'foot' : 'car'
  const names = profile === 'foot' ? ['foot', 'driving'] : ['driving']
  for (const name of names) {
    try {
      const mid = viaPoints.map((v) => `${v.lng},${v.lat};`).join('')
      const url = `${ROUTING_BASE[profile]}/${name}/${leg.from_lng},${leg.from_lat};${mid}${leg.to_lng},${leg.to_lat}?overview=full&geometries=geojson`
      const res = await fetch(url)
      if (!res.ok) continue
      const data = await res.json()
      const route = data.routes?.[0]
      if (!route?.geometry?.coordinates?.length) continue
      return {
        coords: route.geometry.coordinates.map(([lng, lat]) => [lat, lng]),
        meters: Math.round(route.distance),
        seconds: route.duration,
      }
    } catch {
      continue
    }
  }
  return null
}

function trimLegEnd(leg) {
  const coords = leg.coords
  let removed = 0
  let keep = coords.length - 1
  while (keep > 1 && removed < leg.trimEndM) {
    removed += metersBetween(coords[keep][0], coords[keep][1], coords[keep - 1][0], coords[keep - 1][1])
    keep -= 1
  }
  if (keep < 1 || removed >= leg.meters * 0.7) return
  leg.coords = coords.slice(0, keep + 1)
  leg.to_lat = leg.coords[keep][0]
  leg.to_lng = leg.coords[keep][1]
  leg.meters = Math.max(1, Math.round(leg.meters - removed))
}

function pathMeters(coords) {
  let total = 0
  for (let i = 1; i < coords.length; i++) total += metersBetween(coords[i - 1][0], coords[i - 1][1], coords[i][0], coords[i][1])
  return Math.round(total)
}

function splitAtCampus(leg, rings) {
  const coords = leg.coords
  const at = coords.findIndex(([lat, lng]) => pointInRings(lat, lng, rings))
  if (at < 1 || at >= coords.length - 1) return null
  const rest = coords.slice(at)
  const schoolName = leg.to_name
  const gate = coords[at]
  const walkMeters = pathMeters(rest)
  if (walkMeters > 250) return null
  leg.coords = coords.slice(0, at + 1)
  leg.to_lat = gate[0]
  leg.to_lng = gate[1]
  leg.meters = Math.max(1, pathMeters(leg.coords))
  leg.to_name = `In front of ${schoolName}`
  return {
    mode: 'walk',
    from_name: leg.to_name,
    from_lat: gate[0],
    from_lng: gate[1],
    to_name: schoolName,
    to_lat: rest[rest.length - 1][0],
    to_lng: rest[rest.length - 1][1],
    meters: walkMeters,
    minutes: Math.max(1, Math.round((walkMeters / 1000 / SPEED_KMH.walk) * 60)),
    fare: null,
    coords: rest,
    detailed: true,
    fixedMinutes: false,
    customInstructions: `Walk in through the gate to the campus, about ${formatDistance(walkMeters)}`,
    instructions: `Walk in through the gate (~${formatDistance(walkMeters)}).`,
    trimEndM: 0,
  }
}

async function loadGeometry(route) {
  const pending = route.legs.filter((l) => !l.detailed)
  if (!pending.length) return
  let rings = null
  if (pending.some((l) => l.trimEndM)) {
    rings = await Promise.race([campusPromise, new Promise((resolve) => setTimeout(() => resolve(null), 4000))])
  }
  const extras = await Promise.all(
    pending.map(async (leg) => {
      if (leg.mode === 'train') {
        // No road routing for rails: keep the straight line between the two stations.
        leg.detailed = true
        return null
      }
      const geo = await fetchGeometry(leg)
      leg.detailed = true
      if (!geo) return null
      leg.coords = geo.coords
      leg.meters = geo.meters
      let walk = null
      if (leg.trimEndM) {
        walk = rings ? splitAtCampus(leg, rings) : null
        if (!walk) trimLegEnd(leg)
      }
      if (!leg.fixedMinutes) {
        leg.minutes = leg.mode === 'walk' ? Math.max(1, Math.round(geo.seconds / 60)) : estimateMinutes(leg.mode, leg.meters)
      }
      leg.instructions = leg.customInstructions || describeLeg(leg)
      return walk ? { leg, walk } : null
    }),
  )
  for (const item of extras) {
    if (!item) continue
    const at = route.legs.indexOf(item.leg)
    if (at >= 0) route.legs.splice(at + 1, 0, item.walk)
  }
  finishRoute(route)
}

const startPoint = computed(() => {
  if (startMode.value === 'current') return currentPos.value
  return customStart.value
})

const allRoutes = computed(() => [...verifiedRoutes.value, ...suggestedRoutes.value])

const selectedRoute = computed(() => allRoutes.value.find((r) => r.id === selectedRouteId.value) || null)

async function loadVerified(schoolId) {
  try {
    const { data } = await apiRequest(`/universities/${schoolId}/routes`)
    verifiedRaw.value = data || []
  } catch (error) {
    console.error('Failed to load verified routes:', error)
    verifiedRaw.value = []
  }
}

async function computeRoutes() {
  const { selectedSchool } = useSchools()
  const school = selectedSchool.value
  const start = startPoint.value
  if (!school || !hasCoords(start)) return

  const requestId = ++computeId
  isLoadingRoutes.value = true
  routesError.value = ''
  terminalsError.value = ''
  lastComputed = { lat: start.lat, lng: start.lng, time: Date.now() }

  const dest = schoolPoint(school)
  verifiedRoutes.value = verifiedRaw.value.length ? decorateVerified(verifiedRaw.value, start, dest) : []

  if (!dest) {
    suggestedRoutes.value = []
    terminals.value = []
    routesError.value = 'This school has no saved map location yet, so suggested routes are unavailable.'
    isLoadingRoutes.value = false
    pickDefaultRoute()
    return
  }

  campusPromise = fetchCampusRings(school.name, dest.lat, dest.lng)
  if (!suggestedRoutes.value.length) {
    suggestedRoutes.value = buildSuggestions(start, dest, { corridor: null, nearest: null, destRoad: null })
    pickDefaultRoute()
  }

  fetchTerminals(dest, TERMINAL_MARKER_RADIUS_M)
    .then((list) => {
      if (requestId === computeId) terminals.value = list
    })
    .catch(() => {})

  const roadInfo = { entry: null, nearest: null, destRoad: null, busTerminal: null, rail: null, drive: null, frontRoad: null }
  const startPt = { lat: start.lat, lng: start.lng, name: start.label || 'Your starting point', accuracy: start.accuracy || 0 }
  const destPt = { lat: dest.lat, lng: dest.lng, name: dest.name }

  if (isLongDistance(startPt, destPt)) {
    loadLongDistanceInfo(startPt, destPt)
      .then((info) => {
        if (requestId !== computeId) return
        roadInfo.busTerminal = info.busTerminal
        roadInfo.rail = info.rail
        suggestedRoutes.value = buildSuggestions(start, dest, roadInfo)
        pickDefaultRoute()
      })
      .catch((error) => console.error('Long distance lookup failed:', error))
  }

  // Start the lookups that do not depend on each other at the same time.
  const frontPromise = fetchFrontRoad(dest, startPt).catch(() => null)
  let roadsPromise = null
  const startRoadsLookup = () => {
    if (!roadsPromise) {
      roadsPromise = Promise.all([fetchMainRoads(dest, ROAD_RADIUS_M, ROAD_LIMIT), fetchMainRoads(start, ROAD_RADIUS_M, ROAD_LIMIT).catch(() => [])])
      roadsPromise.catch(() => {})
    }
  }
  const timedPlace = (lat, lng) =>
    Promise.race([nearestPlaceName(lat, lng), new Promise((resolve) => setTimeout(resolve, 3500))]).catch(() => null)

  try {
    const driveOut = {
      onDrive: async (drive) => {
        if (drive.meters > SHORT_DRIVE_M) {
          startRoadsLookup()
          return false
        }
        roadInfo.drive = drive
        roadInfo.frontRoad = await frontPromise
        return !!buildDirectRoute(startPt, destPt, drive, roadInfo.frontRoad)
      },
    }
    const rawEntry = await fetchEntryToMainRoad(startPt, destPt, driveOut)
    roadInfo.drive = driveOut.drive || null
    if (roadInfo.drive && roadInfo.drive.meters <= SHORT_DRIVE_M && !roadInfo.frontRoad) roadInfo.frontRoad = await frontPromise
    const entry = snapToTransferPoint(rawEntry)
    if (entry) {
      const [exitPlace, entryPlace] = await Promise.all([
        entry.exit ? timedPlace(entry.exit.lat, entry.exit.lng) : null,
        entry.away > 0 && !entry.snapped && !entry.place ? timedPlace(entry.lat, entry.lng) : null,
        ...(entry.transfers || []).map(async (t) => {
          const place = await timedPlace(t.lat, t.lng)
          if (place) t.place = place
        }),
      ])
      if (exitPlace) entry.exit.place = exitPlace
      if (entryPlace) entry.place = entryPlace
    }
    roadInfo.entry = entry
  } catch (error) {
    console.error('Route lookup failed:', error)
  }
  if (requestId !== computeId) return

  suggestedRoutes.value = buildSuggestions(start, dest, roadInfo)
  isLoadingRoutes.value = false
  pickDefaultRoute()
  // A short direct route needs nothing more.
  if (suggestedRoutes.value.some((r) => r.id === 'osm-direct-road')) return

  try {
    // Main roads around the school AND around the student: the road nearest to the student
    // must come from roads near the student, not from the ones around the school.
    startRoadsLookup()
    const [roads, startRoads] = await roadsPromise
    if (requestId !== computeId) return
    // Prefer the point on the actual driving route; fall back to the closest main road.
    roadInfo.destRoad = roadInfo.entry?.dropOff ? { ...roadInfo.entry.dropOff } : closestOnRoads(roads, dest)
    if (roadInfo.destRoad && roadInfo.destRoad.away > GATE_DROP_M) await describeDropOff(roadInfo.destRoad, dest)
    roadInfo.nearest = closestOnRoads(startRoads, start)
    if (roadInfo.nearest && roadInfo.nearest.away > ON_ROAD_M) {
      const place = await timedPlace(roadInfo.nearest.lat, roadInfo.nearest.lng)
      if (place) roadInfo.nearest.place = place
    }
  } catch (error) {
    console.error('Road lookup failed:', error)
    return
  }
  if (requestId !== computeId) return

  suggestedRoutes.value = buildSuggestions(start, dest, roadInfo)
  pickDefaultRoute()
}

// When the main road is far from the school, find a landmark name and a tricycle terminal
// near where the jeepney or bus lets you off.
async function describeDropOff(road, dest) {
  // A team-chosen jeepney drop-off point near the road: the jeepney stops there.
  const jeepDrop = nearestDropOff('jeepney', road, DROP_OFF_SNAP_M)
  if (jeepDrop) {
    road.lat = jeepDrop.lat
    road.lng = jeepDrop.lng
    road.name = jeepDrop.name
    road.place = null
    if (dest) road.away = metersBetween(jeepDrop.lat, jeepDrop.lng, dest.lat, dest.lng)
  }
  const [place, terminalList] = await Promise.all([
    jeepDrop ? Promise.resolve(null) : Promise.race([nearestPlaceName(road.lat, road.lng), new Promise((resolve) => setTimeout(resolve, 3500))]).catch(() => null),
    Promise.race([fetchTerminals(road, DROP_TERMINAL_RADIUS_M), new Promise((resolve) => setTimeout(() => resolve([]), 8000))]).catch(() => []),
  ])
  if (place) road.place = place
  let best = null
  for (const t of terminalList) {
    if (t.kind !== 'tricycle') continue
    const d = metersBetween(road.lat, road.lng, t.lat, t.lng)
    if (!best || d < best.d) best = { t, d }
  }
  // Team-chosen tricycle stand beside the drop-off wins over a map guess.
  const stand = nearestDropOff('tricycle', road, DROP_TERMINAL_RADIUS_M)
  if (stand) road.terminal = { id: 'drop-' + stand.name, name: stand.name, kind: 'tricycle', lat: stand.lat, lng: stand.lng }
  else if (best) road.terminal = best.t
}

function pickDefaultRoute() {
  if (!allRoutes.value.some((r) => r.id === selectedRouteId.value)) {
    selectedRouteId.value = allRoutes.value[0]?.id ?? null
  }
  if (selectedRoute.value) loadGeometry(selectedRoute.value)
}

function maybeRecompute() {
  if (startMode.value !== 'current' || !hasCoords(currentPos.value)) return
  if (!activeSchoolId) return
  if (!lastComputed) {
    computeRoutes()
    return
  }
  const moved = metersBetween(lastComputed.lat, lastComputed.lng, currentPos.value.lat, currentPos.value.lng)
  if (moved > RECOMPUTE_MOVE_M && Date.now() - lastComputed.time > RECOMPUTE_MIN_MS) computeRoutes()
}

// A fix worse than this is probably a Wi-Fi / IP guess (common on laptops without GPS).
const GOOD_ACCURACY_M = 100
// How long we wait for a better fix before building routes from a rough one.
const FIRST_FIX_WAIT_MS = 10000

let trackingStartedAt = 0
let firstFixTimer = null

let labelledAt = null
let labelRequest = 0

function updateCurrentLabel(fix) {
  const coords = `${fix.lat.toFixed(5)}, ${fix.lng.toFixed(5)}`
  // Show the coordinates right away, then add the nearby place name when it arrives.
  if (!labelledAt || metersBetween(labelledAt.lat, labelledAt.lng, fix.lat, fix.lng) > 100) {
    labelledAt = { lat: fix.lat, lng: fix.lng }
    const request = ++labelRequest
    currentLabel.value = coords
    describeSpot(fix.lat, fix.lng)
      .then((spot) => {
        if (request === labelRequest) currentLabel.value = spot.label
      })
      .catch(() => {})
  }
}

function startTracking() {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    trackingStatus.value = 'unavailable'
    return
  }
  if (watchId !== null) return
  trackingStatus.value = currentPos.value ? 'live' : 'locating'
  trackingStartedAt = Date.now()
  watchId = navigator.geolocation.watchPosition(
    (pos) => {
      const fix = {
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        accuracy: pos.coords.accuracy,
        label: 'Your current location',
        updatedAt: Date.now(),
      }
      // Keep the better reading: ignore a much rougher fix that arrives right after a good one.
      const old = currentPos.value
      if (old && Date.now() - old.updatedAt < 15000 && fix.accuracy > old.accuracy * 3 && fix.accuracy > GOOD_ACCURACY_M) {
        return
      }
      currentPos.value = fix
      updateCurrentLabel(fix)
      trackingStatus.value = 'live'
      const waited = Date.now() - trackingStartedAt
      // First rough fix: give the device a few seconds to find a better one before building routes.
      if (!lastComputed && fix.accuracy > GOOD_ACCURACY_M && waited < FIRST_FIX_WAIT_MS) {
        clearTimeout(firstFixTimer)
        firstFixTimer = setTimeout(maybeRecompute, FIRST_FIX_WAIT_MS - waited)
        return
      }
      maybeRecompute()
    },
    (err) => {
      if (err.code === 1) {
        trackingStatus.value = 'denied'
        stopWatching()
      } else if (!currentPos.value) {
        trackingStatus.value = 'unavailable'
      }
    },
    // maximumAge 0: never reuse an old cached position.
    { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 },
  )
}

function stopWatching() {
  if (watchId !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
    navigator.geolocation.clearWatch(watchId)
  }
  watchId = null
  clearTimeout(firstFixTimer)
}

function stopTracking() {
  stopWatching()
  if (trackingStatus.value !== 'denied' && trackingStatus.value !== 'unavailable') trackingStatus.value = 'idle'
}

function useCurrentLocation() {
  startMode.value = 'current'
  startError.value = ''
  stopWatching()
  startTracking()
  if (hasCoords(currentPos.value)) computeRoutes()
}

async function setCustomStart(point) {
  stopTracking()
  startMode.value = 'custom'
  customStart.value = point
  startQuery.value = point.label
  startResults.value = []
  startError.value = ''
  await computeRoutes()
}

async function searchStart() {
  const q = startQuery.value.trim()
  startError.value = ''
  startResults.value = []
  if (q.length < 3) {
    startError.value = 'Type at least 3 characters to search a place.'
    return
  }
  const coords = parseCoordinates(q)
  if (coords) {
    await pinStart(coords.lat, coords.lng)
    return
  }
  isSearchingStart.value = true
  try {
    startResults.value = await osmSearchPlaces(q)
    if (!startResults.value.length) {
      startError.value = 'No match found. Add the barangay or city, or pin the spot on the map.'
    }
  } catch (error) {
    console.error('Start place search failed:', error)
    startError.value = 'Could not reach OpenStreetMap. Please try again.'
  } finally {
    isSearchingStart.value = false
  }
}

async function chooseStartPlace(place) {
  await setCustomStart({ lat: place.lat, lng: place.lng, label: place.label })
}

async function pinStart(lat, lng) {
  const spot = await describeSpot(lat, lng)
  await setCustomStart({ lat, lng, label: spot.label })
}

function selectRoute(id) {
  selectedRouteId.value = id
  if (selectedRoute.value) loadGeometry(selectedRoute.value)
}

function resetRouteState() {
  computeId++
  lastComputed = null
  suggestedRoutes.value = []
  verifiedRoutes.value = []
  verifiedRaw.value = []
  terminals.value = []
  selectedRouteId.value = null
  routesError.value = ''
  terminalsError.value = ''
  manageError.value = ''
  isLoadingRoutes.value = false
}

async function openForSchool(school) {
  resetRouteState()
  activeSchoolId = school?.id ?? null
  if (!school) return
  await loadVerified(school.id)
  if (activeSchoolId !== school.id) return
  if (startMode.value === 'current') startTracking()
  if (hasCoords(startPoint.value)) await computeRoutes()
}

function closePanel() {
  activeSchoolId = null
  stopTracking()
}

async function createRoute(schoolId, payload) {
  manageError.value = ''
  try {
    await apiRequest(`/universities/${schoolId}/routes`, { method: 'POST', body: JSON.stringify(payload) })
    await loadVerified(schoolId)
    if (hasCoords(startPoint.value)) await computeRoutes()
    return true
  } catch (error) {
    manageError.value = error.message
    return false
  }
}

async function removeRoute(schoolId, routeId) {
  manageError.value = ''
  try {
    await apiRequest(`/school-routes/${routeId}`, { method: 'DELETE' })
    await loadVerified(schoolId)
    if (hasCoords(startPoint.value)) await computeRoutes()
    return true
  } catch (error) {
    manageError.value = error.message
    return false
  }
}

export function useRouting() {
  const { currentUser } = useAuth()

  const canManageRoutes = computed(() => {
    const user = currentUser.value
    if (!user) return false
    return ['admin', 'institution'].includes(user.role) || [2, 3].includes(user.role_id)
  })

  return {
    startMode,
    currentPos,
    currentLabel,
    trackingStatus,
    customStart,
    startQuery,
    startResults,
    startError,
    isSearchingStart,
    startPoint,
    terminals,
    terminalsError,
    suggestedRoutes,
    verifiedRoutes,
    verifiedRaw,
    allRoutes,
    selectedRouteId,
    selectedRoute,
    isLoadingRoutes,
    routesError,
    manageError,
    canManageRoutes,
    openForSchool,
    closePanel,
    useCurrentLocation,
    searchStart,
    chooseStartPlace,
    pinStart,
    selectRoute,
    createRoute,
    removeRoute,
    startTracking,
    stopTracking,
  }
}
