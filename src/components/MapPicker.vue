<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { loadLeaflet } from '../utils/leaflet'
import { geocodeAddress } from '../utils/geo'

const props = defineProps({
  center: { type: Object, default: () => ({ lat: 14.3369, lng: 121.0806 }) },
  initialPin: { type: Object, default: null },
  label: { type: String, default: '' },
  title: { type: String, default: '' },
  fullWidth: { type: Boolean, default: true },
  searchQuery: { type: String, default: '' },
  autoPinOnSearch: { type: Boolean, default: false },
})

const emit = defineEmits(['pick', 'pin-moved', 'pin-located', 'close'])

const mapEl = ref(null)
const picked = ref(null)
const loadError = ref('')
const isLoading = ref(true)
const isExpanded = ref(false)
const addressStatus = ref('')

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
let resizeObserver = null
let addressSearchTimer = null
let addressSearchRequest = 0
let pendingAddressQuery = ''

function setPin(latlng, notifyMove = false) {
  picked.value = { lat: latlng.lat, lng: latlng.lng }
  if (notifyMove) {
    emit('pin-moved', picked.value)
  }
  if (marker) {
    marker.setLatLng(latlng)
    return
  }
  marker = leaflet.marker(latlng, { draggable: true }).addTo(map)
  marker.on('dragend', () => {
    const pos = marker.getLatLng()
    picked.value = { lat: pos.lat, lng: pos.lng }
    emit('pin-moved', picked.value)
  })
}

onMounted(async () => {
  try {
    leaflet = await loadLeaflet()
    map = leaflet.map(mapEl.value).setView([props.center.lat, props.center.lng], props.initialPin ? 16 : 14)
    leaflet
      .tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        subdomains: ['a', 'b', 'c'],
        attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors',
      })
      .addTo(map)
    map.on('click', (e) => setPin(e.latlng, true))
    if (props.initialPin) setPin({ lat: props.initialPin.lat, lng: props.initialPin.lng }, false)

    if (mapEl.value && typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver((entries) => {
        for (const entry of entries) {
          const { width, height } = entry.contentRect
          if (width > 0 && height > 0 && map) {
            map.invalidateSize()
          }
        }
      })
      resizeObserver.observe(mapEl.value)
    }

    setTimeout(() => {
      if (map) map.invalidateSize()
    }, 100)
  } catch (error) {
    console.error('Map failed to load:', error)
    loadError.value = 'Could not load the map. Check your connection and try again.'
  } finally {
    isLoading.value = false
    if (pendingAddressQuery) {
      scheduleAddressSearch(pendingAddressQuery)
    }
  }
})

onBeforeUnmount(() => {
  if (addressSearchTimer) {
    clearTimeout(addressSearchTimer)
    addressSearchTimer = null
  }
  addressSearchRequest += 1
  if (resizeObserver) {
    resizeObserver.disconnect()
    resizeObserver = null
  }
  if (map) {
    map.remove()
    map = null
  }
})

function confirmPick() {
  if (!picked.value) return
  emit('pick', picked.value)
}

async function toggleExpanded() {
  isExpanded.value = !isExpanded.value
  await nextTick()
  map?.invalidateSize()
}

async function locateAddress(query) {
  const address = query?.trim()
  if (!address || address.length < 4) {
    addressStatus.value = ''
    return
  }

  if (addressSearchTimer) {
    clearTimeout(addressSearchTimer)
    addressSearchTimer = null
  }

  if (!map) {
    pendingAddressQuery = address
    addressStatus.value = 'Locating address...'
    addressSearchTimer = setTimeout(() => locateAddress(address), 300)
    return
  }

  pendingAddressQuery = ''
  const requestId = ++addressSearchRequest
  addressStatus.value = 'Locating address...'

  try {
    const place = await geocodeAddress(address)
    if (requestId !== addressSearchRequest || !map || (!props.autoPinOnSearch && props.initialPin)) return

    if (place) {
      map.setView([place.lat, place.lng], 17)
      if (props.autoPinOnSearch) {
        setPin({ lat: place.lat, lng: place.lng }, false)
        emit('pin-located', { lat: place.lat, lng: place.lng })
      }
      addressStatus.value = `Map moved to ${place.label}`
    } else {
      addressStatus.value = 'Address not found. Move or zoom the map manually.'
    }
  } catch {
    if (requestId === addressSearchRequest) {
      addressStatus.value = 'Could not locate the address.'
    }
  }
}

