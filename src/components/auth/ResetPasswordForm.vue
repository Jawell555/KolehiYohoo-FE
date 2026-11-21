<script setup>
import { reactive, ref } from 'vue'
import { useAuth } from '../../composables/useAuth'
import { useNavigation } from '../../composables/useNavigation'
import { validatePasswordField, validateConfirmPasswordField } from '../../utils/validators'

const {
  isSubmitting,
  resetPasswordToken,
  resetPasswordEmail,
  submitResetPassword,
  closeAuthModal,
  isPendingInstitution,
} = useAuth()
const { showSection } = useNavigation()

const form = reactive({
  password: '',
  confirmPassword: '',
})

const errors = reactive({
  password: '',
  confirmPassword: '',
})

const touched = reactive({
  password: false,
  confirmPassword: false,
})

const showPassword = ref(false)
const showConfirmPassword = ref(false)

function validateField(field) {
  if (field === 'password') {
    errors.password = validatePasswordField(form.password, { isNew: true, minLength: 8 })
    if (touched.confirmPassword && form.confirmPassword) {
      errors.confirmPassword = validateConfirmPasswordField(form.confirmPassword, form.password)
    }
  } else if (field === 'confirmPassword') {
    errors.confirmPassword = validateConfirmPasswordField(form.confirmPassword, form.password)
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
  touched.password = true
  touched.confirmPassword = true
  validateField('password')
  validateField('confirmPassword')
  return !errors.password && !errors.confirmPassword
}

async function onSubmit() {
  if (!validateAll()) return

  const user = await submitResetPassword({
    token: resetPasswordToken.value,
    email: resetPasswordEmail.value,
    password: form.password,
    confirmPassword: form.confirmPassword,
  })

  if (user) {
    closeAuthModal()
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
  <form id="resetPasswordForm" novalidate @submit.prevent="onSubmit">
    <div class="form-group">
      <label>Email</label>
      <input :value="resetPasswordEmail" type="email" disabled />
    </div>

    <div class="form-group">
      <label for="newPassword">New Password</label>
      <div class="password-input-wrapper" :class="{ 'has-error': errors.password }">
        <input
          id="newPassword"
          v-model="form.password"
          :type="showPassword ? 'text' : 'password'"
          placeholder="At least 8 characters"
          minlength="8"
          maxlength="64"
          autocomplete="new-password"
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

    <div class="form-group">
      <label for="confirmNewPassword">Confirm New Password</label>
      <div class="password-input-wrapper" :class="{ 'has-error': errors.confirmPassword }">
        <input
          id="confirmNewPassword"
          v-model="form.confirmPassword"
          :type="showConfirmPassword ? 'text' : 'password'"
          placeholder="Re-type password"
          minlength="8"
          maxlength="64"
          autocomplete="new-password"
          :class="{ 'has-error': errors.confirmPassword }"
          @blur="onBlur('confirmPassword')"
          @input="onInput('confirmPassword')"
        />
        <button
          type="button"
          class="password-toggle-btn"
          tabindex="-1"
          :aria-label="showConfirmPassword ? 'Hide password' : 'Show password'"
          @click="showConfirmPassword = !showConfirmPassword"
        >
          <svg v-if="!showConfirmPassword" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
          <svg v-else width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
            <line x1="1" y1="1" x2="23" y2="23" />
          </svg>
        </button>
      </div>
      <span v-if="errors.confirmPassword" class="field-error-msg" role="alert">{{ errors.confirmPassword }}</span>
    </div>

    <button type="submit" class="primary-btn auth-submit-btn" :disabled="isSubmitting">
      <span v-if="isSubmitting" class="btn-spinner"></span>
      <span>{{ isSubmitting ? 'Updating...' : 'Update Password & Log In' }}</span>
    </button>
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
