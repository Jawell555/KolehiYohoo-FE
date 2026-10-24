<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { useAuth } from '../composables/useAuth'
import { useNavigation } from '../composables/useNavigation'
import { useToast } from '../composables/useToast'

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api'

const { currentUser } = useAuth()
const { universityTab } = useNavigation()
const { showToast } = useToast()

const universities = ref([])
const courseCatalog = ref([])
const isLoading = ref(true)
const isSaving = ref(false)
const errorMessage = ref('')
const schoolId = ref(null)

const form = reactive({
  name: '',
  abbreviation: '',
  type: 'Public',
  website: '',
  address: '',
})

const errors = reactive({
  name: '',
  abbreviation: '',
  type: '',
  website: '',
  address: '',
})

const touched = reactive({
  name: false,
  abbreviation: false,
  type: false,
  website: false,
  address: false,
})

function validateField(field) {
  if (field === 'name') {
    if (!form.name || !form.name.trim()) {
      errors.name = 'University name is required'
    } else if (form.name.trim().length > 255) {
      errors.name = 'University name must not exceed 255 characters'
    } else {
      errors.name = ''
    }
  }

  if (field === 'abbreviation') {
    if (form.abbreviation && form.abbreviation.trim().length > 50) {
      errors.abbreviation = 'Abbreviation must not exceed 50 characters'
    } else {
      errors.abbreviation = ''
    }
  }

  if (field === 'type') {
    if (!form.type) {
      errors.type = 'Institution type is required'
    } else {
      errors.type = ''
    }
  }

  if (field === 'website') {
    const val = form.website?.trim()
    if (val) {
      if (!val.startsWith('http://') && !val.startsWith('https://')) {
        errors.website = 'URL must start with http:// or https://'
      } else {
        try {
          const parsed = new URL(val)
          if (!parsed.hostname || !parsed.hostname.includes('.')) {
            errors.website = 'Please enter a valid web domain (e.g., https://example.edu.ph)'
          } else {
            errors.website = ''
          }
        } catch {
          errors.website = 'Please enter a valid website URL'
        }
      }
    } else {
      errors.website = ''
    }
  }

  if (field === 'address') {
    if (form.address && form.address.trim().length > 500) {
      errors.address = 'Address must not exceed 500 characters'
    } else {
      errors.address = ''
    }
  }
}

function validateAll() {
  Object.keys(touched).forEach((key) => {
    touched[key] = true
    validateField(key)
  })
  return !errors.name && !errors.abbreviation && !errors.type && !errors.website && !errors.address
}

function clearValidation() {
  Object.keys(errors).forEach((key) => {
    errors[key] = ''
  })
  Object.keys(touched).forEach((key) => {
    touched[key] = false
  })
}

const programs = ref([])
const isAddProgramOpen = ref(false)
const newProgram = reactive({ courseId: '' })
const selectedUniversity = ref(null)
const universityToDelete = ref(null)
const deleteConfirmation = ref('')
const isDeleting = ref(false)
const isAddingProgram = ref(false)
const removingProgramId = ref(null)

const isInstitution = computed(
  () => currentUser.value?.role === 'institution' || currentUser.value?.role_id === 2,
)

const institutionName = computed(
  () => currentUser.value?.institution?.institution_name || currentUser.value?.name || 'Your institution',
)

const profileCompleteness = computed(() => {
  const fields = [form.name, form.abbreviation, form.type, form.website, form.address]
  return Math.round((fields.filter((field) => field?.trim()).length / fields.length) * 100)
})

const isNewSubmission = computed(() => universityTab.value === 'apply')
const pendingUniversityCount = computed(
  () => universities.value.filter((university) => String(university.status || '').toLowerCase() === 'pending').length,
)
const submissionLimitReached = computed(() => pendingUniversityCount.value >= 3)
const selectedUniversityStatus = computed(() => selectedUniversity.value?.status || 'approved')
const canEditUniversityDetails = computed(() => selectedUniversityStatus.value === 'approved')
const canEditUniversityName = computed(() => false)

function formatStatus(status) {
  if (!status) return 'Pending'
  const s = String(status).trim()
  if (!s) return 'Pending'
  return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase()
}

function statusClass(status) {
  const s = String(status || '').toLowerCase()
  return s === 'approved' ? 'approved' : (s === 'rejected' || s === 'declined') ? 'declined' : 'pending'
}

async function addProgram() {
  if (!newProgram.courseId || isAddingProgram.value) return
  const course = courseCatalog.value.find((item) => String(item.id) === String(newProgram.courseId))
  if (!course || programs.value.some((item) => String(item.id) === String(course.id))) return

  if (isNewSubmission.value) {
    programs.value.push({
      id: course.id,
      code: course.code || '',
      name: course.name,
    })
    newProgram.courseId = ''
    isAddProgramOpen.value = false
    showToast('Program added.', 'Success')
  } else {
    await saveCourse(course.id)
  }
}

async function removeProgram(program, index) {
  if (!canEditUniversityDetails.value) return
  if (isNewSubmission.value || !schoolId.value || !program.id) {
    programs.value.splice(index, 1)
    showToast('Program removed.', 'Success')
    return
  }

  if (removingProgramId.value) return
  removingProgramId.value = program.id

  try {
    const response = await apiRequest(
      `/institution/my-school/courses/${program.id}?university_id=${schoolId.value}`,
      { method: 'DELETE' },
    )
    const updatedCourses = response.courses || response.university || []
    programs.value = normalizeCourses(updatedCourses)
    if (selectedUniversity.value && selectedUniversity.value.id === schoolId.value) {
      selectedUniversity.value.courses = updatedCourses
    }
    const idx = universities.value.findIndex((u) => u.id === schoolId.value)
    if (idx !== -1) {
      universities.value[idx].courses = updatedCourses
    }
    showToast('Program removed successfully.', 'Success')
  } catch (error) {
    showError(error)
  } finally {
    removingProgramId.value = null
  }
}