function scheduleAddressSearch(query) {
  if (addressSearchTimer) clearTimeout(addressSearchTimer)
  addressSearchRequest += 1
  addressStatus.value = ''

  if (!props.autoPinOnSearch && props.initialPin) {
    pendingAddressQuery = ''
    return
  }

  const address = query?.trim()
  if (!address) {
    pendingAddressQuery = ''
    return
  }

  pendingAddressQuery = address
  addressSearchTimer = setTimeout(() => locateAddress(address), 700)
}

watch(() => props.searchQuery, scheduleAddressSearch, { immediate: true })
</script>

<template>
  <div class="map-picker" :class="{ 'map-picker-full': fullWidth, 'map-picker-expanded': isExpanded }">
    <div class="map-picker-head">
      <div class="map-picker-title">
        <div>
          <strong v-if="title">{{ title }}</strong>
          <strong v-else-if="initialPin">Starting point: {{ label }}</strong>
          <strong v-else>Pin your starting spot</strong>
          <span v-if="initialPin">Check that the pin is in the right place. Drag it or click elsewhere to change it.</span>
          <span v-else>Click the map to drop a pin, then drag it to adjust. Zoom in for accuracy.</span>
        </div>
        <button
          type="button"
          class="map-expand-btn"
          :aria-expanded="isExpanded"
          @click="toggleExpanded"
        >
          {{ isExpanded ? 'Close larger map' : 'Make map larger' }}
        </button>
      </div>
    </div>

    <div class="map-box">
      <div ref="mapEl" class="map-canvas"></div>
      <div v-if="isLoading" class="map-overlay">Loading map…</div>
      <div v-else-if="loadError" class="map-overlay error">{{ loadError }}</div>
      <div v-else-if="addressStatus" class="address-search-status" role="status">
        {{ addressStatus }}
      </div>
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
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.map-picker-full {
  grid-column: 1 / -1;
}

.map-picker-expanded {
  position: fixed;
  inset: 20px;
  z-index: 2100;
  padding: 20px;
  border: 1px solid var(--border);
  border-radius: 16px;
  background: #fff;
  box-shadow: 0 20px 60px rgba(18, 52, 91, 0.3);
}

.map-picker-title {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.map-picker-title > div {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.map-picker-head {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 13px;
  color: var(--blue-dark);
}

.map-expand-btn {
  flex-shrink: 0;
  padding: 7px 10px;
  border: 1px solid var(--border);
  border-radius: 7px;
  background: #fff;
  color: var(--blue-dark);
  font: inherit;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

.map-expand-btn:hover {
  border-color: var(--blue);
  color: var(--blue);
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

.map-picker-expanded .map-box {
  flex: 1;
  min-height: 0;
  height: auto;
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

.address-search-status {
  position: absolute;
  top: 10px;
  left: 50%;
  z-index: 1000;
  max-width: calc(100% - 20px);
  transform: translateX(-50%);
  padding: 7px 10px;
  border: 1px solid var(--border);
  border-radius: 7px;
  background: rgba(255, 255, 255, 0.96);
  box-shadow: 0 4px 12px rgba(18, 52, 91, 0.12);
  color: var(--blue-dark);
  font-size: 12px;
  text-align: center;
  pointer-events: none;
}

.map-picker-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

@media (max-width: 760px) {
  .map-picker-expanded {
    inset: 10px;
    padding: 12px;
  }

  .map-picker-title {
    flex-direction: column;
    gap: 8px;
  }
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
  background: var(--input-bg);
  color: var(--text);
  border-color: var(--border);
}

.map-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
</style>
