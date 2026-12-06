<script setup>
import { ref, computed, watch } from 'vue'
import { useAuth } from '../../composables/useAuth'
import { useToast } from '../../composables/useToast'

const props = defineProps({
  courses: {
    type: Array,
    default: () => [],
  },
  schoolId: {
    type: [Number, String],
    default: null,
  },
})

const { currentUser, openAuthModal } = useAuth()
const { showToast } = useToast()
const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api'
const MAX_BOOKMARKS_PER_SCHOOL = 5
const bookmarkedCourseIds = ref(new Set())

const isStudent = computed(
  () => !!currentUser.value && (currentUser.value.role === 'student' || currentUser.value.role_id === 1),
)

const UNCATEGORIZED = 'none'
const activeCategory = ref('all')
const searchQuery = ref('')

function authHeaders() {
  const token = typeof localStorage !== 'undefined' ? localStorage.getItem('token') : null
  return {
    Accept: 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }
}

function getStorageKey() {
  const userPrefix = isStudent.value && currentUser.value?.id ? `student_${currentUser.value.id}` : 'guest'
  return props.schoolId
    ? `kolehiyohoo_saved_courses_${userPrefix}_${props.schoolId}`
    : `kolehiyohoo_saved_courses_${userPrefix}`
}

async function loadBookmarkedCourses() {
  if (typeof window === 'undefined') return

  // Institution and administrator accounts cannot bookmark programs
  if (currentUser.value && !isStudent.value) {
    bookmarkedCourseIds.value = new Set()
    try {
      const staleKey = props.schoolId
        ? `kolehiyohoo_saved_courses_student_${currentUser.value.id}_${props.schoolId}`
        : `kolehiyohoo_saved_courses_student_${currentUser.value.id}`
      localStorage.removeItem(staleKey)
    } catch {
      // ignore
    }
    return
  }

  const currentKey = getStorageKey()
  try {
    const raw = localStorage.getItem(currentKey)
    if (raw) {
      const arr = JSON.parse(raw)
      bookmarkedCourseIds.value = new Set(arr)
    } else {
      bookmarkedCourseIds.value = new Set()
    }
  } catch {
    bookmarkedCourseIds.value = new Set()
  }

  // Sync with student's saved courses from server if logged in
  if (isStudent.value && currentUser.value?.id && props.schoolId) {
    try {
      const res = await fetch(`${API_BASE}/universities/${props.schoolId}/saved-courses`, {
        headers: authHeaders(),
      })
      if (res.ok) {
        const body = await res.json()
        const serverIds = body.data || []
        // Server data is authoritative for logged-in students (FUN-07)
        const authoritativeSet = new Set(serverIds)
        bookmarkedCourseIds.value = authoritativeSet
        localStorage.setItem(currentKey, JSON.stringify([...authoritativeSet]))
      }
    } catch {
      // offline / cache fallback for initial fetch
    }
  }
}

watch(
  () => props.schoolId,
  () => {
    activeCategory.value = 'all'
    searchQuery.value = ''
  },
)

watch(
  () => [props.schoolId, currentUser.value?.id, isStudent.value],
  () => {
    loadBookmarkedCourses()
  },
  { immediate: true },
)

function isBookmarked(courseId) {
  return bookmarkedCourseIds.value.has(courseId)
}

async function toggleCourseBookmark(course, event) {
  if (event) {
    event.stopPropagation()
  }

  if (!currentUser.value) {
    openAuthModal('login', 'student')
    return
  }

  if (!isStudent.value) {
    showToast('Only student accounts can bookmark programs.', 'Action Restricted')
    return
  }

  const courseId = course.id
  const nextSet = new Set(bookmarkedCourseIds.value)
  const isCurrentlySaved = nextSet.has(courseId)

  if (!isCurrentlySaved && nextSet.size >= MAX_BOOKMARKS_PER_SCHOOL) {
    showToast(
      `You can bookmark a maximum of ${MAX_BOOKMARKS_PER_SCHOOL} programs for this university.`,
      'Limit Reached',
    )
    return
  }

  if (isCurrentlySaved) {
    nextSet.delete(courseId)
  } else {
    nextSet.add(courseId)
  }
  bookmarkedCourseIds.value = nextSet

  // Persist to student-scoped localStorage
  try {
    localStorage.setItem(getStorageKey(), JSON.stringify([...nextSet]))
  } catch {
    // ignore local storage error
  }

  // Sync save count with database
  if (props.schoolId) {
    try {
      const res = await fetch(
        `${API_BASE}/universities/${props.schoolId}/courses/${courseId}/interest`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...authHeaders(),
          },
          body: JSON.stringify({ interested: !isCurrentlySaved }),
        },
      )

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}))
        // Revert optimistic update
        if (isCurrentlySaved) {
          nextSet.add(courseId)
        } else {
          nextSet.delete(courseId)
        }
        bookmarkedCourseIds.value = new Set(nextSet)
        try {
          localStorage.setItem(getStorageKey(), JSON.stringify([...nextSet]))
        } catch {
          // ignore
        }
        showToast(errJson.message || 'Unable to update bookmark.', 'Limit Reached')
      }
    } catch {
      if (isCurrentlySaved) {
        nextSet.add(courseId)
      } else {
        nextSet.delete(courseId)
      }
      bookmarkedCourseIds.value = new Set(nextSet)
      try {
        localStorage.setItem(getStorageKey(), JSON.stringify([...nextSet]))
      } catch {
        // ignore
      }
      showToast('Network error: Could not synchronize bookmark with server.', 'Sync Failed')
    }
  }
}