function selectUniversity(university) {
  selectedUniversity.value = university
  setSchool(university)
  universityTab.value = 'detail'
}

function openDeleteConfirmation(university) {
  universityToDelete.value = university
  deleteConfirmation.value = ''
}

function closeDeleteConfirmation() {
  universityToDelete.value = null
  deleteConfirmation.value = ''
}

async function deleteUniversity() {
  if (
    !universityToDelete.value ||
    deleteConfirmation.value.trim() !== universityToDelete.value.name ||
    isDeleting.value
  ) {
    return
  }

  isDeleting.value = true
  try {
    await apiRequest(`/institution/my-schools/${universityToDelete.value.id}`, { method: 'DELETE' })
    universities.value = universities.value.filter(
      (university) => university.id !== universityToDelete.value.id,
    )
    if (selectedUniversity.value?.id === universityToDelete.value.id) {
      selectedUniversity.value = null
      universityTab.value = 'manage'
    }
    showToast('University deleted successfully.', 'Success')
    closeDeleteConfirmation()
  } catch (error) {
    showError(error)
  } finally {
    isDeleting.value = false
  }
}

function resetSubmissionForm() {
  form.name = ''
  form.abbreviation = ''
  form.type = 'Public'
  form.website = ''
  form.address = ''
  schoolId.value = null
  selectedUniversity.value = null
  programs.value = []
  clearValidation()
}

async function submitUniversity() {
  if (isSaving.value) return
  if (isNewSubmission.value && submissionLimitReached.value) return

  if (!validateAll()) {
    showToast('Please fix the highlighted form errors before submitting.', 'Validation Error')
    return
  }

  isSaving.value = true
  try {
    const payload = {
      name: form.name?.trim(),
      website: form.website?.trim() || null,
      address: form.address?.trim() || null,
      abbreviation: form.abbreviation?.trim() || null,
      institution_type: form.type,
      course_ids: programs.value.map((program) => program.id),
    }

    if (isNewSubmission.value) {
      const response = await apiRequest('/institution/university', {
        method: 'POST',
        body: JSON.stringify(payload),
      })
      const newUniv = {
        ...response.university,
        status: response.university.status || 'pending',
        statusClass: statusClass(response.university.status),
      }
      universities.value.unshift(newUniv)
      resetSubmissionForm()
      universityTab.value = 'manage'
      showToast('University request submitted for review.', 'Success')
    } else {
      payload.university_id = schoolId.value
      const response = await apiRequest('/institution/my-school', {
        method: 'PUT',
        body: JSON.stringify(payload),
      })
      const updatedUniv = {
        ...response.university,
        status: response.university.status || (response.university.is_approved ? 'approved' : 'pending'),
        statusClass: statusClass(response.university.status),
      }
      setSchool(updatedUniv)
      const idx = universities.value.findIndex((u) => u.id === updatedUniv.id)
      if (idx !== -1) {
        universities.value[idx] = updatedUniv
      }
      if (selectedUniversity.value?.id === updatedUniv.id) {
        selectedUniversity.value = updatedUniv
      }
      showToast('University details saved successfully.', 'Success')
    }
  } catch (error) {
    if (error.data?.errors) {
      if (error.data.errors.name) {
        errors.name = error.data.errors.name[0]
        touched.name = true
      }
      if (error.data.errors.abbreviation) {
        errors.abbreviation = error.data.errors.abbreviation[0]
        touched.abbreviation = true
      }
      if (error.data.errors.institution_type) {
        errors.type = error.data.errors.institution_type[0]
        touched.type = true
      }
      if (error.data.errors.website) {
        errors.website = error.data.errors.website[0]
        touched.website = true
      }
      if (error.data.errors.address) {
        errors.address = error.data.errors.address[0]
        touched.address = true
      }
    } else if (error.status === 409 || error.message?.toLowerCase().includes('already exists')) {
      errors.name = error.message || 'A university with this name already exists for your institution.'
      touched.name = true
    }
    showError(error)
  } finally {
    isSaving.value = false
  }
}

function authHeaders() {
  const token = localStorage.getItem('token')
  return {
    Accept: 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }
}

async function apiRequest(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      ...authHeaders(),
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    const error = new Error(data.message || `Request failed (${response.status})`)
    error.status = response.status
    error.data = data
    throw error
  }
  return data
}

function normalizeCourses(courses = []) {
  return courses.map((course) => ({
    id: course.id,
    code: course.code || '',
    name: course.name,
  }))
}

function setSchool(school, replaceList = false) {
  clearValidation()
  if (!school) {
    schoolId.value = null
    universities.value = []
    return
  }
  schoolId.value = school.id
  form.name = school.name || ''
  form.abbreviation = school.abbreviation || ''
  form.type = school.institution_type || 'Public'
  form.website = school.website || ''
  form.address = school.address || ''
  programs.value = normalizeCourses(school.courses)
  if (replaceList) {
    universities.value = [{
      ...school,
      status: school.status || 'approved',
      statusClass: statusClass(school.status || 'approved'),
    }]
  }
}

function showError(error) {
  errorMessage.value = error.message
  showToast(error.message, 'Error')
}

