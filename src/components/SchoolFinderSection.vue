<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useSchools } from '../composables/useSchools'
import { useNavigation } from '../composables/useNavigation'
import SchoolCard from './SchoolCard.vue'
import SkeletonSchoolCard from './SkeletonSchoolCard.vue'
import AppSelect from './AppSelect.vue'
import MapPicker from './MapPicker.vue'

const dropdownRef = ref(null)
const resultsRef = ref(null)
const placeRef = ref(null)
const isMapOpen = ref(false)

const TYPE_OPTIONS = [
  { value: '', label: 'Public & Private' },
  { value: 'public', label: 'Public' },
  { value: 'private', label: 'Private' },
]

const {
  searchName,
  searchCourse,
  selectedCourse,
  searchType,
  nearbyOrigin,
  radiusKm,
  useRadius,
  toggleRadiusFilter,
  placeQuery,
  placeResults,
  placeError,
  locationNote,
  isLocating,
  findPlaces,
  chooseOrigin,
  pinOrigin,
  useMyLocation,
  clearNearby,
  onRadiusChange,
  hasSearched,
  searchMessage,
  isCourseDropdownOpen,
  filteredCourses,
  isLoadingCourses,
  matchedSchools,
  pagedSchools,
  currentPage,
  totalPages,
  goToPage,
  isSearchingSchools,
  selectCourse,
  clearCourseSearch,
  toggleCourseDropdown,
  onCourseInput,
  closeCourseDropdown,
  searchSchools,
  isSchoolSaved,
  toggleSave,
  viewSchool,
  resetSearch,
} = useSchools()

const { showSection, activeSection } = useNavigation()

const SEARCH_FLOW_SECTIONS = ['schoolDetailsSection']

const hasActiveFilters = computed(() =>
  Boolean(
    searchName.value.trim() ||
      searchCourse.value.trim() ||
      selectedCourse.value ||
      searchType.value ||
      placeQuery.value.trim() ||
      nearbyOrigin.value ||
      useRadius.value ||
      radiusKm.value !== 10 ||
      hasSearched.value ||
      placeError.value ||
      locationNote.value ||
      isLocating.value ||
      isMapOpen.value,
  ),
)

function handleResetSearch() {
  isMapOpen.value = false
  resetSearch()
}

watch(activeSection, (now, prev) => {
  if (now === 'schoolsSection' && !SEARCH_FLOW_SECTIONS.includes(prev)) {
    handleResetSearch()
  }
})

const pageItems = computed(() => {
  const total = totalPages.value
  const current = currentPage.value
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)

  const items = [1]
  const start = Math.max(2, current - 1)
  const end = Math.min(total - 1, current + 1)
  if (start > 2) items.push('…')
  for (let p = start; p <= end; p++) items.push(p)
  if (end < total - 1) items.push('…')
  items.push(total)
  return items
})

function changePage(page) {
  if (page === currentPage.value || page < 1 || page > totalPages.value) return
  goToPage(page)
  const el = resultsRef.value
  if (el) {
    const top = el.getBoundingClientRect().top + window.scrollY - 95
    window.scrollTo({ top, behavior: 'smooth' })
  }
}

function handleViewSchool(school) {
  viewSchool(school, showSection)
}

async function handlePinPicked(point) {
  isMapOpen.value = false
  await pinOrigin(point.lat, point.lng)
}

function handleSearch() {
  const text = placeQuery.value.trim()
  const needsLookup = text && (!nearbyOrigin.value || text !== nearbyOrigin.value.label)
  if (needsLookup) {
    findPlaces()
  } else {
    searchSchools()
  }
}

function handleOutsideClick(event) {
  if (placeResults.value.length && placeRef.value && !placeRef.value.contains(event.target)) {
    placeResults.value = []
  }
  if (isCourseDropdownOpen.value && dropdownRef.value && !dropdownRef.value.contains(event.target)) {
    closeCourseDropdown()
  }
}

onMounted(() => {
  handleResetSearch()
  document.addEventListener('click', handleOutsideClick)
})

onUnmounted(() => {
  document.removeEventListener('click', handleOutsideClick)
})
</script>

