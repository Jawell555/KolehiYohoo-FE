<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useSchools } from '../composables/useSchools'
import { formatDistance, formatMinutes, useRouting } from '../composables/useRouting'
import RouteMap from './RouteMap.vue'
import RouteManager from './RouteManager.vue'

const props = defineProps({
  isActive: { type: Boolean, default: true },
})

const { selectedSchool } = useSchools()
const {
  startMode,
  currentPos,
  currentLabel,
  trackingStatus,
  startQuery,
  startResults,
  startError,
  isSearchingStart,
  startPoint,
  terminals,
  terminalsError,
  suggestedRoutes,
  verifiedRoutes,
  allRoutes,
  selectedRouteId,
  selectedRoute,
  isLoadingRoutes,
  routesError,
  canManageRoutes,
  openForSchool,
  closePanel,
  useCurrentLocation,
  searchStart,
  chooseStartPlace,
  pinStart,
  selectRoute,
} = useRouting()

const MODE_LABEL = {
  walk: 'Walk',
  tricycle: 'Tricycle',
  jeepney: 'Jeepney',
  bus: 'Bus / UV',
  train: 'LRT / MRT',
  other: 'Other',
}

const isPinning = ref(false)
const searchFocused = ref(false)
const hoveredLegIndex = ref(null)
const pinnedLegIndex = ref(null)
const focusLegTrigger = ref(0)

const activeLegIndex = computed(() => hoveredLegIndex.value ?? pinnedLegIndex.value)

function handleSelectRoute(routeId) {
  hoveredLegIndex.value = null
  pinnedLegIndex.value = null
  selectRoute(routeId)
}

function handleHoverLeg(routeId, index) {
  if (routeId !== selectedRouteId.value) return
  hoveredLegIndex.value = index
}

function handleFocusLeg(routeId, index) {
  if (routeId !== selectedRouteId.value) {
    selectRoute(routeId)
    pinnedLegIndex.value = index
    focusLegTrigger.value += 1
    return
  }
  if (pinnedLegIndex.value === index) {
    pinnedLegIndex.value = null
    return
  }
  pinnedLegIndex.value = index
  focusLegTrigger.value += 1
}

watch(selectedRouteId, () => {
  hoveredLegIndex.value = null
  pinnedLegIndex.value = null
})

const destination = computed(() => {
  const s = selectedSchool.value
  if (!s || s.latitude == null || s.longitude == null) return null
  return { lat: s.latitude, lng: s.longitude, name: s.name }
})

const isLive = computed(() => startMode.value === 'current' && !!currentPos.value)

const trackingMessage = computed(() => {
  if (startMode.value !== 'current') return ''
  if (trackingStatus.value === 'locating') return 'Finding your location…'
  if (trackingStatus.value === 'denied') {
    return 'Location permission was denied. Allow location access in your browser, or choose a starting point.'
  }
  if (trackingStatus.value === 'unavailable') {
    return 'Could not get your location. Choose a starting point instead.'
  }
  if (currentPos.value) {
    const time = new Date(currentPos.value.updatedAt).toLocaleTimeString()
    const meters = Math.round(currentPos.value.accuracy)
    const hint =
      meters > 100
        ? ' · This is only a rough guess (common on laptops without GPS). For exact routes, tap "Choose another starting point" and pin your spot.'
        : ''
    return `Live location on · accuracy about ±${meters} m · updated ${time}${hint}`
  }
  return ''
})

const needsStart = computed(() => !startPoint.value)

async function handlePinPicked(point) {
  isPinning.value = false
  await pinStart(point.lat, point.lng)
}

function togglePinning() {
  isPinning.value = !isPinning.value
}

function chooseCurrent() {
  isPinning.value = false
  useCurrentLocation()
}

// The search box always says where the route starts: the place name, or
// "coordinates (near place)" when the spot has no name of its own.
watch(
  [currentLabel, startMode, searchFocused],
  () => {
    if (startMode.value === 'current' && !searchFocused.value && currentLabel.value) {
      startQuery.value = currentLabel.value
    }
  },
  { immediate: true },
)

function onSearchFocus(event) {
  searchFocused.value = true
  event.target.select()
}

function onSearchBlur() {
  searchFocused.value = false
}

function legCount(route) {
  const rides = route.legs.filter((l) => l.mode !== 'walk').length
  if (!rides) return 'Walking only'
  return `${rides} ride${rides === 1 ? '' : 's'}`
}

onMounted(() => {
  if (props.isActive) {
    openForSchool(selectedSchool.value)
  }
})

watch(
  () => selectedSchool.value?.id,
  () => {
    if (props.isActive) {
      openForSchool(selectedSchool.value)
    }
  },
)

