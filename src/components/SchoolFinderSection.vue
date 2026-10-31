<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useSchools } from '../composables/useSchools'
import { useNavigation } from '../composables/useNavigation'
import SchoolCard from './SchoolCard.vue'
import SkeletonSchoolCard from './SkeletonSchoolCard.vue'
import AppSelect from './AppSelect.vue'

const dropdownRef = ref(null)
const resultsRef = ref(null)

const TYPE_OPTIONS = [
  { value: '', label: 'Public & Private' },
  { value: 'public', label: 'Public' },
  { value: 'private', label: 'Private' },
]

const {
  searchCourse,
  selectedCourse,
  searchLocation,
  searchType,
  nearbyOrigin,
  radiusKm,
  placeQuery,
  placeResults,
  placeError,
  isSearchingPlace,
  isLocating,
  findPlaces,
  chooseOrigin,
  useMyLocation,
  clearNearby,
  onRadiusChange,
  hasSearched,
  searchMessage,
  isCourseDropdownOpen,
  filteredCourses,
  isLoadingCourses,
  courseTag,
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

watch(activeSection, (now, prev) => {
  if (now === 'schoolsSection' && !SEARCH_FLOW_SECTIONS.includes(prev)) {
    resetSearch()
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

function handleOutsideClick(event) {
  if (isCourseDropdownOpen.value && dropdownRef.value && !dropdownRef.value.contains(event.target)) {
    closeCourseDropdown()
  }
}

onMounted(() => {
  resetSearch()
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
        <label for="courseSearchInput">Preferred Course / Program</label>
        <div ref="dropdownRef" class="course-dropdown-wrapper">
          <div class="course-input-container">
            <input
              id="courseSearchInput"
              v-model="searchCourse"
              type="text"
              placeholder="Search or select course (e.g., BSIT, BAComm)..."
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
        <label for="locationInput">Starting Location <span>(Optional)</span></label>
        <input
          id="locationInput"
          v-model="searchLocation"
          placeholder="Enter barangay or location"
          autocomplete="off"
          @keyup.enter="searchSchools"
        />
      </div>

      <button
        type="button"
        class="primary-btn search-btn"
        :disabled="isSearchingSchools"
        title="Search schools"
        aria-label="Search schools"
        @click="searchSchools"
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
    </div>

    <div class="nearby-panel">
      <div class="nearby-head">
        <h2>Find schools near you</h2>
        <p>Closest schools are always shown first.</p>
      </div>

      <div class="nearby-grid">
        <div class="form-group nearby-place">
          <label for="placeInput">Your location</label>
          <div class="nearby-input-row">
            <input
              id="placeInput"
              v-model="placeQuery"
              type="text"
              placeholder="Search a place, e.g. Biñan, Laguna"
              autocomplete="off"
              @keyup.enter="findPlaces"
            />
            <button type="button" class="nearby-btn" :disabled="isSearchingPlace" @click="findPlaces">
              {{ isSearchingPlace ? 'Searching…' : 'Search' }}
            </button>
            <button type="button" class="nearby-btn ghost" :disabled="isLocating" @click="useMyLocation">
              {{ isLocating ? 'Locating…' : '📍 Use my location' }}
            </button>
          </div>
          <ul v-if="placeResults.length" class="nearby-suggestions" role="listbox">
            <li
              v-for="place in placeResults"
              :key="place.id"
              role="option"
              tabindex="0"
              @click="chooseOrigin(place)"
              @keyup.enter="chooseOrigin(place)"
            >
              {{ place.label }}
            </li>
          </ul>
          <p v-if="placeError" class="nearby-error" role="alert">{{ placeError }}</p>
        </div>

        <div class="form-group nearby-range">
          <label for="radiusRange">
            Distance range: <strong>{{ radiusKm }} km</strong>
          </label>
          <input
            id="radiusRange"
            v-model.number="radiusKm"
            type="range"
            min="1"
            max="100"
            step="1"
            :disabled="!nearbyOrigin"
            @input="onRadiusChange"
          />
          <div class="nearby-range-scale"><span>1 km</span><span>100 km</span></div>
        </div>
      </div>

      <div v-if="nearbyOrigin" class="nearby-active">
        <span>Showing schools within {{ radiusKm }} km of <strong>{{ nearbyOrigin.label }}</strong></span>
        <button type="button" class="nearby-clear" @click="clearNearby">Clear</button>
      </div>
      <p class="nearby-credit">
        Place search by
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a>
      </p>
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
          :tag="courseTag"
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
    </div>
  </section>
</template>

<style scoped>
.nearby-panel {
  background: #fff;
  border: 1px solid var(--border);
  border-radius: 15px;
  padding: 24px 30px;
  margin-top: 16px;
}
.nearby-head h2 { margin: 0; font-size: 18px; color: var(--blue-dark); }
.nearby-head p { margin: 4px 0 16px; color: var(--muted); font-size: 13px; }
.nearby-grid { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); gap: 24px; align-items: start; }
.nearby-grid .form-group { margin-bottom: 0; }
.nearby-input-row { display: flex; gap: 8px; flex-wrap: wrap; }
.nearby-input-row input { flex: 1 1 200px; height: 48px; }
.nearby-btn {
  height: 48px; padding: 0 16px; border-radius: 8px; border: 1px solid var(--blue);
  background: var(--blue); color: #fff; font: inherit; font-weight: 600; font-size: 14px; cursor: pointer;
}
.nearby-btn.ghost { background: #fff; color: var(--blue-dark); border-color: var(--border); }
.nearby-btn:disabled { opacity: 0.6; cursor: progress; }
.nearby-suggestions {
  list-style: none; margin: 0; padding: 4px; border: 1px solid var(--border);
  border-radius: 8px; background: #fff; box-shadow: 0 6px 18px rgba(0,0,0,0.08);
}
.nearby-suggestions li { padding: 10px 12px; border-radius: 6px; cursor: pointer; font-size: 14px; }
.nearby-suggestions li:hover, .nearby-suggestions li:focus-visible { background: var(--pale); outline: none; }
.nearby-error { margin: 0; color: #b42318; font-size: 13px; }
.nearby-range input[type='range'] { width: 100%; height: 32px; accent-color: var(--blue); }
.nearby-range input[type='range']:disabled { opacity: 0.5; }
.nearby-range-scale { display: flex; justify-content: space-between; font-size: 12px; color: var(--muted); }
.nearby-active {
  display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap;
  margin-top: 16px; padding: 10px 14px; background: var(--pale); border-radius: 8px; font-size: 14px;
}
.nearby-clear { border: 0; background: none; color: var(--blue-dark); font: inherit; font-weight: 700; cursor: pointer; text-decoration: underline; }
.nearby-credit { margin: 12px 0 0; font-size: 12px; color: var(--muted); }
.nearby-credit a { color: inherit; }
@media (max-width: 900px) {
  .nearby-panel { padding: 20px; }
  .nearby-grid { grid-template-columns: 1fr; }
}
.search-btn {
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
  background: #fff;
  color: var(--blue-dark);
  font-family: inherit;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.2s ease, border-color 0.2s ease, color 0.2s ease;
}

.page-btn:hover:not(:disabled):not(.active) {
  background: var(--pale);
  border-color: var(--blue-light);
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
