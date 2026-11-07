import { ref, shallowRef, computed, watch } from 'vue'
import { useToast } from './useToast'
import { useAuth } from './useAuth'
import { api } from '../services/api'

const SELECTED_SCHOOL_KEY = 'kolehiyohooSelectedSchoolId'

// Shared state with shallowRef for large catalog arrays
const coursesList = shallowRef([])
const isLoadingCourses = ref(false)
let coursesLoaded = false

const matchedSchools = shallowRef([])
const savedSchoolsList = shallowRef([])
const savedSchoolIds = ref([])
const pendingSaveIds = new Set()

const searchCourse = ref('')
const selectedCourse = ref(null)
const searchLocation = ref('')
const searchType = ref('') // '' = both, 'public', 'private'
const hasSearched = ref(false)
const searchMessage = ref('')
const isCourseDropdownOpen = ref(false)
const selectedSchool = ref(null)
const routeStartLocation = ref('')
const hasRouteGenerated = ref(false)
const isSearchingSchools = ref(false)
const isLoadingDetails = ref(false)
const isGeneratingRoutes = ref(false)
const isLoadingSaved = ref(false)

// Find Schools pagination
const SCHOOLS_PER_PAGE = 6
const currentPage = ref(1)
const appliedCourseTag = ref('School')

let searchRequestId = 0
let initialized = false

// Expand "BS ..." / "AB ..." shorthand the same way the backend does.
function courseSearchTerms(query) {
  const q = query.trim().replace(/\s+/g, ' ').toLowerCase()
  if (!q) return []
  const terms = [q]
  const prefixes = [
    ['bs in ', 'bachelor of science in '],
    ['b.s. in ', 'bachelor of science in '],
    ['b.s. ', 'bachelor of science in '],
    ['bs ', 'bachelor of science in '],
    ['ab in ', 'bachelor of arts in '],
    ['ba in ', 'bachelor of arts in '],
    ['ab ', 'bachelor of arts in '],
    ['ba ', 'bachelor of arts in '],
  ]
  for (const [short, long] of prefixes) {
    if (q.startsWith(short)) {
      const rest = q.slice(short.length)
      terms.push(long + rest, rest)
      break
    }
  }
  return terms.filter(Boolean)
}

async function loadCourses(force = false) {
  if ((coursesLoaded && !force) || isLoadingCourses.value) return
  isLoadingCourses.value = true
  try {
    const { data } = await api.get('/courses')
    coursesList.value = data || []
    coursesLoaded = true
  } catch (error) {
    console.error('Failed to load courses:', error)
  } finally {
    isLoadingCourses.value = false
  }
}

let activeSavedSchoolsUserId = null

async function loadSavedSchools() {
  const { currentUser } = useAuth()
  const user = currentUser.value
  const isStudent = user && (user.role === 'student' || user.role_id === 1)
  const currentUserId = user?.id

  if (!isStudent || !currentUserId || (typeof localStorage !== 'undefined' && !localStorage.getItem('token'))) {
    savedSchoolsList.value = []
    savedSchoolIds.value = []
    activeSavedSchoolsUserId = null
    return
  }

  activeSavedSchoolsUserId = currentUserId
  isLoadingSaved.value = true
  try {
    const { data } = await api.get('/saved-universities')
    // Discard response if account changed during fetch (SESSION-02)
    if (activeSavedSchoolsUserId !== currentUser.value?.id) {
      return
    }
    savedSchoolsList.value = data || []
    savedSchoolIds.value = savedSchoolsList.value.map((s) => s.id)
  } catch (error) {
    if (activeSavedSchoolsUserId === currentUser.value?.id) {
      console.error('Failed to load saved schools:', error)
    }
  } finally {
    if (activeSavedSchoolsUserId === currentUser.value?.id) {
      isLoadingSaved.value = false
    }
  }
}

async function fetchSchool(id, channel = null) {
  const url = channel ? `/universities/${id}?channel=${encodeURIComponent(channel)}` : `/universities/${id}`
  const { data } = await api.get(url)
  return data
}

function initOnce() {
  if (initialized || typeof window === 'undefined') return
  initialized = true

  localStorage.removeItem('kolehiyohooSavedSchools')

  loadCourses()

  // Reload saved schools on auth change
  const { currentUser } = useAuth()
  watch(
    () => currentUser.value?.id ?? null,
    () => loadSavedSchools(),
    { immediate: true },
  )

  // Restore selected school on page refresh
  const storedId = sessionStorage.getItem(SELECTED_SCHOOL_KEY)
  if (storedId && !selectedSchool.value) {
    isLoadingDetails.value = true
    fetchSchool(storedId)
      .then((school) => {
        if (!selectedSchool.value) selectedSchool.value = school
      })
      .catch(() => sessionStorage.removeItem(SELECTED_SCHOOL_KEY))
      .finally(() => {
        isLoadingDetails.value = false
      })
  }
}