function categoryKey(course) {
  return course.category ? String(course.category.id) : UNCATEGORIZED
}

// Available course categories
const categories = computed(() => {
  const map = new Map()
  for (const course of props.courses) {
    const key = categoryKey(course)
    if (!map.has(key)) {
      map.set(key, {
        key,
        name: course.category?.name || 'Other Programs',
        description: course.category?.description || '',
        count: 0,
      })
    }
    map.get(key).count++
  }
  return [...map.values()].sort((a, b) => {
    if (a.key === UNCATEGORIZED) return 1
    if (b.key === UNCATEGORIZED) return -1
    return a.name.localeCompare(b.name)
  })
})

const activeCategoryInfo = computed(() =>
  categories.value.find((c) => c.key === activeCategory.value),
)

const visibleCourses = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  let list =
    activeCategory.value === 'all'
      ? [...props.courses]
      : props.courses.filter((c) => categoryKey(c) === activeCategory.value)

  if (q) {
    list = list.filter((c) => {
      const name = (c.name || '').toLowerCase()
      const code = (c.code || '').toLowerCase()
      const catName = (c.category?.name || '').toLowerCase()
      const catDesc = (c.category?.description || '').toLowerCase()
      return name.includes(q) || code.includes(q) || catName.includes(q) || catDesc.includes(q)
    })
  }

  return list.sort((a, b) => {
    const aSaved = bookmarkedCourseIds.value.has(a.id)
    const bSaved = bookmarkedCourseIds.value.has(b.id)

    // Bookmarked/interested courses move to the top!
    if (aSaved && !bSaved) return -1
    if (!aSaved && bSaved) return 1

    const catA = a.category?.name || '\uffff'
    const catB = b.category?.name || '\uffff'
    return catA.localeCompare(catB) || a.name.localeCompare(b.name)
  })
})

function categoryLabel(course) {
  return course.category?.description || course.category?.name || 'Other Programs'
}

function yearsLabel(years) {
  if (!years) return null
  return `${years} Year${years === 1 ? '' : 's'}`
}
</script>

