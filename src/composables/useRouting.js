import { computed, ref } from 'vue'
import { RAIL_TRACKS, TRANSFER_POINTS, TRANSIT_CORRIDORS, TRANSIT_HUBS } from '../data/transferPoints'
import { applyEstimatedFares } from '../utils/fares'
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

const DETOUR = 1.35
const SPEED_KMH = { walk: 4.5, tricycle: 15, jeepney: 17, bus: 24, train: 34, other: 18 }
const WAIT_MIN = { walk: 0, tricycle: 3, jeepney: 8, bus: 12, train: 6, other: 8 }
const WALK_MAX_M = 700
const ACCESS_WALK_MAX_M = 250
const CAMPUS_WALK_MAX_M = 500
const ON_ROAD_M = 60
const GATE_DROP_M = 150
const ROAD_TRIP_MIN_M = 500
const TRICYCLE_ONLY_MAX_M = 2000
const TRICYCLE_MAX_M = 3500
const JEEPNEY_MAX_M = 14000
const HUB_ROUTE_MIN_M = 7000
const HUB_START_MAX_M = 12000
const HUB_DEST_MAX_M = 8000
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
const isLoadingVerified = ref(false)
const routesError = ref('')
const manageError = ref('')

let watchId = null
let computeId = 0
let verifiedLoadId = 0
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
  if (leg.mode === 'walk') return `Walk about ${dist} to ${leg.to_name}`
  if (leg.mode === 'tricycle') return `Take a tricycle (about ${dist}) from ${leg.from_name} to ${leg.to_name}`
  if (leg.mode === 'bus') return `Ride a bus or UV Express from ${leg.from_name} to ${leg.to_name} (about ${dist})`
  if (leg.mode === 'train') return `Ride the LRT / MRT from ${leg.from_name} to ${leg.to_name} (about ${dist})`
  if (leg.mode === 'jeepney') return `Ride a jeepney from ${leg.from_name} toward ${leg.to_name} (about ${dist})`
  return `Travel from ${leg.from_name} to ${leg.to_name} (about ${dist})`
}

function localModeForDistance(meters, usesExpressway = false, walkLimit = ACCESS_WALK_MAX_M) {
  if (meters <= walkLimit) return 'walk'
  if (meters <= TRICYCLE_MAX_M && !usesExpressway) return 'tricycle'
  if (meters <= JEEPNEY_MAX_M && !usesExpressway) return 'jeepney'
  return 'bus'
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
    campusWalk: Boolean(extra.campusWalk),
    railTransfer: Boolean(extra.railTransfer),
  }
  leg.instructions = leg.customInstructions || describeLeg(leg)
  return leg
}

function accessLeg(from, to) {
  const meters = metersBetween(from.lat, from.lng, to.lat, to.lng) * DETOUR
  return makeLeg(localModeForDistance(meters), from, to)
}

function finishRoute(route) {
  const legs = route.legs
  route.total_minutes = route.fixedTotal ?? legs.reduce((sum, l) => sum + (l.minutes || 0), 0)
  route.total_meters = legs.reduce((sum, l) => sum + (l.meters || 0), 0)
  route.rides = legs.filter((l) => l.mode !== 'walk').length
  applyEstimatedFares(route)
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
function isNoStop(point) {
  return NO_STOP_POINTS.some((p) => metersBetween(point.lat, point.lng, p.lat, p.lng) <= (p.radius ?? 150))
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
      ? `Then, take a tricycle from ${from} to ${destPt.name}, about ${formatDistance(meters)}. ${front.terminal ? 'Tricycles queue at this terminal.' : 'Ask locals where tricycles wait nearby.'}`
      : undefined
  return makeLeg(mode, front.point, destPt, { instructions: text })
}

const DROP_TEXT = 'Ask the driver to drop you off in front of the school. You can walk in from there if you want to explore the campus.'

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
      name: t.place ? `the corner of ${t.fromLabel} and ${t.label} (near ${t.place})` : `the corner of ${t.fromLabel} and ${t.label}`,
    }))
  const points = [boardPt, ...stops, endPt]
  const legs = []
  for (let k = 0; k < points.length - 1; k++) {
    const last = k === points.length - 2
    const road = k === 0 ? boardRoad.firstRoad || boardRoad.name : stops[k - 1].label
    const text = []
    text.push(k === 0 ? `${lead} may ride a jeepney from here along ${road}.` : `Then, change to another jeepney along ${road}, heading toward ${destPt.name}.`)
    text.push(last ? endText : `Get off at ${points[k + 1].name}, where the road turns onto ${stops[k].label}.`)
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
  const roadName = boardRoad.place ? `${baseName} (near ${boardRoad.place})` : baseName
  const boardPt = onRoad ? startPt : { lat: boardRoad.lat, lng: boardRoad.lng, name: roadName }

  // Only honor an off-highway exit when it is genuinely within local last-mile distance of the school
  let exit = boardRoad.exit
  if (exit) {
    const exitToDest = metersBetween(exit.lat, exit.lng, destPt.lat, destPt.lng) * DETOUR
    if (exitToDest > TRICYCLE_MAX_M) {
      exit = null
    }
  }
  const exitPt = exit
    ? snapToDropOff({ lat: exit.lat, lng: exit.lng, name: exit.place ? `${exit.name} (near ${exit.place})` : exit.name })
    : null
  const front = frontOfSchool(destPt, destRoad)
  const trunkEnd = exitPt || front.point

  const trunkDirectM = metersBetween(boardPt.lat, boardPt.lng, trunkEnd.lat, trunkEnd.lng)
  if (trunkDirectM < (exitPt ? MIN_JEEPNEY_LEG_M : 80)) return null

  const trunkEstM = trunkDirectM * DETOUR
  const usesExpressway = Boolean(boardRoad.usesExpressway)
  const trunkMode = trunkEstM > JEEPNEY_MAX_M || usesExpressway ? 'bus' : 'jeepney'
  const trunkLabel = trunkMode === 'bus' ? 'bus or UV Express' : 'jeepney'
  const trunkTitleLabel = trunkMode === 'bus' ? 'Bus / UV' : 'Jeepney'

  const legs = []
  let accessMode = null
  if (!onRoad) {
    const access = boardRoad.away * DETOUR
    accessMode = access <= ACCESS_WALK_MAX_M ? 'walk' : localModeForDistance(access)
    legs.push(
      makeLeg(accessMode, startPt, boardPt, {
        instructions:
          accessMode === 'walk'
            ? `Walk to ${roadName}, about ${formatDistance(access)}`
            : accessMode === 'tricycle'
              ? `Take a tricycle from ${startPt.name} to ${roadName}, about ${formatDistance(access)}`
              : `Ride a ${accessMode === 'bus' ? 'bus or UV Express' : 'jeepney'} from ${startPt.name} to ${roadName}, about ${formatDistance(access)}`,
      }),
    )
  }

  const lead = onRoad ? 'You are already on the main road, so you' : 'Then, you'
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
      makeLeg(trunkMode, boardPt, exitPt, {
        instructions: `${lead} may ride a ${trunkLabel} from here along ${exit.name}. Get off where the route to ${destPt.name} turns away from the main road.`,
      }),
    )
    const last = metersBetween(exitPt.lat, exitPt.lng, destPt.lat, destPt.lng) * DETOUR
    const lastMode = last <= LAST_LEG_WALK_M ? 'walk' : localModeForDistance(last, false, LAST_LEG_WALK_M)
    const lastVerb =
      lastMode === 'walk'
        ? 'walk'
        : lastMode === 'tricycle'
          ? 'take a tricycle'
          : lastMode === 'jeepney'
            ? 'ride a jeepney'
            : 'ride a bus or UV Express'
    legs.push(
      makeLeg(lastMode, exitPt, destPt, {
        instructions: `Then, ${lastVerb} from there to the front of ${destPt.name}. You can walk in from there if you want to explore the campus.`,
        trimEndM: TRIM_END_M,
      }),
    )
  } else {
    const corridorNote = usesExpressway ? ' via the highway / expressway' : ''
    legs.push(
      makeLeg(trunkMode, boardPt, front.point, {
        instructions: `${lead} may ride a ${trunkLabel} from here${corridorNote} toward ${destPt.name}. ${DROP_TEXT}`,
        trimEndM: front.trim,
      }),
    )
    if (front.far) legs.push(finalStretchLeg(front, destPt))
  }

  const accessPrefix =
    accessMode === 'walk'
      ? `Walk to ${roadName}`
      : accessMode === 'tricycle'
        ? `Tricycle to ${roadName}`
        : accessMode === 'jeepney'
          ? `Jeepney to ${roadName}`
          : accessMode === 'bus'
            ? `Bus / UV to ${roadName}`
            : ''

  let title
  if (exitPt) {
    const lastMode = legs[legs.length - 1]?.mode
    const lastNoun = lastMode === 'walk' ? 'walk' : 'tricycle'
    title = onRoad
      ? `${trunkTitleLabel} on ${baseName}, then ${lastNoun} to ${destPt.name}`
      : `${accessPrefix}, ${trunkLabel}, then ${lastNoun} to ${destPt.name}`
  } else {
    title = onRoad
      ? `${trunkTitleLabel} along ${roadName} to ${destPt.name}`
      : `${accessPrefix}, then ${trunkLabel} to ${destPt.name}`
  }

  const routeNote =
    trunkMode === 'bus'
      ? 'Long-distance and expressway routes are served by buses or UV Express rather than local jeepneys or tricycles. Confirm the exact terminal, bus line, and fare before boarding.'
      : note

  return finishRoute({ id, source: 'osm', title, note: routeNote, legs })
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
    note: 'The school is close, so one tricycle takes you from where you are to the front of the school. Confirm the fare with the driver.',
    legs: [
      makeLeg('tricycle', startPt, destPt, {
        instructions: `Take a tricycle from ${startPt.name} to the front of ${destPt.name}. You can walk in from there if you want to explore the campus.`,
        trimEndM: TRIM_END_M,
      }),
    ],
  })
}

