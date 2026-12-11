<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useAdmin } from '../../composables/useAdmin'
import { useToast } from '../../composables/useToast'
import { useDialogFocus } from '../../composables/useDialogFocus'
import { parseBulkCourses } from '../../utils/parseBulkCourses'
import AppSelect from '../AppSelect.vue'

const {
  courses,
  courseCategories,
  isLoadingCourses,
  hasFetchedCourses,
  fetchCourses,
  fetchCourseCategories,
  bulkCreateCourses,
  createCourse,
  updateCourse,
  deleteCourse,
  pendingCourseProgramRequests,
  isLoadingCourseProgramRequests,
  fetchCourseProgramRequests,
  reviewCourseProgramRequest,
} = useAdmin()

const { showToast } = useToast()

const searchQuery = ref('')
const selectedCategory = ref('all')
const sortOrder = ref('name_asc')
const ITEMS_PER_PAGE = 15
const currentPage = ref(1)
const isRefreshing = ref(false)
const isBulkImportOpen = ref(false)
const bulkImportText = ref('')
const bulkImportError = ref('')
const isBulkImporting = ref(false)

// Add / Edit Modal State
const isFormModalOpen = ref(false)
const isEditing = ref(false)
const editingCourseId = ref(null)
const isSavingCourse = ref(false)
const formErrors = reactive({
  course_name: '',
  category_id: '',
  completion_year: '',
})

const courseForm = reactive({
  course_name: '',
  category_id: '',
  completion_year: 4,
})
const bulkImportDialogRef = ref(null)

// Delete Modal State
const isDeleteModalOpen = ref(false)
const courseToDelete = ref(null)
const isDeletingCourse = ref(false)
const reviewingCourseRequestId = ref(null)
const isBulkDeleteMode = ref(false)
const isUniversitiesModalOpen = ref(false)
const selectedCourseUniversities = ref(null)

const formDialogRef = ref(null)
const deleteDialogRef = ref(null)
const universitiesDialogRef = ref(null)

const untaggedCourseCount = computed(
  () => courses.value.filter((course) => Number(course.university_count) === 0).length,
)

const SORT_OPTIONS = [
  { value: 'name_asc', label: 'Course Name (A–Z)' },
  { value: 'name_desc', label: 'Course Name (Z–A)' },
  { value: 'offering_desc', label: 'Most Universities Offering' },
  { value: 'offering_asc', label: 'Least Universities Offering' },
  { value: 'years_desc', label: 'Duration (Longest First)' },
  { value: 'years_asc', label: 'Duration (Shortest First)' },
]

const categoryFilterOptions = computed(() => {
  const base = [{ value: 'all', label: 'All Categories' }]
  if (!courseCategories.value) return base
  return [
    ...base,
    ...courseCategories.value.map((cat) => ({
      value: String(cat.id),
      label: cat.name,
    })),
  ]
})

const categorySelectOptions = computed(() => {
  if (!courseCategories.value) return []
  return courseCategories.value.map((cat) => ({
    value: String(cat.id),
    label: cat.name,
  }))
})

watch([searchQuery, selectedCategory, sortOrder], () => {
  currentPage.value = 1
})

onMounted(() => {
  if (!hasFetchedCourses.value) {
    fetchCourses()
  }
  if (!courseCategories.value || courseCategories.value.length === 0) {
    fetchCourseCategories()
  }
  fetchCourseProgramRequests()
})

async function handleRefresh() {
  if (isRefreshing.value || isLoadingCourses.value) return
  isRefreshing.value = true
  try {
    await fetchCourses(true)
    await fetchCourseCategories()
    showToast('Courses catalog refreshed.', 'Success')
  } finally {
    isRefreshing.value = false
  }
}

// Filtering & Sorting
const filteredCourses = computed(() => {
  const query = searchQuery.value.trim().toLowerCase()
  const cat = selectedCategory.value

  const list = courses.value.filter((course) => {
    // Search query matching course name or short code
    if (query) {
      const name = (course.name || '').toLowerCase()
      const code = (course.code || '').toLowerCase()
      const categoryName = (course.category?.name || '').toLowerCase()

      const matches = name.includes(query) || code.includes(query) || categoryName.includes(query)
      if (!matches) return false
    }

    // Category filter
    if (cat !== 'all') {
      const courseCatId = String(course.category?.id || '')
      if (courseCatId !== cat) return false
    }

    return true
  })

  return list.sort((a, b) => {
    if (sortOrder.value === 'name_asc') {
      return (a.name || '').localeCompare(b.name || '')
    }
    if (sortOrder.value === 'name_desc') {
      return (b.name || '').localeCompare(a.name || '')
    }
    if (sortOrder.value === 'offering_desc') {
      return (b.university_count || 0) - (a.university_count || 0)
    }
    if (sortOrder.value === 'offering_asc') {
      return (a.university_count || 0) - (b.university_count || 0)
    }
    if (sortOrder.value === 'years_desc') {
      return (b.completion_year || 0) - (a.completion_year || 0)
    }
    if (sortOrder.value === 'years_asc') {
      return (a.completion_year || 0) - (b.completion_year || 0)
    }
    return 0
  })
})

const totalPages = computed(() => Math.ceil(filteredCourses.value.length / ITEMS_PER_PAGE) || 1)

