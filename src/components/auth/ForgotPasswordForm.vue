<script setup>
import { ref } from 'vue'
import { useAuth } from '../../composables/useAuth'
import { validateEmailField } from '../../utils/validators'

const { isSubmitting, sendForgotPasswordLink, setAuthMode, clearAuthMessages } = useAuth()

const forgotEmail = ref('')
const emailError = ref('')
const touched = ref(false)

function validate() {
  emailError.value = validateEmailField(forgotEmail.value, 'account email address')
  return !emailError.value
}

function onBlur() {
  touched.value = true
  validate()
}

function onInput() {
  if (touched.value) {
    validate()
  }
}

function onBackToLogin() {
  clearAuthMessages()
  setAuthMode('login')
}

async function onSubmit() {
  touched.value = true
  if (!validate()) return
  await sendForgotPasswordLink(forgotEmail.value)
}
</script>

<template>
  <form id="forgotPasswordForm" novalidate @submit.prevent="onSubmit">
    <div class="form-group">
      <label for="forgotEmailInput">Enter your account email</label>
      <input
        id="forgotEmailInput"
        v-model="forgotEmail"
        type="email"
        placeholder="name@example.com"
        maxlength="254"
        autocomplete="email"
        :class="{ 'has-error': emailError }"
        @blur="onBlur"
        @input="onInput"
      />
      <span v-if="emailError" class="field-error-msg" role="alert">{{ emailError }}</span>
    </div>

    <button type="submit" class="primary-btn auth-submit-btn" :disabled="isSubmitting">
      <span v-if="isSubmitting" class="btn-spinner"></span>
      <span>{{ isSubmitting ? 'Sending...' : 'Send Reset Link' }}</span>
    </button>

    <div class="auth-footer">
      <button type="button" class="auth-switch-link" @click="onBackToLogin">
        ← Back to Log In
      </button>
    </div>
  </form>
</template>

<style scoped>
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
