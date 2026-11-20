const NOMINATIM_BASE = 'https://nominatim.openstreetmap.org'
const NOMINATIM_COUNTRY = 'ph'
const REGION_VIEWBOX = '120.5,15.0,122.3,13.4'

export async function nominatim(path, params) {
  const qs = new URLSearchParams({ format: 'jsonv2', 'accept-language': 'en', ...params })
  const res = await fetch(`${NOMINATIM_BASE}${path}?${qs}`, { headers: { Accept: 'application/json' } })
  if (!res.ok) throw new Error(`OpenStreetMap request failed (${res.status})`)
  return res.json()
}

export function shortPlaceName(item) {
  const parts = (item.display_name || '').split(',').map((p) => p.trim())
  return parts.slice(0, 4).join(', ') || item.name || 'Selected place'
}

export async function osmSearchPlaces(q) {
  const base = { q, countrycodes: NOMINATIM_COUNTRY, limit: '8', addressdetails: '1' }
  let items = await nominatim('/search', { ...base, viewbox: REGION_VIEWBOX, bounded: '1' })
  if (items.length < 5) {
    await new Promise((resolve) => setTimeout(resolve, 1100))
    const anywhere = await nominatim('/search', base)
    const seen = new Set(items.map((i) => i.place_id))
    items = [...items, ...anywhere.filter((i) => !seen.has(i.place_id))]
  }
  return items.slice(0, 8).map((i) => ({
    id: i.place_id,
    label: shortPlaceName(i),
    lat: parseFloat(i.lat),
    lng: parseFloat(i.lon),
  }))
}

export async function geocodeAddress(q) {
  if (!q?.trim()) return null

  const items = await nominatim('/search', {
    q: q.trim(),
    countrycodes: NOMINATIM_COUNTRY,
    limit: '1',
    addressdetails: '1',
  })

  const match = items[0]
  if (!match) return null

  return {
    label: shortPlaceName(match),
    lat: parseFloat(match.lat),
    lng: parseFloat(match.lon),
  }
}

export async function nearestPlaceName(lat, lng) {
  const rev = await nominatim('/reverse', { lat: String(lat), lon: String(lng), zoom: '18', addressdetails: '1' })
  if (!rev || rev.error || !rev.display_name) return null
  return shortPlaceName(rev)
}

export function formatCoords(lat, lng) {
  return `${lat.toFixed(5)}, ${lng.toFixed(5)}`
}

export async function describeSpot(lat, lng) {
  const coords = formatCoords(lat, lng)
  try {
    const near = await nearestPlaceName(lat, lng)
    return { coords, near, label: near ? `${coords} (near ${near})` : coords }
  } catch {
    return { coords, near: null, label: coords }
  }
}

export function parseCoordinates(text) {
  const t = text.trim()
  const patterns = [
    /@(-?\d{1,2}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)/,
    /!3d(-?\d{1,2}(?:\.\d+)?)!4d(-?\d{1,3}(?:\.\d+)?)/,
    /^\(?\s*(-?\d{1,2}(?:\.\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:\.\d+)?)\s*\)?(?:\s*\(near .*\))?$/,
  ]
  for (const re of patterns) {
    const m = t.match(re)
    if (m) {
      const lat = parseFloat(m[1])
      const lng = parseFloat(m[2])
      if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) return { lat, lng }
    }
  }
  return null
}

export function metersBetween(lat1, lng1, lat2, lng2) {
  const toRad = (d) => (d * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  return 6371008.8 * 2 * Math.asin(Math.min(1, Math.sqrt(a)))
}

const campusCache = new Map()

function polygonRings(geojson) {
  if (!geojson) return []
  if (geojson.type === 'Polygon') return [geojson.coordinates[0].map(([lng, lat]) => [lat, lng])]
  if (geojson.type === 'MultiPolygon') return geojson.coordinates.map((poly) => poly[0].map(([lng, lat]) => [lat, lng]))
  return []
}

export function pointInRings(lat, lng, rings) {
  for (const ring of rings) {
    let inside = false
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [yi, xi] = ring[i]
      const [yj, xj] = ring[j]
      if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside
    }
    if (inside) return true
  }
  return false
}

export function fetchCampusRings(name, lat, lng) {
  const key = `${name}|${lat.toFixed(4)}|${lng.toFixed(4)}`
  if (!campusCache.has(key)) {
    let stored = null
    try {
      const raw = localStorage.getItem(`kyCampus:${key}`)
      if (raw) stored = JSON.parse(raw)
    } catch {
      stored = null
    }
    if (stored && stored.rings) {
      campusCache.set(key, Promise.resolve(stored.rings.length ? stored.rings : null))
    } else {
      const d = 0.03
      const promise = nominatim('/search', {
        q: name,
        countrycodes: NOMINATIM_COUNTRY,
        limit: '6',
        polygon_geojson: '1',
        viewbox: `${lng - d},${lat + d},${lng + d},${lat - d}`,
        bounded: '1',
      })
        .then((items) => {
          const ranked = items
            .map((i) => ({ i, rings: polygonRings(i.geojson), away: metersBetween(lat, lng, parseFloat(i.lat), parseFloat(i.lon)) }))
            .filter((x) => x.rings.length && x.away <= 1500)
            .sort((a, b) => a.away - b.away)
          const rings = ranked[0]?.rings || []
          try {
            localStorage.setItem(`kyCampus:${key}`, JSON.stringify({ rings }))
          } catch {
            return rings.length ? rings : null
          }
          return rings.length ? rings : null
        })
        .catch(() => null)
      campusCache.set(key, promise)
    }
  }
  return campusCache.get(key)
}

let lastNominatimCall = 0

export async function roadClassAt(lat, lng, expectedName) {
  const key = `kyRC:${lat.toFixed(4)},${lng.toFixed(4)}`
  let cached
  try {
    cached = localStorage.getItem(key)
  } catch {
    cached = null
  }
  let record = null
  if (cached !== null) {
    try {
      record = JSON.parse(cached)
    } catch {
      record = null
    }
  }
  if (!record) {
    const wait = lastNominatimCall + 1100 - Date.now()
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait))
    lastNominatimCall = Date.now()
    const rev = await nominatim('/reverse', { lat: String(lat), lon: String(lng), zoom: '17' })
    record = { cls: rev && rev.category === 'highway' ? rev.type : null, name: rev?.name || '' }
    try {
      localStorage.setItem(key, JSON.stringify(record))
    } catch {
      record = { ...record }
    }
  }
  if (expectedName && record.name && record.name.toLowerCase() !== expectedName.toLowerCase()) return null
  return record.cls
}