watch(
  () => props.isActive,
  (active) => {
    if (active && selectedSchool.value) {
      openForSchool(selectedSchool.value)
    }
  },
)

onBeforeUnmount(closePanel)
</script>

<template>
  <div class="school-routes-panel">
    <div class="start-card">
      <div class="start-head">
        <strong>Your starting point</strong>
      </div>

      <div class="start-row">
        <div class="start-search-box" :class="{ active: startMode === 'custom' && !isPinning }">
          <input
            v-model="startQuery"
            type="text"
            placeholder="Search a place or paste coordinates"
            autocomplete="off"
            aria-label="Search a starting point"
            @focus="onSearchFocus"
            @blur="onSearchBlur"
            @keyup.enter="searchStart"
          />
          <button type="button" class="route-btn" :disabled="isSearchingStart" @click="searchStart">
            {{ isSearchingStart ? 'Searching…' : 'Search' }}
          </button>
        </div>

        <button
          type="button"
          class="start-mode"
          :class="{ active: startMode === 'current' && !isPinning }"
          @click="chooseCurrent"
        >
          My current location (live)
        </button>

        <button type="button" class="start-mode" :class="{ active: isPinning }" @click="togglePinning">
          Choose another starting point
        </button>
      </div>

      <ul v-if="startResults.length" class="start-results" role="listbox">
        <li
          v-for="place in startResults"
          :key="place.id"
          role="option"
          tabindex="0"
          :title="place.label"
          @click="chooseStartPlace(place)"
          @keyup.enter="chooseStartPlace(place)"
        >
          {{ place.label }}
        </li>
      </ul>
      <p v-if="startError" class="start-error" role="alert">{{ startError }}</p>

      <p v-if="trackingMessage && !isPinning" class="start-status" :class="{ warn: ['denied', 'unavailable'].includes(trackingStatus) }">
        <span v-if="trackingStatus === 'live'" class="live-dot" aria-hidden="true"></span>
        {{ trackingMessage }}
      </p>
    </div>

    <div class="route-content">
      <RouteMap
        :start="startPoint"
        :live="isLive"
        :destination="destination"
        :terminals="terminals"
        :legs="selectedRoute ? selectedRoute.legs : []"
        :route-key="selectedRouteId || ''"
        :is-active="isActive"
        :active-leg-index="activeLegIndex"
        :focus-leg-trigger="focusLegTrigger"
        :pin-mode="isPinning"
        @hover-leg="(idx) => (hoveredLegIndex = idx)"
        @pin-picked="handlePinPicked"
        @pin-cancel="isPinning = false"
      />

      <div class="route-options">
        <h2>Possible Routes</h2>
        <p class="route-disclaimer">
          Routes combine local terminals with major bus and rail corridors. Times are estimates and fares can change, so
          confirm exact lines and fares with drivers or commuters.
        </p>

        <div v-if="needsStart" class="empty-route">
          <template v-if="trackingStatus === 'locating'">Finding your location to build routes…</template>
          <template v-else>Allow location access, or choose a starting point above, to see routes to this school.</template>
        </div>

        <template v-else>
          <div v-if="isLoadingRoutes && !allRoutes.length" aria-hidden="true">
            <div v-for="n in 3" :key="n" class="route-card skeleton-route-card">
              <div class="skeleton skeleton-title" style="width: 50%; height: 20px"></div>
              <div class="skeleton skeleton-text" style="width: 100%"></div>
              <div class="skeleton skeleton-text" style="width: 80%; margin-bottom: 14px"></div>
              <div class="skeleton skeleton-badge" style="width: 140px; height: 18px"></div>
            </div>
          </div>

          <p v-if="isLoadingRoutes && allRoutes.length" class="route-refreshing">Updating routes…</p>
          <p v-if="routesError" class="route-warning">{{ routesError }}</p>
          <p v-if="terminalsError" class="route-warning">{{ terminalsError }}</p>

          <template v-if="verifiedRoutes.length">
            <h3 class="route-section">Verified routes</h3>
            <article
              v-for="route in verifiedRoutes"
              :key="route.id"
              class="route-card selectable"
              :class="{ selected: route.id === selectedRouteId }"
              tabindex="0"
              @click="handleSelectRoute(route.id)"
              @keyup.enter="handleSelectRoute(route.id)"
            >
              <div class="route-card-top">
                <h3>{{ route.title }}</h3>
                <span class="badge verified">Verified</span>
              </div>
              <div class="route-meta">
                <span class="route-time">{{ formatMinutes(route.total_minutes) }}</span>
                <span class="route-chip">{{ legCount(route) }}</span>
                <span class="route-chip">{{ formatDistance(route.total_meters) }}</span>
                <span v-if="route.fare" class="route-chip fare">Fare {{ route.fare }}</span>
              </div>
              <ol class="leg-list">
                <li
                  v-for="(leg, i) in route.legs"
                  :key="i"
                  class="leg-item"
                  :class="{ active: route.id === selectedRouteId && activeLegIndex === i }"
                  title="Hover to highlight or click to zoom to this leg on the map"
                  @mouseenter="handleHoverLeg(route.id, i)"
                  @mouseleave="handleHoverLeg(route.id, null)"
                  @click.stop="handleFocusLeg(route.id, i)"
                >
                  <span class="mode-chip" :class="`mode-${leg.mode}`">{{ MODE_LABEL[leg.mode] }}</span>
                  <span class="leg-text">
                    {{ leg.instructions }}
                    <small>
                      {{ formatMinutes(leg.minutes) }}<template v-if="leg.fare"> · {{ leg.fare }}</template>
                    </small>
                  </span>
                </li>
              </ol>
              <p v-if="route.note" class="route-note">{{ route.note }}</p>
            </article>
          </template>

          <template v-if="suggestedRoutes.length">
            <h3 class="route-section">Suggested routes</h3>
            <article
              v-for="route in suggestedRoutes"
              :key="route.id"
              class="route-card selectable"
              :class="{ selected: route.id === selectedRouteId }"
              tabindex="0"
              @click="handleSelectRoute(route.id)"
              @keyup.enter="handleSelectRoute(route.id)"
            >
              <div class="route-card-top">
                <h3>{{ route.title }}</h3>
                <span class="badge suggested">{{ route.general ? 'General' : 'Suggested' }}</span>
              </div>
              <div class="route-meta">
                <span class="route-time">About {{ formatMinutes(route.total_minutes) }}</span>
                <span class="route-chip">{{ legCount(route) }}</span>
                <span class="route-chip">{{ formatDistance(route.total_meters) }}</span>
                <span v-if="route.fare" class="route-chip fare">Est. {{ route.fare }}</span>
              </div>
              <ol class="leg-list">
                <li
                  v-for="(leg, i) in route.legs"
                  :key="i"
                  class="leg-item"
                  :class="{ active: route.id === selectedRouteId && activeLegIndex === i }"
                  title="Hover to highlight or click to zoom to this leg on the map"
                  @mouseenter="handleHoverLeg(route.id, i)"
                  @mouseleave="handleHoverLeg(route.id, null)"
                  @click.stop="handleFocusLeg(route.id, i)"
                >
                  <span class="mode-chip" :class="`mode-${leg.mode}`">{{ MODE_LABEL[leg.mode] }}</span>
                  <span class="leg-text">
                    {{ leg.instructions }}
                    <small>
                      {{ formatMinutes(leg.minutes) }}<template v-if="leg.fare"> · {{ leg.fare }}</template>
                    </small>
                  </span>
                </li>
              </ol>
              <p v-if="route.note" class="route-note">{{ route.note }}</p>
            </article>
          </template>
        </template>
      </div>
    </div>

    <RouteManager v-if="canManageRoutes && selectedSchool" :school="selectedSchool" />
  </div>