function buildDirectRoute(startPt, destPt, drive, front) {
  const road = front || drive?.road
  if (!front && road && isNoStop(road)) return buildStraightRide(startPt, destPt)
  if (!road || !drive || drive.meters > SHORT_DRIVE_M || drive.meters < ROAD_TRIP_MIN_M) return null
  const via = front ? [[front.lat, front.lng]] : null
  const rideM = metersBetween(road.lat, road.lng, destPt.lat, destPt.lng) * DETOUR
  const access = road.accessMeters
  const offRoad = access > ON_ROAD_M + Math.min(startPt.accuracy || 0, 120) / 2
  const jeep = road.main && rideM > 1500
  const dropText = 'Ask the driver to drop you off in front of the school. You can walk in from there if you want to explore the campus.'
  const legs = []
  const boardPt = { lat: road.lat, lng: road.lng, name: road.name }
  const walkable = access <= ACCESS_WALK_MAX_M
  // The ride ends ON the road in front of the school (not wherever the car router can
  // reach the campus from), then it is a short walk in.
  const endPt = front ? { lat: front.endLat, lng: front.endLng, name: `In front of ${destPt.name}` } : destPt

  if (offRoad && walkable) {
    legs.push(makeLeg('walk', startPt, boardPt, { instructions: `Walk to ${road.name}, about ${formatDistance(access)}` }))
  }
  if (offRoad && !walkable && jeep) {
    legs.push(
      makeLeg('tricycle', startPt, boardPt, {
        instructions: `Take a tricycle from ${startPt.name} to ${road.name}, about ${formatDistance(access)}`,
      }),
    )
  }
  const from = offRoad && (walkable || jeep) ? boardPt : startPt
  const lead = from === startPt && !offRoad ? 'You are already on the road, so you' : 'Then, you'
  legs.push(
    makeLeg(jeep ? 'jeepney' : 'tricycle', from, endPt, {
      via: from === startPt ? via : null,
      instructions: jeep
        ? `${lead} may ride a jeepney from here along ${road.name}. ${dropText}`
        : `Take a tricycle along ${road.name}. ${dropText}`,
      trimEndM: front ? 0 : TRIM_END_M,
    }),
  )
  if (front && metersBetween(endPt.lat, endPt.lng, destPt.lat, destPt.lng) > 25) {
    legs.push(
      makeLeg('walk', endPt, destPt, {
        instructions: 'Walk in through the gate to the campus.',
      }),
    )
  }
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
    note: `The school is close, so this is one ride along ${road.name} that drops you off in front of the school. Ask locals or the driver to confirm the line and the fare.`,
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
      note: 'The school is close, so a tricycle can take you straight to the gate. Confirm the fare with the driver.',
      legs: [
        makeLeg('tricycle', startPt, destPt, {
          instructions: `Take a tricycle from ${startPt.name} to the front of ${destPt.name}. You can walk in from there.`,
          trimEndM: TRIM_END_M,
        }),
      ],
    })
  }
  const share = Math.min(0.25, 1200 / directMeters)
  const boardPt = {
    lat: startPt.lat + (destPt.lat - startPt.lat) * share,
    lng: startPt.lng + (destPt.lng - startPt.lng) * share,
    name: 'the nearest main road',
  }
  const trunkMode = directMeters > JEEPNEY_MAX_M ? 'bus' : 'jeepney'
  const trunkLabel = trunkMode === 'bus' ? 'bus or UV Express' : 'jeepney'
  return finishRoute({
    id: 'osm-direct',
    source: 'osm',
    general: true,
    title: `Tricycle to the main road, then ${trunkLabel} to ${destPt.name}`,
    note: 'Main road data could not be loaded, so the transfer point on the map is only an estimate. Ask locals which line heads toward the school and confirm the fare.',
    legs: [
      makeLeg('tricycle', startPt, boardPt, {
        instructions: `Take a tricycle from ${startPt.name} to the nearest main road where ${trunkLabel}s pass.`,
      }),
      makeLeg(trunkMode, boardPt, destPt, {
        instructions: `Then, you may ride a ${trunkLabel} from here toward ${destPt.name}. ${DROP_TEXT}`,
        trimEndM: TRIM_END_M,
      }),
    ],
  })
}

const MAIN_NAME = /\b(national|highway|boulevard|blvd|bypass|diversion|expressway|maharlika|manila south|slex|nlex|skyway|calax|cavitex|edsa|c-5|katipunan|commonwealth|aurora|taft|españa|espana|aguinaldo|marcos|ortigas|quezon ave|shaw|macarthur|quirino|alabang-zapote|daang hari|rizal ave|gil puyat|buendia|roxas|recto|legarda|magsaysay)\b/i
const EXPRESSWAY_NAME = /\b(slex|nlex|skyway|calax|cavitex|tplex|sctex|mcx|star tollway|expressway|south luzon|north luzon|c-5|edsa)\b/i
const ROUTE_HOSTS = [ROUTING_BASE.car, 'https://router.project-osrm.org/route/v1']

function isMainStep(step) {
  return Boolean((step.ref || '').trim()) || MAIN_NAME.test(step.name || '')
}

