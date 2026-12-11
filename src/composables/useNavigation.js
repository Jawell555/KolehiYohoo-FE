import { ref } from 'vue'
import { useAuth } from './useAuth'
import { router } from '@/router'

const sectionRouteMap = {
  homeSection: '/',
  schoolsSection: '/schools',
  savedSection: '/saved',
  aboutSection: '/about',
  schoolDetailsSection: '/details',
  settingsSection: '/settings',
  adminSection: '/admin/dashboard',
  applicationStatusSection: '/application-status',
  universityDashboardSection: '/institution/home',
}

const hashSectionMap = {
  home: 'homeSection',
  schools: 'schoolsSection',
  saved: 'savedSection',
  about: 'aboutSection',
  details: 'schoolDetailsSection',
  routes: 'schoolDetailsSection',
  settings: 'settingsSection',
  admin: 'adminSection',
  'application-status': 'applicationStatusSection',
  status: 'applicationStatusSection',
  'university-dashboard': 'universityDashboardSection',
}

const universityTab = ref('home')

function resolveAuthorizedSection(targetSection) {
  const { currentUser, isPendingInstitution } = useAuth()
  const user = currentUser.value
  const role =
    user?.role ||
    (user?.role_id === 2 ? 'institution' : user?.role_id === 3 ? 'admin' : user ? 'student' : null)

  // Pending institutions are restricted to status and settings
  if (isPendingInstitution.value) {
    if (targetSection === 'settingsSection') return 'settingsSection'
    return 'applicationStatusSection'
  }

  // Application status is restricted to pending institutions
  if (targetSection === 'applicationStatusSection') {
    if (role === 'institution' && !user?.institution?.is_approved) {
      return 'applicationStatusSection'
    }
    return role === 'institution' ? 'universityDashboardSection' : 'homeSection'
  }

  // Approved institutions have their home page at #university-dashboard
  if (
    targetSection === 'homeSection' &&
    (role === 'institution' || user?.role_id === 2) &&
    user?.institution?.is_approved
  ) {
    universityTab.value = 'home'
    return 'universityDashboardSection'
  }

  // University dashboard is restricted to approved institutions
  if (targetSection === 'universityDashboardSection') {
    if (role === 'institution') {
      if (user?.institution && !user.institution.is_approved) {
        return 'applicationStatusSection'
      }
      return 'universityDashboardSection'
    }
    return 'homeSection'
  }

  // Admin section is restricted to admins or unauthenticated visitors
  if (targetSection === 'adminSection') {
    if (role === 'admin') return 'adminSection'
    if (!user) return 'adminSection'
    return 'homeSection'
  }

  // Saved schools is restricted to students
  if (targetSection === 'savedSection') {
    if (role === 'institution') return 'universityDashboardSection'
    if (role === 'admin') return 'adminSection'
    return 'savedSection'
  }

  // Settings is restricted to authenticated users
  if (targetSection === 'settingsSection') {
    if (!user) return 'homeSection'
    return 'settingsSection'
  }

  return targetSection || 'homeSection'
}

function getInitialSection() {
  if (typeof window !== 'undefined') {
    const rawHash = window.location.hash.replace('#', '')
    const [routePath] = rawHash.split('?')
    if (
      routePath === 'login' ||
      routePath === 'signup' ||
      routePath === 'register' ||
      routePath === 'reset-password'
    ) {
      return 'homeSection'
    }
    if (hashSectionMap[routePath]) {
      return resolveAuthorizedSection(hashSectionMap[routePath])
    }
  }
  return resolveAuthorizedSection('homeSection')
}

const activeSection = ref(getInitialSection())

// Initialize URL and popstate listeners
if (typeof window !== 'undefined') {
  const rawHash = window.location.hash.replace('#', '')
  const [routePath, queryString] = rawHash.split('?')

  if (routePath === 'reset-password' && queryString) {
    const params = new URLSearchParams(queryString)
    const token = params.get('token')
    const email = params.get('email')

    if (token && email) {
      const { openAuthModal, resetPasswordToken, resetPasswordEmail, setAuthMode } = useAuth()
      resetPasswordToken.value = token
      resetPasswordEmail.value = decodeURIComponent(email)
      setAuthMode('reset-password')
      openAuthModal('reset-password')
    }
  }

  if (routePath === 'login') {
    const { openAuthModal } = useAuth()
    openAuthModal('login')
  } else if (routePath === 'signup' || routePath === 'register') {
    const { openAuthModal } = useAuth()
    openAuthModal('signup')
  }
}

export function useNavigation() {
  function showSection(sectionId) {
    // If opening a school's details, route to /schools/:id using the clicked school's ID
    if (sectionId === 'schoolDetailsSection') {
      const storedId = sessionStorage.getItem('kolehiyohooSelectedSchoolId')
      router.push(storedId ? `/schools/${storedId}` : '/schools')
      return
    }
    const targetRoute = sectionRouteMap[sectionId] || '/'
    router.push(targetRoute)
  }

  return {
    activeSection,
    universityTab,
    showSection,
    resolveAuthorizedSection,
  }
}
