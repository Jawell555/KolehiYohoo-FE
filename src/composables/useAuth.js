import { ref, computed } from 'vue'
import {
  api,
  getAuthToken,
  setAuthToken,
  removeAuthToken,
  setUnauthorizedHandler,
  setAuthenticatedActivityHandler,
} from '../services/api.js'
import { usePasswordReset } from './usePasswordReset.js'
import { applySavedTheme, applyGuestTheme } from './useTheme.js'
import { showToast } from './useToast.js'

// 30-minute continuous inactivity timeout (synced across tabs and enforced server-side)
const INACTIVITY_TIMEOUT_MS = 30 * 60 * 1000
const ACTIVITY_THROTTLE_MS = 15 * 1000
const SERVER_KEEPALIVE_INTERVAL_MS = 10 * 60 * 1000
const ACTIVITY_STORAGE_KEY = 'auth_last_activity'
const INACTIVITY_EXPIRED_MESSAGE =
  'Your session has expired due to 30 minutes of inactivity. Please sign in again.'
const ACTIVITY_EVENTS = ['pointerdown', 'keydown', 'scroll', 'touchstart', 'mousemove']

// Cached profiles are never an authority for routing or permissions.
const currentUser = ref(null)
const currentRole = ref('student')
try { localStorage.removeItem('user') } catch { /* Cached profiles are not needed. */ }
const sessionError = ref('')
let sessionRevision = 0
let initialization = null
let validatedToken = null
let inactivityTimer = null
let inactivityMonitoringActive = false
let lastActivityAt = 0
let lastServerActivityAt = 0
let keepAliveInFlight = false

function getStoredLastActivity() {
  if (typeof localStorage === 'undefined') return 0
  try {
    const raw = Number(localStorage.getItem(ACTIVITY_STORAGE_KEY))
    return Number.isFinite(raw) && raw > 0 ? raw : 0
  } catch {
    return 0
  }
}

function setStoredLastActivity(timestamp) {
  if (typeof localStorage === 'undefined') return
  try {
    if (timestamp) {
      localStorage.setItem(ACTIVITY_STORAGE_KEY, String(timestamp))
    } else {
      localStorage.removeItem(ACTIVITY_STORAGE_KEY)
    }
  } catch {
    /* Storage may be disabled. */
  }
}

function stopInactivityMonitor() {
  if (inactivityTimer) {
    clearTimeout(inactivityTimer)
    inactivityTimer = null
  }
  if (inactivityMonitoringActive && typeof window !== 'undefined') {
    for (const evt of ACTIVITY_EVENTS) {
      window.removeEventListener(evt, handleUserActivity)
    }
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }
  inactivityMonitoringActive = false
  lastActivityAt = 0
  lastServerActivityAt = 0
  keepAliveInFlight = false
}

function scheduleInactivityTimeout(referenceTimestamp = Date.now()) {
  if (inactivityTimer) {
    clearTimeout(inactivityTimer)
    inactivityTimer = null
  }
  const elapsed = Date.now() - referenceTimestamp
  const remaining = INACTIVITY_TIMEOUT_MS - elapsed
  if (remaining <= 0) {
    handleInactivityTimeout()
    return
  }
  inactivityTimer = setTimeout(() => {
    const latest = Math.max(lastActivityAt, getStoredLastActivity())
    if (Date.now() - latest >= INACTIVITY_TIMEOUT_MS) {
      handleInactivityTimeout()
    } else {
      lastActivityAt = latest
      scheduleInactivityTimeout(latest)
    }
  }, remaining)
}

function touchServerKeepAlive(now) {
  if (keepAliveInFlight || !getAuthToken() || !currentUser.value) return
  if (now - lastServerActivityAt < SERVER_KEEPALIVE_INTERVAL_MS) return

  keepAliveInFlight = true
  const activeRevision = sessionRevision
  void api
    .get('/user')
    .then(() => {
      if (activeRevision === sessionRevision) {
        lastServerActivityAt = Date.now()
      }
    })
    .catch(() => {
      /* 401 is handled centrally by unauthorizedHandler. */
    })
    .finally(() => {
      keepAliveInFlight = false
    })
}