function isExpresswayStep(step) {
  const combined = `${step.name || ''} ${step.ref || ''}`
  return EXPRESSWAY_NAME.test(combined) || /\bE[1-9]\b/i.test(step.ref || '')
}

const MAIN_TYPES = new Set(['motorway', 'motorway_link', 'trunk', 'primary', 'trunk_link', 'primary_link'])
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
  let main = isMainStep(longest)
  if (!main) {
    try {
      const mid = stepMidpoint(longest)
      main = MAIN_TYPES.has(await roadClassAt(mid.lat, mid.lng, top.name))
    } catch {
      main = false
    }
  }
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
  const usesExpressway = steps.some((s) => isExpresswayStep(s))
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
        // Only treat this turnoff as a last-mile exit when it is actually close to the school
        if (metersBetween(exLat, exLng, destPt.lat, destPt.lng) * DETOUR <= TRICYCLE_MAX_M) {
          exit = { lat: exLat, lng: exLng, name: roadLabel }
          break
        }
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
        usesExpressway,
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

const HUB_BY_ID = new Map(TRANSIT_HUBS.map((h) => [h.id, h]))
const HUB_ADJ = (() => {
  const map = new Map(TRANSIT_HUBS.map((h) => [h.id, []]))
  for (const edge of TRANSIT_CORRIDORS) {
    if (!HUB_BY_ID.has(edge.from) || !HUB_BY_ID.has(edge.to)) continue
    map.get(edge.from).push({ to: edge.to, mode: edge.mode, minutes: edge.minutes, line: edge.line })
    map.get(edge.to).push({ to: edge.from, mode: edge.mode, minutes: edge.minutes, line: edge.line })
  }
  return map
})()

function railLineKey(line = '') {
  const m = line.match(/\b(LRT-1|LRT-2|MRT-3)\b/i)
  return m ? m[1].toUpperCase() : ''
}

function railTrackCoords(lineKey, fromPt, toPt) {
  const track = RAIL_TRACKS[lineKey]
  if (!track || track.length < 2) {
    return [
      [fromPt.lat, fromPt.lng],
      [toPt.lat, toPt.lng],
    ]
  }
  const startIdx = closestCoordIndex(track, fromPt.lat, fromPt.lng)
  const endIdx = closestCoordIndex(track, toPt.lat, toPt.lng)
  if (startIdx === endIdx) {
    return [
      [fromPt.lat, fromPt.lng],
      [toPt.lat, toPt.lng],
    ]
  }
  if (startIdx < endIdx) {
    return track.slice(startIdx, endIdx + 1)
  }
  return track.slice(endIdx, startIdx + 1).reverse()
}

function matchVerifiedRailTrack(leg) {
  let best = null
  for (const [lineKey, track] of Object.entries(RAIL_TRACKS)) {
    const startIdx = closestCoordIndex(track, leg.from_lat, leg.from_lng)
    const endIdx = closestCoordIndex(track, leg.to_lat, leg.to_lng)
    if (startIdx === endIdx) continue
    const startErr = metersBetween(leg.from_lat, leg.from_lng, track[startIdx][0], track[startIdx][1])
    const endErr = metersBetween(leg.to_lat, leg.to_lng, track[endIdx][0], track[endIdx][1])
    if (startErr <= 650 && endErr <= 650) {
      const err = startErr + endErr
      if (!best || err < best.err) {
        const coords = startIdx < endIdx ? track.slice(startIdx, endIdx + 1) : track.slice(endIdx, startIdx + 1).reverse()
        best = { lineKey, coords, err }
      }
    }
  }
  return best ? best.coords : null
}

function findHubPath(startHubId, endHubId, strategy = 'fastest') {
  if (startHubId === endHubId) return null
  const dist = new Map([[startHubId, 0]])
  const prev = new Map()
  const visited = new Set()
  const TRANSFER_PENALTY = 7

  while (true) {
    let curr = null
    let bestCost = Infinity
    for (const [id, cost] of dist.entries()) {
      if (!visited.has(id) && cost < bestCost) {
        bestCost = cost
        curr = id
      }
    }
    if (!curr || curr === endHubId) break
    visited.add(curr)

    const prevEdge = prev.get(curr)?.edge
    const prevRail = prevEdge?.mode === 'train' ? railLineKey(prevEdge.line) : ''

    for (const edge of HUB_ADJ.get(curr) || []) {
      if (visited.has(edge.to)) continue
      if (strategy === 'bus' && edge.mode === 'train') continue
      const nextRail = edge.mode === 'train' ? railLineKey(edge.line) : ''
      const sameRail = Boolean(prevRail && prevRail === nextRail)
      const transferCost = !prevEdge || sameRail ? 0 : TRANSFER_PENALTY
      const modeFactor =
        strategy === 'rail'
          ? edge.mode === 'train'
            ? 0.65
            : edge.mode === 'bus'
              ? 1.15
              : 1.0
          : 1.0
      const alt = bestCost + edge.minutes * modeFactor + transferCost
      if (alt < (dist.get(edge.to) ?? Infinity)) {
        dist.set(edge.to, alt)
        prev.set(edge.to, { from: curr, edge })
      }
    }
  }

  if (!prev.has(endHubId)) return null
  const edges = []
  let node = endHubId
  while (node !== startHubId) {
    const step = prev.get(node)
    if (!step) return null
    edges.unshift({ from: step.from, to: node, ...step.edge })
    node = step.from
  }
  return edges
}

function corridorMergeKey(edge) {
  if (!edge) return ''
  if (edge.mode === 'train') return railLineKey(edge.line)
  if (edge.mode === 'jeepney' && /national highway/i.test(edge.line || '')) return 'JEEP:NATIONAL_HIGHWAY'
  return ''
}

function collapseHubSegments(edges) {
  const merged = []
  for (const edge of edges) {
    const prev = merged[merged.length - 1]
    const prevKey = corridorMergeKey(prev)
    const currKey = corridorMergeKey(edge)
    if (prev && prevKey && prevKey === currKey) {
      prev.to = edge.to
      prev.minutes += edge.minutes
      prev.via.push(edge.to)
      if (prev.mode === 'train') prev.line = prevKey
      else prev.line = 'National Highway jeepney'
    } else {
      merged.push({ ...edge, via: [edge.from, edge.to] })
    }
  }
  return merged
}