<template>
  <section id="schoolsSection" class="section">
    <div class="section-heading">
      <h1>Find schools by program</h1>
      <p>Choose a degree program to see schools that offer it.</p>
    </div>

    <div class="search-panel">
      <div class="form-group">
        <label for="schoolNameInput">University / School Name <span>(Optional)</span></label>
        <div class="course-input-container">
          <input
            id="schoolNameInput"
            v-model="searchName"
            type="text"
            placeholder="Search by school name or acronym (e.g., UP, UST)..."
            maxlength="100"
            autocomplete="off"
            @keyup.enter="handleSearch"
          />
          <div v-if="searchName" class="course-input-actions">
            <button
              type="button"
              class="course-clear-btn"
              title="Clear school name"
              @click="searchName = ''; handleSearch()"
            >
              ×
            </button>
          </div>
        </div>
      </div>

      <div class="form-group">
        <label for="courseSearchInput">Preferred Course / Program</label>
        <div ref="dropdownRef" class="course-dropdown-wrapper">
          <div class="course-input-container">
            <input
              id="courseSearchInput"
              v-model="searchCourse"
              type="text"
              placeholder="Search or select course (e.g., BSIT, BAComm)..."
              maxlength="100"
              autocomplete="off"
              @focus="isCourseDropdownOpen = true"
              @input="onCourseInput"
            />
            <div class="course-input-actions">
              <button
                v-if="searchCourse"
                type="button"
                class="course-clear-btn"
                title="Clear course"
                @click="clearCourseSearch"
              >
                ×
              </button>
              <button
                type="button"
                class="course-arrow-btn"
                :class="{ open: isCourseDropdownOpen }"
                title="Toggle dropdown"
                @click.stop="toggleCourseDropdown"
              >
                ▼
              </button>
            </div>
          </div>

          <div v-if="isCourseDropdownOpen" class="course-dropdown-menu">
            <div
              v-for="course in filteredCourses"
              :key="course.id"
              class="course-dropdown-item"
              :class="{ selected: selectedCourse && selectedCourse.id === course.id }"
              @click="selectCourse(course)"
            >
              <span class="course-name">{{ course.name }}</span>
              <span v-if="course.code" class="course-badge">{{ course.code }}</span>
            </div>
            <div v-if="isLoadingCourses && filteredCourses.length === 0" class="course-dropdown-empty">
              Loading courses...
            </div>
            <div v-else-if="filteredCourses.length === 0" class="course-dropdown-empty">
              No courses matching your search
            </div>
          </div>
        </div>
      </div>

      <div class="form-group">
        <label id="schoolTypeLabel">School Type <span>(Optional)</span></label>
        <AppSelect
          v-model="searchType"
          :options="TYPE_OPTIONS"
          aria-labelledby="schoolTypeLabel"
        />
      </div>

      <div class="form-group">
        <label for="placeInput">Starting Location <span>(Optional)</span></label>
        <div ref="placeRef" class="course-dropdown-wrapper">
          <div class="course-input-container">
            <input
              id="placeInput"
              v-model="placeQuery"
              type="text"
              placeholder="Search a place, or pin it on the map"
              autocomplete="off"
              @keyup.enter="handleSearch"
            />
            <div class="course-input-actions">
              <button
                v-if="placeQuery || nearbyOrigin"
                type="button"
                class="course-clear-btn"
                title="Clear location"
                @click="clearNearby"
              >
                ×
              </button>
              <button
                type="button"
                class="locate-btn"
                :class="{ active: isMapOpen }"
                title="Pick on map"
                aria-label="Pick on map"
                @click="isMapOpen = !isMapOpen"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z" />
                  <circle cx="12" cy="10" r="2.4" />
                </svg>
              </button>
              <button
                type="button"
                class="locate-btn"
                :disabled="isLocating"
                title="Use my location"
                aria-label="Use my location"
                @click="useMyLocation"
              >
                <span v-if="isLocating" class="locate-spinner" aria-hidden="true"></span>
                <svg
                  v-else
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="3.5" />
                  <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
                  <circle cx="12" cy="12" r="8" />
                </svg>
              </button>
            </div>
          </div>

          <div v-if="placeResults.length" class="course-dropdown-menu" role="listbox">
            <div
              v-for="place in placeResults"
              :key="place.id"
              class="course-dropdown-item"
              role="option"
              tabindex="0"
              :title="place.label"
              @click="chooseOrigin(place)"
              @keyup.enter="chooseOrigin(place)"
            >
              <span class="course-name">{{ place.label }}</span>
            </div>
          </div>
        </div>
      </div>

      <div class="search-panel-actions">
        <button
          type="button"
          class="primary-btn search-btn"
          :disabled="isSearchingSchools"
          title="Search schools"
          aria-label="Search schools"
          @click="handleSearch"
        >
          <span v-if="isSearchingSchools" class="search-btn-spinner" aria-hidden="true"></span>
          <svg
            v-else
            class="search-btn-icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.4"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
        </button>

        <button
          type="button"
          class="reset-search-btn"
          :disabled="isSearchingSchools || !hasActiveFilters"
          title="Reset all search filters"
          @click="handleResetSearch"
        >
          <svg
            class="reset-search-icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
            <path d="M3 3v5h5" />
          </svg>
          <span>Reset Search</span>
        </button>
      </div>

      <p v-if="placeError" class="place-error" role="alert">{{ placeError }}</p>
      <p v-else-if="locationNote" class="place-note">{{ locationNote }}</p>

      <MapPicker
        v-if="isMapOpen"
        :key="nearbyOrigin ? `${nearbyOrigin.lat},${nearbyOrigin.lng}` : 'new'"
        :center="nearbyOrigin ? { lat: nearbyOrigin.lat, lng: nearbyOrigin.lng } : undefined"
        :initial-pin="nearbyOrigin ? { lat: nearbyOrigin.lat, lng: nearbyOrigin.lng } : null"
        :label="nearbyOrigin ? nearbyOrigin.label : ''"
        @pick="handlePinPicked"
        @close="isMapOpen = false"
      />

      <div class="distance-row" :class="{ disabled: !nearbyOrigin }">
        <div class="distance-top">
          <label class="distance-toggle" for="useRadius">
            <input
              id="useRadius"
              v-model="useRadius"
              type="checkbox"
              :disabled="!nearbyOrigin"
              @change="toggleRadiusFilter"
            />
            <span class="distance-toggle-text">
              Only show schools within <strong>{{ radiusKm }} km</strong>
            </span>
            <span v-if="!nearbyOrigin" class="distance-hint">(set a starting location first)</span>
          </label>
          <button v-if="nearbyOrigin && !isMapOpen" type="button" class="view-map-link" @click="isMapOpen = true">
            View starting point on map
          </button>
        </div>
        <input
          id="radiusRange"
          v-model.number="radiusKm"
          type="range"
          min="1"
          max="30"
          step="1"
          aria-label="Distance range in kilometres"
          :disabled="!nearbyOrigin || !useRadius"
          @input="onRadiusChange"
        />
        <div class="distance-scale"><span>1 km</span><span>30 km</span></div>
        <p class="osm-credit">
          Place search and maps by
          <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a>
        </p>
      </div>
    </div>

    <div ref="resultsRef" class="search-message" v-if="!isSearchingSchools && searchMessage">
      {{ searchMessage }}
    </div>

    <div v-if="isSearchingSchools" class="school-grid">
      <SkeletonSchoolCard v-for="i in 6" :key="i" />
    </div>

    <template v-else-if="matchedSchools.length > 0">
      <div class="school-grid">
        <SchoolCard
          v-for="school in pagedSchools"
          :key="school.id"
          :school="school"
          :is-saved="isSchoolSaved(school.id)"
          :distance-km="school.distance_km"
          @view="handleViewSchool"
          @toggle-save="toggleSave"
        />
      </div>

      <nav v-if="totalPages > 1" class="pagination" aria-label="School results pages">
        <button
          type="button"
          class="page-btn page-nav"
          :disabled="currentPage === 1"
          @click="changePage(currentPage - 1)"
        >
          ‹ Prev
        </button>
        <template v-for="(item, idx) in pageItems" :key="`${item}-${idx}`">
          <span v-if="item === '…'" class="page-ellipsis">…</span>
          <button
            v-else
            type="button"
            class="page-btn"
            :class="{ active: item === currentPage }"
            :aria-current="item === currentPage ? 'page' : undefined"
            @click="changePage(item)"
          >
            {{ item }}
          </button>
        </template>
        <button
          type="button"
          class="page-btn page-nav"
          :disabled="currentPage === totalPages"
          @click="changePage(currentPage + 1)"
        >
          Next ›
        </button>
      </nav>
    </template>

    <div v-else-if="hasSearched" class="empty-state">
      <h3>No schools found</h3>
      <p>Try another course, school type, location, or a wider distance range.</p>
      <button
        type="button"
        class="empty-reset-btn"
        :disabled="isSearchingSchools"
        @click="handleResetSearch"
      >
        Reset Search
      </button>
    </div>
  </section>