function recordActivity(force = false) {
  if (!getAuthToken()) return
  const now = Date.now()
  if (!force && lastActivityAt && now - lastActivityAt >= INACTIVITY_TIMEOUT_MS) {
    handleInactivityTimeout()
    return
  }
  if (!force && now - lastActivityAt < ACTIVITY_THROTTLE_MS) {
    return
  }
  lastActivityAt = now
  setStoredLastActivity(now)
  scheduleInactivityTimeout(now)
  if (!force) {
    touchServerKeepAlive(now)
  }
}

function handleUserActivity() {
  if (!inactivityMonitoringActive || !getAuthToken()) return
  recordActivity(false)
}

function handleVisibilityChange() {
  if (!inactivityMonitoringActive || typeof document === 'undefined') return
  if (document.visibilityState !== 'visible') return
  if (!getAuthToken()) return

  const latest = Math.max(lastActivityAt, getStoredLastActivity())
  if (latest > 0 && Date.now() - latest >= INACTIVITY_TIMEOUT_MS) {
    handleInactivityTimeout()
  } else if (latest > 0) {
    lastActivityAt = latest
    scheduleInactivityTimeout(latest)
  }
}

function startInactivityMonitor(initialTimestamp = Date.now()) {
  if (typeof window === 'undefined' || !getAuthToken()) return
  lastActivityAt = initialTimestamp
  if (!lastServerActivityAt) {
    lastServerActivityAt = initialTimestamp
  }
  setStoredLastActivity(initialTimestamp)

  if (!inactivityMonitoringActive) {
    for (const evt of ACTIVITY_EVENTS) {
      window.addEventListener(evt, handleUserActivity, { passive: true })
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibilityChange)
    }
    inactivityMonitoringActive = true
  }
  scheduleInactivityTimeout(initialTimestamp)
}

function handleInactivityTimeout(customMessage = INACTIVITY_EXPIRED_MESSAGE) {
  if (!getAuthToken() && !currentUser.value) return
  if (getAuthToken()) {
    void api.post('/logout').catch(() => {
      /* Server may have already expired the token. */
    })
  }
  clearSession()
  sessionError.value = customMessage
  showToast(customMessage, 'Session Expired', 6000)
}

const isPendingInstitution = computed(() => {
  return (
    currentUser.value &&
    (currentUser.value.role === 'institution' || currentUser.value.role_id === 2) &&
    currentUser.value.institution &&
    !currentUser.value.institution.is_approved
  )
})

const currentAuthMode = ref('login') // 'login' or 'signup'
const isRoleChosen = ref(false)
const isAuthModalOpen = ref(false)
const isSubmitting = ref(false)
const authError = ref('')
const roleMismatchTarget = ref(null)
const authSuccess = ref('')

function clearSession() {
  sessionRevision++
  stopInactivityMonitor()
  setStoredLastActivity(0)
  removeAuthToken()
  currentUser.value = null
  currentRole.value = 'student'
  isRoleChosen.value = false
  validatedToken = null
  try { localStorage.removeItem('user') } catch { /* Storage may be disabled. */ }
  applyGuestTheme()
}

// A rejected session must not issue another authenticated logout request.
setUnauthorizedHandler((data) => {
  const wasInactiveTimeout = data?.code === 'SESSION_INACTIVE_TIMEOUT'
  clearSession()
  if (wasInactiveTimeout) {
    const msg = data?.message || INACTIVITY_EXPIRED_MESSAGE
    sessionError.value = msg
    showToast(msg, 'Session Expired', 6000)
  }
})