async function saveCourse(courseId) {
  if (!schoolId.value || isAddingProgram.value) return
  isAddingProgram.value = true
  try {
    const response = await apiRequest('/institution/my-school/courses', {
      method: 'POST',
      body: JSON.stringify({ course_id: courseId, university_id: schoolId.value }),
    })
    const updatedCourses = response.courses || response.university || []
    programs.value = normalizeCourses(updatedCourses)
    if (selectedUniversity.value && selectedUniversity.value.id === schoolId.value) {
      selectedUniversity.value.courses = updatedCourses
    }
    const idx = universities.value.findIndex((u) => u.id === schoolId.value)
    if (idx !== -1) {
      universities.value[idx].courses = updatedCourses
    }
    newProgram.courseId = ''
    isAddProgramOpen.value = false
    showToast('Program added successfully.', 'Success')
  } catch (error) {
    showError(error)
  } finally {
    isAddingProgram.value = false
  }
}

async function loadDashboard() {
  const token = typeof localStorage !== 'undefined' ? localStorage.getItem('token') : null
  if (!isInstitution.value || !token) {
    isLoading.value = false
    errorMessage.value = ''
    schoolId.value = null
    universities.value = []
    return
  }

  isLoading.value = true
  errorMessage.value = ''
  try {
    const [schoolsResponse, coursesResponse] = await Promise.all([
      apiRequest('/institution/my-schools'),
      apiRequest('/courses?all=1'),
    ])
    courseCatalog.value = coursesResponse.data || []
    universities.value = (schoolsResponse.universities || []).map((university) => ({
      ...university,
      statusClass: statusClass(university.status),
      status: university.status || (university.is_approved ? 'approved' : 'pending'),
    }))

    if (universityTab.value === 'apply') {
      resetSubmissionForm()
    } else if (selectedUniversity.value) {
      const refreshed = universities.value.find((u) => u.id === selectedUniversity.value.id)
      if (refreshed) {
        selectedUniversity.value = refreshed
        setSchool(refreshed)
      }
    } else if (universities.value.length > 0) {
      const firstApproved = universities.value.find((university) => university.is_approved) || universities.value[0]
      if (firstApproved) setSchool(firstApproved)
    }
  } catch (error) {
    showError(error)
  } finally {
    isLoading.value = false
  }
}

watch(
  () => [currentUser.value?.id, currentUser.value?.role, currentUser.value?.role_id],
  loadDashboard,
  { immediate: true },
)

watch(
  universityTab,
  (tab) => {
    if (tab === 'apply') resetSubmissionForm()
  },
)
</script>