</template>

<style scoped>
.start-card {
  background: var(--white);
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 20px;
  margin-bottom: 24px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.start-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  color: var(--blue-dark);
}

.start-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.start-search-box {
  flex: 1 1 280px;
  min-width: 0;
  display: flex;
  gap: 6px;
  padding: 3px;
  border: 1px solid var(--border);
  border-radius: 999px;
  background: var(--input-bg);
}

.start-search-box.active {
  border-color: var(--blue);
  box-shadow: 0 0 0 2px rgba(37, 99, 235, 0.15);
}

.start-search-box input {
  flex: 1;
  min-width: 0;
  height: 34px;
  padding: 0 12px;
  border: none;
  outline: none;
  background: transparent;
  font: inherit;
  font-size: 13px;
  color: var(--text);
  text-overflow: ellipsis;
}

.start-search-box .route-btn {
  height: 34px;
  padding: 0 16px;
  border-radius: 999px;
  font-size: 13px;
}

.start-mode {
  padding: 10px 14px;
  white-space: nowrap;
  border: 1px solid var(--border);
  border-radius: 999px;
  background: var(--input-bg);
  color: var(--text);
  font: inherit;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.start-mode.active {
  background: var(--blue);
  border-color: var(--blue);
  color: #fff;
}

.start-status {
  margin: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--muted);
}

.start-status.warn {
  color: #b42318;
}

.live-dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: #2f9e6f;
  box-shadow: 0 0 0 0 rgba(47, 158, 111, 0.6);
  animation: live-pulse 1.8s ease-out infinite;
}

@keyframes live-pulse {
  100% {
    box-shadow: 0 0 0 9px rgba(47, 158, 111, 0);
  }
}

