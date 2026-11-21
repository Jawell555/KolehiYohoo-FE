<script setup>
import { reactive, ref } from 'vue'
import { useAuth } from '../../composables/useAuth'
import { useNavigation } from '../../composables/useNavigation'
import { validateEmailField, validatePasswordField } from '../../utils/validators'

const { isSubmitting, loginInstitution, closeAuthModal, isPendingInstitution, setAuthMode, clearAuthMessages } = useAuth()
const { showSection } = useNavigation()

const form = reactive({
  email: '',
  password: '',
})

const errors = reactive({
  email: '',
  password: '',
})

const touched = reactive({
  email: false,
  password: false,
})

const showPassword = ref(false)

function validateField(field) {
  if (field === 'email') {
    errors.email = validateEmailField(form.email, 'institutional email address')
  } else if (field === 'password') {
    errors.password = validatePasswordField(form.password)
  }
}

function onBlur(field) {
  touched[field] = true
  validateField(field)
}

function onInput(field) {
  if (touched[field]) {
    validateField(field)
  }
}

function validateAll() {
  touched.email = true
  touched.password = true
  validateField('email')
  validateField('password')
  return !errors.email && !errors.password
}

function onForgotPassword() {
  clearAuthMessages()
  setAuthMode('forgot-password')
}

function onSwitchToRequest() {
  clearAuthMessages()
  setAuthMode('signup')
}

async function onSubmit() {
  if (!validateAll()) return

  const success = await loginInstitution(form.email, form.password)
  if (success) {
    form.email = ''
    form.password = ''
    errors.email = ''
    errors.password = ''
    touched.email = false
    touched.password = false
    closeAuthModal()
    if (isPendingInstitution.value) {
      showSection('applicationStatusSection')
    } else {
      showSection('universityDashboardSection')
    }
  }
}
</script>

<template>
  <form id="institutionLoginForm" novalidate @submit.prevent="onSubmit">
    <div class="form-group">
      <label for="instLoginEmail">Institutional Email Address</label>
      <input
        id="instLoginEmail"
        v-model="form.email"
        type="email"
        placeholder="admissions@school.edu.ph"
        maxlength="254"
        autocomplete="email"
        :class="{ 'has-error': errors.email }"
        @blur="onBlur('email')"
        @input="onInput('email')"
      />
      <span v-if="errors.email" class="field-error-msg" role="alert">{{ errors.email }}</span>
    </div>

    <div class="form-group">
      <div class="form-label-row">
        <label for="instLoginPassword">Password</label>
        <a href="#" class="forgot-link" @click.prevent="onForgotPassword">Forgot Password?</a>
      </div>
      <div class="password-input-wrapper" :class="{ 'has-error': errors.password }">
        <input
          id="instLoginPassword"
          v-model="form.password"
          :type="showPassword ? 'text' : 'password'"
          placeholder="••••••••"
          maxlength="64"
          autocomplete="current-password"
          :class="{ 'has-error': errors.password }"
          @blur="onBlur('password')"
          @input="onInput('password')"
        />
        <button
          type="button"
          class="password-toggle-btn"
          tabindex="-1"
          :aria-label="showPassword ? 'Hide password' : 'Show password'"
          @click="showPassword = !showPassword"
        >
          <svg v-if="!showPassword" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
          <svg v-else width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
            <line x1="1" y1="1" x2="23" y2="23" />
          </svg>
        </button>
      </div>
      <span v-if="errors.password" class="field-error-msg" role="alert">{{ errors.password }}</span>
    </div>

    <button type="submit" class="primary-btn auth-submit-btn" :disabled="isSubmitting">
      <span v-if="isSubmitting" class="btn-spinner"></span>
      <span>{{ isSubmitting ? 'Signing in...' : 'Log In' }}</span>
    </button>

    <div class="auth-footer">
      <span>Need an institution account?</span>
      <button type="button" class="auth-switch-link" @click="onSwitchToRequest">
        Request access
      </button>
    </div>
  </form>
</template>

<style scoped>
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
  background: var(--surface-hover);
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