<template>
  <section class="university-dashboard">
    <div v-if="isLoading" class="dashboard-message">
      <span class="page-spinner" aria-hidden="true"></span>
      <span>Loading university details...</span>
    </div>
    <div v-else-if="errorMessage && !schoolId" class="dashboard-message dashboard-error">
      {{ errorMessage }}
    </div>
    <template v-else>
      <div v-if="universityTab === 'manage'" class="university-view">
      <div class="university-heading">
        <div>
          <p class="eyebrow">INSTITUTION PORTAL</p>
          <h1>Manage your university</h1>
          <p>Review your institution listings and their verification status.</p>
        </div>
        <button type="button" class="primary-btn submit-university-btn" @click="universityTab = 'apply'">
          <span aria-hidden="true">+</span> Submit University
        </button>
      </div>

      <div class="university-list-card">
        <div class="list-card-heading">
          <h2>Your Universities</h2>
          <span>{{ universities.length }} listings</span>
        </div>
        <div v-if="universities.length" class="university-list">
          <article v-for="university in universities" :key="university.id" class="university-row">
            <div>
              <h3>{{ university.name }}</h3>
              <span class="university-status" :class="university.statusClass">
                {{ formatStatus(university.status) }}
              </span>
            </div>
            <div class="university-row-actions">
              <button type="button" class="text-btn" @click="selectUniversity(university)">View</button>
              <button type="button" class="danger-text-btn" @click="openDeleteConfirmation(university)">
                Delete
              </button>
            </div>
          </article>
        </div>
        <div v-else class="empty-universities-box">
          <p>No universities found under your institution account.</p>
          <button type="button" class="primary-btn submit-university-btn" @click="universityTab = 'apply'">
            + Submit University
          </button>
        </div>
      </div>

        </div>

        <div v-else-if="universityTab === 'detail'" class="university-view detail-view">
          <div class="university-heading">
            <div>
              <button type="button" class="back-btn" @click="universityTab = 'manage'">
                ← Back to Universities
              </button>
              <p class="eyebrow">UNIVERSITY PROFILE</p>
              <h1>{{ selectedUniversity?.name || form.name }}</h1>
              <p>
                {{ canEditUniversityDetails
                  ? 'Edit university information and review its current offering analytics.'
                  : 'This university cannot be edited while its application is pending or declined.' }}
              </p>
            </div>
            <span class="profile-status" :class="selectedUniversity?.statusClass">
              {{ formatStatus(selectedUniversity?.status) || 'Approved' }}
            </span>
          </div>
          <div
            v-if="selectedUniversity?.status === 'rejected' || selectedUniversity?.status === 'declined'"
            class="rejection-reason-notice"
            role="alert"
          >
            <strong>Reason for decline</strong>
            <p>{{ selectedUniversity.rejection_reason || 'No rejection reason was provided.' }}</p>
          </div>

          <div class="analytics-grid">
            <article class="analytics-card">
              <span class="analytics-label">Programs offered</span>
              <strong>{{ programs.length }}</strong>
              <span class="analytics-note">Courses linked to this university</span>
            </article>
            <article class="analytics-card">
              <span class="analytics-label">Institution type</span>
              <strong>{{ form.type || 'N/A' }}</strong>
              <span class="analytics-note">Current university classification</span>
            </article>
            <article class="analytics-card">
              <span class="analytics-label">Profile completeness</span>
              <strong>{{ profileCompleteness }}%</strong>
              <span class="analytics-note">Based on saved profile fields</span>
            </article>
          </div>

          <form class="university-form-card detail-form-card" @submit.prevent="submitUniversity">
            <div class="detail-form-heading">
              <div>
                <h2>University information</h2>
                <p>Changes are saved to your institution profile.</p>
              </div>
              <button type="submit" class="primary-btn" :disabled="isSaving || !canEditUniversityDetails">
                <span v-if="isSaving" class="btn-spinner" aria-hidden="true"></span>
                <span>{{ isSaving ? 'Saving...' : 'Save Changes' }}</span>
              </button>
            </div>
            <div class="university-form-fields">
              <div class="form-group form-group-wide">
                <label for="detail-university-name">
                  University Name
                  <span class="required-star" aria-hidden="true">*</span>
                </label>
                <input
                  id="detail-university-name"
                  v-model="form.name"
                  :disabled="!canEditUniversityName"
                  placeholder="e.g. University of the Philippines"
                  :class="{
                    'has-error': touched.name && errors.name,
                    'is-valid': touched.name && !errors.name && form.name?.trim()
                  }"
                  @blur="touched.name = true; validateField('name')"
                  @input="touched.name && validateField('name')"
                />
                <span v-if="touched.name && errors.name" class="field-error-msg" role="alert">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <circle cx="12" cy="12" r="10" />
                    <line x1="12" y1="8" x2="12" y2="12" />
                    <line x1="12" y1="16" x2="12.01" y2="16" />
                  </svg>
                  {{ errors.name }}
                </span>
              </div>
              <div class="form-row">
                <div class="form-group">
                  <label for="detail-abbreviation">Abbreviation</label>
                  <input
                    id="detail-abbreviation"
                    v-model="form.abbreviation"
                    :disabled="!canEditUniversityDetails"
                    placeholder="e.g. UPD, ADMU"
                    :class="{
                      'has-error': touched.abbreviation && errors.abbreviation,
                      'is-valid': touched.abbreviation && !errors.abbreviation && form.abbreviation?.trim()
                    }"
                    @blur="touched.abbreviation = true; validateField('abbreviation')"
                    @input="touched.abbreviation && validateField('abbreviation')"
                  />
                  <span v-if="touched.abbreviation && errors.abbreviation" class="field-error-msg" role="alert">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <circle cx="12" cy="12" r="10" />
                      <line x1="12" y1="8" x2="12" y2="12" />
                      <line x1="12" y1="16" x2="12.01" y2="16" />
                    </svg>
                    {{ errors.abbreviation }}
                  </span>
                </div>
                <div class="form-group">
                  <label for="detail-institution-type">
                    Institution Type
                    <span class="required-star" aria-hidden="true">*</span>
                  </label>
                  <select
                    id="detail-institution-type"
                    v-model="form.type"
                    :disabled="!canEditUniversityDetails"
                    @change="validateField('type')"
                  >
                    <option>Public</option>
                    <option>Private</option>
                    <option>Community College</option>
                  </select>
                </div>
              </div>
              <div class="form-group form-group-wide">
                <label for="detail-website">University Website</label>
                <input
                  id="detail-website"
                  v-model="form.website"
                  :disabled="!canEditUniversityDetails"
                  type="url"
                  placeholder="https://www.example.edu.ph"
                  :class="{
                    'has-error': touched.website && errors.website,
                    'is-valid': touched.website && !errors.website && form.website?.trim()
                  }"
                  @blur="touched.website = true; validateField('website')"
                  @input="touched.website && validateField('website')"
                />
                <span v-if="touched.website && errors.website" class="field-error-msg" role="alert">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <circle cx="12" cy="12" r="10" />
                    <line x1="12" y1="8" x2="12" y2="12" />
                    <line x1="12" y1="16" x2="12.01" y2="16" />
                  </svg>
                  {{ errors.website }}
                </span>
              </div>
              <div class="form-group form-group-wide">
                <label for="detail-address">Address</label>
                <input
                  id="detail-address"
                  v-model="form.address"
                  :disabled="!canEditUniversityDetails"
                  placeholder="Campus address (e.g., Diliman, Quezon City)"
                  :class="{
                    'has-error': touched.address && errors.address,
                    'is-valid': touched.address && !errors.address && form.address?.trim()
                  }"
                  @blur="touched.address = true; validateField('address')"
                  @input="touched.address && validateField('address')"
                />
                <span v-if="touched.address && errors.address" class="field-error-msg" role="alert">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <circle cx="12" cy="12" r="10" />
                    <line x1="12" y1="8" x2="12" y2="12" />
                    <line x1="12" y1="16" x2="12.01" y2="16" />
                  </svg>
                  {{ errors.address }}
                </span>
              </div>
            </div>
          </form>

          <div class="programs-panel detail-programs-panel">
            <div class="programs-heading">
              <div>
                <h2>Programs offered</h2>
                <p>Manage the courses listed for this university.</p>
              </div>
              <button
                type="button"
                class="primary-btn add-program-btn"
                :disabled="!canEditUniversityDetails"
                @click="isAddProgramOpen = !isAddProgramOpen"
              >
                + Add Program
              </button>
            </div>
            <div v-if="isAddProgramOpen" class="add-program-form">
              <select
                v-model="newProgram.courseId"
                class="program-select"
                aria-label="Program"
                :disabled="!canEditUniversityDetails || isAddingProgram"
              >
                <option value="" disabled>Select a course</option>
                <option v-for="course in courseCatalog" :key="course.id" :value="course.id">
                  {{ course.code ? `${course.code} — ` : '' }}{{ course.name }}
                </option>
              </select>
              <button
                type="button"
                class="primary-btn btn-add-program"
                :disabled="!canEditUniversityDetails || isAddingProgram || !newProgram.courseId"
                @click="addProgram"
              >
                <span v-if="isAddingProgram" class="btn-spinner" aria-hidden="true"></span>
                <span>{{ isAddingProgram ? 'Adding...' : 'Add' }}</span>
              </button>
            </div>
            <div v-if="programs.length" class="program-list">
              <div v-for="(program, index) in programs" :key="`${program.id}-${index}`" class="program-row">
                <span>{{ program.code || '—' }}</span>
                <span>{{ program.name }}</span>
                <button
                  type="button"
                  class="program-remove-btn"
                  :disabled="!canEditUniversityDetails || removingProgramId === program.id"
                  aria-label="Remove program"
                  @click="removeProgram(program, index)"
                >
                  <span v-if="removingProgramId === program.id" class="mini-spinner" aria-hidden="true"></span>
                  <span v-else>×</span>
                </button>
              </div>
            </div>
            <p v-else class="empty-programs">No programs have been added yet.</p>
          </div>
        </div>

        <div v-else class="university-view apply-view">
      <div class="university-heading">
        <div>
          <p class="eyebrow">INSTITUTION PORTAL</p>
          <h1>Submit University</h1>
          <p>Submit a new university request for review on Kolehiyohoo.</p>
        </div>
      </div>

      <div v-if="submissionLimitReached" class="submission-limit-notice" role="alert">
        <strong>Submission limit reached</strong>
        <p>
          You already have {{ pendingUniversityCount }} university requests pending review.
          Please wait for an admin decision before submitting another university.
        </p>
      </div>

      <form v-if="schoolId || isNewSubmission" class="university-form-card" @submit.prevent="submitUniversity">
        <div class="university-form-fields">
          <div class="form-group form-group-wide">
            <label for="university-name">
              University Name
              <span class="required-star" aria-hidden="true">*</span>
            </label>
            <input
              id="university-name"
              v-model="form.name"
              placeholder="e.g. University of the Philippines"
              :disabled="submissionLimitReached"
              :class="{
                'has-error': touched.name && errors.name,
                'is-valid': touched.name && !errors.name && form.name?.trim()
              }"
              @blur="touched.name = true; validateField('name')"
              @input="touched.name && validateField('name')"
            />
            <span v-if="touched.name && errors.name" class="field-error-msg" role="alert">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
              {{ errors.name }}
            </span>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label for="university-abbreviation">University Abbreviation</label>
              <input
                id="university-abbreviation"
                v-model="form.abbreviation"
                placeholder="e.g. UPD, ADMU"
                :disabled="submissionLimitReached"
                :class="{
                  'has-error': touched.abbreviation && errors.abbreviation,
                  'is-valid': touched.abbreviation && !errors.abbreviation && form.abbreviation?.trim()
                }"
                @blur="touched.abbreviation = true; validateField('abbreviation')"
                @input="touched.abbreviation && validateField('abbreviation')"
              />
              <span v-if="touched.abbreviation && errors.abbreviation" class="field-error-msg" role="alert">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="12" />
                  <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
                {{ errors.abbreviation }}
              </span>
            </div>
            <div class="form-group">
              <label for="institution-type">
                Institution Type
                <span class="required-star" aria-hidden="true">*</span>
              </label>
              <select
                id="institution-type"
                v-model="form.type"
                :disabled="submissionLimitReached"
                @change="validateField('type')"
              >
                <option>Public</option>
                <option>Private</option>
                <option>Community College</option>
              </select>
            </div>
          </div>

          <div class="form-group form-group-wide">
            <label for="university-website">University Website</label>
            <input
              id="university-website"
              v-model="form.website"
              type="url"
              placeholder="https://www.example.edu.ph"
              :disabled="submissionLimitReached"
              :class="{
                'has-error': touched.website && errors.website,
                'is-valid': touched.website && !errors.website && form.website?.trim()
              }"
              @blur="touched.website = true; validateField('website')"
              @input="touched.website && validateField('website')"
            />
            <span v-if="touched.website && errors.website" class="field-error-msg" role="alert">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
              {{ errors.website }}
            </span>
          </div>

          <div class="form-group form-group-wide">
            <label for="university-address">Address</label>
            <input
              id="university-address"
              v-model="form.address"
              placeholder="Campus address connected to maps"
              :disabled="submissionLimitReached"
              :class="{
                'has-error': touched.address && errors.address,
                'is-valid': touched.address && !errors.address && form.address?.trim()
              }"
              @blur="touched.address = true; validateField('address')"
              @input="touched.address && validateField('address')"
            />
            <span v-if="touched.address && errors.address" class="field-error-msg" role="alert">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
              {{ errors.address }}
            </span>
          </div>
        </div>

        <div class="map-placeholder">
          <span class="map-label">MAPS API</span>
          <p>Location selection / pinning</p>
          <span class="map-pin" aria-hidden="true">⌖</span>
        </div>

        <div class="programs-panel">
          <div class="programs-heading">
            <h2>Programs</h2>
            <button
              type="button"
              class="primary-btn add-program-btn"
              :disabled="!canEditUniversityDetails"
              @click="isAddProgramOpen = !isAddProgramOpen"
            >
              + Add Program
            </button>
          </div>
          <div v-if="isAddProgramOpen" class="add-program-form">
            <select
              v-model="newProgram.courseId"
              class="program-select"
              aria-label="Program"
              :disabled="!canEditUniversityDetails || isAddingProgram"
            >
              <option value="" disabled>Select a course from the catalog</option>
              <option v-for="course in courseCatalog" :key="course.id" :value="course.id">
                {{ course.code ? `${course.code} — ` : '' }}{{ course.name }}
              </option>
            </select>
            <button
              type="button"
              class="primary-btn btn-add-program"
              :disabled="!canEditUniversityDetails || isAddingProgram || !newProgram.courseId"
              @click="addProgram"
            >
              <span v-if="isAddingProgram" class="btn-spinner" aria-hidden="true"></span>
              <span>{{ isAddingProgram ? 'Adding...' : 'Add' }}</span>
            </button>
          </div>
          <div v-if="programs.length" class="program-list">
            <div v-for="(program, index) in programs" :key="`${program.id}-${index}`" class="program-row">
              <span>{{ program.code || '—' }}</span>
              <span>{{ program.name }}</span>
              <button
                type="button"
                class="program-remove-btn"
                :disabled="!canEditUniversityDetails || removingProgramId === program.id"
                aria-label="Remove program"
                @click="removeProgram(program, index)"
              >
                <span v-if="removingProgramId === program.id" class="mini-spinner" aria-hidden="true"></span>
                <span v-else>×</span>
              </button>
            </div>
          </div>
          <p v-else class="empty-programs">Add the programs offered by this university.</p>
        </div>

        <div class="form-actions">
          <span class="applying-institution-label">Applying as {{ institutionName }}</span>
          <button type="submit" class="primary-btn submit-request-btn" :disabled="isSaving || submissionLimitReached">
            <span v-if="isSaving" class="btn-spinner" aria-hidden="true"></span>
            <span>{{ isSaving ? 'Submitting...' : 'Submit University Request' }}</span>
          </button>
        </div>
      </form>
      </div>
    </template>
    <div v-if="universityToDelete" class="delete-modal-overlay" role="presentation" @click.self="closeDeleteConfirmation">
      <div class="delete-modal" role="dialog" aria-modal="true" aria-labelledby="delete-university-title">
        <h2 id="delete-university-title">Delete university?</h2>
        <p>
          This permanently removes <strong>{{ universityToDelete.name }}</strong> and its course links.
          Type the exact university name to confirm.
        </p>
        <input
          v-model="deleteConfirmation"
          :placeholder="universityToDelete.name"
          aria-label="University name confirmation"
          @keyup.enter="deleteUniversity"
        />
        <div class="delete-modal-actions">
          <button type="button" class="secondary-modal-btn" @click="closeDeleteConfirmation">Cancel</button>
          <button
            type="button"
            class="danger-modal-btn"
            :disabled="deleteConfirmation.trim() !== universityToDelete.name || isDeleting"
            @click="deleteUniversity"
          >
            <span v-if="isDeleting" class="btn-spinner" aria-hidden="true"></span>
            <span>{{ isDeleting ? 'Deleting...' : 'Delete University' }}</span>
          </button>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.university-dashboard {
  min-height: calc(100vh - 75px);
  padding: 54px 7% 80px;
}