export function useSchools() {
  const { showToast } = useToast()
  const { currentUser, openAuthModal } = useAuth()

  initOnce()

  const filteredCourses = computed(() => {
    const terms = courseSearchTerms(searchCourse.value)
    if (!terms.length) return coursesList.value
    // Keep the full list visible while the selected course name is in the input
    if (selectedCourse.value && searchCourse.value === selectedCourse.value.name) {
      return coursesList.value
    }
    return coursesList.value.filter((c) => {
      const name = c.name.toLowerCase()
      const code = (c.code || '').toLowerCase()
      return terms.some((t) => name.includes(t) || (code && code.includes(t)))
    })
  })

  // Active course filter label
  const courseTag = computed(() => appliedCourseTag.value)

  const totalPages = computed(() =>
    Math.max(1, Math.ceil(matchedSchools.value.length / SCHOOLS_PER_PAGE)),
  )

  const pagedSchools = computed(() => {
    const start = (currentPage.value - 1) * SCHOOLS_PER_PAGE
    return matchedSchools.value.slice(start, start + SCHOOLS_PER_PAGE)
  })

  function goToPage(page) {
    if (page < 1 || page > totalPages.value) return
    currentPage.value = page
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function selectCourse(course) {
    selectedCourse.value = course
    searchCourse.value = course.name
    isCourseDropdownOpen.value = false
  }

  function clearCourseSearch() {
    searchCourse.value = ''
    selectedCourse.value = null
    isCourseDropdownOpen.value = false
  }

  function toggleCourseDropdown() {
    isCourseDropdownOpen.value = !isCourseDropdownOpen.value
    if (isCourseDropdownOpen.value) loadCourses()
  }

  function onCourseInput() {
    if (selectedCourse.value && searchCourse.value !== selectedCourse.value.name) {
      selectedCourse.value = null
    }
    isCourseDropdownOpen.value = true
  }

  function closeCourseDropdown() {
    isCourseDropdownOpen.value = false
  }

  // Reset search form
  function resetSearch() {
    searchCourse.value = ''
    selectedCourse.value = null
    searchLocation.value = ''
    searchType.value = ''
    isCourseDropdownOpen.value = false
    return runSearch()
  }

  function searchSchools() {
    return runSearch()
  }

  // Fetch schools based on active filters
  async function runSearch() {
    const course = searchCourse.value.trim()
    const loc = searchLocation.value.trim()
    const type = searchType.value
    const usesSelectedCourse = !!selectedCourse.value && searchCourse.value === selectedCourse.value.name

    const params = new URLSearchParams()
    if (usesSelectedCourse) {
      params.set('course_id', selectedCourse.value.id)
    } else if (course) {
      params.set('course', course)
    }
    if (loc) params.set('location', loc)
    if (type) params.set('type', type)

    const isFiltered = !!(course || loc || type)
    const requestId = ++searchRequestId
    isSearchingSchools.value = true
    hasSearched.value = isFiltered
    isCourseDropdownOpen.value = false

    try {
      const query = params.toString()
      const { data } = await api.get(`/universities${query ? `?${query}` : ''}`)
      if (requestId !== searchRequestId) return // a newer search superseded this one

      matchedSchools.value = [...(data || [])].sort((a, b) => a.name.localeCompare(b.name))
      currentPage.value = 1
      appliedCourseTag.value = usesSelectedCourse
        ? selectedCourse.value.code || selectedCourse.value.name
        : course || 'School'

      const count = matchedSchools.value.length
      if (!isFiltered) {
        searchMessage.value = `Showing all schools available in our system.`
      } else {
        const labels = []
        if (course) labels.push(`Course: ${course}`)
        if (type) labels.push(`School type: ${type === 'public' ? 'Public' : 'Private'}`)
        if (loc) labels.push(`location: ${loc}`)
        searchMessage.value = `${count} school${count === 1 ? '' : 's'} found for ${labels.join(', ')}.`
      }
    } catch (error) {
      if (requestId !== searchRequestId) return
      console.error('School search failed:', error)
      matchedSchools.value = []
      currentPage.value = 1
      searchMessage.value = 'Could not load schools right now. Please try again.'
      showToast('Could not reach the server. Please try again.', 'Search Failed')
    } finally {
      if (requestId === searchRequestId) isSearchingSchools.value = false
    }
  }

  function isSchoolSaved(id) {
    return savedSchoolIds.value.includes(id)
  }

  async function toggleSave(id) {
    const user = currentUser.value
    if (!user) {
      openAuthModal('login', 'student')
      return
    }
    if (!(user.role === 'student' || user.role_id === 1)) {
      showToast('Only student accounts can save schools.', 'Not Available')
      return
    }

    if (pendingSaveIds.has(id)) {
      return
    }
    pendingSaveIds.add(id)

    const wasSaved = isSchoolSaved(id)

    // Optimistic update
    if (wasSaved) {
      savedSchoolIds.value = savedSchoolIds.value.filter((x) => x !== id)
      savedSchoolsList.value = savedSchoolsList.value.filter((s) => s.id !== id)
    } else {
      savedSchoolIds.value = [...savedSchoolIds.value, id]
      const school =
        matchedSchools.value.find((s) => s.id === id) ||
        (selectedSchool.value?.id === id ? selectedSchool.value : null)
      if (school) {
        savedSchoolsList.value = [...savedSchoolsList.value, school].sort((a, b) =>
          a.name.localeCompare(b.name),
        )
      }
    }

    try {
      if (wasSaved) {
        await api.delete(`/saved-universities/${id}`)
      } else {
        await api.post(`/saved-universities/${id}`)
      }

      if (wasSaved) {
        showToast('School removed from your saved list.', 'Removed')
      } else {
        showToast('School saved to your profile.', 'Saved')
        // If the school data wasn't available locally, refresh from the database
        if (!savedSchoolsList.value.some((s) => s.id === id)) loadSavedSchools()
      }
    } catch (error) {
      // Roll back ONLY the affected school rather than restoring full snapshot
      if (wasSaved) {
        if (!savedSchoolIds.value.includes(id)) {
          savedSchoolIds.value = [...savedSchoolIds.value, id]
          const school =
            matchedSchools.value.find((s) => s.id === id) ||
            (selectedSchool.value?.id === id ? selectedSchool.value : null)
          if (school && !savedSchoolsList.value.some((s) => s.id === id)) {
            savedSchoolsList.value = [...savedSchoolsList.value, school].sort((a, b) =>
              a.name.localeCompare(b.name),
            )
          }
        }
      } else {
        savedSchoolIds.value = savedSchoolIds.value.filter((x) => x !== id)
        savedSchoolsList.value = savedSchoolsList.value.filter((s) => s.id !== id)
      }
      showToast(error.message || 'Could not update saved schools.', 'Save Failed')
    } finally {
      pendingSaveIds.delete(id)
    }
  }

  let activeSchoolDetailsRequestId = 0

  async function loadSchoolById(id) {
    if (!id) {
      selectedSchool.value = null
      return null
    }
    const requestId = ++activeSchoolDetailsRequestId
    isLoadingDetails.value = true
    try {
      const fresh = await fetchSchool(id)
      // Discard out-of-order response (NAV-01)
      if (requestId !== activeSchoolDetailsRequestId) return null
      selectedSchool.value = fresh
      sessionStorage.setItem(SELECTED_SCHOOL_KEY, String(id))
      return fresh
    } catch (error) {
      if (requestId !== activeSchoolDetailsRequestId) return null
      console.error('Failed to load school by id:', error)
      selectedSchool.value = null
      sessionStorage.removeItem(SELECTED_SCHOOL_KEY)
      return null
    } finally {
      if (requestId === activeSchoolDetailsRequestId) {
        isLoadingDetails.value = false
      }
    }
  }

  async function viewSchool(school, onNavigate) {
    selectedSchool.value = school
    sessionStorage.setItem(SELECTED_SCHOOL_KEY, String(school.id))
    isLoadingDetails.value = true
    if (onNavigate) {
      onNavigate('schoolDetailsSection')
    }
    try {
      // Determine discovery channel:
      // Program filtered -> 'program'
      // Location filtered -> 'location'
      // Otherwise -> 'directory'
      const channel = selectedCourse.value || searchCourse.value.trim()
        ? 'program'
        : (searchLocation.value.trim() ? 'location' : 'directory')

      const fresh = await fetchSchool(school.id, channel)
      if (selectedSchool.value?.id === school.id) selectedSchool.value = fresh
    } catch (error) {
      console.error('Failed to load school details:', error)
    } finally {
      isLoadingDetails.value = false
    }
  }

  function openRoutes() {
    if (!selectedSchool.value) return
    hasRouteGenerated.value = false
    routeStartLocation.value = ''
    isGeneratingRoutes.value = false
  }

  function generateRoute() {
    const loc = routeStartLocation.value.trim()
    if (!loc) {
      showToast('Please enter your starting location.', 'Starting Location Required')
      return
    }
    isGeneratingRoutes.value = true
    hasRouteGenerated.value = true
    setTimeout(() => {
      isGeneratingRoutes.value = false
    }, 500)
  }

  return {
    coursesList,
    isLoadingCourses,
    savedSchoolIds,
    savedSchoolsList,
    searchCourse,
    selectedCourse,
    searchLocation,
    searchType,
    hasSearched,
    searchMessage,
    isCourseDropdownOpen,
    filteredCourses,
    courseTag,
    matchedSchools,
    pagedSchools,
    currentPage,
    totalPages,
    goToPage,
    selectedSchool,
    routeStartLocation,
    hasRouteGenerated,
    isSearchingSchools,
    isLoadingDetails,
    isGeneratingRoutes,
    isLoadingSaved,
    selectCourse,
    clearCourseSearch,
    toggleCourseDropdown,
    onCourseInput,
    closeCourseDropdown,
    resetSearch,
    searchSchools,
    isSchoolSaved,
    toggleSave,
    viewSchool,
    openRoutes,
    generateRoute,
    loadSavedSchools,
    loadSchoolById,
  }
}
