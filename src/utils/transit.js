import { metersBetween } from './geo'

// ---------------------------------------------------------------------------
// Shared travel-time model
// ---------------------------------------------------------------------------

// Road distance is longer than the straight line between two points.
export const DETOUR = 1.35
// Rails are straighter than roads.
export const RAIL_DETOUR = 1.15

export const SPEED_KMH = { walk: 4.5, tricycle: 15, jeepney: 17, bus: 20, train: 32, other: 17 }
export const WAIT_MIN = { walk: 0, tricycle: 3, jeepney: 8, bus: 10, train: 6, other: 8 }

// Buses covering a long leg run on highways, so they average faster than city buses.
const BUS_LONG_LEG_M = 10000
const BUS_LONG_SPEED_KMH = 30

export function estimateMinutes(mode, meters) {
  let speed = SPEED_KMH[mode] || SPEED_KMH.other
  if (mode === 'bus' && meters >= BUS_LONG_LEG_M) speed = BUS_LONG_SPEED_KMH
  const wait = WAIT_MIN[mode] ?? WAIT_MIN.other
  return Math.max(1, Math.ceil(wait + (meters / 1000 / speed) * 60))
}

// ---------------------------------------------------------------------------
// Long-distance settings
// ---------------------------------------------------------------------------

// A school counts as "long distance" when the estimated road distance from the
// student's starting point reaches this many meters. From there on we stop
// suggesting tricycle / jeepney-only trips and plan bus and train trips instead.
export const LONG_DISTANCE_M = 15000

// How far from the student we accept a boarding station (a bus, jeepney or tricycle
// takes them there), and how far from the school we accept the last station.
export const STATION_NEAR_START_M = 30000
export const STATION_NEAR_DEST_M = 45000

// Bus terminals within this distance of the start can be used as boarding point.
export const BUS_TERMINAL_RADIUS_M = 6000

// Two stations of different lines closer than this count as an interchange
// (you can walk from one to the other).
export const TRANSFER_MAX_M = 600

// Most train rides in one trip (3 rides = 2 transfers).
const MAX_RIDES = 3

// When comparing options, road legs (walk, tricycle, jeepney, bus) count 1.5x their
// estimated time: traffic and waiting make them less reliable than a train. This
// keeps students on the train until the stop closest to the school, and leaves only
// a short last stretch for a tricycle or jeepney.
const GROUND_WEIGHT = 1.5

const MIN_TRAIN_RIDE_M = 2000
const MIN_TRAIN_SAVING_M = 3000

/**
 * Pick the vehicle for a short connecting leg (access or egress) by distance.
 * `meters` is the estimated road distance.
 */
export function connectorMode(meters) {
  if (meters <= 700) return 'walk'
  if (meters <= 3000) return 'tricycle'
  if (meters <= 12000) return 'jeepney'
  return 'bus'
}

// Minutes for a connecting leg given the STRAIGHT-LINE distance.
function groundMinutes(straightMeters) {
  const road = straightMeters * DETOUR
  return estimateMinutes(connectorMode(road), road)
}

// ---------------------------------------------------------------------------
// Reading stations from OpenStreetMap
// ---------------------------------------------------------------------------

const LINE_PATTERNS = [
  // "LRT-1", "LRT 2", "MRT-3", "LRT Line 1"
  [/\b(lrt|mrt)[\s-]*(?:line[\s-]*)?([123])\b/i, (m) => `${m[1].toUpperCase()}-${m[2]}`],
  // "Light Rail Transit Line 1", "Metro Rail Transit Line 3"
  [
    /\b(light|metro)\s+rail\s+transit(?:\s+system)?[\s,-]*(?:line[\s-]*)?([123])\b/i,
    (m) => `${m[1].toLowerCase() === 'light' ? 'LRT' : 'MRT'}-${m[2]}`,
  ],
  // PNR is left out on purpose: the Metro Manila - Laguna commuter line (Tutuban to Calamba)
  // has been suspended since March 2024 for the North-South Commuter Railway works, so
  // suggesting it would send students to a train that does not run.
]

