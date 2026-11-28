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
  pinMode: { type: Boolean, default: false },
})

const emit = defineEmits(['pin-picked', 'pin-cancel'])

const MODE_STYLE = {
  walk: { color: '#6b7c93', dashArray: '2 9', weight: 4 },
  tricycle: { color: '#e0841d', dashArray: null, weight: 5 },
  jeepney: { color: '#2563eb', dashArray: null, weight: 5 },
  bus: { color: '#0f9d8a', dashArray: null, weight: 5 },
  train: { color: '#d6336c', dashArray: '12 6', weight: 5 },
  other: { color: '#7c3aed', dashArray: null, weight: 5 },
}

const mapEl = ref(null)
const isLoading = ref(true)
const pending = ref(null)
const loadError = ref('')

let leaflet = null
let map = null
let startLayer = null
let staticLayer = null
let routeLayer = null
let hasFitted = false
let resizeObserver = null
let pinMarker = null

const PIN_PATH = 'M16 1C8.8 1 3 6.8 3 14c0 9.6 11.2 23.2 12.1 24.3a1.2 1.2 0 0 0 1.8 0C17.8 37.2 29 23.6 29 14 29 6.8 23.2 1 16 1z'

// Regular map pin for the starting point.
function startPinIcon() {
  return leaflet.divIcon({
    className: 'rm-icon',
    html: `<svg class="rm-svg" width="32" height="40" viewBox="0 0 32 40" aria-hidden="true">
      <path d="${PIN_PATH}" fill="#2f9e6f" stroke="#fff" stroke-width="2"/>
      <circle cx="16" cy="14" r="5.5" fill="#fff"/>
    </svg>`,
    iconSize: [32, 40],
    iconAnchor: [16, 39],
  })
}

// Pin with a graduation cap (the usual "college" symbol on maps) for the school.
function collegePinIcon() {
  return leaflet.divIcon({
    className: 'rm-icon',
    html: `<svg class="rm-svg" width="38" height="48" viewBox="0 0 32 40" aria-hidden="true">
      <path d="${PIN_PATH}" fill="#c0392b" stroke="#fff" stroke-width="2"/>
      <g fill="#fff">
        <path d="M16 7.2 6.5 12 16 16.8 25.5 12z"/>
        <path d="M10.2 15.6v3.6c0 1.2 2.6 2.6 5.8 2.6s5.8-1.4 5.8-2.6v-3.6L16 18.5z"/>
        <rect x="24.2" y="12.6" width="1.3" height="5.2" rx=".6"/>
      </g>
    </svg>`,
    iconSize: [38, 48],
    iconAnchor: [19, 47],
  })
}

function drawStart() {
  if (!map || !startLayer) return
  startLayer.clearLayers()
  // In pin mode the draggable pin replaces the normal start marker.
  if (!props.start || props.pinMode) return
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
  const icon = startPinIcon()
  leaflet.marker(latlng, { icon, zIndexOffset: 1000, title: props.start.label || 'Starting point' }).addTo(startLayer)
}

function drawStatic() {
  if (!map || !staticLayer) return
  staticLayer.clearLayers()
  if (props.destination) {
    leaflet
      .marker([props.destination.lat, props.destination.lng], {
        icon: collegePinIcon(),
        zIndexOffset: 900,
        title: props.destination.name,
      })
      .addTo(staticLayer)
  }
}

function drawRoute() {
  if (!map || !routeLayer) return
  routeLayer.clearLayers()
  for (const leg of props.legs) {
    const style = MODE_STYLE[leg.mode] || MODE_STYLE.other
    leaflet
      .polyline(leg.coords, { color: style.color, weight: style.weight, dashArray: style.dashArray, opacity: 0.9 })
      .addTo(routeLayer)
  }
}

function placePin(latlng) {
  pending.value = { lat: latlng.lat, lng: latlng.lng }
  if (pinMarker) {
    pinMarker.setLatLng(latlng)
    return
  }
  pinMarker = leaflet
    .marker(latlng, { icon: startPinIcon(), draggable: true, zIndexOffset: 1200, title: 'Drag to move your starting point' })
    .addTo(map)
  pinMarker.on('dragend', () => {
    const pos = pinMarker.getLatLng()
    pending.value = { lat: pos.lat, lng: pos.lng }
  })
}

