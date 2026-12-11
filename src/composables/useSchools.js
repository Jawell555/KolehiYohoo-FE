import { ref, shallowRef, computed, watch } from 'vue'
import { useToast } from './useToast'
import { useAuth } from './useAuth'
import { api, getAuthToken } from '../services/api'
import { describeSpot, osmSearchPlaces, parseCoordinates } from '../utils/geo'

const SELECTED_SCHOOL_KEY = 'kolehiyohooSelectedSchoolId'
const CACHE_TTL_MS = 5 * 60 * 1000 // 5 minutes

// In-memory caches so returning to /schools or /schools/:id renders instantly
const schoolsQueryCache = new Map() // query string -> { data: Array, fetchedAt: number }
const schoolDetailsCache = new Map() // String(id) -> { data: Object, fetchedAt: number }

export function invalidateSchoolsCache(schoolId = null) {
  schoolsQueryCache.clear()
  if (schoolId != null) {
    schoolDetailsCache.delete(String(schoolId))
  } else {
    schoolDetailsCache.clear()
  }
}

// Shared state with shallowRef for large catalog arrays
const coursesList = shallowRef([])
const isLoadingCourses = ref(false)
let coursesLoaded = false
let hasLoadedInitialSchools = false

const matchedSchools = shallowRef([])
const savedSchoolsList = shallowRef([])
const savedSchoolIds = ref([])
const pendingSaveIds = new Set()

const searchCourse = ref('')
const selectedCourse = ref(null)
const searchLocation = ref('')
const searchName = ref('')
const searchType = ref('')

const DEFAULT_RADIUS_KM = 10
const nearbyOrigin = ref(null)
const radiusKm = ref(DEFAULT_RADIUS_KM)
const useRadius = ref(false)
const placeQuery = ref('')
const placeResults = ref([])
const isSearchingPlace = ref(false)
const isLocating = ref(false)
const placeError = ref('')
let radiusTimer = null
let geoWatchId = null
let geoTimeoutId = null
let locateRequestId = 0
const locationNote = ref('')
const hasSearched = ref(false)
const searchMessage = ref('')
const isCourseDropdownOpen = ref(false)
const selectedSchool = ref(null)
const isSearchingSchools = ref(false)
const isLoadingDetails = ref(false)
const isLoadingSaved = ref(false)

const SCHOOLS_PER_PAGE = 6
const currentPage = ref(1)
const appliedCourseTag = ref('School')

let activeSchoolDetailsRequestId = 0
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
let savedSchoolsRequestId = 0