.dashboard-message {
  align-items: center;
  background: var(--white);
  border: 1px solid var(--border);
  border-radius: 12px;
  color: var(--muted);
  display: flex;
  gap: 12px;
  justify-content: center;
  margin: 0 auto;
  max-width: 760px;
  padding: 22px 24px;
  text-align: center;
}

.dashboard-error {
  border-color: #f3c7cb;
  color: #b4232d;
}

.submission-limit-notice {
  background: #fff8ec;
  border: 1px solid #f1d39b;
  border-radius: 12px;
  color: #785421;
  margin: 0 auto 22px;
  max-width: 1080px;
  padding: 16px 18px;
}

.submission-limit-notice strong {
  color: #854d0e;
  display: block;
  font-size: 14px;
  margin-bottom: 4px;
}

.submission-limit-notice p {
  font-size: 13px;
  line-height: 1.5;
}

.university-view {
  max-width: 1080px;
  margin: 0 auto;
}

.university-heading {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 24px;
  margin-bottom: 30px;
}

.university-heading h1 {
  color: var(--blue-dark);
  font-family: 'Playfair Display', serif;
  font-size: clamp(32px, 4vw, 44px);
  margin-bottom: 8px;
}

.back-btn {
  background: none;
  border: 0;
  color: var(--blue);
  cursor: pointer;
  font: 700 13px 'DM Sans', sans-serif;
  margin-bottom: 20px;
  padding: 0;
}

