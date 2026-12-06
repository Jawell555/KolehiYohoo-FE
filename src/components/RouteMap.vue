<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { loadLeaflet } from '../utils/leaflet'

const props = defineProps({
  start: { type: Object, default: null },
  live: { type: Boolean, default: false },
  destination: { type: Object, default: null },
  terminals: { type: Array, default: () => [] },
  legs: { type: Array, default: () => [] },
  routeKey: { type: String, default: '' },
  isActive: { type: Boolean, default: true },
  activeLegIndex: { type: Number, default: null },
  focusLegTrigger: { type: Number, default: 0 },
})

const emit = defineEmits(['hover-leg'])

const LANE_OFFSET_PX = 4.2
const OVERLAP_DIST_PX = 10

const MODE_STYLE = {
  walk: { color: '#6b7c93', dashArray: '2 9', weight: 4, label: 'Walk' },
  tricycle: { color: '#e0841d', dashArray: null, weight: 5, label: 'Tricycle' },
  jeepney: { color: '#2563eb', dashArray: null, weight: 5, label: 'Jeepney' },
  bus: { color: '#0f9d8a', dashArray: null, weight: 5, label: 'Bus / UV' },
  train: { color: '#6d28d9', dashArray: '10 6', weight: 5, label: 'LRT / MRT' },
  other: { color: '#7c3aed', dashArray: null, weight: 5, label: 'Transit' },
}

const KIND_STYLE = {
  jeepney: { letter: 'J', cls: 'rm-jeepney' },
  tricycle: { letter: 'T', cls: 'rm-tricycle' },
  terminal: { letter: 'B', cls: 'rm-terminal' },
}

const mapEl = ref(null)
const isLoading = ref(true)
const loadError = ref('')

let leaflet = null
let map = null
let startLayer = null
let staticLayer = null
let routeLayer = null
let renderedLegs = []
let renderedDots = []
let hasFitted = false
let resizeObserver = null