<template>
  <div class="programs-layout">
    <aside class="category-sidebar">
      <p class="category-sidebar-title">CHOOSE A CATEGORY</p>
      <button
        type="button"
        class="category-item"
        :class="{ active: activeCategory === 'all' }"
        @click="activeCategory = 'all'"
      >
        <span class="category-item-text">
          <strong>All Programs</strong>
          <small>View all programs offered</small>
        </span>
        <span class="category-count">{{ courses.length }}</span>
      </button>
      <button
        v-for="cat in categories"
        :key="cat.key"
        type="button"
        class="category-item"
        :class="{ active: activeCategory === cat.key }"
        @click="activeCategory = cat.key"
      >
        <span class="category-item-text">
          <strong>{{ cat.name }}</strong>
          <small v-if="cat.description">{{ cat.description }}</small>
        </span>
        <span class="category-count">{{ cat.count }}</span>
      </button>
    </aside>

    <div class="programs-main">
      <div class="programs-header-row">
        <h2 class="programs-heading">
          {{ activeCategory === 'all' ? 'ALL PROGRAMS' : activeCategoryInfo?.name?.toUpperCase() }}
        </h2>
        <div class="programs-header-actions">
          <div class="programs-search-box">
            <svg
              class="programs-search-icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
            <input
              id="programSearchInput"
              v-model="searchQuery"
              type="text"
              class="programs-search-input"
              placeholder="Search programs (e.g. Architecture, BSCS)..."
              aria-label="Search programs"
              maxlength="100"
              autocomplete="off"
            />
            <button
              v-if="searchQuery"
              type="button"
              class="programs-search-clear"
              title="Clear program search"
              aria-label="Clear program search"
              @click="searchQuery = ''"
            >
              ×
            </button>
          </div>
          <span
            v-if="!currentUser || isStudent"
            class="bookmark-cap-badge"
            :class="{ 'is-limit': bookmarkedCourseIds.size >= MAX_BOOKMARKS_PER_SCHOOL }"
            :title="`You have saved ${bookmarkedCourseIds.size} of ${MAX_BOOKMARKS_PER_SCHOOL} allowed programs for this school.`"
          >
            <svg
              class="badge-icon"
              viewBox="0 0 24 24"
              fill="currentColor"
              stroke="currentColor"
              stroke-width="1.5"
              aria-hidden="true"
            >
              <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
            </svg>
            <span>Saved: {{ bookmarkedCourseIds.size }} / {{ MAX_BOOKMARKS_PER_SCHOOL }}</span>
          </span>
        </div>
      </div>

      <div v-if="visibleCourses.length" class="program-grid">
        <article
          v-for="course in visibleCourses"
          :key="course.id"
          class="program-card"
          :class="{ 'is-bookmarked': isBookmarked(course.id) }"
          role="button"
          tabindex="0"
          :aria-pressed="isBookmarked(course.id)"
          @click="toggleCourseBookmark(course)"
          @keydown.enter.prevent="toggleCourseBookmark(course)"
          @keydown.space.prevent="toggleCourseBookmark(course)"
        >
          <div class="program-card-header">
            <p class="program-card-category">{{ categoryLabel(course) }}</p>
            <button
              type="button"
              class="bookmark-icon-btn"
              :class="{ active: isBookmarked(course.id) }"
              :title="!isStudent && currentUser ? 'Only student accounts can bookmark courses' : (isBookmarked(course.id) ? 'Remove course from your shortlist' : 'Save / show interest in this course')"
              :aria-label="isBookmarked(course.id) ? 'Saved' : 'Save course'"
              @click.stop="toggleCourseBookmark(course, $event)"
            >
              <svg
                class="bookmark-svg"
                viewBox="0 0 24 24"
                :fill="isBookmarked(course.id) ? 'currentColor' : 'none'"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
              </svg>
              <span v-if="isBookmarked(course.id)" class="saved-tag">Saved</span>
            </button>
          </div>
          <h3 class="program-card-name">{{ course.name }}</h3>
          <p v-if="yearsLabel(course.completion_year)" class="program-card-meta">
            <svg
              class="program-card-icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <rect x="3" y="4" width="18" height="18" rx="2" />
              <path d="M16 2v4M8 2v4M3 10h18" />
            </svg>
            {{ yearsLabel(course.completion_year) }}
          </p>
        </article>
      </div>
      <p v-else-if="searchQuery.trim()" class="programs-empty">
        No programs matching "{{ searchQuery.trim() }}".
        <button type="button" class="clear-search-link" @click="searchQuery = ''">Clear search</button>
      </p>
      <p v-else class="programs-empty">No programs listed yet.</p>
    </div>
  </div>
</template>

<style scoped>
.programs-layout {
  display: grid;
  grid-template-columns: 270px 1fr;
  min-height: 480px;
}

.category-sidebar {
  border-right: 1px solid var(--border);
  padding: 28px 16px 28px 20px;
}

.category-sidebar-title {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.5px;
  color: var(--blue);
  margin-bottom: 12px;
}

.category-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding: 10px 12px;
  background: none;
  border: none;
  border-radius: 8px;
  cursor: pointer;
  text-align: left;
  margin-bottom: 4px;
  transition: background 0.15s ease;
}