function enterPinMode() {
  drawStart()
  if (props.start?.lat != null && props.start?.lng != null) {
    placePin({ lat: props.start.lat, lng: props.start.lng })
  }
  fit()
}

function leavePinMode() {
  if (pinMarker) {
    pinMarker.remove()
    pinMarker = null
  }
  pending.value = null
  drawStart()
}

function confirmPin() {
  if (pending.value) emit('pin-picked', { ...pending.value })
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
    drawStatic()
    drawRoute()
    drawStart()
    map.on('click', (e) => {
      if (props.pinMode) placePin(e.latlng)
    })
    if (props.pinMode) enterPinMode()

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
  () => props.pinMode,
  (on) => {
    if (!map) return
    if (on) enterPinMode()
    else leavePinMode()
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
    <div ref="mapEl" class="route-map" :class="{ pinning: pinMode }"></div>
    <div v-if="pinMode" class="pin-bar">
      <div class="pin-text">
        <strong>Click the map or drag the pin to set your start</strong>
        <span class="pin-coords">
          <template v-if="pending">{{ pending.lat.toFixed(5) }}, {{ pending.lng.toFixed(5) }}</template>
          <template v-else>No pin yet</template>
          · Destination: {{ destination ? destination.name : 'the school' }}
        </span>
      </div>
      <div class="pin-actions">
        <button type="button" class="pin-btn ghost" @click="emit('pin-cancel')">Cancel</button>
        <button type="button" class="pin-btn" :disabled="!pending" @click="confirmPin">Use this spot</button>
      </div>
    </div>
    <div v-if="isLoading" class="route-map-overlay">Loading map…</div>
    <div v-else-if="loadError" class="route-map-overlay error">{{ loadError }}</div>
    <button v-if="!isLoading && !loadError" type="button" class="route-map-recenter" @click="fit">
      Re-center
    </button>
    <div class="route-map-legend" aria-hidden="true">
      <span><i class="lg lg-walk"></i>Walk</span>
      <span><i class="lg lg-tricycle"></i>Tricycle</span>
      <span><i class="lg lg-jeepney"></i>Jeepney</span>
      <span><i class="lg lg-bus"></i>Bus</span>
      <span><i class="lg lg-train"></i>Train</span>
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

.route-map.pinning,
.route-map.pinning.leaflet-grab,
.route-map.pinning .leaflet-interactive {
  cursor: crosshair;
}

.pin-bar {
  position: absolute;
  left: 54px;
  right: 104px;
  top: 10px;
  z-index: 600;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding: 8px 12px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.96);
  box-shadow: 0 2px 10px rgba(18, 52, 91, 0.2);
  color: var(--blue-dark);
  font-size: 12px;
}

.pin-text {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
  flex: 1 1 200px;
}

.pin-text strong {
  font-size: 13px;
}

.pin-text span {
  color: var(--muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pin-coords {
  font-variant-numeric: tabular-nums;
}

.pin-actions {
  display: flex;
  gap: 8px;
}

.pin-btn {
  height: 34px;
  padding: 0 14px;
  border-radius: 8px;
  border: 1px solid var(--blue);
  background: var(--blue);
  color: #fff;
  font: inherit;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.pin-btn.ghost {
  background: #fff;
  color: var(--blue-dark);
  border-color: var(--border);
}

.pin-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

@media (max-width: 640px) {
  .pin-bar {
    left: 10px;
    right: 10px;
    top: 52px;
  }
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
  gap: 6px 12px;
  max-width: calc(100% - 20px);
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
  border-color: #d6336c;
}
</style>

<style>
.rm-icon {
  background: none;
  border: none;
}

.rm-svg {
  display: block;
  filter: drop-shadow(0 2px 3px rgba(0, 0, 0, 0.35));
}

</style>