.profile-status {
  border-radius: 999px;
  font-size: 13px;
  font-weight: 700;
  padding: 8px 14px;
  white-space: nowrap;
  text-transform: capitalize;
}

.profile-status.approved {
  background: #eaf9f1;
  color: #16814c;
}

.profile-status.pending {
  background: #fff8ec;
  color: #d88a27;
}

.profile-status.declined {
  background: #fdf2f2;
  color: #dc4d58;
}

.analytics-grid {
  display: grid;
  gap: 16px;
  grid-template-columns: repeat(3, 1fr);
  margin-bottom: 22px;
}

.analytics-card {
  background: var(--white);
  border: 1px solid var(--border);
  border-radius: 14px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 20px;
}

.analytics-label {
  color: var(--muted);
  font-size: 12px;
  font-weight: 700;
  text-transform: uppercase;
}

.analytics-card strong {
  color: var(--blue-dark);
  font-size: 28px;
}

.analytics-note,
.detail-form-heading p,
.programs-heading p {
  color: var(--muted);
  font-size: 13px;
}

.detail-form-card {
  display: block;
  margin-bottom: 22px;
}

.detail-form-heading {
  align-items: center;
  border-bottom: 1px solid var(--border);
  display: flex;
  justify-content: space-between;
  gap: 20px;
  margin-bottom: 20px;
  padding-bottom: 18px;
}

.detail-form-heading h2 {
  color: var(--blue-dark);
  font-size: 19px;
  margin-bottom: 5px;
}