function pinIcon(letter, cls) {
  return leaflet.divIcon({
    className: 'rm-icon',
    html: `<span class="rm-pin ${cls}">${letter}</span>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
  })
}

function drawStart() {
  if (!map || !startLayer) return
  startLayer.clearLayers()
  if (!props.start) return
  const latlng = [props.start.lat, props.start.lng]
  if (props.live && props.start.accuracy) {
    leaflet
      .circle(latlng, {
        radius: Math.min(props.start.accuracy, 500),
        color: '#2563eb',
        weight: 1,
        fillColor: '#2563eb',
        fillOpacity: 0.12,
      })
      .addTo(startLayer)
  }
  const icon = props.live
    ? leaflet.divIcon({ className: 'rm-icon', html: '<span class="rm-live"></span>', iconSize: [22, 22], iconAnchor: [11, 11] })
    : pinIcon('S', 'rm-start')
  leaflet.marker(latlng, { icon, zIndexOffset: 1000, title: props.start.label || 'Starting point' }).addTo(startLayer)
}

function drawStatic() {
  if (!map || !staticLayer) return
  staticLayer.clearLayers()
  if (props.destination) {
    leaflet
      .marker([props.destination.lat, props.destination.lng], {
        icon: pinIcon('D', 'rm-dest'),
        zIndexOffset: 900,
        title: props.destination.name,
      })
      .addTo(staticLayer)
  }
  for (const t of props.terminals) {
    const style = KIND_STYLE[t.kind] || KIND_STYLE.terminal
    leaflet
      .marker([t.lat, t.lng], { icon: pinIcon(style.letter, style.cls), title: t.name })
      .bindTooltip(t.name)
      .addTo(staticLayer)
  }
}

function pointToSegmentDistSq(p, a, b) {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const len2 = dx * dx + dy * dy
  if (len2 === 0) return (p.x - a.x) ** 2 + (p.y - a.y) ** 2
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2))
  const px = a.x + t * dx
  const py = a.y + t * dy
  return (p.x - px) ** 2 + (p.y - py) ** 2
}

function densifyCoords(coords) {
  if (coords.length >= 3) return coords
  const [a, b] = coords
  return [
    a,
    [a[0] + (b[0] - a[0]) * 0.25, a[1] + (b[1] - a[1]) * 0.25],
    [a[0] + (b[0] - a[0]) * 0.75, a[1] + (b[1] - a[1]) * 0.75],
    b,
  ]
}

function screenBbox(pts, pad) {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const p of pts) {
    if (p.x < minX) minX = p.x
    if (p.y < minY) minY = p.y
    if (p.x > maxX) maxX = p.x
    if (p.y > maxY) maxY = p.y
  }
  return { minX: minX - pad, minY: minY - pad, maxX: maxX + pad, maxY: maxY + pad }
}

function bboxOverlaps(a, b) {
  return a.minX <= b.maxX && a.maxX >= b.minX && a.minY <= b.maxY && a.maxY >= b.minY
}

function tangentAt(pts, k) {
  const prev = pts[Math.max(0, k - 1)]
  const next = pts[Math.min(pts.length - 1, k + 1)]
  const dx = next.x - prev.x
  const dy = next.y - prev.y
  const len = Math.hypot(dx, dy)
  return len > 0.001 ? { x: dx / len, y: dy / len } : { x: 1, y: 0 }
}

function computeDisplayLegs(rawLegs) {
  const entries = []
  for (let idx = 0; idx < rawLegs.length; idx++) {
    const leg = rawLegs[idx]
    if (!Array.isArray(leg.coords) || leg.coords.length < 2) continue
    const coords = densifyCoords(leg.coords)
    const pts = coords.map((c) => map.latLngToLayerPoint(c))
    entries.push({ leg, origIndex: idx, coords, pts, bbox: screenBbox(pts, OVERLAP_DIST_PX), displayCoords: leg.coords, hasOverlap: false })
  }
  if (entries.length < 2) return entries

  const threshSq = OVERLAP_DIST_PX * OVERLAP_DIST_PX
  for (let i = 0; i < entries.length; i++) {
    const cur = entries[i]
    const n = cur.pts.length
    const rawOffsets = Array.from({ length: n }, () => 0)
    let overlappedCount = 0

    for (let k = 1; k < n - 1; k++) {
      const p = cur.pts[k]
      const tCur = tangentAt(cur.pts, k)
      let bestDistSq = threshSq
      let bestSign = 0

      for (let j = 0; j < entries.length; j++) {
        if (i === j) continue
        const other = entries[j]
        if (!bboxOverlaps(cur.bbox, other.bbox)) continue
        for (let m = 0; m < other.pts.length - 1; m++) {
          const dSq = pointToSegmentDistSq(p, other.pts[m], other.pts[m + 1])
          if (dSq < bestDistSq) {
            bestDistSq = dSq
            const odx = other.pts[m + 1].x - other.pts[m].x
            const ody = other.pts[m + 1].y - other.pts[m].y
            const olen = Math.hypot(odx, ody) || 1
            const dot = tCur.x * (odx / olen) + tCur.y * (ody / olen)
            // Opposite travel directions naturally split to opposite right-hand lanes; same-direction splits by leg order
            bestSign = dot < 0 ? 1 : i < j ? -1 : 1
          }
        }
      }

      if (bestSign !== 0) {
        rawOffsets[k] = bestSign * LANE_OFFSET_PX
        overlappedCount += 1
      }
    }

    if (overlappedCount > 0) {
      cur.hasOverlap = true
      // Gentle smoothing so lines glide cleanly out to their parallel lane and back into transfer dots
      const smooth = rawOffsets.slice()
      for (let k = 1; k < n - 1; k++) {
        smooth[k] = rawOffsets[k - 1] * 0.2 + rawOffsets[k] * 0.6 + rawOffsets[k + 1] * 0.2
      }
      cur.displayCoords = cur.pts.map((pt, k) => {
        if (k === 0 || k === n - 1 || Math.abs(smooth[k]) < 0.1) return cur.coords[k]
        const t = tangentAt(cur.pts, k)
        const nx = -t.y
        const ny = t.x
        const shifted = map.layerPointToLatLng(leaflet.point(pt.x + nx * smooth[k], pt.y + ny * smooth[k]))
        return [shifted.lat, shifted.lng]
      })
    }
  }
  return entries
}

function updateLegHighlight() {
  const focusIdx = props.activeLegIndex
  const hasFocus = focusIdx !== null && focusIdx !== undefined

  for (const item of renderedLegs) {
    const isFocused = hasFocus && item.origIndex === focusIdx
    const isDimmed = hasFocus && !isFocused
    if (item.casing) {
      item.casing.setStyle({
        weight: item.style.weight + (isFocused ? 5 : item.hasOverlap ? 2.5 : 4),
        opacity: isDimmed ? 0.35 : 0.92,
      })
    }
    item.line.setStyle({
      weight: isFocused ? item.style.weight + 2 : item.style.weight,
      opacity: isDimmed ? 0.28 : 0.96,
    })
  }

  // Raise the focused leg cleanly above every other polyline without recreating layers
  if (hasFocus) {
    for (const item of renderedLegs) {
      if (item.origIndex === focusIdx) {
        if (item.casing) item.casing.bringToFront()
        item.line.bringToFront()
      }
    }
  }

  for (const dot of renderedDots) {
    const isFocused = hasFocus && (dot.origIndex === focusIdx || dot.prevOrigIndex === focusIdx)
    const isDimmed = hasFocus && !isFocused
    dot.marker.setStyle({
      radius: isFocused ? 6.5 : 5.5,
      fillOpacity: isDimmed ? 0.45 : 1,
      opacity: isDimmed ? 0.45 : 1,
    })
    dot.marker.bringToFront()
  }
}

function drawRoute() {
  if (!map || !routeLayer) return
  routeLayer.clearLayers()
  renderedLegs = []
  renderedDots = []
  const entries = computeDisplayLegs(props.legs || [])
  if (!entries.length) return

  // 1. White casing beneath non-walk legs (trimmer on parallel lanes so casings never mask the adjacent color)
  const casings = new Map()
  for (const entry of entries) {
    const { leg, origIndex, displayCoords, hasOverlap } = entry
    if (leg.mode === 'walk') continue
    const style = MODE_STYLE[leg.mode] || MODE_STYLE.other
    const casing = leaflet
      .polyline(displayCoords, {
        color: '#ffffff',
        weight: style.weight + (hasOverlap ? 2.5 : 4),
        opacity: 0.92,
        lineCap: 'round',
        lineJoin: 'round',
        interactive: false,
      })
      .addTo(routeLayer)
    casings.set(origIndex, casing)
  }

  // 2. Colored route segments with hover tooltips & interactive leg highlighting
  for (const entry of entries) {
    const { leg, origIndex, displayCoords, hasOverlap } = entry
    const style = MODE_STYLE[leg.mode] || MODE_STYLE.other
    const tipParts = [style.label]
    if (leg.minutes) tipParts.push(`${leg.minutes} min`)
    if (leg.fare) tipParts.push(leg.fare)
    if (leg.to_name) tipParts.push(`to ${leg.to_name}`)
    const line = leaflet
      .polyline(displayCoords, {
        color: style.color,
        weight: style.weight,
        dashArray: style.dashArray,
        opacity: 0.96,
        lineCap: 'round',
        lineJoin: 'round',
      })
      .bindTooltip(tipParts.join(' · '), { sticky: true })
      .addTo(routeLayer)
    line.on('mouseover', () => emit('hover-leg', origIndex))
    line.on('mouseout', () => emit('hover-leg', null))
    renderedLegs.push({ origIndex, casing: casings.get(origIndex) || null, line, style, hasOverlap })
  }

  // 3. Transfer junction dots between consecutive legs
  for (let i = 1; i < entries.length; i++) {
    const { leg, origIndex } = entries[i]
    const pt = leg.coords[0]
    if (!pt || pt.length < 2) continue
    const style = MODE_STYLE[leg.mode] || MODE_STYLE.other
    const label = leg.from_name ? `Board ${style.label} · ${leg.from_name}` : `Transfer to ${style.label}`
    const marker = leaflet
      .circleMarker(pt, {
        radius: 5.5,
        color: style.color,
        weight: 3,
        fillColor: '#ffffff',
        fillOpacity: 1,
      })
      .bindTooltip(label)
      .addTo(routeLayer)
    renderedDots.push({ prevOrigIndex: entries[i - 1].origIndex, origIndex, marker })
  }

  updateLegHighlight()
}

function fitLeg(index) {
  if (!map || !leaflet || index == null) return
  const leg = (props.legs || [])[index]
  if (!leg || !Array.isArray(leg.coords) || leg.coords.length < 2) return
  map.fitBounds(leaflet.latLngBounds(leg.coords), { padding: [56, 56], maxZoom: 17 })
}

function fit() {
  if (!map || !leaflet) return
  if (!mapEl.value || mapEl.value.clientWidth === 0 || mapEl.value.clientHeight === 0) {
    return
  }
  map.invalidateSize()
  const points = []
  if (props.start?.lat != null && props.start?.lng != null) {
    points.push([props.start.lat, props.start.lng])
  }
  if (props.destination?.lat != null && props.destination?.lng != null) {
    points.push([props.destination.lat, props.destination.lng])
  }
  for (const leg of props.legs || []) {
    if (Array.isArray(leg.coords)) {
      for (const c of leg.coords) points.push(c)
    }
  }
  if (!points.length) return
  map.fitBounds(leaflet.latLngBounds(points), { padding: [36, 36], maxZoom: 17 })
  hasFitted = true
}

function refreshMapLayout() {
  if (!map) return
  map.invalidateSize()
  drawStatic()
  drawRoute()
  drawStart()
  fit()
}

onMounted(async () => {
  try {
    leaflet = await loadLeaflet()
    map = leaflet.map(mapEl.value, { zoomControl: true }).setView([14.3369, 121.0806], 13)
    leaflet
      .tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        subdomains: ['a', 'b', 'c'],
        attribution:
          '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors',
      })
      .addTo(map)
    routeLayer = leaflet.layerGroup().addTo(map)
    staticLayer = leaflet.layerGroup().addTo(map)
    startLayer = leaflet.layerGroup().addTo(map)
    map.on('zoomend', drawRoute)
    drawStatic()
    drawRoute()
    drawStart()

    // Observe container visibility/resize to invalidate size whenever container displays
    if (mapEl.value && typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver((entries) => {
        for (const entry of entries) {
          const { width, height } = entry.contentRect
          if (width > 0 && height > 0 && map) {
            map.invalidateSize()
            if (!hasFitted) {
              fit()
            }
          }
        }
      })
      resizeObserver.observe(mapEl.value)
    }

    if (mapEl.value?.clientWidth > 0 && mapEl.value?.clientHeight > 0) {
      fit()
    } else {
      setTimeout(() => {
        if (map && mapEl.value?.clientWidth > 0) {
          map.invalidateSize()
          fit()
        }
      }, 100)
    }
  } catch (error) {
    console.error('Route map failed to load:', error)
    loadError.value = 'Could not load the map. Check your connection and try again.'
  } finally {
    isLoading.value = false
  }
})

onBeforeUnmount(() => {
  if (resizeObserver) {
    resizeObserver.disconnect()
    resizeObserver = null
  }
  if (map) {
    map.off('zoomend', drawRoute)
    map.remove()
    map = null
  }
})

watch(
  () => [props.start?.lat, props.start?.lng, props.start?.accuracy, props.live],
  () => {
    drawStart()
    if (!hasFitted) fit()
  },
)

watch(
  () => [props.destination?.lat, props.destination?.lng, props.terminals],
  () => {
    drawStatic()
    if (!hasFitted) fit()
  },
)

watch(
  () => props.routeKey,
  () => {
    drawRoute()
    fit()
  },
)

watch(
  () => props.legs,
  () => drawRoute(),
  { deep: true },
)

watch(
  () => props.activeLegIndex,
  () => updateLegHighlight(),
)

watch(
  () => props.focusLegTrigger,
  () => {
    if (props.activeLegIndex !== null && props.activeLegIndex !== undefined) {
      fitLeg(props.activeLegIndex)
    }
  },
)

watch(
  () => props.isActive,
  (active) => {
    if (active) {
      setTimeout(() => {
        refreshMapLayout()
      }, 50)
    }
  },
)
</script>

<template>
  <div class="route-map-wrap">
    <div ref="mapEl" class="route-map"></div>
    <div v-if="isLoading" class="route-map-overlay">Loading map…</div>
    <div v-else-if="loadError" class="route-map-overlay error">{{ loadError }}</div>
    <button v-if="!isLoading && !loadError" type="button" class="route-map-recenter" @click="fit">
      Re-center
    </button>
    <div class="route-map-legend" aria-hidden="true">
      <span><i class="lg lg-walk"></i>Walk</span>
      <span><i class="lg lg-tricycle"></i>Tricycle</span>
      <span><i class="lg lg-jeepney"></i>Jeepney</span>
      <span><i class="lg lg-bus"></i>Bus / UV</span>
      <span><i class="lg lg-train"></i>LRT / MRT</span>
    </div>
  </div>
</template>

<style scoped>
.route-map-wrap {
  position: relative;
  z-index: 0;
  min-height: 420px;
  height: 100%;
  border: 1px solid var(--border);
  border-radius: 15px;
  overflow: hidden;
  background: var(--pale);
}

.route-map {
  position: absolute;
  inset: 0;
}

.route-map-overlay {
  position: absolute;
  inset: 0;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(255, 255, 255, 0.85);
  color: var(--muted);
  font-size: 14px;
}

.route-map-overlay.error {
  color: #b42318;
}

.route-map-recenter {
  position: absolute;
  top: 10px;
  right: 10px;
  z-index: 500;
  padding: 7px 12px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--surface-elevated);
  color: var(--text);
  font: inherit;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  box-shadow: var(--shadow-sm);
}

.route-map-legend {
  position: absolute;
  left: 10px;
  bottom: 24px;
  z-index: 500;
  display: flex;
  flex-wrap: wrap;
  max-width: calc(100% - 20px);
  gap: 8px 12px;
  padding: 6px 10px;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: var(--surface-elevated);
  font-size: 11px;
  font-weight: 700;
  color: var(--text);
  box-shadow: var(--shadow-sm);
}

.route-map-legend span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.lg {
  display: inline-block;
  width: 18px;
  height: 0;
  border-top: 4px solid;
}

.lg-walk {
  border-top-style: dotted;
  border-color: #6b7c93;
}

.lg-tricycle {
  border-color: #e0841d;
}

.lg-jeepney {
  border-color: #2563eb;
}

.lg-bus {
  border-color: #0f9d8a;
}

.lg-train {
  border-top-style: dashed;
  border-color: #6d28d9;
}
</style>

<style>
.rm-icon {
  background: none;
  border: none;
}

.rm-pin {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: 2px solid #fff;
  color: #fff;
  font: 700 12px/1 system-ui, sans-serif;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.35);
}

.rm-start {
  background: #2f9e6f;
}

.rm-dest {
  background: #c0392b;
}

.rm-jeepney {
  background: #2563eb;
  width: 22px;
  height: 22px;
  margin: 3px;
}

.rm-tricycle {
  background: #e0841d;
  width: 22px;
  height: 22px;
  margin: 3px;
}

.rm-terminal {
  background: #0f9d8a;
  width: 22px;
  height: 22px;
  margin: 3px;
}

.rm-live {
  position: relative;
  display: block;
  width: 18px;
  height: 18px;
  margin: 2px;
  border-radius: 50%;
  background: #2563eb;
  border: 3px solid #fff;
  box-shadow: 0 0 0 2px rgba(37, 99, 235, 0.35);
  animation: rm-pulse 1.8s ease-out infinite;
}

@keyframes rm-pulse {
  0% {
    box-shadow: 0 0 0 0 rgba(37, 99, 235, 0.55);
  }
  100% {
    box-shadow: 0 0 0 16px rgba(37, 99, 235, 0);
  }
}
</style>