.category-item:hover {
  background: var(--surface-hover, #f0f4f9);
}

.category-item.active {
  background: var(--surface-hover, #e8f1fb);
}

.category-item.active strong {
  color: var(--blue);
}

.category-item-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding-right: 8px;
}

.category-item-text strong {
  font-size: 13px;
  color: var(--text);
  line-height: 1.3;
}

.category-item-text small {
  font-size: 11px;
  color: var(--muted);
  line-height: 1.3;
}

.category-count {
  font-size: 12px;
  font-weight: 600;
  color: var(--muted);
  background: var(--input-bg, #f0f4f9);
  border-radius: 12px;
  padding: 2px 7px;
  flex-shrink: 0;
}

.category-item.active .category-count {
  min-width: 26px;
  text-align: center;
  font-size: 11px;
  font-weight: 700;
  color: #ffffff;
  background: var(--blue);
  border: 1px solid var(--blue);
  border-radius: 20px;
  padding: 2px 7px;
}

.programs-main {
  padding: 28px 32px 36px;
  min-width: 0;
}

.programs-header-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 22px;
  flex-wrap: wrap;
}

.programs-heading {
  font-family: inherit;
  font-size: 22px;
  font-weight: 800;
  letter-spacing: 0.5px;
  color: var(--blue-dark);
  margin-bottom: 0;
}

.programs-header-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.programs-search-box {
  position: relative;
  display: flex;
  align-items: center;
  width: 280px;
  max-width: 100%;
}

.programs-search-icon {
  position: absolute;
  left: 11px;
  width: 15px;
  height: 15px;
  color: var(--muted);
  pointer-events: none;
}

.programs-search-input {
  width: 100%;
  height: 36px;
  padding: 6px 30px 6px 34px;
  font-size: 13px;
  border: 1px solid var(--border);
  border-radius: 9999px;
  background: var(--input-bg, #f8fafc);
  color: var(--text);
  outline: none;
  transition: border-color 0.15s ease, box-shadow 0.15s ease, background 0.15s ease;
}

.programs-search-input:focus {
  border-color: var(--border-focus, var(--blue));
  background: var(--white, #ffffff);
  box-shadow: 0 0 0 3px rgba(37, 99, 166, 0.12);
}

.programs-search-clear {
  position: absolute;
  right: 8px;
  width: 20px;
  height: 20px;
  border: none;
  background: transparent;
  color: var(--muted);
  font-size: 16px;
  line-height: 1;
  border-radius: 50%;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.programs-search-clear:hover {
  color: var(--text);
  background: var(--surface-hover, #e2e8f0);
}

.clear-search-link {
  margin-left: 6px;
  background: none;
  border: none;
  color: var(--blue);
  font-weight: 600;
  cursor: pointer;
  text-decoration: underline;
  padding: 0;
}

.bookmark-cap-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 700;
  color: var(--blue);
  background: var(--surface-hover, #eff6ff);
  border: 1px solid var(--border);
  border-radius: 9999px;
  padding: 5px 12px;
  transition: all 0.2s ease;
}

.bookmark-cap-badge.is-limit {
  color: #b45309;
  background: #fef3c7;
  border-color: #fde68a;
}

.badge-icon {
  width: 14px;
  height: 14px;
  flex-shrink: 0;
}

.program-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 18px;
}

.program-card {
  display: flex;
  flex-direction: column;
  min-height: 150px;
  padding: 20px;
  background: var(--white);
  border: 1px solid var(--border);
  border-radius: 12px;
  cursor: pointer;
  transition: all 0.2s ease;
  user-select: none;
}

.program-card:hover {
  border-color: var(--blue);
  transform: translateY(-2px);
  box-shadow: var(--shadow-sm, 0 6px 18px rgba(18, 52, 91, 0.06));
}

.program-card.is-bookmarked {
  border-color: var(--blue);
  background: var(--surface-hover, #f8fbff);
  box-shadow: 0 4px 14px rgba(37, 99, 235, 0.1);
}

.program-card-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 8px;
  margin-bottom: 8px;
}

.bookmark-icon-btn {
  background: transparent;
  border: none;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 6px;
  color: var(--muted);
  border-radius: 6px;
  transition: all 0.15s ease;
}

.bookmark-icon-btn:hover {
  color: var(--blue);
  background: var(--surface-hover);
}

.bookmark-icon-btn.active {
  color: var(--blue);
  background: var(--surface-hover);
}

.bookmark-svg {
  width: 16px;
  height: 16px;
}

.saved-tag {
  font-size: 11px;
  font-weight: 700;
  color: #2563eb;
}

.program-card-category {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.4px;
  text-transform: uppercase;
  color: var(--muted);
  margin-bottom: 0;
}

.program-card-name {
  font-size: 16px;
  line-height: 1.4;
  color: var(--text);
  margin-bottom: 16px;
}

.program-card-meta {
  margin-top: auto;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--muted);
}

.program-card-icon {
  width: 15px;
  height: 15px;
}

.programs-empty {
  color: var(--muted);
  font-size: 14px;
}

@media (max-width: 1100px) {
  .program-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 900px) {
  .programs-layout {
    grid-template-columns: 1fr;
  }

  .category-sidebar {
    position: static;
    max-height: none;
    border-right: none;
    border-bottom: 1px solid var(--border);
    flex-direction: row;
    overflow-x: auto;
    padding: 16px;
  }

  .category-sidebar-title {
    display: none;
  }

  .category-item {
    flex: 0 0 auto;
    width: auto;
    align-items: center;
  }

  .category-item-text small {
    display: none;
  }

  .programs-main {
    padding: 22px 18px 28px;
  }
}

@media (max-width: 600px) {
  .program-grid {
    grid-template-columns: 1fr;
  }
}
</style>