async function loadSavedSchools() {
  const { currentUser } = useAuth()
  const user = currentUser.value
  const isStudent = user && (user.role === 'student' || user.role_id === 1)
  const currentUserId = user?.id
  const requestId = ++savedSchoolsRequestId
  const requestToken = getAuthToken()

  if (!isStudent || !currentUserId || !requestToken) {
    savedSchoolsList.value = []
    savedSchoolIds.value = []
    activeSavedSchoolsUserId = null
    isLoadingSaved.value = false
    return
  }

  activeSavedSchoolsUserId = currentUserId
  isLoadingSaved.value = true
  try {
    const { data } = await api.get('/saved-universities')
    // Discard response if account changed during fetch (SESSION-02)
    if (requestId !== savedSchoolsRequestId || currentUserId !== currentUser.value?.id || requestToken !== getAuthToken()) {
      return
    }
    savedSchoolsList.value = data || []
    savedSchoolIds.value = savedSchoolsList.value.map((s) => s.id)
  } catch (error) {
    if (requestId === savedSchoolsRequestId && activeSavedSchoolsUserId === currentUser.value?.id) {
      console.error('Failed to load saved schools:', error)
    }
  } finally {
    if (requestId === savedSchoolsRequestId) {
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

  const { currentUser } = useAuth()
  watch(
    () => currentUser.value?.id ?? null,
    () => loadSavedSchools(),
    { immediate: true },
  )


}

export function useSchools() {
  const { showToast } = useToast()
  const { currentUser, openAuthModal } = useAuth()

  initOnce()

  const filteredCourses = computed(() => {
    const terms = courseSearchTerms(searchCourse.value)
    if (!terms.length) return coursesList.value
    if (selectedCourse.value && searchCourse.value === selectedCourse.value.name) {
      return coursesList.value
    }
    return coursesList.value.filter((c) => {
      const name = c.name.toLowerCase()
      const code = (c.code || '').toLowerCase()
      return terms.some((t) => name.includes(t) || (code && code.includes(t)))
    })
  })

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

  async function findPlaces() {
    const q = placeQuery.value.trim()
    placeError.value = ''
    placeResults.value = []
    locationNote.value = ''
    if (q.length < 3) {
      placeError.value = 'Type at least 3 characters to search a place.'
      return
    }
    const coords = parseCoordinates(q)
    if (coords) {
      await pinOrigin(coords.lat, coords.lng)
      return
    }
    isSearchingPlace.value = true
    try {
      placeResults.value = await osmSearchPlaces(q)
      if (!placeResults.value.length) {
        placeError.value =
          'No match found. Add the barangay or city, search a nearby landmark, or pin the spot on the map.'
      }
    } catch (error) {
      console.error('Place search failed:', error)
      placeError.value = 'Could not reach OpenStreetMap. Please try again.'
    } finally {
      isSearchingPlace.value = false
    }
  }

  async function pinOrigin(lat, lng) {
    const spot = await describeSpot(lat, lng)
    nearbyOrigin.value = { lat, lng, label: spot.label }
    placeQuery.value = spot.label
    placeResults.value = []
    placeError.value = ''
    locationNote.value = spot.near
      ? 'Pinned spot. The place name shown is only the nearest known location. Open the map to adjust it.'
      : 'Pinned spot. Open the map to adjust it.'
    return runSearch()
  }

  function chooseOrigin(place) {
    nearbyOrigin.value = { lat: place.lat, lng: place.lng, label: place.label }
    placeQuery.value = place.label
    placeResults.value = []
    placeError.value = ''
    return runSearch()
  }

  function cancelLocationLookup() {
    locateRequestId++
    clearTimeout(geoTimeoutId)
    geoTimeoutId = null
    if (geoWatchId !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(geoWatchId)
    }
    geoWatchId = null
    isLocating.value = false
  }

  function useMyLocation() {
    placeError.value = ''
    locationNote.value = ''
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      placeError.value = 'Your browser does not support location access. Search a place instead.'
      return
    }
    cancelLocationLookup()
    const reqId = ++locateRequestId

    isLocating.value = true
    let best = null
    let finished = false

    const stop = () => {
      clearTimeout(geoTimeoutId)
      geoTimeoutId = null
      if (geoWatchId !== null) navigator.geolocation.clearWatch(geoWatchId)
      geoWatchId = null
    }

    const finish = async () => {
      if (finished || reqId !== locateRequestId) return
      finished = true
      stop()
      if (!best) {
        isLocating.value = false
        placeError.value = 'Could not determine your location. Search a place instead.'
        return
      }
      const { latitude: lat, longitude: lng, accuracy } = best.coords
      const { label } = await describeSpot(lat, lng)
      if (reqId !== locateRequestId) return
      nearbyOrigin.value = { lat, lng, label, accuracy }
      placeQuery.value = label
      placeResults.value = []
      locationNote.value =
        accuracy > 1000
          ? `Your device reported a rough location (about ±${(accuracy / 1000).toFixed(1)} km). If it looks wrong, search your place instead.`
          : `Location accuracy: about ±${Math.round(accuracy)} m. Not right? Search your place instead.`
      isLocating.value = false
      runSearch()
    }

    geoWatchId = navigator.geolocation.watchPosition(
      (pos) => {
        if (reqId !== locateRequestId) return
        if (!best || pos.coords.accuracy < best.coords.accuracy) best = pos
        if (pos.coords.accuracy <= 50) finish()
      },
      (err) => {
        if (reqId !== locateRequestId) return
        if (best) {
          finish()
          return
        }
        finished = true
        stop()
        isLocating.value = false
        placeError.value =
          err.code === 1
            ? 'Location permission was denied. Allow it in your browser or search a place instead.'
            : 'Could not determine your location. Search a place instead.'
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    )
    geoTimeoutId = setTimeout(finish, 12000)
  }

  function clearNearby() {
    clearTimeout(radiusTimer)
    cancelLocationLookup()
    locationNote.value = ''
    nearbyOrigin.value = null
    placeQuery.value = ''
    placeResults.value = []
    placeError.value = ''
    return runSearch()
  }

  function onRadiusChange() {
    clearTimeout(radiusTimer)
    if (!nearbyOrigin.value || !useRadius.value) return
    radiusTimer = setTimeout(() => runSearch(), 300)
  }

  function toggleRadiusFilter() {
    clearTimeout(radiusTimer)
    if (nearbyOrigin.value) runSearch()
  }

  function ensureInitialSchoolsLoaded() {
    if (hasLoadedInitialSchools || isSearchingSchools.value || matchedSchools.value.length > 0) {
      return Promise.resolve()
    }
    return runSearch()
  }

  function resetSearch() {
    clearTimeout(radiusTimer)
    cancelLocationLookup()
    searchName.value = ''
    locationNote.value = ''
    nearbyOrigin.value = null
    useRadius.value = false
    placeQuery.value = ''
    placeResults.value = []
    placeError.value = ''
    radiusKm.value = DEFAULT_RADIUS_KM
    searchCourse.value = ''
    selectedCourse.value = null
    searchLocation.value = ''
    searchType.value = ''
    isCourseDropdownOpen.value = false
    return runSearch()
  }

  function searchSchools(force = false) {
    return runSearch(force)
  }

  function applySearchResults(rawData, { name, course, loc, type, origin, usesSelectedCourse, isFiltered }) {
    let list = origin
      ? [...(rawData || [])]
      : [...(rawData || [])].sort((a, b) => a.name.localeCompare(b.name))

    if (name) {
      const q = name.toLowerCase()
      list = list.filter(
        (s) =>
          (s.name && s.name.toLowerCase().includes(q)) ||
          (s.abbreviation && s.abbreviation.toLowerCase().includes(q)),
      )
    }

    matchedSchools.value = list
    currentPage.value = 1
    appliedCourseTag.value = usesSelectedCourse
      ? selectedCourse.value.code || selectedCourse.value.name
      : course || 'School'

    const count = matchedSchools.value.length
    if (!isFiltered) {
      searchMessage.value = `Showing all schools available in our system.`
    } else {
      const labels = []
      if (name) labels.push(`School: ${name}`)
      if (course) labels.push(`Course: ${course}`)
      if (type) labels.push(`School type: ${type === 'public' ? 'Public' : 'Private'}`)
      if (loc) labels.push(`location: ${loc}`)
      const filters = labels.length ? ` for ${labels.join(', ')}` : ''
      const nearby = origin
        ? useRadius.value
          ? ` within ${radiusKm.value} km of ${origin.label}`
          : `, nearest to ${origin.label} first`
        : ''
      searchMessage.value = `${count} school${count === 1 ? '' : 's'} found${filters}${nearby}.`
    }
  }

  async function runSearch(force = false) {
    const name = searchName.value.trim()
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
    const origin = nearbyOrigin.value
    if (origin) {
      params.set('lat', origin.lat)
      params.set('lng', origin.lng)
      if (useRadius.value) params.set('radius_km', radiusKm.value)
    }

    const isFiltered = !!(name || course || loc || type || origin)
    const query = params.toString()
    const requestId = ++searchRequestId
    hasSearched.value = isFiltered
    isCourseDropdownOpen.value = false

    const cached = !force ? schoolsQueryCache.get(query) : null
    if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
      hasLoadedInitialSchools = true
      isSearchingSchools.value = false
      applySearchResults(cached.data, { name, course, loc, type, origin, usesSelectedCourse, isFiltered })
      return
    }

    isSearchingSchools.value = true

    try {
      const { data } = await api.get(`/universities${query ? `?${query}` : ''}`)
      if (requestId !== searchRequestId) return // a newer search superseded this one

      const listData = data || []
      schoolsQueryCache.set(query, { data: listData, fetchedAt: Date.now() })
      hasLoadedInitialSchools = true

      applySearchResults(listData, { name, course, loc, type, origin, usesSelectedCourse, isFiltered })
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

    const requestToken = getAuthToken()
    const pendingKey = `${requestToken}:${id}`
    if (pendingSaveIds.has(pendingKey)) {
      return
    }
    pendingSaveIds.add(pendingKey)
    const isCurrentSession = () => currentUser.value?.id === user.id && getAuthToken() === requestToken

    const wasSaved = isSchoolSaved(id)

    if (!wasSaved && savedSchoolIds.value.length >= 5) {
      pendingSaveIds.delete(pendingKey)
      showToast('You can save a maximum of 5 universities.', 'Limit Reached')
      return
    }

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
      if (!isCurrentSession()) return

      if (wasSaved) {
        showToast('School removed from your saved list.', 'Removed')
      } else {
        showToast('School saved to your profile.', 'Saved')
        if (!savedSchoolsList.value.some((s) => s.id === id)) loadSavedSchools()
      }
    } catch (error) {
      if (!isCurrentSession()) return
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
      pendingSaveIds.delete(pendingKey)
    }
  }

  async function loadSchoolById(id, force = false) {
    const requestId = ++activeSchoolDetailsRequestId
    if (!id) {
      isLoadingDetails.value = false
      selectedSchool.value = null
      return null
    }

    const cacheKey = String(id)
    const cached = !force ? schoolDetailsCache.get(cacheKey) : null
    if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
      selectedSchool.value = cached.data
      sessionStorage.setItem(SELECTED_SCHOOL_KEY, cacheKey)
      isLoadingDetails.value = false
      return cached.data
    }

    isLoadingDetails.value = true
    try {
      const fresh = await fetchSchool(id)
      // Discard out-of-order response (NAV-01)
      if (requestId !== activeSchoolDetailsRequestId) return null
      selectedSchool.value = fresh
      schoolDetailsCache.set(cacheKey, { data: fresh, fetchedAt: Date.now() })
      sessionStorage.setItem(SELECTED_SCHOOL_KEY, cacheKey)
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
    const requestId = ++activeSchoolDetailsRequestId
    const cacheKey = String(school.id)
    const cached = schoolDetailsCache.get(cacheKey)

    sessionStorage.setItem(SELECTED_SCHOOL_KEY, cacheKey)

    if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
      selectedSchool.value = cached.data
      isLoadingDetails.value = false
      if (onNavigate) {
        onNavigate('schoolDetailsSection')
      }
      return
    }

    selectedSchool.value = school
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
      if (requestId === activeSchoolDetailsRequestId && selectedSchool.value?.id === school.id) {
        selectedSchool.value = fresh
        schoolDetailsCache.set(cacheKey, { data: fresh, fetchedAt: Date.now() })
      }
    } catch (error) {
      if (requestId === activeSchoolDetailsRequestId) console.error('Failed to load school details:', error)
    } finally {
      if (requestId === activeSchoolDetailsRequestId) isLoadingDetails.value = false
    }
  }

  return {
    coursesList,
    isLoadingCourses,
    savedSchoolIds,
    savedSchoolsList,
    searchName,
    searchCourse,
    selectedCourse,
    searchLocation,
    searchType,
    nearbyOrigin,
    radiusKm,
    useRadius,
    toggleRadiusFilter,
    placeQuery,
    placeResults,
    placeError,
    locationNote,
    isSearchingPlace,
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
    courseTag,
    matchedSchools,
    pagedSchools,
    currentPage,
    totalPages,
    goToPage,
    selectedSchool,
    isSearchingSchools,
    isLoadingDetails,
    isLoadingSaved,
    selectCourse,
    clearCourseSearch,
    toggleCourseDropdown,
    onCourseInput,
    closeCourseDropdown,
    ensureInitialSchoolsLoaded,
    invalidateSchoolsCache,
    resetSearch,
    searchSchools,
    isSchoolSaved,
    toggleSave,
    viewSchool,
    loadSavedSchools,
    loadSchoolById,
  }
}