const paginatedCourses = computed(() => {
  const start = (currentPage.value - 1) * ITEMS_PER_PAGE
  return filteredCourses.value.slice(start, start + ITEMS_PER_PAGE)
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

const paginationInfo = computed(() => {
  const total = filteredCourses.value.length
  if (total === 0) return ''
  const start = (currentPage.value - 1) * ITEMS_PER_PAGE + 1
  const end = Math.min(currentPage.value * ITEMS_PER_PAGE, total)
  return `Showing ${start}–${end} of ${total} course${total === 1 ? '' : 's'}`
})

function changePage(page) {
  if (typeof page !== 'number') return
  if (page < 1 || page > totalPages.value) return
  currentPage.value = page
}

function resetFilters() {
  searchQuery.value = ''
  selectedCategory.value = 'all'
  sortOrder.value = 'name_asc'
}

// Modal Form Operations
function openAddCourseModal() {
  isEditing.value = false
  editingCourseId.value = null
  courseForm.course_name = ''
  courseForm.category_id = courseCategories.value?.[0]?.id ? String(courseCategories.value[0].id) : ''
  courseForm.completion_year = 4
  formErrors.course_name = ''
  formErrors.category_id = ''
  formErrors.completion_year = ''
  isFormModalOpen.value = true
}

function openEditCourseModal(course) {
  isEditing.value = true
  editingCourseId.value = course.id
  courseForm.course_name = course.name || ''
  courseForm.category_id = course.category?.id ? String(course.category.id) : ''
  courseForm.completion_year = course.completion_year || 4
  formErrors.course_name = ''
  formErrors.category_id = ''
  formErrors.completion_year = ''
  isFormModalOpen.value = true
}

function closeFormModal() {
  isFormModalOpen.value = false
  editingCourseId.value = null
}

function validateCourseName() {
  if (!courseForm.course_name.trim()) {
    formErrors.course_name = 'Course name is required.'
    return false
  } else if (courseForm.course_name.trim().length < 2) {
    formErrors.course_name = 'Course name must be at least 2 characters.'
    return false
  }
  formErrors.course_name = ''
  return true
}

function onCourseNameInput() {
  if (formErrors.course_name) {
    validateCourseName()
  }
}

function validateCourseForm() {
  let isValid = true
  formErrors.course_name = ''
  formErrors.category_id = ''
  formErrors.completion_year = ''

  if (!validateCourseName()) {
    isValid = false
  }

  if (!courseForm.category_id) {
    formErrors.category_id = 'Please select a course category.'
    isValid = false
  }

  if (courseForm.completion_year != null) {
    const yr = Number(courseForm.completion_year)
    if (Number.isNaN(yr) || yr < 1 || yr > 10) {
      formErrors.completion_year = 'Completion years must be between 1 and 10.'
      isValid = false
    }
  }

  return isValid
}

async function handleSaveCourse() {
  if (!validateCourseForm()) return

  isSavingCourse.value = true

  const payload = {
    course_name: courseForm.course_name.trim(),
    category_id: Number(courseForm.category_id),
    completion_year: courseForm.completion_year ? Number(courseForm.completion_year) : null,
  }

  try {
    if (isEditing.value && editingCourseId.value) {
      const res = await updateCourse(editingCourseId.value, payload)
      if (res.success) {
        showToast(`Course "${payload.course_name}" updated successfully.`, 'Success')
        closeFormModal()
      } else {
        showToast(res.message || 'Failed to update course.', 'Error')
      }
    } else {
      const res = await createCourse(payload)
      if (res.success) {
        showToast(`Course "${payload.course_name}" created successfully.`, 'Success')
        closeFormModal()
      } else {
        showToast(res.message || 'Failed to create course.', 'Error')
      }
    }
  } finally {
    isSavingCourse.value = false
  }
}

const bulkPreviewCount = computed(() => parseBulkCourses(bulkImportText.value).length)

function openBulkImportModal() {
  bulkImportText.value = ''
  bulkImportError.value = ''
  isBulkImportOpen.value = true
}

function closeBulkImportModal() {
  if (!isBulkImporting.value) isBulkImportOpen.value = false
}

async function handleBulkImport() {
  const coursesToImport = parseBulkCourses(bulkImportText.value)
  if (!coursesToImport.length) {
    bulkImportError.value = 'Paste at least one course list section before importing.'
    return
  }

  bulkImportError.value = ''
  isBulkImporting.value = true
  try {
    const result = await bulkCreateCourses(coursesToImport)
    showToast(result.message, result.success ? 'Success' : 'Error')
    if (result.success) closeBulkImportModal()
  } finally {
    isBulkImporting.value = false
  }
}

// Delete Operations
function promptDeleteCourse(course) {
  isBulkDeleteMode.value = false
  courseToDelete.value = course
  isDeleteModalOpen.value = true
}

function promptDeleteUntaggedCourses() {
  isBulkDeleteMode.value = true
  courseToDelete.value = null
  isDeleteModalOpen.value = true
}

function closeDeleteModal() {
  isDeleteModalOpen.value = false
  courseToDelete.value = null
  isBulkDeleteMode.value = false
}

function openUniversitiesModal(course) {
  selectedCourseUniversities.value = course
  isUniversitiesModalOpen.value = true
}

function closeUniversitiesModal() {
  isUniversitiesModalOpen.value = false
  selectedCourseUniversities.value = null
}

function formatRequestedAt(value) {
  if (!value) return 'Date unavailable'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'Date unavailable' : date.toLocaleString()
}

async function handleCourseRequestReview(programRequest, decision) {
  if (reviewingCourseRequestId.value !== null) return
  reviewingCourseRequestId.value = programRequest.id

  try {
    const result = await reviewCourseProgramRequest(programRequest.id, decision)
    if (!result.success) {
      showToast(result.message || 'Could not review program request.', 'Error')
      return
    }

    showToast(
      result.message,
      decision === 'approve' && !result.institutionNotified ? 'Error' : 'Success',
    )
  } finally {
    reviewingCourseRequestId.value = null
  }
}

useDialogFocus(formDialogRef, isFormModalOpen, closeFormModal)
useDialogFocus(deleteDialogRef, isDeleteModalOpen, closeDeleteModal)
useDialogFocus(bulkImportDialogRef, isBulkImportOpen, closeBulkImportModal)
useDialogFocus(universitiesDialogRef, isUniversitiesModalOpen, closeUniversitiesModal)

async function handleConfirmDelete() {
  if (!isBulkDeleteMode.value && !courseToDelete.value) return
  isDeletingCourse.value = true

  try {
    if (isBulkDeleteMode.value) {
      const untaggedCourses = courses.value.filter(
        (course) => Number(course.university_count) === 0,
      )
      let deletedCount = 0
      let failedCount = 0

      for (const course of untaggedCourses) {
        const result = await deleteCourse(course.id)
        if (result.success) {
          deletedCount += 1
        } else {
          failedCount += 1
        }
      }

      closeDeleteModal()
      if (failedCount > 0) {
        showToast(
          `Removed ${deletedCount} untagged course${deletedCount === 1 ? '' : 's'}; ${failedCount} could not be removed.`,
          'Error',
        )
      } else {
        showToast(
          `Removed ${deletedCount} untagged course${deletedCount === 1 ? '' : 's'}.`,
          'Success',
        )
      }
      return
    }

    const res = await deleteCourse(courseToDelete.value.id)
    if (res.success) {
      showToast('Course removed successfully.', 'Success')
      closeDeleteModal()
    } else {
      showToast(res.message || 'Could not delete course.', 'Error')
    }
  } finally {
    isDeletingCourse.value = false
  }
}
</script>

<template>
  <section class="tab-content courses-content">
    <div class="admin-tab-topbar">
      <div class="admin-tab-heading">
        <h2>Academic Courses</h2>
        <p>Manage standardized college course catalog, curriculum completion years, and offering universities.</p>
      </div>

      <div class="actions-header-row">
        <button
          type="button"
          class="primary-btn add-course-btn bulk-import-btn"
          @click="openBulkImportModal"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M12 3v12M7 10l5 5 5-5M5 21h14" />
          </svg>
          <span>Bulk Import Courses</span>
        </button>
        <button
          type="button"
          class="primary-btn add-course-btn remove-untagged-btn"
          :disabled="isLoadingCourses || isDeletingCourse || untaggedCourseCount === 0"
          @click="promptDeleteUntaggedCourses"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="3 6 5 6 21 6" />
            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
          </svg>
          <span>Remove Untagged Courses ({{ untaggedCourseCount }})</span>
        </button>
        <button
          type="button"
          class="primary-btn add-course-btn"
          @click="openAddCourseModal"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
          <span>Add Course</span>
        </button>
      </div>
    </div>

    <section
      v-if="isLoadingCourseProgramRequests || pendingCourseProgramRequests.length"
      class="course-program-requests"
      aria-labelledby="course-program-requests-heading"
      aria-live="polite"
    >
      <div class="course-program-requests-heading">
        <div>
          <h3 id="course-program-requests-heading">Institution Program Requests</h3>
          <p>Review programs that institutions requested to add to the shared catalog.</p>
        </div>
        <span class="course-program-request-count">{{ pendingCourseProgramRequests.length }} pending</span>
      </div>

      <p v-if="isLoadingCourseProgramRequests && !pendingCourseProgramRequests.length" class="course-program-empty">
        Loading program requests…
      </p>
      <div v-else-if="pendingCourseProgramRequests.length" class="course-program-request-list">
        <article
          v-for="programRequest in pendingCourseProgramRequests"
          :key="programRequest.id"
          class="course-program-request"
        >
          <div class="course-program-request-info">
            <strong>{{ programRequest.course_name }}</strong>
            <span>
              {{ programRequest.category_name || 'General' }}
              <template v-if="programRequest.university_name"> · {{ programRequest.university_name }}</template>
            </span>
            <small>
              Requested by {{ programRequest.requested_by || programRequest.institution_name || 'Institution' }}
              · {{ formatRequestedAt(programRequest.requested_at) }}
            </small>
          </div>
          <div class="course-program-request-actions">
            <button
              type="button"
              class="request-action-btn request-approve-btn"
              :disabled="reviewingCourseRequestId !== null"
              @click="handleCourseRequestReview(programRequest, 'approve')"
            >
              {{ reviewingCourseRequestId === programRequest.id ? 'Working…' : 'Approve & Add' }}
            </button>
            <button
              type="button"
              class="request-action-btn request-reject-btn"
              :disabled="reviewingCourseRequestId !== null"
              @click="handleCourseRequestReview(programRequest, 'reject')"
            >
              Decline
            </button>
          </div>
        </article>
      </div>
    </section>

    <!-- Filters & Search Toolbar -->
    <div class="filters-row">
      <button
        type="button"
        class="refresh-btn"
        :disabled="isRefreshing || isLoadingCourses"
        title="Refresh courses list"
        @click="handleRefresh"
      >
        <svg
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          :class="{ 'spin-icon': isRefreshing || isLoadingCourses }"
        >
          <path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67" />
        </svg>
        <span>{{ isRefreshing ? 'Refreshing...' : 'Refresh' }}</span>
      </button>

      <div class="admin-search-box">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="11" cy="11" r="8" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
        <input
          v-model="searchQuery"
          type="text"
          placeholder="Search courses by name or abbreviation..."
          maxlength="100"
        />
      </div>

      <div class="admin-type-filter">
        <AppSelect v-model="selectedCategory" :options="categoryFilterOptions" />
      </div>

      <div class="admin-type-filter">
        <AppSelect v-model="sortOrder" :options="SORT_OPTIONS" />
      </div>
    </div>

    <!-- Empty State: Zero Courses in DB -->
    <div v-if="!isLoadingCourses && courses.length === 0" class="empty-state-large">
      <div class="empty-icon-shield">
        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
          <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
        </svg>
      </div>
      <h4>No Courses Found</h4>
      <p>There are no courses in the catalog yet. Click "+ Add Course" to add one.</p>
      <button type="button" class="primary-btn mt-3" @click="openAddCourseModal">
        Add Your First Course
      </button>
    </div>

    <!-- Empty State: Filter Matched 0 -->
    <div v-else-if="!isLoadingCourses && filteredCourses.length === 0" class="empty-state-filtered">
      <p>No courses match your search and filter criteria.</p>
      <button type="button" class="reset-filter-btn" @click="resetFilters">
        Clear All Filters
      </button>
    </div>

    <!-- Courses Table List -->
    <div v-else>
      <div v-if="paginationInfo" class="results-count-bar">
        {{ paginationInfo }}
      </div>

      <div class="table-card-wrapper">
        <div class="table-responsive">
          <table class="admin-data-table">
            <thead>
              <tr>
                <th class="th-course-name">Course Name</th>
                <th class="th-category">Discipline / Category</th>
                <th class="th-years">Duration</th>
                <th class="th-offered">Offering Universities</th>
                <th class="th-actions text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              <!-- Loading Skeleton Rows -->
              <template v-if="isLoadingCourses">
                <tr v-for="i in 5" :key="'skel-' + i" class="skeleton-row" aria-hidden="true">
                  <td>
                    <div class="skel-cell skel-w-70"></div>
                  </td>
                  <td>
                    <div class="skel-cell skel-w-50"></div>
                  </td>
                  <td>
                    <div class="skel-cell skel-w-30"></div>
                  </td>
                  <td>
                    <div class="skel-cell skel-w-40"></div>
                  </td>
                  <td class="text-right">
                    <div class="skel-cell skel-w-20 inline-right"></div>
                  </td>
                </tr>
              </template>

              <!-- Data Rows -->
              <template v-else>
                <tr
                  v-for="course in paginatedCourses"
                  :key="course.id"
                  class="course-row"
                >
                  <!-- Column 1: Course Name -->
                  <td>
                    <div class="course-main-cell">
                      <span class="course-title">{{ course.name }}</span>
                    </div>
                  </td>

                  <!-- Column 2: Category -->
                  <td>
                    <div class="category-cell">
                      <span class="category-pill">
                        <span class="category-dot"></span>
                        {{ course.category?.name || 'General' }}
                      </span>
                    </div>
                  </td>

                  <!-- Column 3: Duration -->
                  <td>
                    <span class="duration-badge">
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <circle cx="12" cy="12" r="10" />
                        <polyline points="12 6 12 12 16 14" />
                      </svg>
                      {{ course.completion_year ? `${course.completion_year} Years` : 'N/A' }}
                    </span>
                  </td>

                  <!-- Column 4: Offering Universities -->
                  <td>
                    <button
                      type="button"
                      class="stat-pill-sm pill-universities-offering universities-offering-button"
                      :disabled="Number(course.university_count) === 0"
                      :title="`View universities offering ${course.name}`"
                      :aria-label="`View ${course.university_count || 0} offering universities for ${course.name}`"
                      @click="openUniversitiesModal(course)"
                    >
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M3 21h18M3 7l9-4 9 4M4 7v14M20 7v14M9 21v-8h6v8" />
                      </svg>
                      <strong>{{ course.university_count || 0 }}</strong> {{ course.university_count === 1 ? 'university' : 'universities' }}
                    </button>
                  </td>

                  <!-- Column 5: Actions -->
                  <td class="text-right">
                    <div class="table-actions-group">
                      <button
                        type="button"
                        class="btn-table-action btn-table-edit"
                        title="Edit course information"
                        @click="openEditCourseModal(course)"
                      >
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                          <path d="M12 20h9" />
                          <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                        </svg>
                        <span>Edit</span>
                      </button>

                      <button
                        type="button"
                        class="btn-table-action btn-table-delete"
                        title="Delete course"
                        @click="promptDeleteCourse(course)"
                      >
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                          <polyline points="3 6 5 6 21 6" />
                          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                        </svg>
                        <span>Delete</span>
                      </button>
                    </div>
                  </td>
                </tr>
              </template>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Pagination -->
      <nav v-if="totalPages > 1" class="admin-pagination" aria-label="Courses pagination">
        <button
          type="button"
          class="page-btn page-nav"
          :disabled="currentPage === 1"
          @click="changePage(currentPage - 1)"
        >
          ‹ Prev
        </button>

        <template v-for="(p, idx) in pageItems" :key="idx">
          <span v-if="p === '…'" class="page-ellipsis">…</span>
          <button
            v-else
            type="button"
            class="page-btn"
            :class="{ active: p === currentPage }"
            :aria-current="p === currentPage ? 'page' : undefined"
            @click="changePage(p)"
          >
            {{ p }}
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
    </div>

    <!-- Add / Edit Course Modal -->
    <Teleport to="body">
      <div
        v-if="isFormModalOpen"
        class="modal-backdrop"
        role="dialog"
        aria-modal="true"
        aria-labelledby="course-modal-title"
        @click.self="closeFormModal"
      >
        <div
          ref="formDialogRef"
          tabindex="-1"
          class="course-modal-box"
        >
          <div class="modal-head">
            <div>
              <h3 id="course-modal-title">
                {{ isEditing ? 'Edit Academic Course' : 'Add Academic Course' }}
              </h3>
              <p class="modal-sub">
                {{ isEditing ? 'Update course title, discipline category, or curriculum duration.' : 'Add a standardized course offering to the institutional system catalog.' }}
              </p>
            </div>
            <button
              type="button"
              class="modal-close-btn"
              aria-label="Close dialog"
              @click="closeFormModal"
            >
              ✕
            </button>
          </div>

          <form novalidate class="modal-body-form" @submit.prevent="handleSaveCourse">
            <div class="form-group">
              <label for="courseNameInput">
                Course Full Name & Abbreviation <span class="required-star">*</span>
              </label>
              <input
                id="courseNameInput"
                v-model="courseForm.course_name"
                type="text"
                maxlength="200"
                placeholder="e.g. Bachelor of Science in Computer Science (BSCS)"
                :class="{ 'has-error': formErrors.course_name }"
                @blur="validateCourseName"
                @input="onCourseNameInput"
              />
              <span v-if="formErrors.course_name" class="field-error-msg" role="alert">{{ formErrors.course_name }}</span>
              <span class="field-hint">Include degree shorthand in parentheses (e.g. "(BSCS)") to auto-generate the badge.</span>
            </div>

            <div class="form-row">
              <div class="form-group">
                <label id="categorySelectLabel">
                  Discipline Category <span class="required-star">*</span>
                </label>
                <AppSelect
                  v-model="courseForm.category_id"
                  :options="categorySelectOptions"
                  aria-labelledby="categorySelectLabel"
                />
                <span v-if="formErrors.category_id" class="field-error-text">{{ formErrors.category_id }}</span>
              </div>

              <div class="form-group">
                <label for="completionYearInput">
                  Standard Duration (Years)
                </label>
                <input
                  id="completionYearInput"
                  v-model.number="courseForm.completion_year"
                  type="number"
                  min="1"
                  max="10"
                  placeholder="e.g. 4"
                  :class="{ 'has-error': formErrors.completion_year }"
                />
                <span v-if="formErrors.completion_year" class="field-error-text">{{ formErrors.completion_year }}</span>
              </div>
            </div>

            <div class="modal-actions-bar">
              <button
                type="button"
                class="btn-cancel"
                :disabled="isSavingCourse"
                @click="closeFormModal"
              >
                Cancel
              </button>
              <button
                type="submit"
                class="primary-btn btn-save"
                :disabled="isSavingCourse"
              >
                <span v-if="isSavingCourse" class="btn-spinner"></span>
                <span>{{ isSavingCourse ? 'Saving...' : (isEditing ? 'Save Changes' : 'Create Course') }}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </Teleport>

    <!-- Bulk Course Import Modal -->
    <Teleport to="body">
      <div
        v-if="isBulkImportOpen"
        class="modal-backdrop"
        role="dialog"
        aria-modal="true"
        aria-labelledby="bulk-import-title"
        @click.self="closeBulkImportModal"
      >
        <div ref="bulkImportDialogRef" tabindex="-1" class="course-modal-box bulk-import-box">
          <div class="modal-head">
            <div>
              <h3 id="bulk-import-title">Bulk Import Courses</h3>
              <p class="modal-sub">Paste one course list section per line in Category: Course, Course format.</p>
            </div>
            <button type="button" class="modal-close-btn" aria-label="Close dialog" @click="closeBulkImportModal">✕</button>
          </div>

          <div class="modal-body-form">
            <div class="form-group">
              <label for="bulkImportText">Course List</label>
              <textarea
                id="bulkImportText"
                v-model="bulkImportText"
                rows="12"
                maxlength="100000"
                placeholder="Arts, Letters &amp; Fine Arts: BA Art Studies, BA Comparative Literature, ...&#10;Science &amp; Mathematics: BS Biology, BS Chemistry, ..."
              ></textarea>
              <span class="field-hint">
                {{ bulkPreviewCount }} course{{ bulkPreviewCount === 1 ? '' : 's' }} detected. Existing course names will be skipped.
              </span>
              <span v-if="bulkImportError" class="field-error-msg" role="alert">{{ bulkImportError }}</span>
            </div>

            <div class="modal-actions-bar">
              <button type="button" class="btn-cancel" :disabled="isBulkImporting" @click="closeBulkImportModal">Cancel</button>
              <button
                type="button"
                class="primary-btn btn-save"
                :disabled="isBulkImporting || bulkPreviewCount === 0"
                @click="handleBulkImport"
              >
                <span v-if="isBulkImporting" class="btn-spinner"></span>
                <span>{{ isBulkImporting ? 'Importing...' : `Import ${bulkPreviewCount} Courses` }}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Offering Universities Modal -->
    <Teleport to="body">
      <div
        v-if="isUniversitiesModalOpen"
        class="modal-backdrop"
        role="dialog"
        aria-modal="true"
        aria-labelledby="offering-universities-title"
        @click.self="closeUniversitiesModal"
      >
        <div
          ref="universitiesDialogRef"
          tabindex="-1"
          class="confirm-modal-box universities-modal-box"
        >
          <h3 id="offering-universities-title">Offering Universities</h3>
          <p class="universities-course-name">{{ selectedCourseUniversities?.name }}</p>
          <ul
            v-if="selectedCourseUniversities?.universities?.length"
            class="universities-list"
          >
            <li
              v-for="university in selectedCourseUniversities.universities"
              :key="university.id"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M3 21h18M3 7l9-4 9 4M4 7v14M20 7v14M9 21v-8h6v8" />
              </svg>
              <span>{{ university.name }}</span>
            </li>
          </ul>
          <p v-else class="universities-empty">
            No universities are currently linked to this course.
          </p>
          <div class="confirm-modal-actions">
            <button
              type="button"
              class="modal-btn btn-secondary"
              @click="closeUniversitiesModal"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Delete Course Confirmation Modal -->
    <Teleport to="body">
      <div
        v-if="isDeleteModalOpen"
        class="modal-backdrop"
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-course-title"
        @click.self="closeDeleteModal"
      >
        <div
          ref="deleteDialogRef"
          tabindex="-1"
          class="confirm-modal-box"
        >
          <div class="confirm-modal-icon icon-danger">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="3 6 5 6 21 6" />
              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
              <line x1="10" y1="11" x2="10" y2="17" />
              <line x1="14" y1="11" x2="14" y2="17" />
            </svg>
          </div>

          <h3 id="delete-course-title">
            {{ isBulkDeleteMode ? 'Remove Untagged Courses?' : 'Delete Academic Course?' }}
          </h3>

          <div class="confirm-modal-desc">
            <template v-if="isBulkDeleteMode">
              <p>
                Are you sure you want to permanently remove all
                <strong>{{ untaggedCourseCount }}</strong> courses that are not linked to any university?
                This action cannot be undone.
              </p>
            </template>
            <template v-else-if="courseToDelete?.university_count > 0">
              <div class="alert-warning-box">
                <strong>Cannot Delete Offered Course</strong>
                <p>
                  <strong>{{ courseToDelete?.name }}</strong> is currently offered by
                  <strong>{{ courseToDelete?.university_count }}</strong> university(ies).
                  You must remove this course from all offering institutions before deleting it from the catalog.
                </p>
              </div>
            </template>
            <template v-else>
              <p>
                Are you sure you want to permanently remove <strong>{{ courseToDelete?.name }}</strong> from the catalog?
                This action cannot be undone.
              </p>
            </template>
          </div>

          <div class="confirm-modal-actions">
            <button
              type="button"
              class="modal-btn btn-secondary"
              :disabled="isDeletingCourse"
              @click="closeDeleteModal"
            >
              {{ !isBulkDeleteMode && courseToDelete?.university_count > 0 ? 'Close' : 'Cancel' }}
            </button>
            <button
              v-if="isBulkDeleteMode ? untaggedCourseCount > 0 : (!courseToDelete?.university_count || courseToDelete.university_count === 0)"
              type="button"
              class="modal-btn btn-danger-fill"
              :disabled="isDeletingCourse"
              @click="handleConfirmDelete"
            >
              <span v-if="isDeletingCourse" class="btn-spinner"></span>
              <span>
                {{
                  isDeletingCourse
                    ? isBulkDeleteMode
                      ? 'Removing Courses...'
                      : 'Deleting...'
                    : isBulkDeleteMode
                      ? 'Yes, Remove All'
                      : 'Yes, Delete Course'
                }}
              </span>
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </section>
</template>

<style scoped>
.courses-content {
  animation: fadeIn 0.2s ease-out;
}

@keyframes fadeIn {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.admin-tab-topbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 16px;
  margin-bottom: 20px;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--border);
}

.admin-tab-heading h2 {
  font-size: 22px;
  font-weight: 800;
  color: var(--blue-dark, #12345b);
  margin-bottom: 4px;
}

.admin-tab-heading p {
  font-size: 13px;
  color: var(--muted, #64748b);
  margin: 0;
}

.actions-header-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.bulk-import-btn {
  background: #15803d;
}

.bulk-import-btn:hover {
  background: #166534;
}

.remove-untagged-btn {
  background: #dc2626;
}

.remove-untagged-btn:hover:not(:disabled) {
  background: #b91c1c;
}

.remove-untagged-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.course-program-requests {
  margin-bottom: 20px;
  padding: 18px;
  border: 1px solid #bfdbfe;
  border-radius: 12px;
  background: #eff6ff;
}

.course-program-requests-heading,
.course-program-request {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.course-program-requests-heading {
  margin-bottom: 14px;
}

.course-program-requests-heading h3 {
  margin: 0 0 4px;
  color: #12345b;
  font-size: 16px;
}

.course-program-requests-heading p,
.course-program-empty {
  margin: 0;
  color: #64748b;
  font-size: 13px;
}

.course-program-request-count {
  flex: 0 0 auto;
  padding: 5px 9px;
  border-radius: 999px;
  background: #dbeafe;
  color: #1d4ed8;
  font-size: 12px;
  font-weight: 700;
}

.course-program-request-list {
  display: grid;
  gap: 8px;
}

.course-program-request {
  padding: 12px;
  border: 1px solid #dbeafe;
  border-radius: 9px;
  background: #fff;
}

.course-program-request-info {
  display: grid;
  gap: 3px;
  min-width: 0;
}

.course-program-request-info strong {
  color: #0f172a;
  font-size: 14px;
}

.course-program-request-info span,
.course-program-request-info small {
  color: #64748b;
  font-size: 12px;
}

.course-program-request-actions {
  display: flex;
  flex: 0 0 auto;
  gap: 8px;
}

.request-action-btn {
  padding: 7px 10px;
  border: 0;
  border-radius: 7px;
  font: inherit;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

.request-action-btn:disabled {
  cursor: wait;
  opacity: 0.6;
}

.request-approve-btn {
  background: #15803d;
  color: #fff;
}

.request-reject-btn {
  background: #fee2e2;
  color: #b91c1c;
}

.add-course-btn {
  background: var(--blue, #1a56db);
  color: #ffffff;
  padding: 9px 18px;
  border-radius: 8px;
  font-weight: 700;
  font-size: 13.5px;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  border: none;
  cursor: pointer;
  transition: all 0.2s ease;
}

.add-course-btn:hover {
  background: var(--blue-dark, #12345b);
}

.filters-row {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
  align-items: center;
  margin-bottom: 16px;
}

.refresh-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  background: #ffffff;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  color: var(--muted, #64748b);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
  height: 40px;
}

.refresh-btn:hover:not(:disabled) {
  background: #f1f5f9;
  color: #0f172a;
}

.refresh-btn:disabled {
  opacity: 0.6;
  cursor: wait;
}

.spin-icon {
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.admin-search-box {
  display: flex;
  align-items: center;
  gap: 8px;
  background: #ffffff;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  padding: 0 12px;
  height: 40px;
  width: 420px;
  max-width: 100%;
}

.admin-search-box input {
  border: none;
  outline: none;
  width: 100%;
  font-size: 13.5px;
  font-family: inherit;
  background: transparent;
}

.admin-type-filter {
  min-width: 180px;
}

/* Results count */
.results-count-bar {
  font-size: 12.5px;
  color: var(--muted, #64748b);
  font-weight: 600;
  margin-bottom: 10px;
}

/* Table Card */
.table-card-wrapper {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  overflow: hidden;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.03);
}

.table-responsive {
  width: 100%;
  overflow-x: auto;
}

.admin-data-table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
  font-size: 13.5px;
}

.admin-data-table thead th {
  background: #f8fafc;
  color: var(--blue-dark, #12345b);
  font-weight: 700;
  font-size: 12px;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  padding: 14px 18px;
  border-bottom: 1px solid #e2e8f0;
  white-space: nowrap;
}

.admin-data-table tbody td {
  padding: 14px 18px;
  border-bottom: 1px solid #f1f5f9;
  vertical-align: middle;
}

.course-row:hover {
  background: #f8fafc;
}

.course-main-cell {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.course-title {
  font-weight: 700;
  color: var(--blue-dark, #12345b);
}

.category-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: #f0fdf4;
  color: #166534;
  border: 1px solid #bbf7d0;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 600;
  padding: 2px 10px;
}

.category-dot {
  width: 6px;
  height: 6px;
  background: #16a34a;
  border-radius: 50%;
}

.duration-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12.5px;
  color: var(--muted, #64748b);
  font-weight: 600;
}

.stat-pill-sm {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 600;
  padding: 4px 10px;
  border-radius: 6px;
}

.pill-universities-offering {
  background: #eff6ff;
  color: #1e40af;
  border: 1px solid #dbeafe;
}

.universities-offering-button {
  font-family: inherit;
  cursor: pointer;
  transition: background 0.2s ease, border-color 0.2s ease;
}

.universities-offering-button:hover:not(:disabled) {
  background: #dbeafe;
  border-color: #93c5fd;
}

.universities-offering-button:disabled {
  cursor: default;
}

/* Actions Group */
.table-actions-group {
  display: inline-flex;
  gap: 8px;
  align-items: center;
  justify-content: flex-end;
}

.btn-table-action {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 6px 12px;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  border: 1px solid transparent;
  transition: all 0.2s;
}

.btn-table-edit {
  background: #f1f5f9;
  border-color: #cbd5e1;
  color: var(--blue-dark, #12345b);
}

.btn-table-edit:hover {
  background: #e2e8f0;
  color: var(--blue, #1a56db);
}

.btn-table-delete {
  background: #ffffff;
  border-color: #fecaca;
  color: #dc2626;
}

.btn-table-delete:hover {
  background: #fef2f2;
  border-color: #f87171;
}

/* Pagination */
.admin-pagination {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 6px;
  margin-top: 24px;
}

.page-btn {
  padding: 7px 13px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  border-radius: 6px;
  font-size: 13px;
  font-weight: 600;
  color: var(--blue-dark, #12345b);
  cursor: pointer;
  transition: all 0.2s;
}

.page-btn:hover:not(:disabled) {
  background: #f1f5f9;
}

.page-btn.active {
  background: var(--blue, #1a56db);
  border-color: var(--blue, #1a56db);
  color: #ffffff;
}

.page-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.page-ellipsis {
  padding: 0 4px;
  color: var(--muted, #64748b);
}

/* Empty States */
.empty-state-large {
  background: #ffffff;
  border: 1px dashed #cbd5e1;
  border-radius: 12px;
  padding: 50px 24px;
  text-align: center;
  margin-top: 16px;
}

.empty-icon-shield {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 70px;
  height: 70px;
  border-radius: 50%;
  background: #f1f5f9;
  color: var(--muted, #64748b);
  margin-bottom: 14px;
}

.empty-state-large h4 {
  font-size: 17px;
  font-weight: 700;
  color: var(--blue-dark, #12345b);
  margin: 0 0 6px;
}

.empty-state-large p {
  font-size: 13.5px;
  color: var(--muted, #64748b);
  margin: 0;
}

.empty-state-filtered {
  background: #ffffff;
  border: 1px dashed #cbd5e1;
  border-radius: 12px;
  padding: 36px 20px;
  text-align: center;
  margin-top: 16px;
}

.empty-state-filtered p {
  font-size: 14px;
  color: var(--muted, #64748b);
  margin-bottom: 12px;
}

.reset-filter-btn {
  background: none;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  padding: 6px 14px;
  font-size: 13px;
  font-weight: 600;
  color: var(--blue, #1a56db);
  cursor: pointer;
}

.reset-filter-btn:hover {
  background: #f1f5f9;
}

/* Modals */
.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.6);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1200;
  padding: 20px;
  overscroll-behavior: contain;
}

.course-modal-box {
  background: #ffffff;
  border-radius: 16px;
  width: 100%;
  max-width: 580px;
  max-height: calc(100dvh - 40px);
  overflow-y: auto;
  overscroll-behavior: contain;
  outline: none;
  box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25);
  animation: modalEnter 0.2s ease-out;
}

.modal-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  padding: 20px 24px;
  border-bottom: 1px solid #e2e8f0;
}

.modal-head h3 {
  font-size: 18px;
  font-weight: 700;
  color: var(--blue-dark, #12345b);
  margin: 0 0 4px;
}

.modal-sub {
  font-size: 12.5px;
  color: var(--muted, #64748b);
  margin: 0;
}

.modal-close-btn {
  background: none;
  border: none;
  font-size: 18px;
  color: var(--muted, #64748b);
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 6px;
}

.modal-close-btn:hover {
  background: #f1f5f9;
  color: #0f172a;
}

.modal-body-form {
  padding: 22px 24px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.bulk-import-box {
  max-width: 760px;
}

.bulk-import-box textarea {
  width: 100%;
  min-height: 260px;
  resize: vertical;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--input-bg);
  color: var(--text);
  padding: 12px 14px;
  font-family: inherit;
  font-size: 13px;
  line-height: 1.5;
  box-sizing: border-box;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.form-group label {
  font-size: 13px;
  font-weight: 600;
  color: var(--blue-dark, #12345b);
}

.required-star {
  color: #dc2626;
  font-weight: 700;
}

.form-row {
  display: grid;
  grid-template-columns: 1.5fr 1fr;
  gap: 16px;
}

.form-group input {
  padding: 10px 14px;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  font-size: 14px;
  font-family: inherit;
  outline: none;
}

.form-group input:focus {
  border-color: var(--blue, #1a56db);
  box-shadow: 0 0 0 3px rgba(37, 99, 166, 0.15);
}

.form-group input.has-error {
  border-color: #dc2626;
}

.field-error-text {
  font-size: 12px;
  color: #dc2626;
}

.field-hint {
  font-size: 11.5px;
  color: var(--muted, #64748b);
}

.modal-actions-bar {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  padding-top: 14px;
  border-top: 1px solid #f1f5f9;
}

.btn-cancel {
  padding: 9px 18px;
  background: #ffffff;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  color: var(--muted, #64748b);
  font-size: 13.5px;
  font-weight: 600;
  cursor: pointer;
}

.btn-cancel:hover {
  background: #f1f5f9;
}

.btn-save {
  padding: 9px 22px;
  background: var(--blue, #1a56db);
  color: #ffffff;
  border: none;
  border-radius: 8px;
  font-size: 13.5px;
  font-weight: 600;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.btn-save:hover:not(:disabled) {
  background: var(--blue-dark, #12345b);
}

.btn-save:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

/* Confirm Delete Modal */
.confirm-modal-box {
  background: #ffffff;
  border-radius: 16px;
  width: 100%;
  max-width: 480px;
  max-height: calc(100dvh - 40px);
  overflow-y: auto;
  overscroll-behavior: contain;
  outline: none;
  padding: 28px 24px;
  text-align: center;
  box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25);
  animation: modalEnter 0.2s ease-out;
}

.universities-modal-box {
  text-align: left;
}

.universities-course-name {
  margin: 0 0 16px;
  color: var(--muted, #64748b);
  font-size: 13px;
}

.universities-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 45vh;
  overflow-y: auto;
  padding: 0;
  margin: 0 0 20px;
  list-style: none;
}

.universities-list li {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border: 1px solid var(--border);
  border-radius: 8px;
  color: var(--text, #1e293b);
  font-size: 13px;
}

.universities-list li svg {
  flex: 0 0 auto;
  color: #2563eb;
}

.universities-empty {
  margin: 0 0 20px;
  color: var(--muted, #64748b);
  font-size: 13px;
}

.confirm-modal-icon {
  width: 56px;
  height: 56px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 16px;
}

.icon-danger {
  background: #fef2f2;
  color: #dc2626;
}

.confirm-modal-box h3 {
  font-size: 18px;
  font-weight: 700;
  color: var(--blue-dark, #12345b);
  margin: 0 0 8px;
}

.confirm-modal-desc {
  font-size: 13.5px;
  color: var(--muted, #64748b);
  line-height: 1.5;
  margin-bottom: 22px;
}

.alert-warning-box {
  background: #fffbeb;
  border: 1px solid #fde68a;
  border-radius: 8px;
  padding: 12px 14px;
  text-align: left;
  color: #92400e;
  font-size: 13px;
}

.alert-warning-box strong {
  display: block;
  margin-bottom: 4px;
}

.confirm-modal-actions {
  display: flex;
  gap: 12px;
  justify-content: center;
}

.modal-btn {
  padding: 9px 20px;
  border-radius: 8px;
  font-size: 13.5px;
  font-weight: 600;
  cursor: pointer;
  border: none;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.btn-secondary {
  background: #f1f5f9;
  border: 1px solid #cbd5e1;
  color: #0f172a;
}

.btn-secondary:hover {
  background: #e2e8f0;
}

.btn-danger-fill {
  background: #dc2626;
  color: #ffffff;
}

.btn-danger-fill:hover:not(:disabled) {
  background: #b91c1c;
}

.btn-danger-fill:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-spinner {
  width: 14px;
  height: 14px;
  border: 2px solid rgba(255, 255, 255, 0.4);
  border-top-color: #ffffff;
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
  display: inline-block;
}

/* Skeleton Loaders */
.skeleton-row td {
  padding: 16px 18px;
}

.skel-cell {
  height: 14px;
  background: linear-gradient(90deg, #f1f5f9 25%, #e2e8f0 50%, #f1f5f9 75%);
  background-size: 200% 100%;
  animation: shimmer 1.5s infinite;
  border-radius: 4px;
}

.skel-w-70 { width: 70%; }
.skel-w-50 { width: 50%; }
.skel-w-40 { width: 40%; }
.skel-w-30 { width: 30%; }
.skel-w-20 { width: 20%; }
.inline-right { margin-left: auto; }
.mt-1 { margin-top: 6px; }

@keyframes shimmer {
  0% { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}

@keyframes modalEnter {
  from {
    opacity: 0;
    transform: scale(0.96) translateY(-8px);
  }
  to {
    opacity: 1;
    transform: scale(1) translateY(0);
  }
}

/* ==================== Dark Theme Overrides ==================== */
[data-theme='dark'] .admin-tab-topbar {
  border-color: var(--border);
}

[data-theme='dark'] .admin-tab-heading h2 {
  color: var(--text);
}

[data-theme='dark'] .refresh-btn {
  background: var(--surface);
  border-color: var(--border);
  color: var(--text);
}

[data-theme='dark'] .refresh-btn:hover:not(:disabled) {
  background: var(--surface-hover);
  border-color: var(--blue);
  color: var(--blue);
}

[data-theme='dark'] .admin-search-box {
  background: var(--input-bg);
  border-color: var(--border);
  color: var(--text);
}

[data-theme='dark'] .table-card-wrapper {
  background: var(--surface);
  border-color: var(--border);
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3);
}

[data-theme='dark'] .admin-data-table thead th {
  background: var(--surface-hover);
  color: var(--muted);
  border-color: var(--border);
}

[data-theme='dark'] .admin-data-table tbody td {
  border-color: var(--border);
  color: var(--text);
}

[data-theme='dark'] .course-row:hover {
  background: var(--surface-hover);
}

[data-theme='dark'] .course-title {
  color: var(--text);
}

[data-theme='dark'] .category-pill {
  background: rgba(34, 197, 94, 0.15);
  color: #86efac;
  border-color: rgba(34, 197, 94, 0.3);
}

[data-theme='dark'] .pill-universities-offering {
  background: rgba(37, 99, 235, 0.15);
  color: #93c5fd;
  border-color: rgba(37, 99, 235, 0.3);
}

[data-theme='dark'] .btn-table-edit {
  background: var(--surface-hover);
  border-color: var(--border);
  color: var(--text);
}

[data-theme='dark'] .btn-table-edit:hover {
  background: var(--input-bg);
  border-color: var(--blue);
  color: var(--blue);
}

[data-theme='dark'] .btn-table-delete {
  background: var(--surface);
  border-color: rgba(239, 68, 68, 0.3);
  color: #f87171;
}

[data-theme='dark'] .btn-table-delete:hover {
  background: rgba(239, 68, 68, 0.15);
  border-color: #ef4444;
}

[data-theme='dark'] .page-btn {
  background: var(--surface);
  border-color: var(--border);
  color: var(--text);
}

[data-theme='dark'] .page-btn:hover:not(:disabled):not(.active) {
  background: var(--surface-hover);
  border-color: var(--blue);
  color: var(--blue);
}

[data-theme='dark'] .empty-state-large,
[data-theme='dark'] .empty-state-filtered {
  background: var(--surface);
  border-color: var(--border);
}

[data-theme='dark'] .empty-icon-shield {
  background: var(--surface-hover);
  border-color: var(--border);
  color: var(--muted);
}

[data-theme='dark'] .reset-filter-btn {
  border-color: var(--border);
  color: var(--blue);
}

[data-theme='dark'] .reset-filter-btn:hover {
  background: var(--surface-hover);
}

[data-theme='dark'] .course-modal-box,
[data-theme='dark'] .confirm-modal-box {
  background: var(--surface-elevated);
  border: 1px solid var(--border-modal, var(--border));
  box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.5);
}

[data-theme='dark'] .modal-head {
  border-color: var(--border);
}

[data-theme='dark'] .modal-head h3,
[data-theme='dark'] .confirm-modal-box h3 {
  color: var(--text);
}

[data-theme='dark'] .modal-close-btn:hover {
  background: var(--surface-hover);
  color: var(--text);
}

[data-theme='dark'] .form-group label {
  color: var(--text);
}

[data-theme='dark'] .form-group input {
  background: var(--input-bg);
  border-color: var(--border);
  color: var(--text);
}

[data-theme='dark'] .modal-actions-bar {
  border-color: var(--border);
}

[data-theme='dark'] .btn-cancel,
[data-theme='dark'] .btn-secondary {
  background: var(--surface-hover);
  border-color: var(--border);
  color: var(--text);
}

[data-theme='dark'] .btn-cancel:hover,
[data-theme='dark'] .btn-secondary:hover {
  background: var(--input-bg);
}

[data-theme='dark'] .alert-warning-box {
  background: rgba(245, 158, 11, 0.12);
  border-color: rgba(245, 158, 11, 0.3);
  color: #fbbf24;
}

[data-theme='dark'] .icon-danger {
  background: rgba(220, 38, 38, 0.2);
  color: #f87171;
}

[data-theme='dark'] .skeleton {
  background: linear-gradient(90deg, #1b2a45 25%, #233554 50%, #1b2a45 75%);
}

[data-theme='dark'] .course-program-requests {
  border-color: var(--border);
  background: var(--surface);
}

[data-theme='dark'] .course-program-requests-heading h3,
[data-theme='dark'] .course-program-request-info strong {
  color: var(--text);
}

[data-theme='dark'] .course-program-request {
  border-color: var(--border);
  background: var(--surface-elevated);
}

@media (max-width: 768px) {
  .admin-search-box {
    width: 100%;
  }
  .form-row {
    grid-template-columns: 1fr;
  }
  .course-program-request {
    align-items: flex-start;
    flex-direction: column;
  }
}
</style>