.detail-programs-panel {
  background: var(--white);
}

.university-heading > div > p:last-child {
  color: var(--muted);
}

.submit-university-btn {
  white-space: nowrap;
}

.university-list-card,
.university-form-card {
  background: var(--white);
  border: 1px solid var(--border);
  border-radius: 16px;
  box-shadow: 0 10px 28px rgba(18, 52, 91, 0.06);
}

.university-list-card {
  padding: 28px;
}

.list-card-heading,
.programs-heading,
.form-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.list-card-heading {
  margin-bottom: 18px;
}

.list-card-heading h2,
.programs-heading h2 {
  color: var(--blue-dark);
  font-size: 19px;
}

.list-card-heading span {
  color: var(--muted);
  font-size: 13px;
}

.university-list {
  display: grid;
  gap: 12px;
}

.university-row {
  align-items: center;
  background: #f8fbff;
  border: 1px solid #e3edf7;
  border-radius: 12px;
  display: flex;
  justify-content: space-between;
  gap: 20px;
  padding: 20px 22px;
}

.university-row-actions {
  align-items: center;
  display: flex;
  flex-shrink: 0;
  gap: 18px;
}

.danger-text-btn {
  background: none;
  border: 0;
  color: #c83b46;
  cursor: pointer;
  font: 700 14px 'DM Sans', sans-serif;
}

.delete-modal-overlay {
  align-items: center;
  background: rgba(18, 52, 91, 0.35);
  display: flex;
  inset: 0;
  justify-content: center;
  padding: 20px;
  position: fixed;
  z-index: 300;
}

.delete-modal {
  background: var(--white);
  border-radius: 16px;
  box-shadow: 0 20px 60px rgba(18, 52, 91, 0.22);
  max-width: 480px;
  padding: 28px;
  width: 100%;
}

.delete-modal h2 {
  color: var(--blue-dark);
  font-size: 21px;
  margin-bottom: 10px;
}

.delete-modal p {
  color: var(--muted);
  font-size: 14px;
  line-height: 1.6;
  margin-bottom: 18px;
}

.delete-modal input {
  margin-bottom: 20px;
}

.delete-modal-actions {
  display: flex;
  gap: 10px;
  justify-content: flex-end;
}

.secondary-modal-btn,
.danger-modal-btn {
  border-radius: 8px;
  cursor: pointer;
  font: 700 13px 'DM Sans', sans-serif;
  padding: 11px 16px;
}

.secondary-modal-btn {
  background: var(--white);
  border: 1px solid var(--border);
  color: var(--muted);
}

.danger-modal-btn {
  background: #c83b46;
  border: 1px solid #c83b46;
  color: var(--white);
}

.danger-modal-btn:disabled {
  cursor: not-allowed;
  opacity: 0.45;
}

.university-row h3 {
  color: var(--text);
  font-size: 16px;
  margin-bottom: 8px;
}

.university-status {
  font-size: 13px;
  font-weight: 700;
  text-transform: capitalize;
}

