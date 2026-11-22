import { metersBetween } from './geo'

// A school counts as "long distance" when the estimated road distance from the
// student's starting point reaches this many meters. Below it, the app keeps
// suggesting the local jeepney / tricycle routes only.
export const LONG_DISTANCE_M = 15000

// How far from the student we look for a train station, and how far from the
// school we look for the station on the same line that is closest to it.
export const STATION_NEAR_START_M = 5000
export const STATION_NEAR_DEST_M = 20000

// Bus terminals within this distance of the start can be used as boarding point.
export const BUS_TERMINAL_RADIUS_M = 6000

const MIN_TRAIN_RIDE_M = 2000
const MIN_TRAIN_SAVING_M = 3000
// Ground travel (walk, tricycle, jeepney) is much slower than the train, so it
// costs more when we rank station pairs.
const GROUND_WEIGHT = 2.5

/**
 * Pick the vehicle for a short connecting leg (access or egress) by distance.
 */
export function connectorMode(meters) {
  if (meters <= 700) return 'walk'
  if (meters <= 3000) return 'tricycle'
  if (meters <= 12000) return 'jeepney'
  return 'bus'
}

const LINE_PATTERNS = [
  // "LRT-1", "LRT 2", "MRT-3", "LRT Line 1"
  [/\b(lrt|mrt)[\s-]*(?:line[\s-]*)?([123])\b/i, (m) => `${m[1].toUpperCase()}-${m[2]}`],
  // "Light Rail Transit Line 1", "Metro Rail Transit Line 3"
  [
    /\b(light|metro)\s+rail\s+transit(?:\s+system)?[\s,-]*(?:line[\s-]*)?([123])\b/i,
    (m) => `${m[1].toLowerCase() === 'light' ? 'LRT' : 'MRT'}-${m[2]}`,
  ],
  // "PNR", "Philippine National Railways"
  [/\bpnr\b|philippine national railway/i, () => 'PNR'],
]

/**
 * Work out which rail line an OpenStreetMap element belongs to.
 * Returns e.g. "LRT-1", "MRT-3", "PNR", or null when it cannot be told.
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

/**
 * Choose the boarding and alighting station for a train trip.
 *
 * - boarding: a station within STATION_NEAR_START_M of the student
 * - alighting: a station on the SAME line, as close to the school as possible
 * - rejected when the train ride is tiny or when it does not really shorten
 *   the ground travel compared with going straight to the school
 *
 * Returns { from, to, line, accessM, rideM, egressM } or null.
 */
export function pickRailPair(nearStart, nearDest, startPt, destPt) {
  const direct = metersBetween(startPt.lat, startPt.lng, destPt.lat, destPt.lng)
  let best = null

  for (const from of nearStart) {
    const accessM = metersBetween(startPt.lat, startPt.lng, from.lat, from.lng)
    if (accessM > STATION_NEAR_START_M) continue

    for (const to of nearDest) {
      if (to.line !== from.line || to.id === from.id) continue
      const rideM = metersBetween(from.lat, from.lng, to.lat, to.lng)
      if (rideM < MIN_TRAIN_RIDE_M) continue
      const egressM = metersBetween(to.lat, to.lng, destPt.lat, destPt.lng)
      if (accessM + egressM > direct - MIN_TRAIN_SAVING_M) continue

      const score = (accessM + egressM) * GROUND_WEIGHT + rideM
      if (!best || score < best.score) {
        best = { from, to, line: from.line, accessM, rideM, egressM, score }
      }
    }
  }

  if (!best) return null
  const { score: _score, ...pair } = best
  return pair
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