setAuthenticatedActivityHandler(() => {
  if (!getAuthToken()) return
  const now = Date.now()
  lastServerActivityAt = now
  if (inactivityMonitoringActive) {
    lastActivityAt = now
    setStoredLastActivity(now)
    scheduleInactivityTimeout(now)
  }
})

async function refreshSession() {
  const token = getAuthToken()
  const revision = sessionRevision
  if (!token) return null

  const storedActivity = getStoredLastActivity()
  if (storedActivity > 0 && Date.now() - storedActivity >= INACTIVITY_TIMEOUT_MS) {
    handleInactivityTimeout()
    return null
  }

  try {
    const data = await api.get('/user')
    if (revision !== sessionRevision || token !== getAuthToken()) return null
    const user = data?.user || data
    if (!user?.id) throw new Error('Unable to verify your session. Please sign in again.')
    const updatedUser = {
      ...user,
      role: user.role || (user.role_id === 2 ? 'institution' : user.role_id === 3 ? 'admin' : 'student'),
      phone: user.phone || user.student?.contact_no || user.institution?.contact_no || '',
      email_verified: !!(user.email_verified || user.email_verified_at),
    }
    currentUser.value = updatedUser
    currentRole.value = updatedUser.role
    validatedToken = token
    sessionError.value = ''
    lastServerActivityAt = Date.now()
    startInactivityMonitor(lastServerActivityAt)
    applySavedTheme()
    return updatedUser
  } catch (err) {
    if (revision !== sessionRevision || token !== getAuthToken()) return null
    currentUser.value = null
    validatedToken = null
    if (err.data?.code === 'SESSION_INACTIVE_TIMEOUT') {
      return null
    }
    if (err.status === 401 || err.status === 403) clearSession()
    sessionError.value = err.message || 'Unable to verify your session. Please try again.'
    return null
  }
}

async function initializeSession() {
  if (!getAuthToken()) {
    currentUser.value = null
    stopInactivityMonitor()
    return
  }
  const storedActivity = getStoredLastActivity()
  if (storedActivity > 0 && Date.now() - storedActivity >= INACTIVITY_TIMEOUT_MS) {
    handleInactivityTimeout()
    return
  }
  if (validatedToken === getAuthToken() && currentUser.value) return
  if (!initialization) {
    initialization = refreshSession().finally(() => { initialization = null })
  }
  await initialization
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key === ACTIVITY_STORAGE_KEY) {
      const updatedTs = Number(event.newValue)
      if (inactivityMonitoringActive && Number.isFinite(updatedTs) && updatedTs > lastActivityAt) {
        lastActivityAt = updatedTs
        scheduleInactivityTimeout(updatedTs)
      }
      return
    }
    if (event.key !== 'token' && event.key !== null) return
    sessionRevision++
    currentUser.value = null
    validatedToken = null
    if (!getAuthToken()) {
      stopInactivityMonitor()
      return
    }
    // Read the server identity rather than trusting another tab's cached profile.
    void refreshSession()
  })
}

function parseAuthError(data, defaultFallback = 'Login Failed. Please check your credentials.') {
  let msg = data?.message || defaultFallback
  let target = null

  if (data?.role_mismatch && data?.actual_role) {
    target = data.actual_role
  } else if (typeof msg === 'string') {
    const lower = msg.toLowerCase()
    if (lower.includes('registered as a student') || lower.includes('not registered as an institution')) {
      target = 'student'
    } else if (lower.includes('registered as an institution') || lower.includes('not a student account')) {
      target = 'institution'
    } else if (lower === 'too many attempts.') {
      msg = 'Too many login attempts. Please wait a moment and try again.'
    }
  }

  if (typeof msg === 'string') {
    if (msg.toLowerCase().includes('registered as a student')) {
      msg = 'This account is registered as a student.'
    } else if (msg.toLowerCase().includes('registered as an institution')) {
      msg = 'This account is registered as an institution.'
    }
  }

  return { message: msg, target }
}

