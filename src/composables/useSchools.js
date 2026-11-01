import { ref, computed, watch } from 'vue'
import { useToast } from './useToast'
import { useAuth } from './useAuth'

const rawBase = import.meta.env.VITE_API_BASE_URL || '/api'
const API_BASE = rawBase.endsWith('/api') ? rawBase : `${rawBase.replace(/\/+$/, '')}/api`
const SELECTED_SCHOOL_KEY = 'kolehiyohooSelectedSchoolId'

const coursesList = ref([])
const isLoadingCourses = ref(false)
let coursesLoaded = false

const matchedSchools = ref([])
const savedSchoolsList = ref([])
const savedSchoolIds = ref([])

const searchCourse = ref('')
const selectedCourse = ref(null)
const searchLocation = ref('')
const searchType = ref('')

const NOMINATIM_BASE = 'https://nominatim.openstreetmap.org'
const NOMINATIM_COUNTRY = 'ph'
const DEFAULT_RADIUS_KM = 10
const REGION_VIEWBOX = '120.5,15.0,122.3,13.4'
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
const locationNote = ref('')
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

const SCHOOLS_PER_PAGE = 6
const currentPage = ref(1)
const appliedCourseTag = ref('School')

let searchRequestId = 0
let initialized = false

function authHeaders() {
  const headers = { Accept: 'application/json' }
  const token = typeof localStorage !== 'undefined' ? localStorage.getItem('token') : null
  if (token) headers.Authorization = `Bearer ${token}`
  return headers
}

async function apiGet(path) {
  const res = await fetch(`${API_BASE}${path}`, { headers: authHeaders() })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const err = new Error(data.message || `Request failed (${res.status})`)
    err.status = res.status
    throw err
  }
  return data
}

async function nominatim(path, params) {
  const qs = new URLSearchParams({ format: 'jsonv2', 'accept-language': 'en', ...params })
  const res = await fetch(`${NOMINATIM_BASE}${path}?${qs}`, { headers: { Accept: 'application/json' } })
  if (!res.ok) throw new Error(`OpenStreetMap request failed (${res.status})`)
  return res.json()
}

function shortPlaceName(item) {
  const parts = (item.display_name || '').split(',').map((p) => p.trim())
  return parts.slice(0, 4).join(', ') || item.name || 'Selected place'
}

async function osmSearchPlaces(q) {
  const base = { q, countrycodes: NOMINATIM_COUNTRY, limit: '8', addressdetails: '1' }
  let items = await nominatim('/search', { ...base, viewbox: REGION_VIEWBOX, bounded: '1' })
  if (items.length < 5) {
    await new Promise((resolve) => setTimeout(resolve, 1100))
    const anywhere = await nominatim('/search', base)
    const seen = new Set(items.map((i) => i.place_id))
    items = [...items, ...anywhere.filter((i) => !seen.has(i.place_id))]
  }
  return items.slice(0, 8).map((i) => ({
    id: i.place_id,
    label: shortPlaceName(i),
    lat: parseFloat(i.lat),
    lng: parseFloat(i.lon),
  }))
}

async function nearestPlaceName(lat, lng) {
  const rev = await nominatim('/reverse', { lat: String(lat), lon: String(lng), zoom: '18', addressdetails: '1' })
  if (!rev || rev.error || !rev.display_name) return null
  return shortPlaceName(rev)
}

async function describeSpot(lat, lng) {
  const coords = formatCoords(lat, lng)
  try {
    const near = await nearestPlaceName(lat, lng)
    return { coords, near, label: near ? `${coords} (near ${near})` : coords }
  } catch {
    return { coords, near: null, label: coords }
  }
}

function formatCoords(lat, lng) {
  return `${lat.toFixed(5)}, ${lng.toFixed(5)}`
}

function parseCoordinates(text) {
  const t = text.trim()
  const patterns = [
    /@(-?\d{1,2}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)/,
    /!3d(-?\d{1,2}(?:\.\d+)?)!4d(-?\d{1,3}(?:\.\d+)?)/,
    /^\(?\s*(-?\d{1,2}(?:\.\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:\.\d+)?)\s*\)?(?:\s*\(near .*\))?$/,
  ]
  for (const re of patterns) {
    const m = t.match(re)
    if (m) {
      const lat = parseFloat(m[1])
      const lng = parseFloat(m[2])
      if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) return { lat, lng }
    }
  }
  return null
}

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
    const { data } = await apiGet('/courses')
    coursesList.value = data || []
    coursesLoaded = true
  } catch (error) {
    console.error('Failed to load courses:', error)
  } finally {
    isLoadingCourses.value = false
  }
}

