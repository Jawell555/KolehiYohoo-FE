import { ref } from 'vue'
import { api, setAuthToken } from '../services/api'

const pendingOtpEmail = ref('')
const otpCode = ref('')
const resetPasswordToken = ref('')
const resetPasswordEmail = ref('')
const isSubmitting = ref(false)
const resetError = ref('')
const resetSuccess = ref('')

export function usePasswordReset() {
  async function verifyOtp(otp, onLoginSuccess) {
    isSubmitting.value = true
    resetError.value = ''

    try {
      const data = await api.post('/verify-otp', {
        email: pendingOtpEmail.value,
        otp,
      })

      if (data.token) {
        setAuthToken(data.token)
      }
      if (typeof localStorage !== 'undefined' && data.user) {
        localStorage.setItem('user', JSON.stringify(data.user))
      }
      if (onLoginSuccess && data.user) {
        onLoginSuccess(data.user, data.token)
      }
      return { success: true, user: data.user, token: data.token }
    } catch (err) {
      resetError.value = err.message || 'Invalid code.'
      return { success: false, message: resetError.value }
    } finally {
      isSubmitting.value = false
    }
  }

  async function resendOtp() {
    if (isSubmitting.value) return false
    if (!pendingOtpEmail.value) {
      resetError.value = 'Email address missing. Please try signing up again.'
      return false
    }

    isSubmitting.value = true
    resetError.value = ''
    resetSuccess.value = ''

    try {
      const data = await api.post('/resend-otp', {
        email: pendingOtpEmail.value,
      })
      resetSuccess.value = data.message || 'Code resent successfully!'
      return true
    } catch (err) {
      resetError.value = err.message || 'Failed to resend code. Please try again later.'
      return false
    } finally {
      isSubmitting.value = false
    }
  }

  async function sendForgotPasswordLink(emailInput) {
    const email = (emailInput || '').trim()
    resetError.value = ''
    resetSuccess.value = ''

    if (!email) {
      resetError.value = 'Please enter your email address.'
      return false
    }

    isSubmitting.value = true
    try {
      const data = await api.post('/forgot-password', { email })
      resetSuccess.value = data.message || `Password reset link sent to ${email}`
      return true
    } catch (err) {
      resetError.value = err.data?.errors?.email?.[0] || err.message || 'Failed to send reset link.'
      return false
    } finally {
      isSubmitting.value = false
    }
  }

  async function submitResetPassword({ token, email, password, confirmPassword }, onLoginSuccess) {
    resetError.value = ''
    resetSuccess.value = ''

    if (password !== confirmPassword) {
      resetError.value = 'Passwords do not match.'
      return null
    }

    isSubmitting.value = true
    try {
      const data = await api.post('/reset-password', {
        token,
        email,
        password,
        password_confirmation: confirmPassword,
      })

      if (data.token) {
        setAuthToken(data.token)
      }
      if (typeof localStorage !== 'undefined' && data.user) {
        localStorage.setItem('user', JSON.stringify(data.user))
      }
      if (onLoginSuccess && data.user) {
        onLoginSuccess(data.user, data.token)
      }
      return data.user
    } catch (err) {
      resetError.value = err.data?.errors?.password?.[0] || err.message || 'Password reset failed.'
      return null
    } finally {
      isSubmitting.value = false
    }
  }

  return {
    pendingOtpEmail,
    otpCode,
    resetPasswordToken,
    resetPasswordEmail,
    isSubmitting,
    resetError,
    resetSuccess,
    verifyOtp,
    resendOtp,
    sendForgotPasswordLink,
    submitResetPassword,
  }
}