function setSession(token, user) {
  if (!token || !user?.id) throw new Error('Invalid sign-in response. Please try again.')
  setAuthToken(token)
  sessionRevision++
  currentUser.value = user
  currentRole.value = user.role || 'student'
  validatedToken = token
  sessionError.value = ''
  const now = Date.now()
  lastServerActivityAt = now
  startInactivityMonitor(now)
  try { localStorage.removeItem('user') } catch { /* No profile cache required. */ }
  applySavedTheme()
}

function logout() {
  const revision = sessionRevision + 1
  if (getAuthToken()) {
    void api.post('/logout').catch(() => {
      if (revision === sessionRevision) sessionError.value = 'Signed out on this device. Server sign-out could not be confirmed.'
    })
  }
  clearSession()
}

export function useAuth() {
  const passwordReset = usePasswordReset()

  function openAuthModal(mode = 'login', role = null) {
    authError.value = ''
    authSuccess.value = ''
    roleMismatchTarget.value = null
    currentAuthMode.value = mode
    if (role || mode === 'reset-password' || mode === 'forgot-password') {
      if (role) {
        currentRole.value = role
      }
      isRoleChosen.value = true
    }
    isAuthModalOpen.value = true
  }

  function closeAuthModal() {
    isAuthModalOpen.value = false
    authError.value = ''
    authSuccess.value = ''
    roleMismatchTarget.value = null
  }

  function selectRole(role) {
    authError.value = ''
    authSuccess.value = ''
    roleMismatchTarget.value = null
    currentRole.value = role
    isRoleChosen.value = true
    currentAuthMode.value = 'login'
  }

  function showAccountSelect() {
    authError.value = ''
    authSuccess.value = ''
    roleMismatchTarget.value = null
    isRoleChosen.value = false
    currentRole.value = 'student'
    currentAuthMode.value = 'login'
  }

  function setAuthMode(mode) {
    authError.value = ''
    authSuccess.value = ''
    roleMismatchTarget.value = null
    currentAuthMode.value = mode
  }

  function clearAuthMessages() {
    authError.value = ''
    authSuccess.value = ''
    roleMismatchTarget.value = null
  }

  function toggleAuthMode() {
    currentAuthMode.value = currentAuthMode.value === 'login' ? 'signup' : 'login'
  }

  async function loginStudent(formData) {
    if (isSubmitting.value) return false
    authError.value = ''
    authSuccess.value = ''
    if (!formData.email || !formData.password) {
      authError.value = 'Please enter your email and password.'
      return false
    }

    isSubmitting.value = true
    try {
      const data = await api.post('/student/login', {
        email: formData.email,
        password: formData.password,
        role: 'student',
        role_id: 1,
      })

      if (data.user?.role !== 'student' && data.user?.role_id !== 1) {
        authError.value = 'This account is not registered as a student.'
        roleMismatchTarget.value = data.user?.role || 'institution'
        return false
      }

      const userData = {
        id: data.user.id,
        email: data.user.email,
        name: data.user.name,
        role: data.user.role || 'student',
        role_id: data.user.role_id || 1,
        phone: data.user.phone || data.user.student?.contact_no || '',
        email_verified: !!data.user.email_verified,
        student: data.user.student,
      }
      setSession(data.token, userData)
      return true
    } catch (err) {
      const parsed = parseAuthError(err.data, err.message || 'Login Failed. Please check your credentials.')
      authError.value = parsed.message
      roleMismatchTarget.value = parsed.target
      return false
    } finally {
      isSubmitting.value = false
    }
  }

  async function signupStudent(formData) {
    if (isSubmitting.value) return false
    authError.value = ''
    authSuccess.value = ''

    if (formData.password !== formData.confirmPassword) {
      authError.value = 'Passwords do not match'
      return false
    }

    isSubmitting.value = true
    try {
      const data = await api.post('/register', {
        first_name: formData.firstName,
        last_name: formData.lastName,
        email: formData.email,
        password: formData.password,
        terms: formData.terms ?? true,
      })

      passwordReset.pendingOtpEmail.value = data.email || formData.email
      currentAuthMode.value = 'otp'
      authSuccess.value = data.message || 'Verification code sent to your email.'
      return true
    } catch (err) {
      const validationErrors = err.data?.errors && typeof err.data.errors === 'object'
        ? Object.values(err.data.errors).flat()
        : []
      authError.value =
        validationErrors.find((message) => typeof message === 'string') ||
        err.data?.message ||
        err.message ||
        'Registration Failed'
      return false
    } finally {
      isSubmitting.value = false
    }
  }

  async function loginInstitution(emailInput, passwordInput) {
    if (isSubmitting.value) return false
    authError.value = ''
    authSuccess.value = ''
    const email = (emailInput || '').trim()
    const password = passwordInput || ''

    if (!email || !password) {
      authError.value = 'Please enter your institutional email and password.'
      return false
    }

    isSubmitting.value = true
    try {
      const data = await api.post('/institution/login', {
        email,
        password,
        role: 'institution',
        role_id: 2,
      })

      if (data.user?.role !== 'institution' && data.user?.role_id !== 2) {
        authError.value = 'This account is not registered as an institution.'
        roleMismatchTarget.value = data.user?.role || 'student'
        return false
      }

      const userData = {
        id: data.user.id,
        email: data.user.email,
        name: data.user.name,
        role: data.user.role || 'institution',
        role_id: data.user.role_id || 2,
        phone: data.user.phone || data.user.institution?.contact_no || '',
        email_verified: !!data.user.email_verified,
        institution: data.user.institution,
      }
      setSession(data.token, userData)
      return true
    } catch (err) {
      const parsed = parseAuthError(err.data, err.message || 'Login Failed. Please check your credentials.')
      authError.value = parsed.message
      roleMismatchTarget.value = parsed.target
      return false
    } finally {
      isSubmitting.value = false
    }
  }

  async function loginAdmin(emailInput, passwordInput) {
    if (isSubmitting.value) return false
    authError.value = ''
    authSuccess.value = ''
    const email = (emailInput || '').trim()
    const password = passwordInput || ''

    if (!email || !password) {
      authError.value = 'Please enter your administrator email and password.'
      return false
    }

    isSubmitting.value = true
    try {
      const data = await api.post('/admin/login', {
        email,
        password,
        role: 'admin',
        role_id: 3,
      })

      if (data.user?.role !== 'admin' && data.user?.role_id !== 3) {
        authError.value = 'This account does not have administrator privileges.'
        return false
      }

      const userData = {
        id: data.user.id,
        email: data.user.email,
        name: data.user.name || 'System Administrator',
        role: 'admin',
        role_id: 3,
        admin: data.user.admin,
      }
      setSession(data.token, userData)
      return true
    } catch (err) {
      const parsed = parseAuthError(err.data, err.message || 'Login Failed. Please check your credentials.')
      authError.value = parsed.message
      roleMismatchTarget.value = parsed.target
      return false
    } finally {
      isSubmitting.value = false
    }
  }

  async function submitInstitutionVerification(payload) {
    if (isSubmitting.value) return false
    authError.value = ''
    authSuccess.value = ''

    const school = payload.schoolName || payload.school || ''
    const first = payload.firstName || payload.first || ''
    const last = payload.lastName || payload.last || ''
    const rep = payload.repName || payload.rep || `${first} ${last}`.trim()
    const officialEmail = payload.email || payload.officialEmail || ''
    const contactPhone = payload.phone || payload.contactPhone || ''
    const { notes, password, documentFile } = payload

    isSubmitting.value = true
    try {
      const formData = new FormData()
      formData.append('role', 'institution')
      formData.append('school_name', school)
      formData.append('institution_name', school)
      formData.append('first_name', first)
      formData.append('last_name', last)
      formData.append('rep_name', rep)
      formData.append('email', officialEmail)
      formData.append('phone', contactPhone)
      formData.append('contact_no', contactPhone)
      formData.append('notes', notes || '')
      formData.append('address', notes || '')
      if (password) formData.append('password', password)
      if (documentFile) formData.append('document', documentFile)
      if (payload.terms !== undefined) formData.append('terms', payload.terms ? '1' : '0')

      await api.post('/register', formData)
      authSuccess.value = `Thank you, ${first || rep}. Verification request for ${school} submitted! An administrator will review your application.`

      setTimeout(() => {
        currentAuthMode.value = 'login'
      }, 2500)
      return true
    } catch (err) {
      authError.value = err.data?.errors?.document?.[0] || err.message || 'Account Request Failed'
      return false
    } finally {
      isSubmitting.value = false
    }
  }

  async function loginWithGoogleCredential(credential) {
    if (isSubmitting.value) return false
    isSubmitting.value = true
    authError.value = ''
    try {
      const data = await api.post('/auth/google', { credential })
      setSession(data.token, {
        ...data.user,
        role: data.user.role || 'student',
      })
      closeAuthModal()
      return true
    } catch (err) {
      authError.value = err.message || 'Google Sign-in Failed.'
      return false
    } finally {
      isSubmitting.value = false
    }
  }

  async function updateUserProfile(newData) {
    if (isSubmitting.value) return { success: false, message: 'Request in progress' }
    isSubmitting.value = true
    const requestToken = getAuthToken()
    try {
      const payload = {}
      if (newData.first_name !== undefined) payload.first_name = newData.first_name
      if (newData.last_name !== undefined) payload.last_name = newData.last_name
      if (newData.email !== undefined) payload.email = newData.email
      if (newData.current_password !== undefined) payload.current_password = newData.current_password
      if (newData.phone !== undefined) payload.contact_no = newData.phone
      if (newData.contact_no !== undefined) payload.contact_no = newData.contact_no
      if (newData.address !== undefined) payload.address = newData.address
      if (newData.institution_name !== undefined) payload.institution_name = newData.institution_name
      if (newData.student) {
        if (newData.student.first_name !== undefined) payload.first_name = newData.student.first_name
        if (newData.student.last_name !== undefined) payload.last_name = newData.student.last_name
        if (newData.student.address !== undefined) payload.address = newData.student.address
        if (newData.student.school_name !== undefined) payload.school_name = newData.student.school_name
        if (newData.student.contact_no !== undefined) payload.contact_no = newData.student.contact_no
      }
      if (newData.institution) {
        if (newData.institution.institution_name !== undefined) payload.institution_name = newData.institution.institution_name
        if (newData.institution.first_name !== undefined) payload.first_name = newData.institution.first_name
        if (newData.institution.last_name !== undefined) payload.last_name = newData.institution.last_name
        if (newData.institution.address !== undefined) payload.address = newData.institution.address
        if (newData.institution.contact_no !== undefined) payload.contact_no = newData.institution.contact_no
      }

      const data = await api.post('/user/profile', payload)
      if (!currentUser.value || requestToken !== getAuthToken()) return { success: false, message: 'Your session changed. Please try again.' }
      if (data.user) {
        currentUser.value = {
          ...currentUser.value,
          ...data.user,
          student:
            currentUser.value?.student || data.user.student
              ? {
                  ...currentUser.value?.student,
                  ...data.user.student,
                }
              : null,
          institution:
            currentUser.value?.institution || data.user.institution
              ? {
                  ...currentUser.value?.institution,
                  ...data.user.institution,
                }
              : null,
          admin:
            currentUser.value?.admin || data.user.admin
              ? {
                  ...currentUser.value?.admin,
                  ...data.user.admin,
                }
              : null,
        }
        if (data.user.institution?.institution_name) {
          currentUser.value.name = data.user.institution.institution_name
        } else if (data.user.student?.first_name || data.user.student?.last_name) {
          const fName = data.user.student?.first_name || currentUser.value?.student?.first_name || ''
          const lName = data.user.student?.last_name || currentUser.value?.student?.last_name || ''
          currentUser.value.name = `${fName} ${lName}`.trim() || currentUser.value.name
        }
        return { success: true }
      }
      return { success: false, message: 'Failed to update profile.' }
    } catch (err) {
      const firstErr = err.data?.errors ? Object.values(err.data.errors)[0]?.[0] : null
      return { success: false, message: firstErr || err.message || 'Database update failed' }
    } finally {
      isSubmitting.value = false
    }
  }

  async function changeUserPassword(currentPassword, newPassword) {
    if (isSubmitting.value) return { success: false, message: 'Request in progress' }
    isSubmitting.value = true
    try {
      const data = await api.post('/user/password', {
        current_password: currentPassword,
        new_password: newPassword,
      })
      return { success: true, message: data.message }
    } catch (err) {
      return { success: false, message: err.message || 'Failed to update password' }
    } finally {
      isSubmitting.value = false
    }
  }

  async function verifyUserEmail(otpCode) {
    if (isSubmitting.value) return { success: false, message: 'Request in progress' }
    isSubmitting.value = true
    const requestToken = getAuthToken()
    try {
      const res = await api.post('/user/verify-email', { otp: otpCode })
      if (currentUser.value && requestToken === getAuthToken()) {
        currentUser.value.email_verified = true
      }
      return { success: true, message: res.message }
    } catch (err) {
      return { success: false, message: err.message || 'Failed to verify email' }
    } finally {
      isSubmitting.value = false
    }
  }

  async function refreshCurrentUser() {
    return refreshSession()
  }

  // Wrapped OTP & Password recovery helpers to update auth state on success
  async function verifyOtp(otp) {
    const res = await passwordReset.verifyOtp(otp, (user, token) => {
      setSession(token, user)
    })
    if (!res.success) {
      authError.value = res.message
      return false
    }
    return true
  }

  async function submitResetPassword(payload) {
    const user = await passwordReset.submitResetPassword(payload, (u, t) => {
      setSession(t, u)
    })
    if (!user) {
      authError.value = passwordReset.resetError.value
      return null
    }
    return user
  }

  return {
    currentUser,
    initializeSession,
    sessionError,
    currentRole,
    isPendingInstitution,
    currentAuthMode,
    isRoleChosen,
    isAuthModalOpen,
    isSubmitting: computed(() => isSubmitting.value || passwordReset.isSubmitting.value),
    authError: computed({
      get: () => authError.value || passwordReset.resetError.value,
      set: (val) => {
        authError.value = val
        passwordReset.resetError.value = val
      },
    }),
    roleMismatchTarget,
    authSuccess: computed({
      get: () => authSuccess.value || passwordReset.resetSuccess.value,
      set: (val) => {
        authSuccess.value = val
        passwordReset.resetSuccess.value = val
      },
    }),
    pendingOtpEmail: passwordReset.pendingOtpEmail,
    otpCode: passwordReset.otpCode,
    resetPasswordEmail: passwordReset.resetPasswordEmail,
    resetPasswordToken: passwordReset.resetPasswordToken,
    verifyOtp,
    resendOtp: passwordReset.resendOtp,
    openAuthModal,
    closeAuthModal,
    selectRole,
    showAccountSelect,
    setAuthMode,
    clearAuthMessages,
    toggleAuthMode,
    loginStudent,
    signupStudent,
    loginInstitution,
    loginAdmin,
    submitInstitutionVerification,
    loginWithGoogleCredential,
    sendForgotPasswordLink: passwordReset.sendForgotPasswordLink,
    submitResetPassword,
    updateUserProfile,
    changeUserPassword,
    verifyUserEmail,
    refreshCurrentUser,
    logout,
  }
}
