import { ref } from 'vue'
import { invalidateSchoolsCache } from './useSchools'
import { invalidateReviewsCache } from './useReviews'

const ADMIN_OVERVIEW_TTL_MS = 2 * 60 * 1000 // 2 minutes
let statsFetchedAt = 0
let requestsFetchedAt = 0
let pendingUniversitiesFetchedAt = 0

const adminTab = ref('dashboard') // 'dashboard' | 'schools' | 'requests'
const stats = ref({
  total_schools: 0,
  total_courses: 0,
  total_students: 0,
  total_institutions: 0,
  pending_requests: 0,
})
const pendingRequests = ref([])
const pendingUniversities = ref([])
const schools = ref([])
const students = ref([])
const institutionsList = ref([])
const courses = ref([])
const pendingCourseProgramRequests = ref([])
const courseCategories = ref([])
const requirementTypes = ref([])
const isLoading = ref(false)
const isLoadingStats = ref(false)
const isLoadingRequests = ref(false)
const isLoadingUniversities = ref(false)
const isLoadingSchools = ref(false)
const isLoadingStudents = ref(false)
const isLoadingInstitutions = ref(false)
const isLoadingCourses = ref(false)
const isLoadingCourseProgramRequests = ref(false)
const isLoadingRequirementTypes = ref(false)
const hasFetchedSchools = ref(false)
const hasFetchedStudents = ref(false)
const hasFetchedInstitutions = ref(false)
const hasFetchedCourses = ref(false)
const hasFetchedRequirementTypes = ref(false)
const adminError = ref('')
const adminSuccess = ref('')

const rawBase = import.meta.env.VITE_API_BASE_URL || '/api'
const API_BASE = rawBase.endsWith('/api') ? rawBase : `${rawBase.replace(/\/+$/, '')}/api`

function getAuthHeaders() {
  const token = localStorage.getItem('token')
  return {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }
}

