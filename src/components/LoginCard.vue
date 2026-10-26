<script setup>
import { reactive, ref, nextTick, watch } from 'vue'
import { useAuth } from '../composables/useAuth'
import { useNavigation } from '../composables/useNavigation'

const {
  isRoleChosen,
  currentRole,
  currentAuthMode,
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
  clearAuthMessages,
  selectRole,
  showAccountSelect,
  setAuthMode,
  loginStudent,
  signupStudent,
  loginInstitution,
  submitInstitutionVerification,
  loginWithGoogleCredential,
  sendForgotPasswordLink,
  submitResetPassword,
  closeAuthModal,
  isPendingInstitution,
} = useAuth()

const { showSection } = useNavigation()

const loginForm = reactive({
  email: '',
  password: '',
})

const signupForm = reactive({
  firstName: '',
  lastName: '',
  email: '',
  password: '',
  confirmPassword: '',
})

const institutionForm = reactive({
  schoolName: '',
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  notes: '',
  password: '',
  confirmPassword: '',
})

const showPassword = reactive({
  studentLogin: false,
  studentSignup: false,
  studentSignupConfirm: false,
  instLogin: false,
  instSignup: false,
  instSignupConfirm: false,
  reset: false,
  resetConfirm: false,
})

const documentFile = ref(null)
const fileInputRef = ref(null)
const fileError = ref('')

const ALLOWED_MIME_TYPES = ['application/pdf', 'image/png', 'image/jpeg']
const ALLOWED_EXTENSIONS = ['.pdf', '.png', '.jpg', '.jpeg']

function onFileSelected(event) {
  fileError.value = ''
  const file = event.target.files?.[0]
  if (!file) {
    documentFile.value = null
    return
  }

  const fileName = file.name.toLowerCase()
  const hasValidExt = ALLOWED_EXTENSIONS.some((ext) => fileName.endsWith(ext))
  const hasValidMime = ALLOWED_MIME_TYPES.includes(file.type)

  if (!hasValidExt || !hasValidMime) {
    fileError.value = 'Only PDF, PNG, JPG, or JPEG files are allowed.'
    documentFile.value = null
    if (fileInputRef.value) fileInputRef.value.value = ''
    return
  }

  // 10MB limit
  if (file.size > 10 * 1024 * 1024) {
    fileError.value = 'File size exceeds 10MB limit.'
    documentFile.value = null
    if (fileInputRef.value) fileInputRef.value.value = ''
    return
  }

  documentFile.value = file
}

function removeSelectedFile() {
  documentFile.value = null
  fileError.value = ''
  if (fileInputRef.value) fileInputRef.value.value = ''
}

function resetForms() {
  clearAuthMessages()
  loginForm.email = ''
  loginForm.password = ''
  signupForm.firstName = ''
  signupForm.lastName = ''
  signupForm.email = ''
  signupForm.password = ''
  signupForm.confirmPassword = ''
  institutionForm.schoolName = ''
  institutionForm.firstName = ''
  institutionForm.lastName = ''
  institutionForm.email = ''
  institutionForm.phone = ''
  institutionForm.notes = ''
  institutionForm.password = ''
  institutionForm.confirmPassword = ''
  showPassword.studentLogin = false
  showPassword.studentSignup = false
  showPassword.studentSignupConfirm = false
  showPassword.instLogin = false
  removeSelectedFile()
}

function handleRoleSelect(role) {
  selectRole(role)
  resetForms()
}

function handleBackToRoles() {
  showAccountSelect()
  resetForms()
}

function handleModeChange(mode) {
  setAuthMode(mode)
  resetForms()
}

function handleQuickRoleSwitch(targetRole) {
  const currentEmail = loginForm.email
  const currentPassword = loginForm.password
  selectRole(targetRole)
  loginForm.email = currentEmail
  loginForm.password = currentPassword
}

const googleBtnContainer = ref(null)

async function renderGoogleButton() {
  await nextTick()
  const google = window.google
  if (!google?.accounts?.id || !googleBtnContainer.value) return

  google.accounts.id.initialize({
    client_id: import.meta.env.VITE_GOOGLE_CLIENT_ID,
    callback: async (response) => {
      if (response.credential) {
        await loginWithGoogleCredential(response.credential)
      }
    },
  })

  // Clear previous button element if re-rendering on mode switch
  googleBtnContainer.value.innerHTML = ''

  google.accounts.id.renderButton(googleBtnContainer.value, {
    theme: 'outline',
    size: 'large',
    width: 360,
    text: currentAuthMode.value === 'signup' ? 'signup_with' : 'continue_with',
    shape: 'rectangular',
    logo_alignment: 'left',
  })
}