function buildHubRouteFromEdges(startPt, destPt, startHub, endHub, rawEdges, id, roadInfo = null) {
  const segments = collapseHubSegments(rawEdges)
  const legs = []

  const accessDist = metersBetween(startPt.lat, startPt.lng, startHub.lat, startHub.lng) * DETOUR
  let firstSegIndex = 0
  if (accessDist > 180) {
    const entry = roadInfo?.entry || null
    const onRoad = Boolean(entry && entry.away <= ON_ROAD_M + Math.min(startPt.accuracy || 0, 120) / 2)
    let handledAccess = false

    if (entry && !onRoad) {
      const baseName = entry.name || 'the main road'
      const roadName = entry.place ? `${baseName} (near ${entry.place})` : baseName
      const boardPt = { lat: entry.lat, lng: entry.lng, name: roadName }
      const toBoardM = metersBetween(startPt.lat, startPt.lng, boardPt.lat, boardPt.lng) * DETOUR
      const boardToHubM = metersBetween(boardPt.lat, boardPt.lng, startHub.lat, startHub.lng) * DETOUR

      if (boardToHubM >= 250 && toBoardM + boardToHubM <= accessDist * 1.65) {
        const feederMode = localModeForDistance(toBoardM, false, ACCESS_WALK_MAX_M)
        legs.push(
          makeLeg(feederMode, startPt, boardPt, {
            instructions:
              feederMode === 'walk'
                ? `Walk about ${formatDistance(toBoardM)} to ${roadName}`
                : feederMode === 'tricycle'
                  ? `Take a tricycle from ${startPt.name} to ${roadName} (about ${formatDistance(toBoardM)})`
                  : `Ride a ${feederMode === 'bus' ? 'bus or UV Express' : 'jeepney'} from ${startPt.name} to ${roadName} (about ${formatDistance(toBoardM)})`,
          }),
        )

        // If the very first corridor segment is already a National Highway jeepney, combine into one seamless jeepney ride
        const firstSeg = segments[0]
        const firstMergedTo =
          firstSeg && corridorMergeKey(firstSeg) === 'JEEP:NATIONAL_HIGHWAY' && /national|manila south|highway/i.test(baseName)
            ? HUB_BY_ID.get(firstSeg.to)
            : null
        const mergedDist = firstMergedTo ? metersBetween(boardPt.lat, boardPt.lng, firstMergedTo.lat, firstMergedTo.lng) * DETOUR : Infinity
        if (firstMergedTo && mergedDist <= JEEPNEY_MAX_M) {
          legs.push(
            makeLeg('jeepney', boardPt, firstMergedTo, {
              instructions: `Ride a jeepney along ${baseName} to ${firstMergedTo.name} (about ${formatDistance(mergedDist)})`,
            }),
          )
          firstSegIndex = 1
        } else {
          const hwyMode = boardToHubM > JEEPNEY_MAX_M ? 'bus' : 'jeepney'
          legs.push(
            makeLeg(hwyMode, boardPt, startHub, {
              instructions:
                hwyMode === 'jeepney'
                  ? `Ride a jeepney along ${baseName} to ${startHub.name} (about ${formatDistance(boardToHubM)})`
                  : `Ride a bus or UV Express along ${baseName} to ${startHub.name} (about ${formatDistance(boardToHubM)})`,
            }),
          )
        }
        handledAccess = true
      }
    } else if (onRoad && accessDist > WALK_MAX_M) {
      const baseName = entry.name || 'the highway'
      const firstSeg = segments[0]
      const firstMergedTo =
        firstSeg && corridorMergeKey(firstSeg) === 'JEEP:NATIONAL_HIGHWAY' && /national|manila south|highway/i.test(baseName)
          ? HUB_BY_ID.get(firstSeg.to)
          : null
      const mergedDist = firstMergedTo ? metersBetween(startPt.lat, startPt.lng, firstMergedTo.lat, firstMergedTo.lng) * DETOUR : Infinity
      if (firstMergedTo && mergedDist <= JEEPNEY_MAX_M) {
        legs.push(
          makeLeg('jeepney', startPt, firstMergedTo, {
            instructions: `Ride a jeepney along ${baseName} to ${firstMergedTo.name} (about ${formatDistance(mergedDist)})`,
          }),
        )
        firstSegIndex = 1
      } else {
        const hwyMode = accessDist > JEEPNEY_MAX_M ? 'bus' : 'jeepney'
        legs.push(
          makeLeg(hwyMode, startPt, startHub, {
            instructions:
              hwyMode === 'jeepney'
                ? `Ride a jeepney along ${baseName} to ${startHub.name} (about ${formatDistance(accessDist)})`
                : `Ride a bus or UV Express along ${baseName} to ${startHub.name} (about ${formatDistance(accessDist)})`,
          }),
        )
      }
      handledAccess = true
    }

    if (!handledAccess) {
      const accessMode = localModeForDistance(accessDist, false, ACCESS_WALK_MAX_M)
      legs.push(
        makeLeg(accessMode, startPt, startHub, {
          instructions:
            accessMode === 'walk'
              ? `Walk about ${formatDistance(accessDist)} to ${startHub.name}`
              : accessMode === 'tricycle'
                ? `Take a tricycle from ${startPt.name} to ${startHub.name} (about ${formatDistance(accessDist)})`
                : `Ride a ${accessMode === 'bus' ? 'bus or UV Express' : 'jeepney'} from ${startPt.name} to ${startHub.name} (about ${formatDistance(accessDist)})`,
        }),
      )
    }
  }

  for (let i = firstSegIndex; i < segments.length; i++) {
    const seg = segments[i]
    const fromHub = HUB_BY_ID.get(seg.from)
    const toHub = HUB_BY_ID.get(seg.to)
    const verb =
      seg.mode === 'train'
        ? `Take ${seg.line}`
        : seg.mode === 'bus'
          ? `Ride ${seg.line}`
          : `Ride a ${seg.line}`
    const leg = makeLeg(seg.mode, fromHub, toHub, {
      minutes: seg.minutes,
      instructions: `${verb} from ${fromHub.name} to ${toHub.name}`,
    })
    if (seg.mode === 'train') {
      const lineKey = railLineKey(seg.line)
      const trackCoords = railTrackCoords(lineKey, fromHub, toHub)
      leg.railLine = lineKey
      leg.coords = trackCoords
      leg.from_lat = trackCoords[0][0]
      leg.from_lng = trackCoords[0][1]
      leg.to_lat = trackCoords[trackCoords.length - 1][0]
      leg.to_lng = trackCoords[trackCoords.length - 1][1]
      leg.meters = Math.max(1, pathMeters(trackCoords))
      leg.detailed = true

      const prevLeg = legs[legs.length - 1]
      if (prevLeg && prevLeg.mode === 'train') {
        const gap = metersBetween(prevLeg.to_lat, prevLeg.to_lng, leg.from_lat, leg.from_lng)
        if (gap > 120) {
          const transferDist = Math.round(gap * 1.15)
          const transferMin = Math.max(2, Math.round((transferDist / 1000 / SPEED_KMH.walk) * 60))
          const transferLeg = makeLeg(
            'walk',
            { lat: prevLeg.to_lat, lng: prevLeg.to_lng, name: fromHub.name },
            { lat: leg.from_lat, lng: leg.from_lng, name: `${fromHub.name} (${lineKey})` },
            {
              minutes: transferMin,
              railTransfer: true,
              instructions: `Walk via the connecting station walkway at ${fromHub.name.split(' (')[0]} to ${lineKey} (about ${formatDistance(transferDist)})`,
            },
          )
          transferLeg.coords = [
            [prevLeg.to_lat, prevLeg.to_lng],
            [leg.from_lat, leg.from_lng],
          ]
          transferLeg.meters = transferDist
          transferLeg.detailed = true
          legs.push(transferLeg)
        }
      } else if (prevLeg && prevLeg.mode !== 'train' && !prevLeg.detailed) {
        // Align feeder bus/jeepney drop-off directly with the real train station platform
        const stationGap = metersBetween(prevLeg.to_lat, prevLeg.to_lng, leg.from_lat, leg.from_lng)
        if (stationGap <= 300) {
          prevLeg.to_lat = leg.from_lat
          prevLeg.to_lng = leg.from_lng
        }
      }
    } else {
      const prevLeg = legs[legs.length - 1]
      if (prevLeg && prevLeg.mode === 'train') {
        const stationGap = metersBetween(prevLeg.to_lat, prevLeg.to_lng, leg.from_lat, leg.from_lng)
        if (stationGap <= 300) {
          leg.from_lat = prevLeg.to_lat
          leg.from_lng = prevLeg.to_lng
        }
      }
    }
    legs.push(leg)
  }

  const egressDist = metersBetween(endHub.lat, endHub.lng, destPt.lat, destPt.lng) * DETOUR
  if (egressDist > 180) {
    const egressMode = localModeForDistance(egressDist, false, CAMPUS_WALK_MAX_M)
    legs.push(
      makeLeg(egressMode, endHub, destPt, {
        campusWalk: egressMode === 'walk',
        instructions:
          egressMode === 'walk'
            ? `Walk from ${endHub.name} to ${destPt.name} (about ${formatDistance(egressDist)})`
            : egressMode === 'tricycle'
              ? `Take a tricycle from ${endHub.name} to ${destPt.name} (about ${formatDistance(egressDist)})`
              : `Ride a ${egressMode === 'bus' ? 'bus or UV Express' : 'jeepney'} from ${endHub.name} to ${destPt.name} (about ${formatDistance(egressDist)})`,
        trimEndM: egressMode === 'walk' ? 0 : TRIM_END_M,
      }),
    )
  }

  // Build concise hub-transfer title (e.g., "Via Pacita Complex → One Ayala → Katipunan Ave to Ateneo")
  const keyStops = []
  if (firstSegIndex === 0) keyStops.push(startHub.name.split(' (')[0])
  for (let i = firstSegIndex; i < segments.length; i++) {
    const seg = segments[i]
    const fromName = HUB_BY_ID.get(seg.from)?.name.split(' (')[0]
    const toName = HUB_BY_ID.get(seg.to)?.name.split(' (')[0]
    if (i === firstSegIndex && fromName && !keyStops.length) keyStops.push(fromName)
    if (toName && keyStops[keyStops.length - 1] !== toName) keyStops.push(toName)
  }
  const summaryStops = keyStops.length > 3 ? [keyStops[0], keyStops[1], keyStops[keyStops.length - 1]] : keyStops
  const title = `Via ${summaryStops.join(' → ')} to ${destPt.name}`
  const usesRail = segments.some((s) => s.mode === 'train')
  const note = usesRail
    ? 'Inter-city bus and rail transit guide via major hubs. Confirm bus destinations, LRT/MRT operating hours, and current fares at the terminal.'
    : 'Inter-city commute guide via major transit terminals. Confirm exact bus or jeepney signboards and fares with drivers or dispatchers.'

  return finishRoute({ id, source: 'osm', title, note, legs })
}