</template>

<style scoped>
.locate-btn {
  width: 28px;
  height: 28px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: none;
  border-radius: 6px;
  background: none;
  color: var(--blue);
  cursor: pointer;
}

.locate-btn.active {
  background: #e2ecf7;
}

#placeInput {
  padding-right: 104px;
}

.locate-btn:hover:not(:disabled) {
  background: #e2ecf7;
}

.locate-btn:disabled {
  cursor: progress;
}

.locate-btn svg {
  width: 18px;
  height: 18px;
}

.locate-spinner {
  width: 14px;
  height: 14px;
  border: 2px solid #b7cde3;
  border-top-color: var(--blue);
  border-radius: 50%;
  animation: search-spin 0.7s linear infinite;
}

.distance-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px 16px;
  flex-wrap: wrap;
}

.view-map-link {
  padding: 0;
  border: none;
  background: none;
  color: var(--blue);
  font: inherit;
  font-size: 12px;
  font-weight: 700;
  text-decoration: underline;
  cursor: pointer;
}

.place-note {
  grid-column: 1 / -1;
  margin: 0;
  color: var(--muted);
  font-size: 12px;
}

.place-error {
  grid-column: 1 / -1;
  margin: 0;
  color: #b42318;
  font-size: 12px;
}

.distance-row {
  grid-column: 1 / -1;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.distance-toggle {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  font-weight: 400;
  color: var(--blue-dark);
  cursor: pointer;
}

.distance-toggle input[type='checkbox'] {
  width: 18px;
  height: 18px;
  padding: 0;
  margin: 0;
  accent-color: var(--blue);
  cursor: pointer;
}

.distance-toggle input[type='checkbox']:disabled {
  cursor: not-allowed;
}

.distance-hint {
  color: var(--muted);
}

.distance-row input[type='range'] {
  width: 100%;
  height: 24px;
  padding: 0;
  accent-color: var(--blue);
}

.distance-row input[type='range']:disabled {
  opacity: 0.45;
}

.distance-scale {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: var(--muted);
}

.osm-credit {
  margin: 0;
  font-size: 11px;
  color: var(--muted);
}

.osm-credit a {
  color: inherit;
}

.search-panel-actions {
  grid-column: 1 / -1;
  display: flex;
  align-items: center;
  gap: 10px;
}

.search-panel-actions .search-btn {
  grid-column: auto;
  width: auto;
  flex: 1;
  padding: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.search-btn:disabled {
  opacity: 0.75;
  cursor: progress;
  transform: none;
}

.reset-search-btn {
  height: 48px;
  padding: 0 14px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--input-bg);
  color: var(--text);
  font-family: inherit;
  font-size: 13.5px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  transition:
    background 0.2s ease,
    border-color 0.2s ease,
    color 0.2s ease,
    opacity 0.2s ease;
}

.reset-search-btn:hover:not(:disabled) {
  background: var(--surface-hover);
  border-color: var(--blue);
  color: var(--blue);
}

.reset-search-btn:disabled {
  opacity: 0.48;
  cursor: not-allowed;
}

.reset-search-icon {
  width: 15px;
  height: 15px;
  flex-shrink: 0;
}

.empty-reset-btn {
  margin-top: 16px;
  height: 40px;
  padding: 0 18px;
  border-radius: 8px;
  border: 1px solid var(--blue);
  background: var(--white);
  color: var(--blue);
  font-family: inherit;
  font-size: 13.5px;
  font-weight: 600;
  cursor: pointer;
  transition:
    background 0.2s ease,
    color 0.2s ease;
}

.empty-reset-btn:hover:not(:disabled) {
  background: var(--surface-hover);
  color: var(--blue-dark);
}

.empty-reset-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

@media (max-width: 900px) {
  .search-panel-actions {
    width: 100%;
  }

  .search-panel-actions .search-btn {
    width: auto;
    flex: 1;
  }

  .search-panel-actions .reset-search-btn {
    flex: 1;
  }
}

.search-btn-icon {
  width: 20px;
  height: 20px;
}

.search-btn-spinner {
  width: 18px;
  height: 18px;
  border: 2px solid rgba(255, 255, 255, 0.4);
  border-top-color: #fff;
  border-radius: 50%;
  animation: search-spin 0.7s linear infinite;
}

@keyframes search-spin {
  to {
    transform: rotate(360deg);
  }
}

.pagination {
  display: flex;
  justify-content: center;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 30px;
}

.page-btn {
  min-width: 38px;
  height: 38px;
  padding: 0 12px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--input-bg);
  color: var(--text);
  font-family: inherit;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.2s ease, border-color 0.2s ease, color 0.2s ease;
}

.page-btn:hover:not(:disabled):not(.active) {
  background: var(--surface-hover);
  border-color: var(--blue);
}

.page-btn.active {
  background: var(--blue);
  border-color: var(--blue);
  color: #fff;
  cursor: default;
}

.page-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.page-ellipsis {
  padding: 0 4px;
  color: var(--muted);
}
</style>