watch(
  [isRoleChosen, currentAuthMode, currentRole],
  () => {
    if (isRoleChosen.value && currentAuthMode.value !== 'otp') {
      let attempts = 0
      const checkGoogle = setInterval(() => {
        attempts++
        if (window.google?.accounts?.id && googleBtnContainer.value) {
          clearInterval(checkGoogle)
          renderGoogleButton()
        } else if (attempts > 30) {
          clearInterval(checkGoogle)
        }
      }, 100)
    }
  },
  { immediate: true }
)

async function onStudentLogin() {
  const success = await loginStudent({
    email: loginForm.email,
    password: loginForm.password,
  })
  if (success) {
    resetForms()
    closeAuthModal()
  }
}

async function onStudentSignup() {
  const success = await signupStudent({
    firstName: signupForm.firstName,
    lastName: signupForm.lastName,
    email: signupForm.email,
    password: signupForm.password,
    confirmPassword: signupForm.confirmPassword,
  })
  if (success) {
    resetForms()
    //handleModeChange('login')
  }
}

async function onVerifyOtp(){
  const success = await verifyOtp(otpCode.value);
  if(success){
    otpCode.value = ''
    closeAuthModal()
  }
}

const resendCooldown = ref(0)
let timer = null
function startCooldown() {
  resendCooldown.value = 60
  clearInterval(timer)
  timer = setInterval(() => {
    resendCooldown.value--
    if (resendCooldown.value <= 0) clearInterval(timer)
  }, 1000)
}
async function onResendOtp() {
  if (resendCooldown.value > 0) return
  const success = await resendOtp()
  if (success) {
    startCooldown()
  }
}

async function onInstitutionLogin() {
  const success = await loginInstitution(loginForm.email, loginForm.password)
  if (success) {
    resetForms()
    closeAuthModal()
    if (isPendingInstitution.value) {
      showSection('applicationStatusSection')
    }
  }
}

async function onInstitutionVerification() {
  if (institutionForm.password !== institutionForm.confirmPassword) {
    authError.value = 'Password do not match!'
    return
  }

  if (!documentFile.value) {
    fileError.value = 'Please attach an institutional proof document.'
    return
  }

  const success = await submitInstitutionVerification({
    schoolName: institutionForm.schoolName,
    firstName: institutionForm.firstName,
    lastName: institutionForm.lastName,
    repName: `${institutionForm.firstName} ${institutionForm.lastName}`.trim(),
    email: institutionForm.email,
    phone: institutionForm.phone,
    notes: institutionForm.notes,
    password: institutionForm.password,
    documentFile: documentFile.value,
  })
  if (success) {
    resetForms()
    removeSelectedFile()
  }
}

const forgotEmail = ref('')
const resetForm = reactive({
  password: '',
  confirmPassword: '',
})

function onForgotPassword() {
  forgotEmail.value = loginForm.email || ''
  clearAuthMessages()
  setAuthMode('forgot-password')
}

async function onSendResetLink() {
  await sendForgotPasswordLink(forgotEmail.value)
}

async function onResetPasswordSubmit() {
  const user = await submitResetPassword({
    token: resetPasswordToken.value,
    email: resetPasswordEmail.value,
    password: resetForm.password,
    confirmPassword: resetForm.confirmPassword,
  })

  if (user) {
    closeAuthModal()
    // Redirects based on role
    if (user.role === 'admin' || user.role_id === 3) {
      showSection('adminSection')
    } else if (user.role_id === 2 || user.role === 'institution') {
      if (isPendingInstitution.value) {
        showSection('applicationStatusSection')
      } else {
        showSection('universityDashboardSection')
      }
    } else {
      showSection('homeSection')
    }
  }
}


</script>