function buildHubRoutes(startPt, destPt, roadInfo = null) {
  const direct = metersBetween(startPt.lat, startPt.lng, destPt.lat, destPt.lng)
  if (direct < HUB_ROUTE_MIN_M) return []

  const startCandidates = TRANSIT_HUBS.map((hub) => ({
    hub,
    dist: metersBetween(startPt.lat, startPt.lng, hub.lat, hub.lng),
  }))
    .filter((x) => x.dist <= HUB_START_MAX_M)
    .sort((a, b) => a.dist - b.dist)
    .slice(0, 3)

  const destCandidates = TRANSIT_HUBS.map((hub) => ({
    hub,
    dist: metersBetween(destPt.lat, destPt.lng, hub.lat, hub.lng),
  }))
    .filter((x) => x.dist <= HUB_DEST_MAX_M)
    .sort((a, b) => a.dist - b.dist)
    .slice(0, 3)

  if (!startCandidates.length || !destCandidates.length) return []

  function bestForStrategy(strategy) {
    let best = null
    for (const s of startCandidates) {
      for (const d of destCandidates) {
        if (s.hub.id === d.hub.id) continue
        const edges = findHubPath(s.hub.id, d.hub.id, strategy)
        if (!edges || !edges.length) continue
        const route = buildHubRouteFromEdges(startPt, destPt, s.hub, d.hub, edges, `hub-${strategy}`, roadInfo)
        // Guard against backtracking routes far longer than straight-line driving distance
        if (route.total_meters > direct * DETOUR * 1.95) continue
        const signature = edges.map((e) => `${e.from}-${e.to}-${e.mode}`).join('|')
        const unmappedEgressPenalty = d.dist * DETOUR > WALK_MAX_M ? 10 : 0
        const startBacktrackM = Math.max(0, metersBetween(s.hub.lat, s.hub.lng, destPt.lat, destPt.lng) - direct)
        const endBacktrackM = Math.max(0, metersBetween(startPt.lat, startPt.lng, d.hub.lat, d.hub.lng) - direct)
        const backtrackPenalty = startBacktrackM > 200 ? Math.round(startBacktrackM / 120) : 0
        const overshootPenalty = endBacktrackM > 350 ? Math.round(endBacktrackM / 180) : 0
        const score =
          route.total_minutes +
          unmappedEgressPenalty +
          backtrackPenalty +
          overshootPenalty +
          (strategy === 'rail' && edges.some((e) => e.mode === 'train') ? -10 : 0)
        if (!best || score < best.score) {
          best = { route, score, signature, usesRail: edges.some((e) => e.mode === 'train') }
        }
      }
    }
    return best
  }

  const fastest = bestForStrategy('fastest')
  const altStrategy = fastest?.usesRail ? 'bus' : 'rail'
  const alt = bestForStrategy(altStrategy)
  const results = []
  if (fastest) results.push(fastest.route)
  if (alt && (!fastest || alt.signature !== fastest.signature)) {
    results.push(alt.route)
  }
  return results.slice(0, 2)
}

