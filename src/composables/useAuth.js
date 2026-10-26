import { ref, computed} from 'vue'



function getStoredUser() {
  if (typeof localStorage === 'undefined') return null
  try {
    const raw = localStorage.getItem('user')
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}
const savedUser = getStoredUser()
const currentUser = ref(savedUser)
const currentRole = ref(savedUser?.role || 'student')
const isPendingInstitution = computed(() => {
  return(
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
const pendingOtpEmail = ref('');
const otpCode = ref('');
const resetPasswordToken = ref('');
const resetPasswordEmail = ref('');

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api'

if (typeof window !== 'undefined' && localStorage.getItem('token')) {
  fetch(`${API_BASE}/user`, {
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${localStorage.getItem('token')}`,
    },
  })
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => {
      if (data?.id) {
        const updatedUser = {
          id: data.id,
          email: data.email,
          name: data.name,
          role: data.role || (data.role_id === 2 ? 'institution' : data.role_id === 3 ? 'admin' : 'student'),
          role_id: data.role_id,
          phone: data.phone || data.institution?.contact_no || '',
          email_verified: !!data.email_verified,
          student: data.student,
          institution: data.institution,
          admin: data.admin,
        }
        currentUser.value = updatedUser
        currentRole.value = updatedUser.role
        localStorage.setItem('user', JSON.stringify(updatedUser))
      }
    })
    .catch(() => {})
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



async function verifyOtp(otp){
  isSubmitting.value = true;
  authError.value = ''

  try{
    const res = await fetch(`${API_BASE}/verify-otp`,{
      method:'POST',
      headers:{
        'Content-Type': 'application/json',
        'Accept':'application/json'
      },
      body: JSON.stringify({
        email:pendingOtpEmail.value,
        otp,
      })
    })

    const data = await res.json()

    if(!res.ok){
      authError.value = data.message || 'Invalid code.'
      return false
    }

    localStorage.setItem('token', data.token)
    currentUser.value = data.user
    currentRole.value = data.user.role
    localStorage.setItem('user', JSON.stringify(data.user))
    return true
  } catch{
    authError.value = 'Failed to verify code. Please check your connection.'
    return false
  } finally {
    isSubmitting.value = false
  }
}

async function resendOtp(){
   if(isSubmitting.value) return false
   if (!pendingOtpEmail.value){
    authError.value = 'Email address missing. Please try signing up again.'
    return false
  }

   isSubmitting.value = true
   authError.value = ''
   authSuccess.value = ''

   try{
    const res = await fetch(`${API_BASE}/resend-otp`,{
      method:'POST',
      headers:{
        'Content-Type': 'application/json',
        'Accept':'application/json'
      },
      body: JSON.stringify({
        email:pendingOtpEmail.value,
      })
    })

    const data = await res.json()

    if(!res.ok){
      authError.value = data.message || 'Failed to resend code.'
      return false
    }
    authSuccess.value = data.message || 'Code resent successfully!'
    return true
   } catch {
    authError.value = 'Failed to resend code. Please try again later.'
    return false
   } finally {
    isSubmitting.value = false
   }
}

export function useAuth() {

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
    try {
      if (!formData.email || !formData.password) {
        authError.value = 'Please enter your email and password.'
        return false
      }

      isSubmitting.value = true
      const response = await fetch(`${API_BASE}/student/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          email: formData.email,
          password: formData.password,
          role: 'student',
          role_id: 1,
        }),
      })

      const data = await response.json()
      if (!response.ok) {
        const parsed = parseAuthError(data, 'Login Failed. Please check your credentials.')
        authError.value = parsed.message
        roleMismatchTarget.value = parsed.target
        return false
      }

      if (data.user?.role !== 'student' && data.user?.role_id !== 1) {
        authError.value = 'This account is not registered as a student.'
        roleMismatchTarget.value = data.user?.role || 'institution'
        return false
      }

      localStorage.setItem('token', data.token)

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
      currentUser.value = userData
      currentRole.value = 'student'
      localStorage.setItem('user', JSON.stringify(userData))
      return true
    } catch {
      authError.value = 'Network error connecting to backend'
      return false
    } finally {
      isSubmitting.value = false
    }
  }

  async function signupStudent(formData) {
    if (isSubmitting.value) return false
    authError.value = ''
    authSuccess.value = ''
    try {
      if (formData.password !== formData.confirmPassword) {
        authError.value = 'Passwords do not match'
        return false
      }

      isSubmitting.value = true
      const response = await fetch(`${API_BASE}/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          first_name: formData.firstName,
          last_name: formData.lastName,
          email: formData.email,
          password: formData.password,
        }),
      })

      const data = await response.json()
      if (!response.ok) {
        authError.value = data.message || 'Registration Failed'
        return false
      }

      pendingOtpEmail.value = formData.email
      currentAuthMode.value = 'otp'
      authSuccess.value = data.message || 'Verification code sent to your email.'
      return true
    } catch {
      authError.value = 'Network error connecting to backend'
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

    try {
      isSubmitting.value = true
      const response = await fetch(`${API_BASE}/institution/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          email,
          password,
          role: 'institution',
          role_id: 2,
        }),
      })

      const data = await response.json()
      if (!response.ok) {
        const parsed = parseAuthError(data, 'Login Failed. Please check your credentials.')
        authError.value = parsed.message
        roleMismatchTarget.value = parsed.target
        return false
      }

      if (data.user?.role !== 'institution' && data.user?.role_id !== 2) {
        authError.value = 'This account is not registered as an institution.'
        roleMismatchTarget.value = data.user?.role || 'student'
        return false
      }

      localStorage.setItem('token', data.token)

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
      currentUser.value = userData
      currentRole.value = 'institution'
      localStorage.setItem('user', JSON.stringify(userData))
      return true
    } catch {
      authError.value = 'Network error connecting to backend'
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

    try {
      isSubmitting.value = true
      const response = await fetch(`${API_BASE}/admin/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          email,
          password,
          role: 'admin',
          role_id: 3,
        }),
      })

      const data = await response.json()
      if (!response.ok) {
        const parsed = parseAuthError(data, 'Login Failed. Please check your credentials.')
        authError.value = parsed.message
        roleMismatchTarget.value = parsed.target
        return false
      }

      if (data.user?.role !== 'admin' && data.user?.role_id !== 3) {
        authError.value = 'This account does not have administrator privileges.'
        return false
      }

      localStorage.setItem('token', data.token)

      const userData = {
        id: data.user.id,
        email: data.user.email,
        name: data.user.name || 'System Administrator',
        role: data.user.role || 'admin',
        role_id: data.user.role_id || 3,
        phone: data.user.phone || '',
        email_verified: !!data.user.email_verified,
        admin: data.user.admin,
      }
      currentUser.value = userData
      currentRole.value = 'admin'
      localStorage.setItem('user', JSON.stringify(userData))
      return true
    } catch {
      authError.value = 'Network error connecting to backend'
      return false
    } finally {
      isSubmitting.value = false
    }
  }

  async function submitInstitutionVerification({
    schoolName,
    firstName,
    lastName,
    repName,
    email,
    phone,
    notes,
    password,
    documentFile,
  }) {
    if (isSubmitting.value) return false
    authError.value = ''
    authSuccess.value = ''
    const school = (schoolName || '').trim()
    const first = (firstName || '').trim()
    const last = (lastName || '').trim()
    const rep = (first && last) ? `${first} ${last}` : (repName || first || last || '').trim()
    const officialEmail = (email || '').trim()
    const contactPhone = (phone || '').trim()

    if (!school || !rep || !officialEmail || !contactPhone) {
      authError.value = 'Please fill in all required institutional details.'
      return false
    }

    if (!documentFile) {
      authError.value = 'Please attach an institutional proof document (PDF, PNG, or JPG).'
      return false
    }

    try {
      isSubmitting.value = true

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

      const response = await fetch(`${API_BASE}/register`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
        },
        body: formData,
      })

      const data = await response.json()
      if (!response.ok) {
        const errorMsg = data.errors?.document?.[0] || data.message || 'Account Request Failed'
        authError.value = errorMsg
        return false
      }

      authSuccess.value = `Thank you, ${first || rep}. Verification request for ${school} submitted! An administrator will review your application.`

      setTimeout(() => {
        currentAuthMode.value = 'login'
      }, 2500)

      return true
    } catch {
      authError.value = 'Network error connecting to backend'
      return false
    } finally {
      isSubmitting.value = false
    }
  }

  async function loginWithGoogleCredential(credential) {
    isSubmitting.value = true
    authError.value =''
    try{
      const response = await fetch(`${API_BASE}/auth/google`,{
        method: 'POST',
        headers:{
          'Content-Type': 'application/json',
          Accept: 'application/json'
        },
        body: JSON.stringify({credential}),
      })

      const data = await response.json()
      if (!response.ok){
        authError.value = data.message || 'Google Sign-in Failed.'
        return false
      }

      //save token & user state
      localStorage.setItem('token', data.token)
      currentUser.value = data.user
      currentRole.value = data.user.role || 'student'
      localStorage.setItem('user', JSON.stringify(data.user))

      closeAuthModal()
      return true
    }catch{
      authError.value = 'Failed to connect for Google sign-in.'
      return false
    }finally{
      isSubmitting.value = false
    }
  }

  async function sendForgotPasswordLink(emailInput) {
    const email = (emailInput || '').trim()
    authError.value = ''
    authSuccess.value = ''
    if (!email) {
      authError.value = 'Please enter your email address.'
      return false
    }

    isSubmitting.value = true

    try {
      const res = await fetch(`${API_BASE}/forgot-password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({ email }),
      })
      const data = await res.json()
      if (!res.ok) {
        authError.value = data.errors?.email?.[0] || data.message || 'Failed to send reset link.'
        return false
      }
      authSuccess.value = data.message || `Password reset link sent to ${email}`
      return true
    } catch {
      authError.value = 'Network error connecting to backend.'
      return false
    } finally {
      isSubmitting.value = false
    }
  }

  async function submitResetPassword({ token, email, password, confirmPassword }) {
    authError.value = ''
    authSuccess.value = ''

    if (password !== confirmPassword) {
      authError.value = 'Passwords do not match.'
      return null
    }

    isSubmitting.value = true
    try {
      const res = await fetch(`${API_BASE}/reset-password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          token,
          email,
          password,
          password_confirmation: confirmPassword,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        authError.value = data.errors?.password?.[0] || data.message || 'Password reset failed.'
        return null
      }

      // Auto-login: store token and user session
      localStorage.setItem('token', data.token)
      currentUser.value = data.user
      currentRole.value = data.user.role || 'student'
      localStorage.setItem('user', JSON.stringify(data.user))

      return data.user
    } catch {
      authError.value = 'Network error resetting password.'
      return null
    } finally {
      isSubmitting.value = false
    }
  }

  function logout() {
    const token = localStorage.getItem('token')
    if (token) {
      fetch(`${API_BASE}/logout`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/json',
        },
      }).catch((error) => {
        console.error('Error logging out from server:', error)
      })
    }
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    currentUser.value = null
    isRoleChosen.value = false
    currentRole.value = 'student'
  }

  async function updateUserProfile(newData) {
    if (isSubmitting.value) return { success: false, message: 'Request in progress' }
    isSubmitting.value = true
    try {
      if (!currentUser.value) {
        currentUser.value = {
          name: '',
          email: '',
          phone: null,
          email_verified: false,
          role: 'student',
          student: {
            first_name: '',
            last_name: '',
            address: null,
            school_name: null,
            contact_no: null,
          },
        }
      }
      const token = localStorage.getItem('token')
      if (token) {
        try {
          const payload = {}
          if (newData.first_name !== undefined) payload.first_name = newData.first_name
          if (newData.last_name !== undefined) payload.last_name = newData.last_name
          if (newData.email !== undefined) payload.email = newData.email
          if (newData.phone !== undefined) payload.contact_no = newData.phone
          if (newData.student) {
            if (newData.student.first_name !== undefined) payload.first_name = newData.student.first_name
            if (newData.student.last_name !== undefined) payload.last_name = newData.student.last_name
            if (newData.student.address !== undefined) payload.address = newData.student.address
            if (newData.student.school_name !== undefined) payload.school_name = newData.student.school_name
            if (newData.student.contact_no !== undefined) payload.contact_no = newData.student.contact_no
          }

          const res = await fetch(`${API_BASE}/user/profile`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Accept: 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify(payload),
          })

          const data = await res.json().catch(() => ({}))
          if (res.ok && data.user) {
            currentUser.value = {
              ...currentUser.value,
              ...data.user,
              student: {
                ...currentUser.value?.student,
                ...data.user.student,
              },
              admin: {
                ...currentUser.value?.admin,
                ...data.user.admin,
              }
            }
            if (data.user.student?.first_name || data.user.student?.last_name) {
              const fName = data.user.student?.first_name || currentUser.value?.student?.first_name || ''
              const lName = data.user.student?.last_name || currentUser.value?.student?.last_name || ''
              currentUser.value.name = `${fName} ${lName}`.trim() || currentUser.value.name
            }
            localStorage.setItem('user', JSON.stringify(currentUser.value))
            return { success: true }
          } else if (!res.ok) {
            const firstErr = data.errors ? Object.values(data.errors)[0]?.[0] : null
            return { success: false, message: firstErr || data.message || 'Database update failed' }
          }
        } catch (err) {
          console.error('Failed to update profile in database:', err)
          return { success: false, message: 'Database connection error' }
        }
      } else {
        return { success: false, message: 'You must be logged in to update your profile.' }
      }
    } finally {
      isSubmitting.value = false
    }
  }

  async function changeUserPassword(currentPassword, newPassword) {
    if (isSubmitting.value) return { success: false, message: 'Request in progress' }
    isSubmitting.value = true
    try {
      const token = localStorage.getItem('token')
      if (token) {
        try {
          const res = await fetch(`${API_BASE}/user/password`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Accept: 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              current_password: currentPassword,
              new_password: newPassword,
            }),
          })

          const data = await res.json().catch(() => ({}))
          if (!res.ok) {
            return { success: false, message: data.message || 'Failed to update password in database' }
          }
          return { success: true, message: data.message }
        } catch (err) {
          console.error('Error changing password in database:', err)
          return { success: false, message: 'Network error connecting to database' }
        }
      }
      return { success: true }
    } finally {
      isSubmitting.value = false
    }
  }

  async function verifyUserEmail() {
    if (isSubmitting.value) return { success: false, message: 'Request in progress' }
    isSubmitting.value = true
    try {
      if (currentUser.value) {
        currentUser.value.email_verified = true
        localStorage.setItem('user', JSON.stringify(currentUser.value))
      }

      const token = localStorage.getItem('token')
      if (token) {
        try {
          const res = await fetch(`${API_BASE}/user/verify-email`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Accept: 'application/json',
              Authorization: `Bearer ${token}`,
            },
          })
          const data = await res.json().catch(() => ({}))
          if (res.ok) {
            return { success: true }
          }
          return { success: false, message: data.message || 'Failed to verify email in database' }
        } catch (err) {
          console.error('Error verifying email in database:', err)
          return { success: false, message: 'Network error connecting to database' }
        }
      }
      return { success: true }
    } finally {
      isSubmitting.value = false
    }
  }

  async function refreshCurrentUser() {
    const token = typeof localStorage !== 'undefined' ? localStorage.getItem('token') : null
    if (!token) return null
    try {
      const res = await fetch(`${API_BASE}/user`, {
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
      })
      if (!res.ok) {
        if (res.status === 401) {
          logout()
        }
        return null
      }
      const data = await res.json()
      if (data?.id) {
        const updatedUser = {
          id: data.id,
          email: data.email,
          name: data.name,
          role: data.role || (data.role_id === 2 ? 'institution' : data.role_id === 3 ? 'admin' : 'student'),
          role_id: data.role_id,
          phone: data.phone || data.institution?.contact_no || '',
          email_verified: !!data.email_verified,
          student: data.student,
          institution: data.institution,
          admin: data.admin,
        }
        currentUser.value = updatedUser
        currentRole.value = updatedUser.role
        localStorage.setItem('user', JSON.stringify(updatedUser))
        return updatedUser
      }
    } catch (err) {
      console.error('Failed to refresh user profile:', err)
    }
    return null
  }

  return {
    currentUser,
    currentRole,
    isPendingInstitution,
    currentAuthMode,
    isRoleChosen,
    isAuthModalOpen,
    isSubmitting,
    authError,
    roleMismatchTarget,
    authSuccess,
    pendingOtpEmail,
    otpCode,
    resetPasswordEmail,
    resetPasswordToken,
    verifyOtp,
    resendOtp,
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
    sendForgotPasswordLink,
    submitResetPassword,
    updateUserProfile,
    changeUserPassword,
    verifyUserEmail,
    refreshCurrentUser,
    logout,
  }
}