<template>
  <div class="login-card">
    <!-- Choose Account Type -->
    <div v-if="!isRoleChosen" id="roleSelectView">
      <h2>Welcome</h2>
      <p class="subtitle">Choose your account type to continue</p>
      <div class="account-options">
        <button type="button" class="account-btn" @click="handleRoleSelect('student')">
          <div class="account-btn-icon">🎓</div>
          <div class="account-btn-text">
            <span>Student</span>
            <small>Find schools and explore courses</small>
          </div>
        </button>
        <button type="button" class="account-btn" @click="handleRoleSelect('institution')">
          <div class="account-btn-icon">🏛️</div>
          <div class="account-btn-text">
            <span>School / Institution</span>
            <small>Manage offerings and institution profile</small>
          </div>
        </button>
      </div>
    </div>

    <!-- Auth Form View -->
    <div v-else id="authFormView">
      <button type="button" class="auth-back-btn" @click="handleBackToRoles">
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2.5"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path d="M19 12H5M12 19l-7-7 7-7" />
        </svg>
        Change account type
      </button>

      <div class="auth-header">
        <span class="auth-role-badge">
          {{ currentRole === 'institution' ? 'School / Institution' : 'Student' }}
        </span>
        <h2>
          <template v-if="currentAuthMode === 'forgot-password'">Forgot Password</template>
          <template v-else-if="currentAuthMode === 'reset-password'">Reset Password</template>
          <template v-else-if="currentRole === 'institution' && currentAuthMode === 'signup'">
            Contact Us for Account Creation
          </template>
          <template v-else-if="currentAuthMode === 'signup'">Create an account</template>
          <template v-else>Welcome back</template>
        </h2>
        <p class="subtitle">
          <template v-if="currentAuthMode === 'forgot-password'">
            Enter your email address to receive a password reset link.
          </template>
          <template v-else-if="currentAuthMode === 'reset-password'">
            Enter your new password below.
          </template>
          <template v-else-if="currentRole === 'institution' && currentAuthMode === 'signup'">
            Submit your details for institutional verification.
          </template>
          <template v-else-if="currentRole === 'institution' && currentAuthMode === 'login'">
            Sign in to manage your school portal
          </template>
          <template v-else-if="currentAuthMode === 'signup'">
            Sign up to explore and save universities
          </template>
          <template v-else>Sign in to continue to your student dashboard</template>
        </p>
      </div>

      <!-- Inline Error Feedback -->
      <div v-if="authError" class="auth-inline-error" role="alert">
        <svg
          class="auth-error-icon"
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="8" x2="12" y2="12" />
          <line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
        <span class="auth-error-text">
          <span>{{ authError }}</span>
          <a
            v-if="roleMismatchTarget && (roleMismatchTarget === 'student' || roleMismatchTarget === 'institution')"
            href="#"
            class="auth-role-switch-link"
            @click.prevent="handleQuickRoleSwitch(roleMismatchTarget)"
          >
            Switch to {{ roleMismatchTarget === 'institution' ? 'Institution' : 'Student' }} Login
          </a>
        </span>
      </div>

      <!-- Inline Success Feedback -->
      <div v-if="authSuccess" class="auth-inline-success" role="status">
        <span class="auth-success-text">{{ authSuccess }}</span>
      </div>

      <!-- Auth Tabs -->
      <div v-if="currentAuthMode === 'login' || currentAuthMode === 'signup'" class="auth-tabs">
        <button
          type="button"
          class="auth-tab"
          :class="{ active: currentAuthMode === 'login' }"
          @click="handleModeChange('login')"
        >
          Log In
        </button>
        <button
          type="button"
          class="auth-tab"
          :class="{ active: currentAuthMode === 'signup' }"
          @click="handleModeChange('signup')"
        >
          {{ currentRole === 'institution' ? 'Request Account' : 'Sign Up' }}
        </button>
      </div>

      <!-- Google Sign In -->
      <div
        v-if="(currentAuthMode === 'login' || currentAuthMode === 'signup') && !(currentRole === 'institution' && currentAuthMode === 'signup')"
        id="googleAuthSection"
        style="display: flex; flex-direction: column; align-items: center; width: 100%;"
      >
        <div ref="googleBtnContainer" style="display: flex; justify-content: center; width: 100%; min-height: 44px;"></div>

        <div class="auth-divider" style="width: 100%;">
          <span>or continue with email</span>
        </div>
      </div>

      <!-- Student Login -->
      <form
        v-if="currentRole === 'student' && currentAuthMode === 'login'"
        id="studentLoginForm"
        @submit.prevent="onStudentLogin"
      >
        <div class="form-group">
          <label for="studentLoginEmail">Email Address</label>
          <input
            id="studentLoginEmail"
            v-model="loginForm.email"
            type="email"
            placeholder="name@example.com"
            required
            autocomplete="email"
          />
        </div>

        <div class="form-group">
          <div class="form-label-row">
            <label for="studentLoginPassword">Password</label>
            <a href="#" class="forgot-link" tabindex="-1" @click.prevent="onForgotPassword">Forgot Password?</a>
          </div>
          <div class="password-input-wrapper">
            <input
              id="studentLoginPassword"
              v-model="loginForm.password"
              :type="showPassword.studentLogin ? 'text' : 'password'"
              placeholder="••••••••"
              required
              autocomplete="current-password"
            />
            <button
              type="button"
              class="password-toggle-btn"
              tabindex="-1"
              :aria-label="showPassword.studentLogin ? 'Hide password' : 'Show password'"
              @click="showPassword.studentLogin = !showPassword.studentLogin"
            >
              <svg v-if="!showPassword.studentLogin" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
              <svg v-else width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                <line x1="1" y1="1" x2="23" y2="23" />
              </svg>
            </button>
          </div>
        </div>

        <button type="submit" class="primary-btn auth-submit-btn" :disabled="isSubmitting">
          <span v-if="isSubmitting" class="btn-spinner"></span>
          <span>{{ isSubmitting ? 'Signing in...' : 'Log In' }}</span>
        </button>

        <div class="auth-footer">
          <span>Don't have an account?</span>
          <button type="button" class="auth-switch-link" @click="handleModeChange('signup')">
            Sign up
          </button>
        </div>
      </form>

      <!-- Student Sign Up -->
      <form
        v-if="currentRole === 'student' && currentAuthMode === 'signup'"
        id="studentSignupForm"
        @submit.prevent="onStudentSignup"
      >
        <div class="form-row">
          <div class="form-group">
            <label for="studentFirstName">First Name</label>
            <input
              id="studentFirstName"
              v-model="signupForm.firstName"
              type="text"
              placeholder="Rene"
              required
              autocomplete="given-name"
            />
          </div>
          <div class="form-group">
            <label for="studentLastName">Last Name</label>
            <input
              id="studentLastName"
              v-model="signupForm.lastName"
              type="text"
              placeholder="Baterbonia"
              required
              autocomplete="family-name"
            />
          </div>
        </div>

        <div class="form-group">
          <label for="studentSignupEmail">Email Address</label>
          <input
            id="studentSignupEmail"
            v-model="signupForm.email"
            type="email"
            placeholder="name@example.com"
            required
            autocomplete="email"
          />
        </div>

        <div class="form-group">
          <label for="studentSignupPassword">Password</label>
          <div class="password-input-wrapper">
            <input
              id="studentSignupPassword"
              v-model="signupForm.password"
              :type="showPassword.studentSignup ? 'text' : 'password'"
              placeholder="••••••••"
              required
              autocomplete="new-password"
            />
            <button
              type="button"
              class="password-toggle-btn"
              tabindex="-1"
              :aria-label="showPassword.studentSignup ? 'Hide password' : 'Show password'"
              @click="showPassword.studentSignup = !showPassword.studentSignup"
            >
              <svg v-if="!showPassword.studentSignup" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
              <svg v-else width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                <line x1="1" y1="1" x2="23" y2="23" />
              </svg>
            </button>
          </div>
        </div>

        <div class="form-group">
          <label for="studentConfirmPassword">Confirm Password</label>
          <div class="password-input-wrapper">
            <input
              id="studentConfirmPassword"
              v-model="signupForm.confirmPassword"
              :type="showPassword.studentSignupConfirm ? 'text' : 'password'"
              placeholder="••••••••"
              required
              autocomplete="new-password"
            />
            <button
              type="button"
              class="password-toggle-btn"
              tabindex="-1"
              :aria-label="showPassword.studentSignupConfirm ? 'Hide password' : 'Show password'"
              @click="showPassword.studentSignupConfirm = !showPassword.studentSignupConfirm"
            >
              <svg v-if="!showPassword.studentSignupConfirm" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
              <svg v-else width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                <line x1="1" y1="1" x2="23" y2="23" />
              </svg>
            </button>
          </div>
        </div>

        <button type="submit" class="primary-btn auth-submit-btn" :disabled="isSubmitting">
          <span v-if="isSubmitting" class="btn-spinner"></span>
          <span>{{ isSubmitting ? 'Creating account...' : 'Create Account' }}</span>
        </button>

        <div class="auth-footer">
          <span>Already have an account?</span>
          <button type="button" class="auth-switch-link" @click="handleModeChange('login')">
            Log In
          </button>
        </div>
      </form>

      <!-- OTP Verification Form -->
      <form
        v-if="currentAuthMode === 'otp'"
        id="otpVerificationForm"
        @submit.prevent="onVerifyOtp"
      >
        <div style="text-align: center; margin-bottom: 20px;">
          <h3 style="font-size: 1.25rem; font-weight: 600; margin-bottom: 8px;">Verify Your Email</h3>
          <p class="subtitle">
            We sent a 6-digit code to <strong>{{ pendingOtpEmail }}</strong>
          </p>
        </div>
        <div class="form-group">
          <label for="otpCodeInput">6-Digit Code</label>
          <input
            id="otpCodeInput"
            v-model="otpCode"
            type="text"
            maxlength="6"
            placeholder="••••••"
            style="letter-spacing: 8px; font-size: 24px; text-align: center; font-weight: bold;"
            required
            autocomplete="one-time-code"
          />
        </div>
        <button
          type="submit"
          class="primary-btn auth-submit-btn"
          :disabled="isSubmitting || otpCode.length !== 6"
        >
          <span v-if="isSubmitting" class="btn-spinner"></span>
          <span>{{ isSubmitting ? 'Verifying...' : 'Verify & Continue' }}</span>
        </button>
        <div class="auth-footer" style="display: flex; justify-content: center; gap: 12px; margin-top: 16px;">
          <button
            type="button"
            class="auth-switch-link"
            :disabled="isSubmitting || resendCooldown > 0"
            @click="onResendOtp">
            {{ resendCooldown > 0 ? `Resend Code (${resendCooldown}s)` : 'Resend Code' }}
          </button>
          <span>•</span>
          <button type="button" class="auth-switch-link" @click="handleModeChange('signup')">
            Change Email
          </button>
        </div>
      </form>

      <!-- Institution Login -->
      <form
        v-if="currentRole === 'institution' && currentAuthMode === 'login'"
        id="institutionLoginForm"
        @submit.prevent="onInstitutionLogin"
      >
        <div class="form-group">
          <label for="instLoginEmail">Institutional Email Address</label>
          <input
            id="instLoginEmail"
            v-model="loginForm.email"
            type="email"
            placeholder="admissions@school.edu.ph"
            required
            autocomplete="email"
          />
        </div>

        <div class="form-group">
          <div class="form-label-row">
            <label for="instLoginPassword">Password</label>
            <a href="#" class="forgot-link" tabindex="-1" @click.prevent="onForgotPassword">Forgot Password?</a>
          </div>
          <div class="password-input-wrapper">
            <input
              id="instLoginPassword"
              v-model="loginForm.password"
              :type="showPassword.instLogin ? 'text' : 'password'"
              placeholder="••••••••"
              required
              autocomplete="current-password"
            />
            <button
              type="button"
              class="password-toggle-btn"
              tabindex="-1"
              :aria-label="showPassword.instLogin ? 'Hide password' : 'Show password'"
              @click="showPassword.instLogin = !showPassword.instLogin"
            >
              <svg v-if="!showPassword.instLogin" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
              <svg v-else width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                <line x1="1" y1="1" x2="23" y2="23" />
              </svg>
            </button>
          </div>
        </div>

        <button type="submit" class="primary-btn auth-submit-btn" :disabled="isSubmitting">
          <span v-if="isSubmitting" class="btn-spinner"></span>
          <span>{{ isSubmitting ? 'Signing in...' : 'Log In' }}</span>
        </button>

        <div class="auth-footer">
          <span>Need an institution account?</span>
          <button type="button" class="auth-switch-link" @click="handleModeChange('signup')">
            Request access
          </button>
        </div>
      </form>

      <!-- Institution Request Verification -->
      <form
        v-if="currentRole === 'institution' && currentAuthMode === 'signup'"
        id="institutionVerifyForm"
        @submit.prevent="onInstitutionVerification"
      >
        <div class="verify-notice-banner">
          <div class="verify-notice-text">
            <strong>Admin Verification Required</strong>
            <p>
              We personally verify every institution before creating your account. Send us your
              details and our team will get in touch.
            </p>
          </div>
        </div>

        <div class="form-group">
          <label for="instSchoolName">Institution / School Name</label>
          <input
            id="instSchoolName"
            v-model="institutionForm.schoolName"
            type="text"
            placeholder="University of the Philippines"
            required
          />
        </div>

        <div class="form-row">
          <div class="form-group">
            <label for="instFirstName">Representative's First Name</label>
            <input
              id="instFirstName"
              v-model="institutionForm.firstName"
              type="text"
              placeholder="Maria"
              required
              autocomplete="given-name"
            />
          </div>
          <div class="form-group">
            <label for="instLastName">Representative's Last Name</label>
            <input
              id="instLastName"
              v-model="institutionForm.lastName"
              type="text"
              placeholder="Santos"
              required
              autocomplete="family-name"
            />
          </div>
        </div>

        <div class="form-group">
          <label for="instEmail">Official Institutional Email</label>
          <input
            id="instEmail"
            v-model="institutionForm.email"
            type="email"
            placeholder="admissions@up.edu.ph"
            required
          />
        </div>

        <div class="form-group">
          <label for="instPhone">Contact Number</label>
          <input
            id="instPhone"
            v-model="institutionForm.phone"
            type="tel"
            placeholder="0912 345 6789"
            required
          />
        </div>

        <!-- Address na muna 'to  -->
        <div class="form-group">
          <label for="instNotes">Address <span></span></label>
          <input
            id="instNotes"
            v-model="institutionForm.notes"
            type="text"
            required
            placeholder="123 Matandang Balara, Diliman, Quezon City"
          />
        </div>

        <div class="form-group">
          <label for="instPassword">Password</label>
          <div class="password-input-wrapper">
            <input
              id="instPassword"
              v-model="institutionForm.password"
              :type="showPassword.instSignup ? 'text' : 'password'"
              placeholder="At least 8 characters"
              required
              minlength="8"
              maxlength="64"
              autocomplete="new-password"/>
          <button
            type="button"
            class="password-toggle-btn"
            tabindex="-1"
            @click="showPassword.instSignup = !showPassword.instSignup"
            >
              <svg v-if="!showPassword.instSignup" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
              <svg v-else width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                <line x1="1" y1="1" x2="23" y2="23" />
              </svg>
          </button>
        </div>
        </div>

        <div class="form-group">
          <label for="instConfirmPassword">Confirm Password</label>
          <div class="password-input-wrapper">
            <input
              id="instConfirmPassword"
              v-model="institutionForm.confirmPassword"
              :type="showPassword.instSignupConfirm ? 'text' : 'password'"
              placeholder="Re-enter your password"
              required
              minlength="8"
              maxlength="64"
              autocomplete="new-password"
            />

          <button
            type="button"
            class="password-toggle-btn"
            tabindex="-1"
            @click="showPassword.instSignupConfirm = !showPassword.instSignupConfirm"
          >
            <svg v-if="!showPassword.instSignupConfirm" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
              <svg v-else width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                <line x1="1" y1="1" x2="23" y2="23" />
              </svg>
          </button>
        </div>
        </div>

        <!-- Proof Document Upload -->
        <div class="form-group file-form-group">
          <label for="instDocument">
            Proof of Institutional Affiliation
            <span class="required-asterisk">*</span>
          </label>
          <p class="file-hint">
            Upload any document that would prove your affiliation with the school.
          </p>

          <div class="file-upload-box" :class="{ 'has-file': !!documentFile, 'has-error': !!fileError }">
            <input
              id="instDocument"
              ref="fileInputRef"
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
              class="file-input-hidden"
              @change="onFileSelected"
            />

            <!-- Empty State / Click to browse -->
            <div
              v-if="!documentFile"
              class="file-upload-placeholder"
              role="button"
              tabindex="0"
              @click="fileInputRef?.click()"
              @keydown.enter.prevent="fileInputRef?.click()"
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="17 8 12 3 7 8" />
                <line x1="12" y1="3" x2="12" y2="15" />
              </svg>
              <span class="file-upload-title">Click to attach document</span>
              <span class="file-upload-sub">PDF, PNG, JPG, or JPEG (Max 10MB)</span>
            </div>

            <!-- Selected File Preview Badge -->
            <div v-else class="file-selected-badge">
              <div class="file-info">
                <div class="file-text">
                  <span class="file-name">{{ documentFile.name }}</span>
                  <span class="file-size">{{ (documentFile.size / (1024 * 1024)).toFixed(2) }} MB</span>
                </div>
              </div>
              <button
                type="button"
                class="btn-remove-file"
                title="Remove file"
                @click="removeSelectedFile"
              >
                ✕
              </button>
            </div>
          </div>
          <span v-if="fileError" class="field-error-msg">{{ fileError }}</span>
        </div>


        <button type="submit" class="primary-btn auth-submit-btn" :disabled="isSubmitting">
          <span v-if="isSubmitting" class="btn-spinner"></span>
          <span>{{ isSubmitting ? 'Sending request...' : 'Send Verification Request' }}</span>
        </button>

        <div class="auth-footer">
          <span>Already verified?</span>
          <button type="button" class="auth-switch-link" @click="handleModeChange('login')">
            Log In
          </button>
        </div>
      </form>

      <form v-if="currentAuthMode === 'forgot-password'" @submit.prevent="onSendResetLink">
        <div class="form-group">
          <label for="forgotEmailInput">Enter your account email</label>
          <input
            id="forgotEmailInput"
            v-model="forgotEmail"
            type="email"
            placeholder="name@example.com"
            required
            autocomplete="email"
          />
        </div>

        <button type="submit" class="primary-btn auth-submit-btn" :disabled="isSubmitting">
          <span v-if="isSubmitting" class="btn-spinner"></span>
          <span>{{ isSubmitting ? 'Sending...' : 'Send Reset Link' }}</span>
        </button>

        <div class="auth-footer">
          <button type="button" class="auth-switch-link" @click="handleModeChange('login')">
            ← Back to Log In
          </button>
        </div>
      </form>
      <form v-if="currentAuthMode === 'reset-password'" @submit.prevent="onResetPasswordSubmit">
        <div class="form-group">
          <label>Email</label>
          <input :value="resetPasswordEmail" type="email" disabled />
        </div>

        <div class="form-group">
          <label for="newPassword">New Password</label>
          <div class="password-input-wrapper">
            <input
              id="newPassword"
              v-model="resetForm.password"
              :type="showPassword.reset ? 'text' : 'password'"
              placeholder="At least 8 characters"
              required
              autocomplete="new-password"
            />
            <button
              type="button"
              class="password-toggle-btn"
              tabindex="-1"
              :aria-label="showPassword.reset ? 'Hide password' : 'Show password'"
              @click="showPassword.reset = !showPassword.reset"
            >
              <svg v-if="!showPassword.reset" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
              <svg v-else width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                <line x1="1" y1="1" x2="23" y2="23" />
              </svg>
            </button>
          </div>
        </div>

        <div class="form-group">
          <label for="confirmNewPassword">Confirm New Password</label>
          <div class="password-input-wrapper">
            <input
              id="confirmNewPassword"
              v-model="resetForm.confirmPassword"
              :type="showPassword.resetConfirm ? 'text' : 'password'"
              placeholder="Re-type password"
              required
              autocomplete="new-password"
            />
            <button
              type="button"
              class="password-toggle-btn"
              tabindex="-1"
              :aria-label="showPassword.resetConfirm ? 'Hide password' : 'Show password'"
              @click="showPassword.resetConfirm = !showPassword.resetConfirm"
            >
              <svg v-if="!showPassword.resetConfirm" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
              <svg v-else width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                <line x1="1" y1="1" x2="23" y2="23" />
              </svg>
            </button>
          </div>
        </div>

        <button type="submit" class="primary-btn auth-submit-btn" :disabled="isSubmitting">
          <span v-if="isSubmitting" class="btn-spinner"></span>
          <span>{{ isSubmitting ? 'Updating...' : 'Update Password & Log In' }}</span>
        </button>
      </form>

    </div>
  </div>