export function useAdmin() {
  function setAdminTab(tab) {
    adminTab.value = tab
    adminError.value = ''
    adminSuccess.value = ''
  }

  async function fetchStats(force = false) {
    if (!force && statsFetchedAt && Date.now() - statsFetchedAt < ADMIN_OVERVIEW_TTL_MS) return
    try {
      isLoadingStats.value = true
      const response = await fetch(`${API_BASE}/admin/stats`, {
        headers: getAuthHeaders(),
      })
      if (response.ok) {
        const data = await response.json()
        stats.value = data
        statsFetchedAt = Date.now()
      }
    } catch (err) {
      console.error('Failed to fetch admin stats:', err)
    } finally {
      isLoadingStats.value = false
    }
  }

  async function fetchPendingRequests(force = false) {
    if (!force && requestsFetchedAt && Date.now() - requestsFetchedAt < ADMIN_OVERVIEW_TTL_MS) return
    try {
      isLoadingRequests.value = true
      isLoading.value = true
      const response = await fetch(`${API_BASE}/admin/pending-institutions`, {
        headers: getAuthHeaders(),
      })
      if (response.ok) {
        const result = await response.json()
        pendingRequests.value = result.data || []
        stats.value.pending_requests = pendingRequests.value.length
        requestsFetchedAt = Date.now()
      } else {
        const err = await response.json().catch(() => ({}))
        adminError.value = err.message || 'Failed to fetch verification requests'
      }

    } catch (err) {
      console.error('Failed to fetch pending requests:', err)
      adminError.value = 'Network error fetching requests'
    } finally {
      isLoadingRequests.value = false
      isLoading.value = false
    }
  }

  async function fetchPendingUniversities(force = false) {
    if (!force && pendingUniversitiesFetchedAt && Date.now() - pendingUniversitiesFetchedAt < ADMIN_OVERVIEW_TTL_MS) return
    try {
      isLoadingUniversities.value = true
      const response = await fetch(`${API_BASE}/admin/pending-universities`, {
        headers: getAuthHeaders(),
      })
      const result = await response.json().catch(() => ({}))
      if (!response.ok) {
        adminError.value = result.message || 'Failed to fetch university submissions'
        return
      }
      pendingUniversities.value = result.data || []
      pendingUniversitiesFetchedAt = Date.now()
    } catch (err) {
      console.error('Failed to fetch pending universities:', err)
      adminError.value = 'Network error fetching university submissions'
    } finally {
      isLoadingUniversities.value = false
    }
  }

  async function approveUniversity(universityId) {
    try {
      const response = await fetch(`${API_BASE}/admin/universities/${universityId}/approve`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        return { success: false, message: data.message || 'Failed to approve university' }
      }
      pendingUniversities.value = pendingUniversities.value.filter(
        (university) => university.id !== universityId && university.university_id !== universityId,
      )
      invalidateSchoolsCache(universityId)
      return { success: true, message: data.message || 'University approved successfully' }
    } catch (err) {
      console.error('Error approving university:', err)
      return { success: false, message: 'Network error during university approval' }
    }
  }

  async function rejectUniversity(universityId, reason) {
    try {
      const response = await fetch(`${API_BASE}/admin/universities/${universityId}/reject`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({ reason }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        return { success: false, message: data.message || 'Failed to reject university' }
      }
      pendingUniversities.value = pendingUniversities.value.filter(
        (university) => university.id !== universityId && university.university_id !== universityId,
      )
      return { success: true, message: data.message || 'University rejected successfully' }
    } catch (err) {
      console.error('Error rejecting university:', err)
      return { success: false, message: 'Network error during university rejection' }
    }
  }

  async function fetchSchools(force = false) {
    if (!force && hasFetchedSchools.value && schools.value.length > 0) return
    try {
      isLoadingSchools.value = true
      isLoading.value = true
      const response = await fetch(`${API_BASE}/universities`)
      if (response.ok) {
        const result = await response.json()
        schools.value = result.data || []
        hasFetchedSchools.value = true
        stats.value.total_schools = result.meta?.total_schools ?? schools.value.length
      }
    } catch (err) {
      console.error('Failed to fetch universities for admin:', err)
    } finally {
      isLoadingSchools.value = false
      isLoading.value = false
    }
  }

  async function approveRequest(institutionId, tempPassword = null) {
    try {
      isLoading.value = true
      adminError.value = ''
      adminSuccess.value = ''

      const bodyData = {}
      if (tempPassword) {
        bodyData.temp_password = tempPassword
      }

      const response = await fetch(`${API_BASE}/admin/institutions/${institutionId}/approve`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify(bodyData),
      })

      const data = await response.json()
      if (!response.ok) {
        adminError.value = data.message || 'Failed to approve institution'
        return { success: false, message: adminError.value }
      }

      adminSuccess.value = data.message || 'Institution approved successfully'
      pendingRequests.value = pendingRequests.value.filter(
        (r) => r.institution_id !== institutionId
      )
      stats.value.pending_requests = pendingRequests.value.length

      // Refresh schools in background
      fetchSchools()
      return { success: true, message: adminSuccess.value }
    } catch (err) {
      console.error('Error approving institution:', err)
      adminError.value = 'Network error during approval'
      return { success: false, message: adminError.value }
    } finally {
      isLoading.value = false
    }
  }

  async function rejectRequest(institutionId, reason = '') {
    try {
      isLoading.value = true
      adminError.value = ''
      adminSuccess.value = ''

      const trimmedReason = typeof reason === 'string' ? reason.trim() : ''
      const response = await fetch(`${API_BASE}/admin/institutions/${institutionId}/reject`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify(trimmedReason ? { reason: trimmedReason } : {}),
      })

      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        adminError.value =
          data.errors?.reason?.[0] || data.message || 'Failed to reject institution'
        return { success: false, message: adminError.value }
      }

      adminSuccess.value = data.message || 'Institution request rejected'
      pendingRequests.value = pendingRequests.value.filter(
        (r) => r.institution_id !== institutionId
      )
      stats.value.pending_requests = pendingRequests.value.length

      return { success: true, message: adminSuccess.value }
    } catch (err) {
      console.error('Error rejecting institution:', err)
      adminError.value = 'Network error during rejection'
      return { success: false, message: adminError.value }
    } finally {
      isLoading.value = false
    }
  }

  async function deleteSchool(universityId) {
    try {
      isLoading.value = true
      adminError.value = ''

      const response = await fetch(`${API_BASE}/admin/universities/${universityId}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        adminError.value = data.message || 'Failed to delete university'
        return { success: false, message: adminError.value }
      }

      schools.value = schools.value.filter((school) => (school.id || school.university_id) !== universityId)
      stats.value.total_schools = schools.value.length
      invalidateSchoolsCache(universityId)
      return { success: true, message: data.message || 'University deleted successfully' }
    } catch (err) {
      console.error('Error deleting university:', err)
      adminError.value = 'Network error deleting university'
      return { success: false, message: adminError.value }
    } finally {
      isLoading.value = false
    }
  }

  async function createSchool(payload) {
    try {
      isLoading.value = true
      adminError.value = ''
      adminSuccess.value = ''

      const response = await fetch(`${API_BASE}/admin/universities`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(payload),
      })

      const data = await response.json()
      if (!response.ok) {
        adminError.value = data.message || 'Failed to create university'
        return { success: false, message: adminError.value }
      }

      adminSuccess.value = data.message || 'University created successfully'
      if (data.data) {
        schools.value.unshift(data.data)
        stats.value.total_schools = schools.value.length
      }
      invalidateSchoolsCache()

      return {
        success: true,
        data: data.data,
        message: adminSuccess.value,
      }
    } catch (err) {
      console.error('Error creating university:', err)
      adminError.value = 'Network error creating university'
      return { success: false, message: adminError.value }
    } finally {
      isLoading.value = false
    }
  }

  async function updateSchool(universityId, payload) {
    try {
      isLoading.value = true
      adminError.value = ''
      adminSuccess.value = ''

      const response = await fetch(`${API_BASE}/admin/universities/${universityId}`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify(payload),
      })

      const data = await response.json()
      if (!response.ok) {
        adminError.value = data.message || 'Failed to update university details'
        return { success: false, message: adminError.value }
      }

      adminSuccess.value = data.message || 'University updated successfully'

      // Update local item
      const idx = schools.value.findIndex((s) => s.id === universityId)
      if (idx !== -1 && data.data) {
        schools.value[idx] = { ...schools.value[idx], ...data.data }
      }
      invalidateSchoolsCache(universityId)

      return {
        success: true,
        data: data.data,
        message: adminSuccess.value,
        institutionNotified: data.institution_notified,
      }
    } catch (err) {
      console.error('Error updating university:', err)
      adminError.value = 'Network error updating university'
      return { success: false, message: adminError.value }
    } finally {
      isLoading.value = false
    }
  }

  async function syncUniversityReviews(universityId) {
    try {
      const response = await fetch(`${API_BASE}/admin/universities/${universityId}/sync-reviews`, {
        method: 'POST',
        headers: getAuthHeaders(),
      })
      const data = await response.json()
      if (!response.ok) {
        throw new Error(data.message || 'Sync failed')
      }
      invalidateReviewsCache(universityId)
      return { success: true, message: data.message }
    } catch (err) {
      return { success: false, message: err.message || 'Error syncing reviews' }
    }
  }

  async function syncAllReviews() {
    try {
      const response = await fetch(`${API_BASE}/admin/sync-all-reviews`, {
        method: 'POST',
        headers: getAuthHeaders(),
      })
      const data = await response.json()
      if (!response.ok) {
        throw new Error(data.message || 'Sync failed')
      }
      invalidateReviewsCache()
      return { success: true, message: data.message }
    } catch (err) {
      return { success: false, message: err.message || 'Error syncing all reviews' }
    }
  }

  async function fetchStudents(params = {}) {
    try {
      isLoadingStudents.value = true
      const query = new URLSearchParams()
      if (params.search) query.append('search', params.search)
      if (params.status && params.status !== 'all') query.append('status', params.status)
      if (params.verified && params.verified !== 'all') query.append('verified', params.verified)
      if (params.sort) query.append('sort', params.sort)

      const qs = query.toString() ? `?${query.toString()}` : ''
      const response = await fetch(`${API_BASE}/admin/students${qs}`, {
        headers: getAuthHeaders(),
      })
      if (response.ok) {
        const result = await response.json()
        students.value = result.data || []
        hasFetchedStudents.value = true
      } else {
        const err = await response.json().catch(() => ({}))
        adminError.value = err.message || 'Failed to fetch student accounts'
      }
    } catch (err) {
      console.error('Error fetching student accounts:', err)
      adminError.value = 'Network error fetching students'
    } finally {
      isLoadingStudents.value = false
    }
  }

  async function fetchInstitutionsList(params = {}) {
    try {
      isLoadingInstitutions.value = true
      const query = new URLSearchParams()
      if (params.search) query.append('search', params.search)
      if (params.status && params.status !== 'all') query.append('status', params.status)
      if (params.approval && params.approval !== 'all') query.append('approval', params.approval)
      if (params.sort) query.append('sort', params.sort)

      const qs = query.toString() ? `?${query.toString()}` : ''
      const response = await fetch(`${API_BASE}/admin/institutions${qs}`, {
        headers: getAuthHeaders(),
      })
      if (response.ok) {
        const result = await response.json()
        institutionsList.value = result.data || []
        hasFetchedInstitutions.value = true
      } else {
        const err = await response.json().catch(() => ({}))
        adminError.value = err.message || 'Failed to fetch institution accounts'
      }
    } catch (err) {
      console.error('Error fetching institution accounts:', err)
      adminError.value = 'Network error fetching institutions'
    } finally {
      isLoadingInstitutions.value = false
    }
  }

  async function toggleUserStatus(userId, isActive = null) {
    try {
      const body = {}
      if (isActive !== null) {
        body.is_active = isActive
      }
      const response = await fetch(`${API_BASE}/admin/users/${userId}/toggle-status`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify(body),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        return { success: false, message: data.message || 'Failed to update account status' }
      }

      // Optimistically update students list
      students.value = students.value.map((s) =>
        s.user_id === userId ? { ...s, is_active: data.is_active } : s,
      )

      // Optimistically update institutions list
      institutionsList.value = institutionsList.value.map((inst) =>
        inst.user_id === userId ? { ...inst, is_active: data.is_active } : inst,
      )

      return {
        success: true,
        message: data.message || 'Account status updated',
        is_active: data.is_active,
      }
    } catch (err) {
      console.error('Error updating account status:', err)
      return { success: false, message: 'Network error updating user status' }
    }
  }

  async function fetchCourses(force = false) {
    if (!force && hasFetchedCourses.value) return
    try {
      isLoadingCourses.value = true
      const response = await fetch(`${API_BASE}/admin/courses`, {
        headers: getAuthHeaders(),
      })
      if (response.ok) {
        const result = await response.json()
        courses.value = result.data || []
        hasFetchedCourses.value = true
        stats.value.total_courses = courses.value.length
      }
    } catch (err) {
      console.error('Failed to fetch courses for admin:', err)
    } finally {
      isLoadingCourses.value = false
    }
  }

  async function fetchCourseProgramRequests() {
    try {
      isLoadingCourseProgramRequests.value = true
      const response = await fetch(`${API_BASE}/admin/course-program-requests`, {
        headers: getAuthHeaders(),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        return { success: false, message: data.message || 'Failed to load program requests' }
      }
      pendingCourseProgramRequests.value = data.data || []
      return { success: true }
    } catch (err) {
      console.error('Failed to fetch course program requests:', err)
      return { success: false, message: 'Network error fetching program requests' }
    } finally {
      isLoadingCourseProgramRequests.value = false
    }
  }

  async function reviewCourseProgramRequest(requestId, decision) {
    try {
      const response = await fetch(
        `${API_BASE}/admin/course-program-requests/${requestId}/${decision}`,
        {
          method: 'PATCH',
          headers: getAuthHeaders(),
          ...(decision === 'reject'
            ? { body: JSON.stringify({ admin_note: 'Program request declined by an administrator.' }) }
            : {}),
        },
      )
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        return { success: false, message: data.message || 'Failed to review program request' }
      }

      pendingCourseProgramRequests.value = pendingCourseProgramRequests.value.filter(
        (programRequest) => programRequest.id !== requestId,
      )
      if (decision === 'approve') {
        await fetchCourses(true)
        await fetchCourseCategories()
      }

      return {
        success: true,
        message: data.message || 'Program request reviewed.',
        institutionNotified: data.institution_notified,
      }
    } catch (err) {
      console.error('Failed to review course program request:', err)
      return { success: false, message: 'Network error reviewing program request' }
    }
  }

  async function fetchCourseCategories() {
    try {
      const response = await fetch(`${API_BASE}/admin/course-categories`, {
        headers: getAuthHeaders(),
      })
      if (response.ok) {
        const result = await response.json()
        courseCategories.value = result.data || []
      }
    } catch (err) {
      console.error('Failed to fetch course categories:', err)
    }
  }

  async function bulkCreateCourses(courses) {
    try {
      const response = await fetch(`${API_BASE}/admin/courses/bulk`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ courses }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        return { success: false, message: data.message || 'Failed to import courses' }
      }
      await fetchCourses(true)
      await fetchCourseCategories()
      return {
        success: true,
        message: data.message || 'Courses imported successfully',
        created: data.created || 0,
        skipped: data.skipped || 0,
      }
    } catch (err) {
      console.error('Error bulk importing courses:', err)
      return { success: false, message: 'Network error importing courses' }
    }
  }

  async function createCourse(payload) {
    try {
      const response = await fetch(`${API_BASE}/admin/courses`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(payload),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        return { success: false, message: data.message || 'Failed to create course' }
      }
      if (data.data) {
        courses.value.unshift(data.data)
        stats.value.total_courses = courses.value.length
      }
      return { success: true, data: data.data, message: data.message || 'Course created successfully' }
    } catch (err) {
      console.error('Error creating course:', err)
      return { success: false, message: 'Network error creating course' }
    }
  }

  async function updateCourse(courseId, payload) {
    try {
      const response = await fetch(`${API_BASE}/admin/courses/${courseId}`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify(payload),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        return { success: false, message: data.message || 'Failed to update course' }
      }
      if (data.data) {
        const idx = courses.value.findIndex((c) => c.id === courseId)
        if (idx !== -1) {
          courses.value[idx] = { ...courses.value[idx], ...data.data }
        }
      }
      return { success: true, data: data.data, message: data.message || 'Course updated successfully' }
    } catch (err) {
      console.error('Error updating course:', err)
      return { success: false, message: 'Network error updating course' }
    }
  }

  async function deleteCourse(courseId) {
    try {
      const response = await fetch(`${API_BASE}/admin/courses/${courseId}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        return { success: false, message: data.message || 'Failed to delete course' }
      }
      courses.value = courses.value.filter((c) => c.id !== courseId)
      stats.value.total_courses = courses.value.length
      return { success: true, message: data.message || 'Course deleted successfully' }
    } catch (err) {
      console.error('Error deleting course:', err)
      return { success: false, message: 'Network error deleting course' }
    }
  }

  async function fetchRequirementTypes(force = false) {
    if (!force && hasFetchedRequirementTypes.value) return
    try {
      isLoadingRequirementTypes.value = true
      const response = await fetch(`${API_BASE}/admin/requirement-types`, {
        headers: getAuthHeaders(),
      })
      if (response.ok) {
        const result = await response.json()
        requirementTypes.value = result.data || []
        hasFetchedRequirementTypes.value = true
      }
    } catch (err) {
      console.error('Failed to fetch requirement types for admin:', err)
    } finally {
      isLoadingRequirementTypes.value = false
    }
  }

  async function createRequirementType(payload) {
    try {
      const response = await fetch(`${API_BASE}/admin/requirement-types`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(payload),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        return { success: false, message: data.message || 'Failed to create requirement type' }
      }
      if (data.data) {
        requirementTypes.value.unshift(data.data)
      }
      return {
        success: true,
        data: data.data,
        message: data.message || 'Requirement type created successfully',
      }
    } catch (err) {
      console.error('Error creating requirement type:', err)
      return { success: false, message: 'Network error creating requirement type' }
    }
  }

  async function updateRequirementType(id, payload) {
    try {
      const response = await fetch(`${API_BASE}/admin/requirement-types/${id}`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify(payload),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        return { success: false, message: data.message || 'Failed to update requirement type' }
      }
      if (data.data) {
        const idx = requirementTypes.value.findIndex((item) => item.id === id)
        if (idx !== -1) {
          requirementTypes.value[idx] = { ...requirementTypes.value[idx], ...data.data }
        }
      }
      return {
        success: true,
        data: data.data,
        message: data.message || 'Requirement type updated successfully',
      }
    } catch (err) {
      console.error('Error updating requirement type:', err)
      return { success: false, message: 'Network error updating requirement type' }
    }
  }

  async function deleteRequirementType(id) {
    try {
      const response = await fetch(`${API_BASE}/admin/requirement-types/${id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        return { success: false, message: data.message || 'Failed to delete requirement type' }
      }
      requirementTypes.value = requirementTypes.value.filter((item) => item.id !== id)
      return { success: true, message: data.message || 'Requirement type deleted successfully' }
    } catch (err) {
      console.error('Error deleting requirement type:', err)
      return { success: false, message: 'Network error deleting requirement type' }
    }
  }

  return {
    adminTab,
    stats,
    pendingRequests,
    pendingUniversities,
    schools,
    students,
    institutionsList,
    courses,
    pendingCourseProgramRequests,
    courseCategories,
    requirementTypes,
    isLoading,
    isLoadingStats,
    isLoadingRequests,
    isLoadingUniversities,
    isLoadingSchools,
    isLoadingStudents,
    isLoadingInstitutions,
    isLoadingCourses,
    isLoadingCourseProgramRequests,
    isLoadingRequirementTypes,
    hasFetchedSchools,
    hasFetchedStudents,
    hasFetchedInstitutions,
    hasFetchedCourses,
    hasFetchedRequirementTypes,
    adminError,
    adminSuccess,
    setAdminTab,
    fetchStats,
    fetchPendingRequests,
    fetchPendingUniversities,
    fetchSchools,
    fetchStudents,
    fetchInstitutionsList,
    fetchCourses,
    fetchCourseProgramRequests,
    reviewCourseProgramRequest,
    fetchCourseCategories,
    bulkCreateCourses,
    createCourse,
    updateCourse,
    deleteCourse,
    fetchRequirementTypes,
    createRequirementType,
    updateRequirementType,
    deleteRequirementType,
    toggleUserStatus,
    approveRequest,
    rejectRequest,
    approveUniversity,
    rejectUniversity,
    createSchool,
    deleteSchool,
    updateSchool,
    syncUniversityReviews,
    syncAllReviews,
  }
}