.university-status.approved { color: #20a765; }
.university-status.pending { color: #d88a27; }
.university-status.declined { color: #dc4d58; }

.empty-universities-box {
  background: #f8fbff;
  border: 1px dashed #cfe2f7;
  border-radius: 12px;
  padding: 36px 20px;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
}

.empty-universities-box p {
  color: var(--muted);
  font-size: 14px;
  margin: 0;
}

.text-btn,
.close-detail-btn {
  background: none;
  border: 0;
  color: var(--blue);
  cursor: pointer;
  font: 700 14px 'DM Sans', sans-serif;
}

.university-detail {
  align-items: center;
  background: #eef6ff;
  border: 1px solid #cfe2f7;
  border-radius: 12px;
  display: flex;
  justify-content: space-between;
  gap: 16px;
  margin-top: 16px;
  padding: 16px 20px;
}

.detail-label {
  color: var(--muted);
  display: block;
  font-size: 11px;
  margin-bottom: 4px;
  text-transform: uppercase;
}

.university-form-card {
  display: grid;
  gap: 24px;
  grid-template-columns: minmax(0, 1.15fr) minmax(280px, 0.85fr);
  padding: 30px;
}

.university-form-fields {
  display: grid;
  gap: 2px;
}

.form-group-wide {
  grid-column: 1 / -1;
}

.form-group label {
  color: var(--blue-dark);
}

.required-star {
  color: #dc2626;
  font-weight: 700;
  margin-left: 3px;
}

.form-group input,
.form-group select {
  transition: border-color 0.15s ease, box-shadow 0.15s ease, background-color 0.15s ease;
}

.form-group input.has-error,
.form-group select.has-error {
  border-color: #ef4444 !important;
  background-color: #fffbfa !important;
  box-shadow: 0 0 0 3px rgba(239, 68, 68, 0.12) !important;
}

.form-group input.has-error:focus,
.form-group select.has-error:focus {
  border-color: #dc2626 !important;
  box-shadow: 0 0 0 3px rgba(239, 68, 68, 0.22) !important;
}

.form-group input.is-valid,
.form-group select.is-valid {
  border-color: #10b981;
}

.field-error-msg {
  display: flex;
  align-items: center;
  gap: 5px;
  color: #dc2626;
  font-size: 12px;
  font-weight: 500;
  margin-top: 4px;
  line-height: 1.3;
}

.field-error-msg svg {
  flex-shrink: 0;
}

.map-placeholder {
  background: #f4f8fc;
  border: 1px dashed #b7cbe0;
  border-radius: 12px;
  min-height: 244px;
  padding: 22px;
  position: relative;
}

.map-label {
  color: var(--blue-dark);
  font-size: 12px;
  font-weight: 700;
}

.map-placeholder p {
  color: var(--muted);
  font-size: 13px;
  margin-top: 6px;
}

.map-pin {
  color: var(--blue);
  display: block;
  font-size: 58px;
  left: 50%;
  position: absolute;
  top: 50%;
  transform: translate(-50%, -35%);
}

.programs-panel {
  border: 1px solid var(--border);
  border-radius: 12px;
  grid-column: 1 / -1;
  overflow: hidden;
}

.programs-heading {
  border-bottom: 1px solid var(--border);
  padding: 12px 16px;
}

.add-program-btn {
  font-size: 12px;
  padding: 9px 15px;
}

.add-program-form {
  background: #f8fbff;
  border-bottom: 1px solid var(--border);
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  width: 100%;
  box-sizing: border-box;
}

.add-program-form select,
.add-program-form .program-select {
  flex: 1 1 auto;
  min-width: 0;
  width: 100%;
  padding: 8px 14px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--white);
  font-size: 13.5px;
  color: var(--text);
  height: 38px;
}

.add-program-form .primary-btn,
.add-program-form .btn-add-program {
  align-items: center;
  border-radius: 8px;
  display: inline-flex;
  flex: 0 0 auto;
  font-size: 12.5px;
  font-weight: 700;
  gap: 6px;
  height: 36px;
  justify-content: center;
  min-width: 74px;
  padding: 6px 16px;
  white-space: nowrap;
  width: auto;
}

.add-program-form .primary-btn:disabled,
.add-program-form .btn-add-program:disabled,
.primary-btn:disabled,
.danger-modal-btn:disabled {
  cursor: not-allowed;
  opacity: 0.65;
  transform: none !important;
}

.program-row {
  align-items: center;
  border-bottom: 1px solid #edf3f8;
  display: grid;
  gap: 16px;
  grid-template-columns: 0.35fr 1fr auto;
  padding: 14px 16px;
}

.program-row:last-child { border-bottom: 0; }
.program-row span:first-child { color: var(--blue-dark); font-weight: 700; }
.program-row span:nth-child(2) { color: var(--muted); font-size: 14px; }

.program-remove-btn {
  align-items: center;
  background: none;
  border: 0;
  border-radius: 6px;
  color: var(--muted);
  cursor: pointer;
  display: inline-flex;
  font-size: 20px;
  height: 28px;
  justify-content: center;
  padding: 0;
  transition: all 0.2s ease;
  width: 28px;
}

.program-remove-btn:hover:not(:disabled) {
  background: #fee2e2;
  color: #dc2626;
}

.program-remove-btn:disabled {
  cursor: not-allowed;
  opacity: 0.7;
}

.rejection-reason-notice {
  margin: 18px 0;
  padding: 14px 16px;
  border: 1px solid #fecaca;
  border-left: 4px solid #dc2626;
  border-radius: 10px;
  background: #fef2f2;
  color: #991b1b;
}

.rejection-reason-notice strong {
  display: block;
  margin-bottom: 4px;
  font-size: 13px;
}

.rejection-reason-notice p {
  margin: 0;
  font-size: 13px;
  line-height: 1.5;
}

.empty-programs { color: var(--muted); font-size: 14px; padding: 20px 16px; }

.form-actions {
  align-items: center;
  display: flex;
  justify-content: space-between;
  gap: 16px;
  grid-column: 1 / -1;
  margin-top: 8px;
}

.form-actions .applying-institution-label {
  color: var(--muted);
  font-size: 13.5px;
}

.primary-btn {
  background: var(--blue, #1a56db);
  color: #ffffff !important;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  font-family: inherit;
  font-weight: 600;
  transition: all 0.2s ease;
}

.primary-btn span {
  color: #ffffff !important;
}

.primary-btn:hover:not(:disabled) {
  background: var(--blue-dark, #12345b);
}

.primary-btn:disabled span {
  color: #ffffff !important;
}

.btn-spinner {
  width: 14px;
  height: 14px;
  border: 2px solid rgba(255, 255, 255, 0.4);
  border-top-color: #ffffff;
  border-radius: 50%;
  display: inline-block;
  animation: btnSpin 0.7s linear infinite;
  flex-shrink: 0;
}

.mini-spinner {
  width: 14px;
  height: 14px;
  border: 2px solid rgba(180, 35, 45, 0.3);
  border-top-color: #b4232d;
  border-radius: 50%;
  display: inline-block;
  animation: btnSpin 0.7s linear infinite;
  flex-shrink: 0;
}

.page-spinner {
  width: 20px;
  height: 20px;
  border: 3px solid rgba(26, 86, 219, 0.2);
  border-top-color: var(--blue, #1a56db);
  border-radius: 50%;
  display: inline-block;
  animation: btnSpin 0.7s linear infinite;
  flex-shrink: 0;
}

@keyframes btnSpin {
  to {
    transform: rotate(360deg);
  }
}

@media (max-width: 760px) {
  .university-dashboard { padding: 36px 20px 60px; }
  .university-heading { align-items: flex-start; flex-direction: column; }
  .university-form-card { display: flex; flex-direction: column; padding: 20px; }
  .add-program-form {
    flex-direction: column;
    align-items: stretch;
    gap: 8px;
  }
  .add-program-form .primary-btn,
  .add-program-form .btn-add-program {
    width: 100%;
    height: 38px;
  }
  .form-actions { align-items: flex-start; flex-direction: column; }
  .analytics-grid { grid-template-columns: 1fr; }
  .detail-form-heading { align-items: flex-start; flex-direction: column; }
  .university-row { align-items: flex-start; flex-direction: column; }
  .university-row-actions { width: 100%; }
}
</style>