</template>

<style scoped>
.auth-inline-error {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  background: #fef2f2;
  border: 1px solid #fecaca;
  color: #b91c1c;
  padding: 10px 14px;
  border-radius: 10px;
  font-size: 13px;
  font-weight: 500;
  margin-bottom: 16px;
  animation: errorFadeIn 0.2s ease-out;
}

.auth-error-icon {
  font-size: 16px;
  flex-shrink: 0;
  margin-top: 2px;
}

.auth-error-text {
  line-height: 1.45;
}

.auth-role-switch-link {
  display: inline-block;
  margin-left: 6px;
  color: #991b1b;
  font-weight: 700;
  text-decoration: underline;
  text-underline-offset: 2px;
  cursor: pointer;
  transition: color 0.15s ease;
}

.auth-role-switch-link:hover {
  color: #450a0a;
}

.auth-inline-success {
  display: flex;
  align-items: center;
  gap: 10px;
  background: #f0fdf4;
  border: 1px solid #bbf7d0;
  color: #15803d;
  padding: 10px 14px;
  border-radius: 10px;
  font-size: 13px;
  font-weight: 500;
  margin-bottom: 16px;
  animation: errorFadeIn 0.2s ease-out;
}

.auth-success-icon {
  font-size: 16px;
  flex-shrink: 0;
}

