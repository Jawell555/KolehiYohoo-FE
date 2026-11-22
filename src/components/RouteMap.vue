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
})

const MODE_STYLE = {
  walk: { color: '#6b7c93', dashArray: '2 9', weight: 4 },
  tricycle: { color: '#e0841d', dashArray: null, weight: 5 },
  jeepney: { color: '#2563eb', dashArray: null, weight: 5 },
  bus: { color: '#0f9d8a', dashArray: null, weight: 5 },
  train: { color: '#d6336c', dashArray: '12 6', weight: 5 },
  other: { color: '#7c3aed', dashArray: null, weight: 5 },
}

const KIND_STYLE = {
  jeepney: { letter: 'J', cls: 'rm-jeepney' },
  tricycle: { letter: 'T', cls: 'rm-tricycle' },
  terminal: { letter: 'B', cls: 'rm-terminal' },
  train: { letter: 'R', cls: 'rm-train' },
}

const mapEl = ref(null)
const isLoading = ref(true)
const loadError = ref('')

let leaflet = null
let map = null
let startLayer = null
let staticLayer = null
let routeLayer = null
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

function drawRoute() {
  if (!map || !routeLayer) return
  routeLayer.clearLayers()
  for (const leg of props.legs) {
    const style = MODE_STYLE[leg.mode] || MODE_STYLE.other
    leaflet
      .polyline(leg.coords, { color: style.color, weight: style.weight, dashArray: style.dashArray, opacity: 0.9 })
      .addTo(routeLayer)
    if (leg.mode === 'train') {
      const ends = [
        [leg.from_lat, leg.from_lng, leg.from_name],
        [leg.to_lat, leg.to_lng, leg.to_name],
      ]
      for (const [lat, lng, name] of ends) {
        leaflet
          .marker([lat, lng], { icon: pinIcon('R', 'rm-train'), title: name })
          .bindTooltip(name)
          .addTo(routeLayer)
      }
    }
  }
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
  background: #eef3f9;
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
  background: #fff;
  color: var(--blue-dark);
  font: inherit;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  box-shadow: 0 2px 8px rgba(18, 52, 91, 0.15);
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
  background: rgba(255, 255, 255, 0.92);
  font-size: 11px;
  font-weight: 700;
  color: var(--blue-dark);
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

.rm-train {
  background: #d6336c;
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