async function loadSavedSchools() {
  const { currentUser } = useAuth()
  const user = currentUser.value
  const isStudent = user && (user.role === 'student' || user.role_id === 1)

  if (!isStudent || !localStorage.getItem('token')) {
    savedSchoolsList.value = []
    savedSchoolIds.value = []
    return
  }

  isLoadingSaved.value = true
  try {
    const { data } = await apiGet('/saved-universities')
    savedSchoolsList.value = data || []
    savedSchoolIds.value = savedSchoolsList.value.map((s) => s.id)
  } catch (error) {
    console.error('Failed to load saved schools:', error)
  } finally {
    isLoadingSaved.value = false
  }
}

async function fetchSchool(id) {
  const { data } = await apiGet(`/universities/${id}`)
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
    currentPage.value = Math.min(Math.max(1, page), totalPages.value)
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

  function useMyLocation() {
    placeError.value = ''
    locationNote.value = ''
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      placeError.value = 'Your browser does not support location access. Search a place instead.'
      return
    }
    if (geoWatchId !== null) navigator.geolocation.clearWatch(geoWatchId)

    isLocating.value = true
    let best = null
    let finished = false
    let timer = null

    const stop = () => {
      clearTimeout(timer)
      if (geoWatchId !== null) navigator.geolocation.clearWatch(geoWatchId)
      geoWatchId = null
    }

    const finish = async () => {
      if (finished) return
      finished = true
      stop()
      if (!best) {
        isLocating.value = false
        placeError.value = 'Could not determine your location. Search a place instead.'
        return
      }
      const { latitude: lat, longitude: lng, accuracy } = best.coords
      const { label } = await describeSpot(lat, lng)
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
        if (!best || pos.coords.accuracy < best.coords.accuracy) best = pos
        if (pos.coords.accuracy <= 50) finish()
      },
      (err) => {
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
    timer = setTimeout(finish, 12000)
  }

  function clearNearby() {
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

  function resetSearch() {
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

  function searchSchools() {
    return runSearch()
  }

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
    const origin = nearbyOrigin.value
    if (origin) {
      params.set('lat', origin.lat)
      params.set('lng', origin.lng)
      if (useRadius.value) params.set('radius_km', radiusKm.value)
    }

    const isFiltered = !!(course || loc || type || origin)
    const requestId = ++searchRequestId
    isSearchingSchools.value = true
    hasSearched.value = isFiltered
    isCourseDropdownOpen.value = false

    try {
      const query = params.toString()
      const { data } = await apiGet(`/universities${query ? `?${query}` : ''}`)
      if (requestId !== searchRequestId) return

      matchedSchools.value = origin
        ? [...(data || [])]
        : [...(data || [])].sort((a, b) => a.name.localeCompare(b.name))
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
        const filters = labels.length ? ` for ${labels.join(', ')}` : ''
        const nearby = origin
          ? useRadius.value
            ? ` within ${radiusKm.value} km of ${origin.label}`
            : `, nearest to ${origin.label} first`
          : ''
        searchMessage.value = `${count} school${count === 1 ? '' : 's'} found${filters}${nearby}.`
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

    const wasSaved = isSchoolSaved(id)
    const prevIds = [...savedSchoolIds.value]
    const prevList = [...savedSchoolsList.value]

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
      const res = await fetch(`${API_BASE}/saved-universities/${id}`, {
        method: wasSaved ? 'DELETE' : 'POST',
        headers: authHeaders(),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.message || 'Request failed')
      }
      if (wasSaved) {
        showToast('School removed from your saved list.', 'Removed')
      } else {
        showToast('School saved to your profile.', 'Saved')
        if (!savedSchoolsList.value.some((s) => s.id === id)) loadSavedSchools()
      }
    } catch (error) {
      savedSchoolIds.value = prevIds
      savedSchoolsList.value = prevList
      showToast(error.message || 'Could not update saved schools.', 'Save Failed')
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
      const fresh = await fetchSchool(school.id)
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
  }
}