.auth-success-text {
  line-height: 1.4;
}

.btn-spinner {
  width: 14px;
  height: 14px;
  border: 2px solid rgba(255, 255, 255, 0.4);
  border-top-color: #ffffff;
  border-radius: 50%;
  display: inline-block;
  animation: btnSpin 0.7s linear infinite;
  margin-right: 6px;
  vertical-align: middle;
}

.auth-submit-btn:disabled {
  opacity: 0.75;
  cursor: not-allowed;
  transform: none !important;
}

@keyframes btnSpin {
  to {
    transform: rotate(360deg);
  }
}

@keyframes errorFadeIn {
  from {
    opacity: 0;
    transform: translateY(-4px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.password-input-wrapper {
  position: relative;
  display: flex;
  align-items: center;
  width: 100%;
}

.password-input-wrapper input {
  width: 100%;
  padding-right: 42px !important;
}

.password-toggle-btn {
  position: absolute;
  right: 10px;
  top: 50%;
  transform: translateY(-50%);
  background: none;
  border: none;
  padding: 4px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  color: #94a3b8;
  border-radius: 6px;
  transition: all 0.15s ease;
}

.password-toggle-btn:hover {
  color: var(--blue);
  background: #f1f5f9;
}

/* File Upload Styles */
.file-form-group {
  margin-top: 6px;
}

.required-asterisk {
  color: #dc2626;
  margin-left: 2px;
}

.file-hint {
  font-size: 12px;
  color: var(--muted, #64748b);
  margin: -2px 0 8px 0;
  line-height: 1.4;
}

.file-input-hidden {
  display: none;
}

.file-upload-box {
  border: 2px dashed #cbd5e1;
  border-radius: 12px;
  background: #f8fafc;
  transition: all 0.2s ease;
  overflow: hidden;
}

.file-upload-box:hover {
  border-color: var(--blue, #2563eb);
  background: #f0f7ff;
}

.file-upload-box.has-file {
  border-style: solid;
  border-color: #93c5fd;
  background: #eff6ff;
}

.file-upload-box.has-error {
  border-color: #f87171;
  background: #fff5f5;
}

.file-upload-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 22px 16px;
  cursor: pointer;
  color: #64748b;
  gap: 4px;
}

.file-upload-placeholder svg {
  color: var(--blue, #2563eb);
  margin-bottom: 4px;
}

.file-upload-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text, #1e293b);
}

.file-upload-sub {
  font-size: 11px;
  color: #94a3b8;
}

.file-selected-badge {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 14px;
}

.file-info {
  display: flex;
  align-items: center;
  gap: 10px;
  overflow: hidden;
}

.file-badge-icon {
  font-size: 22px;
  flex-shrink: 0;
}

.file-text {
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.file-name {
  font-size: 13px;
  font-weight: 600;
  color: #1e293b;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 260px;
}

.file-size {
  font-size: 11px;
  color: #64748b;
}

.btn-remove-file {
  background: none;
  border: none;
  font-size: 16px;
  color: #94a3b8;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 6px;
  transition: all 0.15s ease;
}

.btn-remove-file:hover {
  color: #ef4444;
  background: #fee2e2;
}

.field-error-msg {
  display: block;
  font-size: 12px;
  color: #dc2626;
  margin-top: 5px;
  font-weight: 500;
}
</style>
