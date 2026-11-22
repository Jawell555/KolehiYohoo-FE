import { computed, ref } from 'vue'
import { TRANSFER_POINTS } from '../data/transferPoints'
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
  LONG_DISTANCE_M,
  STATION_NEAR_DEST_M,
  STATION_NEAR_START_M,
  classifyStation,
  connectorMode,
  dedupeStations,
  nearestBusTerminal,
  pickRailPair,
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
const SPEED_KMH = { walk: 4.5, tricycle: 15, jeepney: 17, bus: 20, train: 32, other: 17 }
const WAIT_MIN = { walk: 0, tricycle: 3, jeepney: 8, bus: 10, train: 6, other: 8 }
// Buses covering a long leg run on highways, so they average faster than city buses.
const BUS_LONG_LEG_M = 10000
const BUS_LONG_SPEED_KMH = 30
// Rails are straighter than roads.
const RAIL_DETOUR = 1.15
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
const RECOMPUTE_MOVE_M = 200
const RECOMPUTE_MIN_MS = 20000

const startMode = ref('current')
const currentPos = ref(null)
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

function estimateMinutes(mode, meters) {
  let speed = SPEED_KMH[mode] || SPEED_KMH.other
  if (mode === 'bus' && meters >= BUS_LONG_LEG_M) speed = BUS_LONG_SPEED_KMH
  const wait = WAIT_MIN[mode] ?? WAIT_MIN.other
  return Math.max(1, Math.ceil(wait + (meters / 1000 / speed) * 60))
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
  if (leg.mode === 'train') return `Ride the ${leg.line || 'train'} from ${leg.from_name} to ${leg.to_name} (about ${dist})`
  if (leg.mode === 'bus') return `Ride a bus or UV from ${leg.from_name} to ${leg.to_name} (about ${dist})`
  if (leg.mode === 'jeepney') return `Ride a jeepney from ${leg.from_name} toward ${leg.to_name} (about ${dist})`
  return `Travel from ${leg.from_name} to ${leg.to_name} (about ${dist})`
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

async function fetchRailStations(center, radius) {
  const key = `${center.lat.toFixed(2)},${center.lng.toFixed(2)},${radius}`
  if (!stationCache.has(key)) {
    const around = `(around:${radius},${center.lat},${center.lng})`
    const query = `[out:json][timeout:25];(nwr["railway"~"^(station|halt)$"]["station"~"^(subway|light_rail|train)$"]${around};nwr["railway"~"^(station|halt)$"]["network"~"LRT|MRT|PNR",i]${around};nwr["railway"~"^(station|halt)$"]["name"~"LRT|MRT|PNR",i]${around};);out center tags 150;`
    const promise = overpassPost(query).then((data) =>
      dedupeStations((data.elements || []).map(classifyStation).filter(Boolean)),
    )
    stationCache.set(key, promise)
    promise.catch(() => stationCache.delete(key))
  }
  const all = await stationCache.get(key)
  return all.filter((s) => metersBetween(center.lat, center.lng, s.lat, s.lng) <= radius)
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
    const query = `[out:json][timeout:25];way["highway"~"^(trunk|primary)$"](around:${radius},${center.lat},${center.lng});out geom ${limit};`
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

function frontOfSchool(destPt, destRoad) {
  if (!destRoad) return { point: destPt, trim: TRIM_END_M, walkMeters: 0 }
  return {
    point: { lat: destRoad.lat, lng: destRoad.lng, name: `In front of ${destPt.name}` },
    trim: 0,
    walkMeters: destRoad.away > GATE_DROP_M ? destRoad.away * DETOUR : 0,
  }
}

const DROP_TEXT = 'Ask the driver to drop you off in front of the school. You can walk in from there if you want to explore the campus.'

function buildRoadRoute(startPt, destPt, boardRoad, destRoad, id, note) {
  if (!boardRoad) return null
  const direct = metersBetween(startPt.lat, startPt.lng, destPt.lat, destPt.lng) * DETOUR
  if (direct < ROAD_TRIP_MIN_M) return null

  const onRoad = boardRoad.away <= ON_ROAD_M + Math.min(startPt.accuracy || 0, 120) / 2
  const baseName = boardRoad.name || 'the main road'
  const roadName = boardRoad.place ? `${baseName} (near ${boardRoad.place})` : baseName
  const boardPt = onRoad ? startPt : { lat: boardRoad.lat, lng: boardRoad.lng, name: roadName }
  const exit = boardRoad.exit
  const exitPt = exit
    ? { lat: exit.lat, lng: exit.lng, name: exit.place ? `${exit.name} (near ${exit.place})` : exit.name }
    : null
  const front = frontOfSchool(destPt, destRoad)
  const jeepEnd = exitPt || front.point

  if (metersBetween(boardPt.lat, boardPt.lng, jeepEnd.lat, jeepEnd.lng) < (exitPt ? MIN_JEEPNEY_LEG_M : 80)) return null

  const legs = []
  if (!onRoad) {
    const access = boardRoad.away * DETOUR
    const walkable = access <= ACCESS_WALK_MAX_M
    legs.push(
      makeLeg(walkable ? 'walk' : 'tricycle', startPt, boardPt, {
        instructions: walkable
          ? `Walk to ${roadName}, about ${formatDistance(access)}`
          : `Take a tricycle from ${startPt.name} to ${roadName}, about ${formatDistance(access)}`,
      }),
    )
  }
  const lead = onRoad ? 'You are already on the main road, so you' : 'Then, you'
  if (exitPt) {
    legs.push(
      makeLeg('jeepney', boardPt, exitPt, {
        instructions: `${lead} may ride a jeepney from here along ${exit.name}. Get off where the route to ${destPt.name} turns away from the main road.`,
      }),
    )
    const last = metersBetween(exitPt.lat, exitPt.lng, destPt.lat, destPt.lng) * DETOUR
    legs.push(
      makeLeg(last <= LAST_LEG_WALK_M ? 'walk' : 'tricycle', exitPt, destPt, {
        instructions: `Then, ${last <= LAST_LEG_WALK_M ? 'walk' : 'take a tricycle'} from there to the front of ${destPt.name}. You can walk in from there if you want to explore the campus.`,
        trimEndM: TRIM_END_M,
      }),
    )
  } else {
    legs.push(
      makeLeg('jeepney', boardPt, front.point, {
        instructions: `${lead} may ride a jeepney from here toward ${destPt.name}. ${DROP_TEXT}`,
        trimEndM: front.trim,
      }),
    )
    if (front.walkMeters) legs.push(accessLeg(front.point, destPt))
  }

  let title
  if (exitPt) {
    title = onRoad
      ? `Jeepney on ${baseName}, then tricycle to ${destPt.name}`
      : `Tricycle to ${roadName}, jeepney, then tricycle to ${destPt.name}`
  } else {
    title = onRoad
      ? `Jeepney along ${roadName} to ${destPt.name}`
      : `Tricycle to ${roadName}, then jeepney to ${destPt.name}`
  }

  return finishRoute({ id, source: 'osm', title, note, legs })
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
    note: 'Main road data could not be loaded, so the transfer point on the map is only an estimate. Ask locals where jeepneys toward the school pass.',
    legs: [
      makeLeg('tricycle', startPt, boardPt, {
        instructions: `Take a tricycle from ${startPt.name} to the nearest main road where jeepneys pass.`,
      }),
      makeLeg('jeepney', boardPt, destPt, {
        instructions: `Then, you may ride a jeepney from here toward ${destPt.name}. ${DROP_TEXT}`,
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

const MAIN_TYPES = new Set(['trunk', 'primary', 'trunk_link', 'primary_link'])
const MAX_ROAD_LOOKUPS = 9
const MIN_JEEPNEY_LEG_M = 150
const LAST_LEG_WALK_M = 300
const MIN_LOOKUP_STEP_M = 40

function stepMidpoint(step) {
  const coords = step.geometry?.coordinates
  if (coords && coords.length) {
    const [lng, lat] = coords[Math.floor(coords.length / 2)]
    return { lat, lng }
  }
  const [lng, lat] = step.maneuver.location
  return { lat, lng }
}

async function fetchEntryToMainRoad(startPt, destPt) {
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
  const tolerance = ON_ROAD_M + Math.min(startPt.accuracy || 0, 120) / 2
  let travelled = 0
  let lookups = 0
  const checked = new Set()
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
        exit = { lat: exLat, lng: exLng, name: roadLabel }
        break
      }
      return {
        lat,
        lng,
        name: step.name || step.ref || 'the main road',
        away: onRoad ? 0 : metersBetween(startPt.lat, startPt.lng, lat, lng),
        exit,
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
  const [terminalsResult, nearStart, nearDest] = await Promise.allSettled([
    fetchTerminals(startPt, BUS_TERMINAL_RADIUS_M),
    fetchRailStations(startPt, STATION_NEAR_START_M),
    fetchRailStations(destPt, STATION_NEAR_DEST_M),
  ])
  const busTerminal = terminalsResult.status === 'fulfilled' ? nearestBusTerminal(terminalsResult.value, startPt) : null
  const rail =
    nearStart.status === 'fulfilled' && nearDest.status === 'fulfilled'
      ? pickRailPair(nearStart.value, nearDest.value, startPt, destPt)
      : null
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
      instructions: `Ride a provincial or city bus (or a UV Express van) from ${boardPt.name} along the highway toward ${destPt.name}. Ask the conductor to drop you off in front of the school.`,
      trimEndM: front.trim,
    }),
  )
  if (front.walkMeters) legs.push(accessLeg(front.point, destPt))

  return finishRoute({
    id: 'osm-long-bus',
    source: 'osm',
    title: boardName ? `Bus from ${boardName} to ${destPt.name}` : `Bus along the highway to ${destPt.name}`,
    note: terminal
      ? 'Boards at the nearest bus terminal found on the map. Bus and UV Express trip times depend on traffic, so ask the terminal staff or conductor where to get off and confirm the fare.'
      : 'Flag down or board a bus on the main road. Bus and UV Express trip times depend on traffic, so ask the conductor where to get off and confirm the fare.',
    legs,
  })
}

function buildLongTrainRoute(startPt, destPt, pair) {
  if (!pair) return null
  const from = { lat: pair.from.lat, lng: pair.from.lng, name: stationLabel(pair.from) }
  const to = { lat: pair.to.lat, lng: pair.to.lng, name: stationLabel(pair.to) }
  const legs = []

  if (pair.accessM > 150) legs.push(accessLeg(startPt, from))
  legs.push(
    makeLeg('train', from, to, {
      line: pair.line,
      detour: RAIL_DETOUR,
      instructions: `Ride the ${pair.line} from ${from.name} to ${to.name}.`,
    }),
  )
  if (pair.egressM > 150) {
    const last = accessLeg(to, destPt)
    if (last.mode !== 'walk') last.trimEndM = TRIM_END_M
    legs.push(last)
  }

  return finishRoute({
    id: 'osm-long-train',
    source: 'osm',
    title: `${pair.line} from ${pair.from.name} to ${pair.to.name}, then on to ${destPt.name}`,
    note: 'Train times use average line speeds and the rail section is drawn as a straight line between stations. Check operating hours and the fare with the operator, and ask locals how to get from the last station to the school.',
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

function buildSuggestions(start, dest, roadInfo) {
  const startPt = { lat: start.lat, lng: start.lng, name: start.label || 'Your starting point', accuracy: start.accuracy || 0 }
  const destPt = { lat: dest.lat, lng: dest.lng, name: dest.name }
  const routes = []
  const entryRoute = buildRoadRoute(
    startPt,
    destPt,
    roadInfo.entry,
    roadInfo.destRoad,
    'osm-road-entry',
    'Tricycles cover the side streets and jeepneys run on the main roads. The point where the tricycle stops is the first main road on the way to the school. Ask locals which jeepney line passes there and confirm the fare.',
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
      'Uses the closest main road to you, which is the shortest tricycle ride. Ask locals which jeepney line passes there and confirm the fare.',
    )
    if (nearestRoute) routes.push(nearestRoute)
  }
  if (!routes.length) routes.push(generalRoute(startPt, destPt))
  if (isLongDistance(startPt, destPt)) {
    const longRoutes = buildLongDistanceRoutes(startPt, destPt, roadInfo)
    if (longRoutes.length) return [...longRoutes, ...routes].slice(0, 3)
  }
  return routes.slice(0, 2)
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

async function fetchGeometry(leg) {
  const profile = leg.mode === 'walk' ? 'foot' : 'car'
  const names = profile === 'foot' ? ['foot', 'driving'] : ['driving']
  for (const name of names) {
    try {
      const url = `${ROUTING_BASE[profile]}/${name}/${leg.from_lng},${leg.from_lat};${leg.to_lng},${leg.to_lat}?overview=full&geometries=geojson`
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

  const roadInfo = { entry: null, nearest: null, destRoad: null, busTerminal: null, rail: null }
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
    const entry = snapToTransferPoint(await fetchEntryToMainRoad(startPt, destPt))
    if (entry?.exit) {
      const exitPlace = await Promise.race([nearestPlaceName(entry.exit.lat, entry.exit.lng), new Promise((resolve) => setTimeout(resolve, 3500))]).catch(() => null)
      if (exitPlace) entry.exit.place = exitPlace
    }
    if (entry && entry.away > 0 && !entry.snapped && !entry.place) {
      const place = await Promise.race([nearestPlaceName(entry.lat, entry.lng), new Promise((resolve) => setTimeout(resolve, 3500))]).catch(() => null)
      if (place) entry.place = place
    }
    roadInfo.entry = entry
  } catch (error) {
    console.error('Route lookup failed:', error)
  }
  if (requestId !== computeId) return

  suggestedRoutes.value = buildSuggestions(start, dest, roadInfo)
  isLoadingRoutes.value = false
  pickDefaultRoute()

  try {
    const roads = await fetchMainRoads(dest, ROAD_RADIUS_M, ROAD_LIMIT)
    if (requestId !== computeId) return
    roadInfo.destRoad = closestOnRoads(roads, dest)
    roadInfo.nearest = closestOnRoads(roads, start)
    if (roadInfo.nearest && roadInfo.nearest.away > ON_ROAD_M) {
      const place = await Promise.race([nearestPlaceName(roadInfo.nearest.lat, roadInfo.nearest.lng), new Promise((resolve) => setTimeout(resolve, 3500))]).catch(() => null)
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

function startTracking() {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    trackingStatus.value = 'unavailable'
    return
  }
  if (watchId !== null) return
  trackingStatus.value = currentPos.value ? 'live' : 'locating'
  watchId = navigator.geolocation.watchPosition(
    (pos) => {
      currentPos.value = {
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        accuracy: pos.coords.accuracy,
        label: 'Your current location',
        updatedAt: Date.now(),
      }
      trackingStatus.value = 'live'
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
    { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 },
  )
}

function stopWatching() {
  if (watchId !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
    navigator.geolocation.clearWatch(watchId)
  }
  watchId = null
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
