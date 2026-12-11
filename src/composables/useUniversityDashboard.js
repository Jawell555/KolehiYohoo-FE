import { computed, ref } from 'vue'
import { useAuth } from './useAuth'
import { useNavigation } from './useNavigation'
import { useToast } from './useToast'
import { invalidateSchoolsCache } from './useSchools'

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api'
const DASHBOARD_CACHE_TTL_MS = 2 * 60 * 1000 // 2 minutes

const universities = ref([])
const courseCatalog = ref([])
const requirementCatalog = ref([])
const isLoading = ref(false)
const isSaving = ref(false)
const errorMessage = ref('')
const selectedUniversity = ref(null)
let loadedUserId = null
let lastLoadedAt = 0

function authHeaders() {
  const token = typeof localStorage !== 'undefined' ? localStorage.getItem('token') : null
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

function normalizeRequirements(items = []) {
  return items.map((item) => ({
    id: item.id,
    name: item.name,
  }))
}

export function formatStatus(status) {
  if (!status) return 'Pending'
  const s = String(status).trim()
  if (!s) return 'Pending'
  return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase()
}

export function statusClass(status) {
  const s = String(status || '').toLowerCase()
  return s === 'approved' ? 'approved' : (s === 'rejected' || s === 'declined') ? 'declined' : 'pending'
}

export function useUniversityDashboard() {
  const { currentUser } = useAuth()
  const { universityTab } = useNavigation()
  const { showToast } = useToast()

  const isInstitution = computed(
    () => currentUser.value?.role === 'institution' || currentUser.value?.role_id === 2,
  )

  const institutionName = computed(
    () => currentUser.value?.institution?.institution_name || currentUser.value?.name || 'Your institution',
  )

  const pendingUniversityCount = computed(
    () => universities.value.filter((u) => String(u.status || '').toLowerCase() === 'pending').length,
  )

  const submissionLimitReached = computed(() => pendingUniversityCount.value >= 3)

  function showError(error) {
    errorMessage.value = error.message
    showToast(error.message, 'Error')
  }

  async function loadDashboard(force = false) {
    const token = typeof localStorage !== 'undefined' ? localStorage.getItem('token') : null
    const userId = currentUser.value?.id ?? null
    if (!isInstitution.value || !token || !userId) {
      isLoading.value = false
      errorMessage.value = ''
      universities.value = []
      selectedUniversity.value = null
      loadedUserId = null
      lastLoadedAt = 0
      return
    }

    if (
      !force &&
      loadedUserId === userId &&
      Date.now() - lastLoadedAt < DASHBOARD_CACHE_TTL_MS &&
      (universities.value.length > 0 || courseCatalog.value.length > 0)
    ) {
      return
    }

    if (universities.value.length === 0 || loadedUserId !== userId || force) {
      isLoading.value = true
    }
    errorMessage.value = ''
    try {
      const [schoolsResponse, coursesResponse, requirementsResponse] = await Promise.all([
        apiRequest('/institution/my-schools'),
        apiRequest('/courses?all=1'),
        apiRequest('/requirement-types'),
      ])
      courseCatalog.value = coursesResponse.data || []
      requirementCatalog.value = requirementsResponse.data || []
      universities.value = (schoolsResponse.universities || []).map((university) => ({
        ...university,
        statusClass: statusClass(university.status),
        status: university.status || (university.is_approved ? 'approved' : 'pending'),
      }))
      loadedUserId = userId
      lastLoadedAt = Date.now()

      if (selectedUniversity.value) {
        const refreshed = universities.value.find((u) => u.id === selectedUniversity.value.id)
        selectedUniversity.value = refreshed || (universities.value.find((u) => u.is_approved) || universities.value[0] || null)
      } else if (universities.value.length > 0) {
        const firstApproved = universities.value.find((u) => u.is_approved) || universities.value[0]
        selectedUniversity.value = firstApproved || null
      } else {
        selectedUniversity.value = null
      }
    } catch (error) {
      showError(error)
    } finally {
      isLoading.value = false
    }
  }

  async function createUniversity(payload) {
    isSaving.value = true
    try {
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
      invalidateSchoolsCache()
      universityTab.value = 'manage'
      const requestCount = response.course_requests_created || 0
      showToast(
        requestCount > 0
          ? `University request submitted. ${requestCount} new program request(s) were sent to admin review.`
          : 'University request submitted for review.',
        'Success',
      )
      return { success: true, university: newUniv }
    } catch (error) {
      showError(error)
      return { success: false, error }
    } finally {
      isSaving.value = false
    }
  }

  async function updateUniversity(schoolId, payload) {
    isSaving.value = true
    try {
      const response = await apiRequest('/institution/my-school', {
        method: 'PUT',
        body: JSON.stringify({ ...payload, university_id: schoolId }),
      })
      const updatedUniv = {
        ...response.university,
        status: response.university.status || (response.university.is_approved ? 'approved' : 'pending'),
        statusClass: statusClass(response.university.status),
      }
      const idx = universities.value.findIndex((u) => u.id === updatedUniv.id)
      if (idx !== -1) {
        universities.value[idx] = updatedUniv
      }
      if (selectedUniversity.value?.id === updatedUniv.id) {
        selectedUniversity.value = updatedUniv
      }
      invalidateSchoolsCache(updatedUniv.id)
      showToast(response.message || 'University details saved successfully.', 'Success')
      return { success: true, university: updatedUniv }
    } catch (error) {
      showError(error)
      return { success: false, error }
    } finally {
      isSaving.value = false
    }
  }

  async function deleteUniversity(universityId) {
    try {
      await apiRequest(`/institution/my-schools/${universityId}`, { method: 'DELETE' })
      universities.value = universities.value.filter((u) => u.id !== universityId)
      invalidateSchoolsCache(universityId)
      if (selectedUniversity.value?.id === universityId) {
        selectedUniversity.value = null
        universityTab.value = 'manage'
      }
      showToast('University deleted successfully.', 'Success')
      return { success: true }
    } catch (error) {
      showError(error)
      return { success: false, error }
    }
  }

  async function linkProgram(schoolId, courseId) {
    try {
      const response = await apiRequest('/institution/my-school/courses', {
        method: 'POST',
        body: JSON.stringify({ course_id: courseId, university_id: schoolId }),
      })

      const isPending = response.edit_status === 'pending'
      if (selectedUniversity.value && selectedUniversity.value.id === schoolId) {
        if (response.university) {
          selectedUniversity.value = { ...selectedUniversity.value, ...response.university }
        }
        if (response.proposed_courses) {
          selectedUniversity.value.proposed_courses = response.proposed_courses
        }
        if (!isPending && response.courses) {
          selectedUniversity.value.courses = response.courses
        }
      }

      const idx = universities.value.findIndex((u) => u.id === schoolId)
      if (idx !== -1 && selectedUniversity.value) {
        universities.value[idx] = { ...universities.value[idx], ...selectedUniversity.value }
      }

      if (isPending) {
        showToast(response.message || 'Course addition submitted for administrator approval.', 'Pending Approval')
      } else {
        showToast('Program added successfully.', 'Success')
      }

      return {
        success: true,
        isPending,
        proposedCourses: response.proposed_courses || [],
        courses: normalizeCourses(response.courses || []),
      }
    } catch (error) {
      showError(error)
      return { success: false, error }
    }
  }

  async function bulkLinkPrograms(schoolId, courseIds, programs) {
    try {
      const response = await apiRequest('/institution/my-school/courses/bulk', {
        method: 'POST',
        body: JSON.stringify({
          university_id: schoolId,
          course_ids: courseIds,
          programs,
        }),
      })

      const isPending = response.edit_status === 'pending'
      const currentUniversity =
        selectedUniversity.value?.id === schoolId
          ? selectedUniversity.value
          : universities.value.find((university) => university.id === schoolId)
      const universityStatus =
        response.university?.status || (response.university?.is_approved ? 'approved' : 'pending')
      const updatedUniversity = response.university
        ? {
            ...currentUniversity,
            ...response.university,
            requirements: currentUniversity?.requirements || response.university.requirements || [],
            status: universityStatus,
            statusClass: statusClass(universityStatus),
          }
        : null

      if (updatedUniversity) {
        const index = universities.value.findIndex((university) => university.id === schoolId)
        if (index !== -1) universities.value[index] = updatedUniversity
        if (selectedUniversity.value?.id === schoolId) selectedUniversity.value = updatedUniversity
      }

      const courses = normalizeCourses(response.proposed_courses || response.courses || [])
      showToast(
        response.message || 'Bulk program update submitted.',
        isPending ? 'Pending Approval' : 'Success',
      )

      return { success: true, isPending, courses }
    } catch (error) {
      showError(error)
      return { success: false, error }
    }
  }

  async function unlinkProgram(schoolId, programId) {
    try {
      const response = await apiRequest(
        `/institution/my-school/courses/${programId}?university_id=${schoolId}`,
        { method: 'DELETE' },
      )

      const isPending = response.edit_status === 'pending'
      if (selectedUniversity.value && selectedUniversity.value.id === schoolId) {
        if (response.university) {
          selectedUniversity.value = { ...selectedUniversity.value, ...response.university }
        }
        if (response.proposed_courses) {
          selectedUniversity.value.proposed_courses = response.proposed_courses
        }
        if (!isPending && response.courses) {
          selectedUniversity.value.courses = response.courses
        }
      }

      const idx = universities.value.findIndex((u) => u.id === schoolId)
      if (idx !== -1 && selectedUniversity.value) {
        universities.value[idx] = { ...universities.value[idx], ...selectedUniversity.value }
      }

      if (isPending) {
        showToast(response.message || 'Course removal submitted for administrator approval.', 'Pending Approval')
      } else {
        showToast('Program removed successfully.', 'Success')
      }

      return {
        success: true,
        isPending,
        proposedCourses: response.proposed_courses || [],
        courses: normalizeCourses(response.courses || []),
      }
    } catch (error) {
      showError(error)
      return { success: false, error }
    }
  }

  async function linkRequirement(schoolId, reqTypeId) {
    try {
      const response = await apiRequest('/institution/my-school/requirements', {
        method: 'POST',
        body: JSON.stringify({ req_type_id: reqTypeId, university_id: schoolId }),
      })

      const isPending = response.edit_status === 'pending'
      if (selectedUniversity.value && selectedUniversity.value.id === schoolId) {
        if (response.proposed_requirements) {
          selectedUniversity.value.proposed_requirements = response.proposed_requirements
        }
        if (isPending) {
          selectedUniversity.value.edit_status = 'pending'
        } else if (response.requirements) {
          selectedUniversity.value.requirements = response.requirements
        }
      }

      const idx = universities.value.findIndex((u) => u.id === schoolId)
      if (idx !== -1 && selectedUniversity.value) {
        universities.value[idx] = { ...universities.value[idx], ...selectedUniversity.value }
      }

      if (isPending) {
        showToast(response.message || 'Requirement addition submitted for administrator approval.', 'Pending Approval')
      } else {
        showToast('Requirement added successfully.', 'Success')
      }

      return {
        success: true,
        isPending,
        proposedRequirements: normalizeRequirements(response.proposed_requirements || []),
        requirements: normalizeRequirements(response.requirements || []),
      }
    } catch (error) {
      showError(error)
      return { success: false, error }
    }
  }

  async function unlinkRequirement(schoolId, reqTypeId) {
    try {
      const response = await apiRequest(
        `/institution/my-school/requirements/${reqTypeId}?university_id=${schoolId}`,
        { method: 'DELETE' },
      )

      const isPending = response.edit_status === 'pending'
      if (selectedUniversity.value && selectedUniversity.value.id === schoolId) {
        if (response.proposed_requirements) {
          selectedUniversity.value.proposed_requirements = response.proposed_requirements
        }
        if (isPending) {
          selectedUniversity.value.edit_status = 'pending'
        } else if (response.requirements) {
          selectedUniversity.value.requirements = response.requirements
        }
      }

      const idx = universities.value.findIndex((u) => u.id === schoolId)
      if (idx !== -1 && selectedUniversity.value) {
        universities.value[idx] = { ...universities.value[idx], ...selectedUniversity.value }
      }

      if (isPending) {
        showToast(response.message || 'Requirement removal submitted for administrator approval.', 'Pending Approval')
      } else {
        showToast('Requirement removed successfully.', 'Success')
      }

      return {
        success: true,
        isPending,
        proposedRequirements: normalizeRequirements(response.proposed_requirements || []),
        requirements: normalizeRequirements(response.requirements || []),
      }
    } catch (error) {
      showError(error)
      return { success: false, error }
    }
  }

  return {
    universities,
    courseCatalog,
    requirementCatalog,
    isLoading,
    isSaving,
    errorMessage,
    selectedUniversity,
    isInstitution,
    institutionName,
    pendingUniversityCount,
    submissionLimitReached,
    loadDashboard,
    createUniversity,
    updateUniversity,
    deleteUniversity,
    linkProgram,
    bulkLinkPrograms,
    unlinkProgram,
    linkRequirement,
    unlinkRequirement,
    normalizeCourses,
    normalizeRequirements,
  }
}
