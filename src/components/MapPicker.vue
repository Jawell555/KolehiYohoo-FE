<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

const props = defineProps({
  center: { type: Object, default: () => ({ lat: 14.3369, lng: 121.0806 }) },
  initialPin: { type: Object, default: null },
  label: { type: String, default: '' },
})

const emit = defineEmits(['pick', 'close'])

const LEAFLET_BASE = 'https://unpkg.com/leaflet@1.9.4/dist'
const LEAFLET_CSS_HASH = 'sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY='
const LEAFLET_JS_HASH = 'sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo='

const mapEl = ref(null)
const picked = ref(null)
const loadError = ref('')
const isLoading = ref(true)

const changed = computed(() => {
  if (!picked.value) return false
  if (!props.initialPin) return true
  return (
    Math.abs(picked.value.lat - props.initialPin.lat) > 1e-7 ||
    Math.abs(picked.value.lng - props.initialPin.lng) > 1e-7
  )
})

let leaflet = null
let map = null
let marker = null

function loadLeaflet() {
  if (window.L) return Promise.resolve(window.L)
  if (window.__leafletPromise) return window.__leafletPromise

  window.__leafletPromise = new Promise((resolve, reject) => {
    const css = document.createElement('link')
    css.rel = 'stylesheet'
    css.href = `${LEAFLET_BASE}/leaflet.css`
    css.integrity = LEAFLET_CSS_HASH
    css.crossOrigin = ''
    document.head.appendChild(css)

    const script = document.createElement('script')
    script.src = `${LEAFLET_BASE}/leaflet.js`
    script.integrity = LEAFLET_JS_HASH
    script.crossOrigin = ''
    script.onload = () => resolve(window.L)
    script.onerror = () => {
      window.__leafletPromise = null
      reject(new Error('Leaflet failed to load'))
    }
    document.head.appendChild(script)
  })
  return window.__leafletPromise
}

function setPin(latlng) {
  picked.value = { lat: latlng.lat, lng: latlng.lng }
  if (marker) {
    marker.setLatLng(latlng)
    return
  }
  marker = leaflet.marker(latlng, { draggable: true }).addTo(map)
  marker.on('dragend', () => {
    const pos = marker.getLatLng()
    picked.value = { lat: pos.lat, lng: pos.lng }
  })
}

onMounted(async () => {
  try {
    leaflet = await loadLeaflet()
    map = leaflet.map(mapEl.value).setView([props.center.lat, props.center.lng], props.initialPin ? 16 : 14)
    leaflet
      .tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors',
      })
      .addTo(map)
    map.on('click', (e) => setPin(e.latlng))
    if (props.initialPin) setPin({ lat: props.initialPin.lat, lng: props.initialPin.lng })
  } catch (error) {
    console.error('Map failed to load:', error)
    loadError.value = 'Could not load the map. Check your connection and try again.'
  } finally {
    isLoading.value = false
  }
})

onBeforeUnmount(() => {
  if (map) map.remove()
})

function confirmPick() {
  if (!picked.value) return
  if (changed.value) emit('pick', picked.value)
  else emit('close')
}
</script>

<template>
  <div class="map-picker">
    <div class="map-picker-head">
      <strong v-if="initialPin">Starting point: {{ label }}</strong>
      <strong v-else>Pin your starting spot</strong>
      <span v-if="initialPin">Check that the pin is in the right place. Drag it or click elsewhere to change it.</span>
      <span v-else>Click the map to drop a pin, then drag it to adjust. Zoom in for accuracy.</span>
    </div>

    <div class="map-box">
      <div ref="mapEl" class="map-canvas"></div>
      <div v-if="isLoading" class="map-overlay">Loading map…</div>
      <div v-else-if="loadError" class="map-overlay error">{{ loadError }}</div>
    </div>

    <div class="map-picker-actions">
      <span class="map-coords">
        <template v-if="picked">{{ picked.lat.toFixed(5) }}, {{ picked.lng.toFixed(5) }}</template>
        <template v-else>No pin yet</template>
      </span>
      <div class="map-buttons">
        <button type="button" class="map-btn ghost" @click="emit('close')">{{ initialPin ? 'Close' : 'Cancel' }}</button>
        <button type="button" class="map-btn" :disabled="!picked" @click="confirmPick">
          {{ initialPin && !changed ? 'Looks right' : 'Use this spot' }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.map-picker {
  grid-column: 1 / -1;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.map-picker-head {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 13px;
  color: var(--blue-dark);
}

.map-picker-head span {
  color: var(--muted);
  font-size: 12px;
}

.map-box {
  position: relative;
  z-index: 0;
  height: 340px;
  border: 1px solid var(--border);
  border-radius: 12px;
  overflow: hidden;
}

.map-canvas {
  width: 100%;
  height: 100%;
}

.map-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(255, 255, 255, 0.85);
  color: var(--muted);
  font-size: 14px;
  z-index: 1000;
}

.map-overlay.error {
  color: #b42318;
}

.map-picker-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.map-coords {
  font-size: 12px;
  color: var(--muted);
}

.map-buttons {
  display: flex;
  gap: 8px;
}

.map-btn {
  height: 40px;
  padding: 0 16px;
  border-radius: 8px;
  border: 1px solid var(--blue);
  background: var(--blue);
  color: #fff;
  font: inherit;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}

.map-btn.ghost {
  background: #fff;
  color: var(--blue-dark);
  border-color: var(--border);
}

.map-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
</style>