.route-btn {
  height: 44px;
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

.route-btn:disabled {
  opacity: 0.6;
  cursor: progress;
}

.start-results {
  list-style: none;
  margin: 0;
  padding: 4px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--surface-elevated);
  box-shadow: var(--shadow-md);
}

.start-results li {
  padding: 10px 12px;
  border-radius: 6px;
  font-size: 14px;
  cursor: pointer;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.start-results li:hover,
.start-results li:focus-visible {
  background: var(--surface-hover);
  color: var(--text);
  outline: none;
}

.start-error {
  margin: 0;
  color: #b42318;
  font-size: 12px;
}

.route-options {
  max-height: 640px;
  overflow-y: auto;
}

.route-disclaimer {
  margin: -8px 0 16px;
  font-size: 12px;
  color: var(--muted);
  line-height: 1.6;
}

.route-section {
  margin: 18px 0 10px;
  font-size: 12px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--muted);
}

.route-refreshing {
  margin: 0 0 8px;
  font-size: 12px;
  color: var(--blue);
}

.route-warning {
  margin: 0 0 10px;
  padding: 8px 10px;
  border-radius: 8px;
  background: #fff6e5;
  color: #8a5a00;
  font-size: 12px;
  line-height: 1.5;
}

.skeleton-route-card {
  pointer-events: none;
  user-select: none;
}

.route-card.selectable {
  cursor: pointer;
  transition:
    border-color 0.15s ease,
    box-shadow 0.15s ease;
}

.route-card.selectable:hover {
  border-color: var(--blue-light);
}

.route-card.selected {
  border-color: var(--blue);
  box-shadow: 0 0 0 2px rgba(37, 99, 235, 0.15);
}

.route-card-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.badge {
  flex-shrink: 0;
  padding: 3px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 700;
}

.badge.verified {
  background: #dff5ea;
  color: #1c7a4f;
}

.badge.suggested {
  background: #e5f1ff;
  color: var(--blue);
}

.route-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  margin: 2px 0 10px;
}

.route-meta .route-time {
  margin-top: 0;
}

.route-chip {
  padding: 5px 8px;
  border-radius: 5px;
  background: #f1f5fa;
  color: var(--blue-dark);
  font-size: 11px;
  font-weight: 700;
}

.route-chip.fare {
  background: #fff3d6;
  color: #8a5a00;
}

.leg-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.leg-list li {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 4px 6px;
  margin: 0 -6px;
  border-radius: 6px;
  font-size: 13px;
  line-height: 1.5;
  color: var(--text);
  cursor: pointer;
  transition: background-color 0.12s ease;
}

.leg-list li:hover,
.leg-list li.active {
  background: #eef6ff;
}

[data-theme='dark'] .start-status.warn,
[data-theme='dark'] .start-error {
  color: #fca5a5;
}

[data-theme='dark'] .route-warning {
  background: rgba(245, 158, 11, 0.14);
  color: #fcd34d;
}

[data-theme='dark'] .route-card.selected {
  box-shadow: 0 0 0 2px rgba(76, 158, 235, 0.25);
}

[data-theme='dark'] .badge.verified {
  background: rgba(34, 197, 94, 0.18);
  color: #86efac;
}

[data-theme='dark'] .badge.suggested {
  background: rgba(76, 158, 235, 0.18);
  color: #93c5fd;
}

[data-theme='dark'] .route-chip {
  background: rgba(148, 163, 184, 0.18);
  color: #e2e8f0;
}

[data-theme='dark'] .route-chip.fare {
  background: rgba(245, 158, 11, 0.18);
  color: #fcd34d;
}

[data-theme='dark'] .leg-list li:hover,
[data-theme='dark'] .leg-list li.active {
  background: rgba(76, 158, 235, 0.16);
}

[data-theme='dark'] .leg-list li:hover .leg-text small,
[data-theme='dark'] .leg-list li.active .leg-text small {
  color: #cbd5e1;
}

.leg-text small {
  display: block;
  color: var(--muted);
  font-size: 11px;
}

.mode-chip {
  flex-shrink: 0;
  min-width: 64px;
  padding: 2px 6px;
  border-radius: 5px;
  text-align: center;
  font-size: 11px;
  font-weight: 700;
  color: #fff;
}

.mode-walk {
  background: #6b7c93;
}

.mode-tricycle {
  background: #e0841d;
}

.mode-jeepney {
  background: #2563eb;
}

.mode-bus {
  background: #0f9d8a;
}

.mode-train {
  background: #6d28d9;
}

.mode-other {
  background: #7c3aed;
}

.route-note {
  margin: 10px 0 0;
  font-size: 12px;
  color: var(--muted);
}
</style>