function buildSuggestions(start, dest, roadInfo) {
  const startPt = { lat: start.lat, lng: start.lng, name: start.label || 'Your starting point', accuracy: start.accuracy || 0 }
  const destPt = { lat: dest.lat, lng: dest.lng, name: dest.name }
  const known = buildKnownRoutes(startPt, destPt)
  const routes = []

  // For inter-city commutes (>= 7 km), prioritize realistic hub-to-hub Bus / UV / LRT / MRT corridors
  const hubRoutes = buildHubRoutes(startPt, destPt, roadInfo)
  if (hubRoutes.length) {
    routes.push(...hubRoutes)
  }

  const entryRoute = buildRoadRoute(
    startPt,
    destPt,
    roadInfo.entry,
    roadInfo.destRoad,
    'osm-road-entry',
    'Tricycles cover the side streets and jeepneys run on the main roads. The point where the tricycle stops is the first main road on the way to the school. Ask locals which jeepney line passes there and confirm the fare.',
  )
  if (entryRoute && routes.length < 2) routes.push(entryRoute)

  const onMainRoad = roadInfo.entry && roadInfo.entry.away === 0
  if (
    routes.length < 2 &&
    !onMainRoad &&
    roadInfo.nearest &&
    (!roadInfo.entry || metersBetween(roadInfo.nearest.lat, roadInfo.nearest.lng, roadInfo.entry.lat, roadInfo.entry.lng) > 300)
  ) {
    const nearestRoute = buildRoadRoute(
      startPt,
      destPt,
      roadInfo.nearest,
      roadInfo.destRoad,
      'osm-road-nearest',
      'Uses the closest main road to you, which is the shortest tricycle ride. Ask locals which jeepney line passes there and confirm the fare.',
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

function decorateVerified(rawRoutes, start, dest, roadInfo = null) {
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
    const firstStop = { lat: first.from_lat, lng: first.from_lng, name: first.from_name }
    const startAway = metersBetween(startPt.lat, startPt.lng, first.from_lat, first.from_lng)
    if (startAway > 150) {
      let chained = false
      if (startAway >= HUB_ROUTE_MIN_M) {
        const approach = buildHubRoutes(startPt, firstStop, roadInfo)[0]
        if (approach && approach.legs.length) {
          const approachLegs = approach.legs.map((al) => ({ ...al, autoAccess: true }))
          extraMinutes += approachLegs.reduce((sum, al) => sum + (al.minutes || 0), 0)
          legs.unshift(...approachLegs)
          chained = true
        }
      }
      if (!chained) {
        const access = accessLeg(startPt, firstStop)
        access.autoAccess = true
        extraMinutes += access.minutes
        legs.unshift(access)
      }
    }
    const last = legs[legs.length - 1]
    if (dest && metersBetween(last.to_lat, last.to_lng, dest.lat, dest.lng) > 200) {
      const egress = accessLeg({ lat: last.to_lat, lng: last.to_lng, name: last.to_name }, dest)
      egress.autoAccess = true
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

async function fetchGeometry(leg) {
  if (leg.mode === 'train') {
    const matched = matchVerifiedRailTrack(leg)
    if (!matched) return null
    return { coords: matched, meters: Math.max(1, pathMeters(matched)), seconds: 0, steps: [] }
  }
  const profile = leg.mode === 'walk' ? 'foot' : 'car'
  const names = profile === 'foot' ? ['foot', 'driving'] : ['driving']
  const stepsFlag = profile === 'car' ? '&steps=true' : ''
  for (const name of names) {
    try {
      const url = `${ROUTING_BASE[profile]}/${name}/${leg.from_lng},${leg.from_lat};${leg.to_lng},${leg.to_lat}?overview=full&geometries=geojson${stepsFlag}`
      const res = await fetch(url)
      if (!res.ok) continue
      const data = await res.json()
      const route = data.routes?.[0]
      if (!route?.geometry?.coordinates?.length) continue
      return {
        coords: route.geometry.coordinates.map(([lng, lat]) => [lat, lng]),
        meters: Math.round(route.distance),
        seconds: route.duration,
        steps: (route.legs || []).flatMap((l) => l.steps || []),
      }
    } catch {
      continue
    }
  }
  return null
}

function closestCoordIndex(coords, targetLat, targetLng) {
  let bestIdx = 0
  let bestDist = Infinity
  for (let i = 0; i < coords.length; i++) {
    const d = metersBetween(coords[i][0], coords[i][1], targetLat, targetLng)
    if (d < bestDist) {
      bestDist = d
      bestIdx = i
    }
  }
  return bestIdx
}

const OSM_HIGHWAY_CLASSES = new Set([
  'motorway',
  'motorway_link',
  'trunk',
  'trunk_link',
  'primary',
  'primary_link',
  'secondary',
  'secondary_link',
])
const stepRoadClassCache = new Map()

async function fetchStepHighwayClasses(steps) {
  const candidates = []
  const seenKeys = new Set()
  for (let i = 0; i < steps.length; i++) {
    const step = steps[i]
    if ((step.distance || 0) < 100 || isMainStep(step)) continue
    const mid = stepMidpoint(step)
    const key = `${mid.lat.toFixed(4)},${mid.lng.toFixed(4)}`
    if (stepRoadClassCache.has(key) || seenKeys.has(key)) continue
    seenKeys.add(key)
    candidates.push({ key, lat: mid.lat, lng: mid.lng })
    if (candidates.length >= 6) break
  }

  if (candidates.length) {
    const clauses = candidates
      .map(
        (c) =>
          `way["highway"~"^(motorway|motorway_link|trunk|trunk_link|primary|primary_link|secondary|secondary_link)$"](around:35,${c.lat},${c.lng});`,
      )
      .join('')
    const query = `[out:json][timeout:6];(${clauses});out center tags;`
    try {
      const data = await Promise.race([
        overpassPost(query),
        new Promise((_, reject) => setTimeout(() => reject(new Error('Overpass step lookup timeout')), 3500)),
      ])
      const ways = (data?.elements || [])
        .filter((el) => el.center && el.tags?.highway)
        .map((el) => ({ lat: el.center.lat, lng: el.center.lon, highway: el.tags.highway, name: el.tags.name || el.tags.ref || '' }))
      for (const c of candidates) {
        let best = null
        for (const w of ways) {
          const d = metersBetween(c.lat, c.lng, w.lat, w.lng)
          if (d <= 65 && (!best || d < best.d)) best = { d, highway: w.highway, name: w.name }
        }
        stepRoadClassCache.set(c.key, best ? { highway: best.highway, name: best.name } : null)
      }
    } catch {
      // Fall back gracefully to name/ref matching if Overpass is busy
    }
  }

  const byIndex = new Map()
  for (let i = 0; i < steps.length; i++) {
    const mid = stepMidpoint(steps[i])
    const hit = stepRoadClassCache.get(`${mid.lat.toFixed(4)},${mid.lng.toFixed(4)}`)
    if (hit && OSM_HIGHWAY_CLASSES.has(hit.highway)) {
      byIndex.set(i, hit)
    }
  }
  return byIndex
}

async function splitOrUpgradeHighwayLeg(leg, steps) {
  if (leg.mode !== 'tricycle' || leg.fixedMinutes || !Array.isArray(steps) || !steps.length) return null
  const osmClasses = await fetchStepHighwayClasses(steps)
  let highwayMeters = 0
  let beforeHighwayMeters = 0
  let firstHwyStep = null
  let firstHwyName = ''
  let osmExpressway = false
  for (let i = 0; i < steps.length; i++) {
    const step = steps[i]
    const dist = step.distance || 0
    const osmHit = osmClasses.get(i)
    const isHwy = isMainStep(step) || Boolean(osmHit)
    if (osmHit && (osmHit.highway === 'motorway' || osmHit.highway === 'motorway_link')) {
      osmExpressway = true
    }
    if (isHwy) {
      highwayMeters += dist
      if (!firstHwyStep && dist >= 100) {
        firstHwyStep = step
        firstHwyName = step.name || step.ref || osmHit?.name || 'the highway'
      }
    } else if (!firstHwyStep) {
      beforeHighwayMeters += dist
    }
  }
  if (!firstHwyStep || highwayMeters < 350) return null

  const highwayName = firstHwyName || firstHwyStep.name || firstHwyStep.ref || 'the highway'
  const usesExpressway = osmExpressway || steps.some((s) => isExpresswayStep(s))
  const highwayMode = Math.max(highwayMeters, leg.meters - beforeHighwayMeters) > JEEPNEY_MAX_M || usesExpressway ? 'bus' : 'jeepney'
  const highwayNoun = highwayMode === 'bus' ? 'bus or UV Express' : 'jeepney'

  // Starts directly on the highway -> upgrade the entire leg to jeepney / bus
  if (beforeHighwayMeters <= 220) {
    leg.mode = highwayMode
    leg.minutes = estimateMinutes(highwayMode, leg.meters)
    leg.customInstructions = `Ride a ${highwayNoun} along ${highwayName} from ${leg.from_name} to ${leg.to_name}, about ${formatDistance(leg.meters)}`
    leg.instructions = leg.customInstructions
    return null
  }

  // Starts on a side street and enters a highway -> split seamlessly right at the highway vertex
  const loc = firstHwyStep.maneuver?.location
  if (!loc || leg.coords.length < 3) return null
  const splitIdx = closestCoordIndex(leg.coords, loc[1], loc[0])
  if (splitIdx < 1 || splitIdx >= leg.coords.length - 1) return null

  const partACoords = leg.coords.slice(0, splitIdx + 1)
  const partBCoords = leg.coords.slice(splitIdx)
  const partAM = pathMeters(partACoords)
  const partBM = pathMeters(partBCoords)
  if (partBM < 350) return null

  const joinPt = leg.coords[splitIdx]
  const origToName = leg.to_name
  const origToLat = leg.to_lat
  const origToLng = leg.to_lng
  const origTrimEndM = leg.trimEndM

  const feederMode = partAM <= ACCESS_WALK_MAX_M ? 'walk' : 'tricycle'
  leg.mode = feederMode
  leg.coords = partACoords
  leg.meters = Math.max(1, partAM)
  leg.to_name = highwayName
  leg.to_lat = joinPt[0]
  leg.to_lng = joinPt[1]
  leg.trimEndM = 0
  leg.minutes = estimateMinutes(feederMode, leg.meters)
  leg.customInstructions =
    feederMode === 'walk'
      ? `Walk about ${formatDistance(leg.meters)} to ${highwayName}`
      : `Take a tricycle from ${leg.from_name} to ${highwayName}, about ${formatDistance(leg.meters)}`
  leg.instructions = leg.customInstructions

  const hwyLeg = {
    mode: highwayMode,
    from_name: highwayName,
    from_lat: joinPt[0],
    from_lng: joinPt[1],
    to_name: origToName,
    to_lat: origToLat,
    to_lng: origToLng,
    meters: Math.max(1, partBM),
    minutes: estimateMinutes(highwayMode, Math.max(1, partBM)),
    fare: null,
    coords: partBCoords,
    detailed: true,
    fixedMinutes: false,
    customInstructions: `Ride a ${highwayNoun} along ${highwayName} to ${origToName}, about ${formatDistance(partBM)}`,
    instructions: `Ride a ${highwayNoun} along ${highwayName} to ${origToName}, about ${formatDistance(partBM)}`,
    trimEndM: origTrimEndM,
  }
  return hwyLeg
}

function stitchLegPolylines(legs) {
  for (let k = 0; k < legs.length - 1; k++) {
    const prev = legs[k]
    const next = legs[k + 1]
    if (!Array.isArray(prev.coords) || prev.coords.length < 2) continue
    if (!Array.isArray(next.coords) || next.coords.length < 2) continue
    if (prev.mode === 'train' || next.mode === 'train') continue

    // Trim small OSRM one-way / divided-road overshoot loops at transfer junctions (<= 350 m on each leg)
    const prevMaxTrim = Math.min(350, (prev.meters || pathMeters(prev.coords)) * 0.35)
    const nextMaxTrim = Math.min(350, (next.meters || pathMeters(next.coords)) * 0.35)
    const prevTail = []
    let accPrev = 0
    for (let i = prev.coords.length - 1; i >= 1; i--) {
      if (i < prev.coords.length - 1) {
        accPrev += metersBetween(prev.coords[i][0], prev.coords[i][1], prev.coords[i + 1][0], prev.coords[i + 1][1])
      }
      if (accPrev > prevMaxTrim) break
      prevTail.push({ idx: i, trimDist: accPrev })
    }
    const nextHead = []
    let accNext = 0
    for (let j = 0; j < next.coords.length - 1; j++) {
      if (j > 0) {
        accNext += metersBetween(next.coords[j - 1][0], next.coords[j - 1][1], next.coords[j][0], next.coords[j][1])
      }
      if (accNext > nextMaxTrim) break
      nextHead.push({ idx: j, trimDist: accNext })
    }

    let bestCut = null
    for (const p of prevTail) {
      for (const n of nextHead) {
        if (p.idx === prev.coords.length - 1 && n.idx === 0) continue
        const gap = metersBetween(prev.coords[p.idx][0], prev.coords[p.idx][1], next.coords[n.idx][0], next.coords[n.idx][1])
        if (gap <= 28) {
          const saved = p.trimDist + n.trimDist
          if (saved >= 60 && (!bestCut || saved > bestCut.saved)) {
            bestCut = { prevIdx: p.idx, nextIdx: n.idx, saved }
          }
        }
      }
    }

    if (bestCut) {
      const joinPt = prev.coords[bestCut.prevIdx]
      prev.coords = prev.coords.slice(0, bestCut.prevIdx + 1)
      next.coords = [joinPt, ...next.coords.slice(bestCut.nextIdx + 1)]
      prev.to_lat = joinPt[0]
      prev.to_lng = joinPt[1]
      next.from_lat = joinPt[0]
      next.from_lng = joinPt[1]
      prev.meters = Math.max(1, pathMeters(prev.coords))
      next.meters = Math.max(1, pathMeters(next.coords))
    } else {
      // Snap tiny lane/sidewalk gaps (<= 120 m) so consecutive polylines form one unbroken path
      const prevEnd = prev.coords[prev.coords.length - 1]
      const nextStart = next.coords[0]
      const gap = metersBetween(prevEnd[0], prevEnd[1], nextStart[0], nextStart[1])
      if (gap > 2 && gap <= 120) {
        next.coords = [prevEnd, ...next.coords]
        next.from_lat = prevEnd[0]
        next.from_lng = prevEnd[1]
      }
    }
  }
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
    instructions: `Walk in through the gate to the campus, about ${formatDistance(walkMeters)}`,
    trimEndM: 0,
  }
}

const inFlightRoutes = new WeakSet()

function routeFingerprint(route) {
  if (!route) return ''
  const legKey = (route.legs || [])
    .map((l) => `${l.mode}:${l.from_lat.toFixed(4)},${l.from_lng.toFixed(4)}->${l.to_lat.toFixed(4)},${l.to_lng.toFixed(4)}`)
    .join('|')
  return `${route.id}::${legKey}`
}

function mergePreservingDetailed(prevRoutes, nextRoutes) {
  const prevByKey = new Map(prevRoutes.map((r) => [r.baseFingerprint || routeFingerprint(r), r]))
  return nextRoutes.map((next) => {
    const key = routeFingerprint(next)
    next.baseFingerprint = key
    const existing = prevByKey.get(key)
    if (existing && (inFlightRoutes.has(existing) || existing.legs.every((l) => l.detailed))) {
      return existing
    }
    return next
  })
}

async function loadGeometry(route) {
  if (!route || inFlightRoutes.has(route)) return
  const pending = route.legs.filter((l) => !l.detailed)
  if (!pending.length) return
  inFlightRoutes.add(route)
  try {
    let rings = null
    if (pending.some((l) => l.trimEndM)) {
      rings = await Promise.race([campusPromise, new Promise((resolve) => setTimeout(() => resolve(null), 4000))])
    }
    const allowHighwaySplit = route.source !== 'verified'
    const extras = await Promise.all(
      pending.map(async (leg) => {
        const geo = await fetchGeometry(leg)
        leg.detailed = true
        if (!geo) return null

        // Guard campus gate walk-ins against OSRM perimeter-fence detours (e.g. walking 1 km around a walled campus)
        const straightM = metersBetween(leg.from_lat, leg.from_lng, leg.to_lat, leg.to_lng)
        if (leg.mode === 'walk' && leg.campusWalk && geo.meters > Math.max(650, straightM * 2.2)) {
          const estWalkM = Math.max(120, Math.round(straightM * 1.15))
          leg.meters = estWalkM
          leg.minutes = Math.max(2, Math.round((estWalkM / 1000 / SPEED_KMH.walk) * 60))
          leg.coords = [
            [leg.from_lat, leg.from_lng],
            [leg.to_lat, leg.to_lng],
          ]
          leg.customInstructions = `Walk from ${leg.from_name} into ${leg.to_name} (about ${formatDistance(estWalkM)})`
          leg.instructions = leg.customInstructions
          return null
        }

        leg.coords = geo.coords
        leg.meters = geo.meters
        const added = []

        const canSplitLeg = allowHighwaySplit || Boolean(leg.autoAccess)
        // If a non-campus side-street walk leg turns out > 450 m on actual streets, upgrade it to tricycle
        if (canSplitLeg && leg.mode === 'walk' && !leg.campusWalk && !leg.railTransfer && !leg.fixedMinutes && leg.meters > 450) {
          leg.mode = 'tricycle'
          leg.customInstructions = `Take a tricycle from ${leg.from_name} to ${leg.to_name} (about ${formatDistance(leg.meters)})`
        }

        const splitHwy = canSplitLeg ? await splitOrUpgradeHighwayLeg(leg, geo.steps) : null
        const tailLeg = splitHwy || leg
        if (splitHwy) added.push(splitHwy)

        let walk = null
        if (tailLeg.trimEndM) {
          walk = rings ? splitAtCampus(tailLeg, rings) : null
          if (!walk) trimLegEnd(tailLeg)
        }
        if (walk) added.push(walk)

        if (!leg.fixedMinutes && !splitHwy) {
          leg.minutes = leg.mode === 'walk' ? Math.max(1, Math.round(geo.seconds / 60)) : estimateMinutes(leg.mode, leg.meters)
        }
        if (leg.customInstructions && !splitHwy) {
          leg.customInstructions = leg.customInstructions.replace(/about\s+[0-9.]+\s*(?:m|km)/i, `about ${formatDistance(leg.meters)}`)
        }
        leg.instructions = leg.customInstructions || describeLeg(leg)
        if (splitHwy) {
          splitHwy.minutes = estimateMinutes(splitHwy.mode, splitHwy.meters)
          splitHwy.instructions = splitHwy.customInstructions || describeLeg(splitHwy)
        }
        return added.length ? { leg, added } : null
      }),
    )
    for (const item of extras) {
      if (!item) continue
      const at = route.legs.indexOf(item.leg)
      if (at >= 0) route.legs.splice(at + 1, 0, ...item.added)
    }
    stitchLegPolylines(route.legs)
    finishRoute(route)
  } finally {
    inFlightRoutes.delete(route)
  }
}

const startPoint = computed(() => {
  if (startMode.value === 'current') return currentPos.value
  return customStart.value
})

const allRoutes = computed(() => [...verifiedRoutes.value, ...suggestedRoutes.value])

const selectedRoute = computed(() => allRoutes.value.find((r) => r.id === selectedRouteId.value) || null)

async function loadVerified(schoolId) {
  const reqId = ++verifiedLoadId
  if (!schoolId) {
    verifiedRaw.value = []
    isLoadingVerified.value = false
    return
  }
  isLoadingVerified.value = true
  try {
    const { data } = await apiRequest(`/universities/${schoolId}/routes`)
    if (reqId !== verifiedLoadId) return
    verifiedRaw.value = data || []
  } catch (error) {
    if (reqId !== verifiedLoadId) return
    console.error('Failed to load verified routes:', error)
    verifiedRaw.value = []
  } finally {
    if (reqId === verifiedLoadId) {
      isLoadingVerified.value = false
    }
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
    suggestedRoutes.value = mergePreservingDetailed([], buildSuggestions(start, dest, { entry: null, nearest: null, destRoad: null }))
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

  try {
    const driveOut = {}
    const rawEntry = await fetchEntryToMainRoad(startPt, destPt, driveOut)
    roadInfo.drive = driveOut.drive || null
    if (roadInfo.drive && roadInfo.drive.meters <= SHORT_DRIVE_M) {
      roadInfo.frontRoad = await fetchFrontRoad(dest, startPt).catch(() => null)
    }
    const entry = snapToTransferPoint(rawEntry)
    if (entry?.exit) {
      const exitPlace = await Promise.race([nearestPlaceName(entry.exit.lat, entry.exit.lng), new Promise((resolve) => setTimeout(resolve, 3500))]).catch(() => null)
      if (exitPlace) entry.exit.place = exitPlace
    }
    if (entry && entry.away > 0 && !entry.snapped && !entry.place) {
      const place = await Promise.race([nearestPlaceName(entry.lat, entry.lng), new Promise((resolve) => setTimeout(resolve, 3500))]).catch(() => null)
      if (place) entry.place = place
    }
    if (entry?.transfers?.length) {
      await Promise.all(
        entry.transfers.map(async (t) => {
          const place = await Promise.race([nearestPlaceName(t.lat, t.lng), new Promise((resolve) => setTimeout(resolve, 3500))]).catch(() => null)
          if (place) t.place = place
        }),
      )
    }
    roadInfo.entry = entry
  } catch (error) {
    console.error('Route lookup failed:', error)
  }
  if (requestId !== computeId) return

  if (verifiedRaw.value.length) {
    verifiedRoutes.value = mergePreservingDetailed(verifiedRoutes.value, decorateVerified(verifiedRaw.value, start, dest, roadInfo))
  }
  suggestedRoutes.value = mergePreservingDetailed(suggestedRoutes.value, buildSuggestions(start, dest, roadInfo))
  isLoadingRoutes.value = false
  pickDefaultRoute()

  try {
    // Main roads around the school AND around the student: the road nearest to the student
    // must come from roads near the student, not from the ones around the school.
    const [roads, startRoads] = await Promise.all([
      fetchMainRoads(dest, ROAD_RADIUS_M, ROAD_LIMIT),
      fetchMainRoads(start, ROAD_RADIUS_M, ROAD_LIMIT).catch(() => []),
    ])
    if (requestId !== computeId) return
    // Prefer the point on the actual driving route; fall back to the closest main road.
    roadInfo.destRoad = roadInfo.entry?.dropOff ? { ...roadInfo.entry.dropOff } : closestOnRoads(roads, dest)
    if (roadInfo.destRoad && roadInfo.destRoad.away > GATE_DROP_M) await describeDropOff(roadInfo.destRoad, dest)
    roadInfo.nearest = closestOnRoads(startRoads, start)
    if (roadInfo.nearest && roadInfo.nearest.away > ON_ROAD_M) {
      const place = await Promise.race([nearestPlaceName(roadInfo.nearest.lat, roadInfo.nearest.lng), new Promise((resolve) => setTimeout(resolve, 3500))]).catch(() => null)
      if (place) roadInfo.nearest.place = place
    }
  } catch (error) {
    console.error('Road lookup failed:', error)
    return
  }
  if (requestId !== computeId) return

  suggestedRoutes.value = mergePreservingDetailed(suggestedRoutes.value, buildSuggestions(start, dest, roadInfo))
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
    if (activeSchoolId != null && Number(activeSchoolId) === Number(schoolId) && hasCoords(startPoint.value)) {
      await computeRoutes()
    }
    return true
  } catch (error) {
    manageError.value = error.message
    return false
  }
}

async function updateRoute(schoolId, routeId, payload) {
  manageError.value = ''
  try {
    await apiRequest(`/school-routes/${routeId}`, { method: 'PUT', body: JSON.stringify(payload) })
    await loadVerified(schoolId)
    if (activeSchoolId != null && Number(activeSchoolId) === Number(schoolId) && hasCoords(startPoint.value)) {
      await computeRoutes()
    }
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
    if (activeSchoolId != null && Number(activeSchoolId) === Number(schoolId) && hasCoords(startPoint.value)) {
      await computeRoutes()
    }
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
    isLoadingVerified,
    routesError,
    manageError,
    canManageRoutes,
    openForSchool,
    closePanel,
    loadVerified,
    useCurrentLocation,
    searchStart,
    chooseStartPlace,
    pinStart,
    selectRoute,
    createRoute,
    updateRoute,
    removeRoute,
    startTracking,
    stopTracking,
  }
}