/**
 * Work out which rail line an OpenStreetMap element belongs to.
 * Returns e.g. "LRT-1", "MRT-3", or null when it cannot be told.
 */
export function railLineOf(tags = {}) {
  const text = [tags.line, tags.network, tags.ref, tags['name:en'], tags.name, tags.operator]
    .filter(Boolean)
    .join(' | ')
  for (const [pattern, format] of LINE_PATTERNS) {
    const match = text.match(pattern)
    if (match) return format(match)
  }
  return null
}

/**
 * Turn an Overpass element into a station, or null if it is not a usable one.
 */
export function classifyStation(el) {
  const tags = el.tags || {}
  const lat = el.lat ?? el.center?.lat
  const lng = el.lon ?? el.center?.lon
  if (lat == null || lng == null) return null
  const name = (tags['name:en'] || tags.name || '').trim()
  if (!name) return null
  const line = railLineOf(tags)
  if (!line) return null
  return { id: `${el.type}${el.id}`, name, line, kind: 'train', lat, lng }
}

/**
 * Collapse duplicate stations (OpenStreetMap often has a node and an area).
 */
export function dedupeStations(stations) {
  const seen = new Set()
  const list = []
  for (const s of stations) {
    const key = `${s.line}|${s.name.toLowerCase()}`
    if (seen.has(key)) continue
    seen.add(key)
    list.push(s)
  }
  return list
}

/**
 * Name shown to students, e.g. "Baclaran (LRT-1)".
 */
export function stationLabel(station) {
  const hasLine = station.name.toLowerCase().includes(station.line.toLowerCase())
  return hasLine ? station.name : `${station.name} (${station.line})`
}

// ---------------------------------------------------------------------------
// Train trip planner (several lines, with transfers)
// ---------------------------------------------------------------------------

/**
 * Find the fastest way to cross the rail network.
 *
 * It models the rail lines as a small graph and runs a shortest-time search:
 *   - you reach a first station by walking / tricycle / jeepney from the start
 *   - on a line you can ride between any two of its stations
 *   - at an interchange you can walk to a station of another line (<= TRANSFER_MAX_M)
 *   - from the last station you reach the school by walking / tricycle / jeepney / bus
 *
 * Returns null when no sensible train trip exists, otherwise:
 *   { access: { station, meters }, steps: [ride | transfer, ...],
 *     egress: { station, meters }, minutes, lines }
 * where a ride is { type: 'ride', line, from, to, meters }
 * and a transfer is { type: 'transfer', from, to, meters }.
 */
