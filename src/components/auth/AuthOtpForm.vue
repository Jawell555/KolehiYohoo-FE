<script setup>
import { ref, onUnmounted } from 'vue'
import { useAuth } from '../../composables/useAuth'

const {
  isSubmitting,
  pendingOtpEmail,
  otpCode,
  verifyOtp,
  resendOtp,
  closeAuthModal,
  setAuthMode,
  clearAuthMessages,
} = useAuth()

const resendCooldown = ref(0)
let timer = null

function clearCooldownTimer() {
  if (timer) {
    clearInterval(timer)
    timer = null
  }
}

function startCooldown() {
  resendCooldown.value = 60
  clearCooldownTimer()
  timer = setInterval(() => {
    resendCooldown.value--
    if (resendCooldown.value <= 0) {
      clearCooldownTimer()
    }
  }, 1000)
}

async function onResendOtp() {
  if (resendCooldown.value > 0) return
  const success = await resendOtp()
  if (success) {
    startCooldown()
  }
}

async function onSubmit() {
  const success = await verifyOtp(otpCode.value)
  if (success) {
    otpCode.value = ''
    closeAuthModal()
  }
}

function onChangeEmail() {
  clearAuthMessages()
  setAuthMode('signup')
}

onUnmounted(() => {
  clearCooldownTimer()
})
</script>

<template>
  <form id="otpVerificationForm" @submit.prevent="onSubmit">
    <div class="otp-heading">
      <h3>Verify Your Email</h3>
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
        class="otp-input-field"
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

    <div class="auth-footer otp-footer">
      <button
        type="button"
        class="auth-switch-link"
        :disabled="isSubmitting || resendCooldown > 0"
        @click="onResendOtp"
      >
        {{ resendCooldown > 0 ? `Resend Code (${resendCooldown}s)` : 'Resend Code' }}
      </button>
      <span>•</span>
      <button type="button" class="auth-switch-link" @click="onChangeEmail">
        Change Email
      </button>
    </div>
  </form>
</template>

<style scoped>
.otp-heading {
  text-align: center;
  margin-bottom: 20px;
}

.otp-heading h3 {
  font-size: 1.25rem;
  font-weight: 600;
  margin-bottom: 8px;
}

.otp-input-field {
  letter-spacing: 8px;
  font-size: 24px;
  text-align: center;
  font-weight: bold;
}

.otp-footer {
  display: flex;
  justify-content: center;
  gap: 12px;
  margin-top: 16px;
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
</style>