export function planRailTrip(stations, startPt, destPt) {
  const n = stations.length
  if (!n) return null

  const direct = metersBetween(startPt.lat, startPt.lng, destPt.lat, destPt.lng)
  const accessM = stations.map((s) => metersBetween(startPt.lat, startPt.lng, s.lat, s.lng))
  const egressM = stations.map((s) => metersBetween(s.lat, s.lng, destPt.lat, destPt.lng))

  // Stations of the same line can be ridden between; stations of different lines
  // that are close together are interchanges.
  const rides = stations.map(() => [])
  const transfers = stations.map(() => [])
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      if (i === j) continue
      const d = metersBetween(stations[i].lat, stations[i].lng, stations[j].lat, stations[j].lng)
      if (stations[i].line === stations[j].line) rides[i].push({ to: j, meters: d })
      else if (d <= TRANSFER_MAX_M) transfers[i].push({ to: j, meters: d })
    }
  }

  // State = (station, rides taken so far, phase). Phase 0 = ready to board,
  // phase 1 = just got off a train (may transfer or leave the network).
  const layers = (MAX_RIDES + 1) * 2
  const total = layers * n
  const id = (station, ridesTaken, phase) => (ridesTaken * 2 + phase) * n + station
  const cost = Array.from({ length: total }, () => Infinity)
  const from = Array.from({ length: total }, () => null)
  const done = Array.from({ length: total }, () => false)

  for (let i = 0; i < n; i++) {
    if (accessM[i] <= STATION_NEAR_START_M)
      cost[id(i, 0, 0)] = groundMinutes(accessM[i]) * GROUND_WEIGHT
  }

  for (;;) {
    let best = -1
    for (let s = 0; s < total; s++) {
      if (!done[s] && cost[s] < Infinity && (best < 0 || cost[s] < cost[best])) best = s
    }
    if (best < 0) break
    done[best] = true

    const station = best % n
    const layer = Math.floor(best / n)
    const ridesTaken = Math.floor(layer / 2)
    const phase = layer % 2

    if (phase === 0 && ridesTaken < MAX_RIDES) {
      for (const edge of rides[station]) {
        const next = id(edge.to, ridesTaken + 1, 1)
        const c = cost[best] + estimateMinutes('train', edge.meters * RAIL_DETOUR)
        if (c < cost[next]) {
          cost[next] = c
          from[next] = { prev: best, type: 'ride', meters: edge.meters }
        }
      }
    } else if (phase === 1) {
      for (const edge of transfers[station]) {
        const next = id(edge.to, ridesTaken, 0)
        const c = cost[best] + estimateMinutes('walk', edge.meters * DETOUR)
        if (c < cost[next]) {
          cost[next] = c
          from[next] = { prev: best, type: 'transfer', meters: edge.meters }
        }
      }
    }
  }

  // Candidate endings: any station we reached by train that is close enough to the school.
  const endings = []
  for (let r = 1; r <= MAX_RIDES; r++) {
    for (let i = 0; i < n; i++) {
      const s = id(i, r, 1)
      if (cost[s] === Infinity) continue
      if (egressM[i] > STATION_NEAR_DEST_M || egressM[i] > direct - MIN_TRAIN_SAVING_M) continue
      endings.push({
        state: s,
        station: i,
        score: cost[s] + groundMinutes(egressM[i]) * GROUND_WEIGHT,
      })
    }
  }
  endings.sort((a, b) => a.score - b.score)

  for (const ending of endings.slice(0, 8)) {
    const path = []
    let state = ending.state
    while (from[state]) {
      path.push({ ...from[state], station: state % n })
      state = from[state].prev
    }
    path.reverse()
    const first = state % n

    let previous = first
    const steps = path.map((p) => {
      const step = {
        type: p.type,
        from: stations[previous],
        to: stations[p.station],
        meters: p.meters,
      }
      if (p.type === 'ride') step.line = stations[previous].line
      previous = p.station
      return step
    })

    const rideMeters = steps.filter((s) => s.type === 'ride').reduce((sum, s) => sum + s.meters, 0)
    if (rideMeters < MIN_TRAIN_RIDE_M) continue

    const lines = []
    for (const s of steps)
      if (s.type === 'ride' && lines[lines.length - 1] !== s.line) lines.push(s.line)

    // Real estimated minutes (without the road-leg weighting used for comparing options).
    const minutes =
      groundMinutes(accessM[first]) +
      steps.reduce(
        (sum, s) =>
          sum +
          (s.type === 'ride'
            ? estimateMinutes('train', s.meters * RAIL_DETOUR)
            : estimateMinutes('walk', s.meters * DETOUR)),
        0,
      ) +
      groundMinutes(egressM[ending.station])

    return {
      access: { station: stations[first], meters: accessM[first] },
      steps,
      egress: { station: stations[ending.station], meters: egressM[ending.station] },
      minutes: Math.round(minutes),
      lines,
    }
  }
  return null
}

/**
 * Nearest bus terminal to a point, or null.
 */
export function nearestBusTerminal(terminals, point, maxMeters = BUS_TERMINAL_RADIUS_M) {
  let best = null
  for (const t of terminals) {
    if (t.kind !== 'terminal') continue
    const d = metersBetween(point.lat, point.lng, t.lat, t.lng)
    if (d <= maxMeters && (!best || d < best.d)) best = { terminal: t, d }
  }
  return best ? best.terminal : null
}
