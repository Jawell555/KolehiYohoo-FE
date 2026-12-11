<script setup>
import { reactive, ref } from 'vue'
import { useAuth } from '../../composables/useAuth'
import {
  validateNameField,
  validateEmailField,
  validatePasswordField,
  validateConfirmPasswordField,
} from '../../utils/validators'
import LegalModal from '../LegalModal.vue'

const { isSubmitting, signupStudent, setAuthMode, clearAuthMessages } = useAuth()

const form = reactive({
  firstName: '',
  lastName: '',
  email: '',
  password: '',
  confirmPassword: '',
})

const errors = reactive({
  firstName: '',
  lastName: '',
  email: '',
  password: '',
  confirmPassword: '',
})

const touched = reactive({
  firstName: false,
  lastName: false,
  email: false,
  password: false,
  confirmPassword: false,
})

const agreeTerms = ref(false)
const termsError = ref('')
const isLegalModalOpen = ref(false)
const legalModalTab = ref('terms')

const showPassword = ref(false)
const showConfirmPassword = ref(false)

function validateField(field) {
  if (field === 'firstName') {
    errors.firstName = validateNameField(form.firstName, 'First name')
  } else if (field === 'lastName') {
    errors.lastName = validateNameField(form.lastName, 'Last name')
  } else if (field === 'email') {
    errors.email = validateEmailField(form.email, 'email address')
  } else if (field === 'password') {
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
  touched.firstName = true
  touched.lastName = true
  touched.email = true
  touched.password = true
  touched.confirmPassword = true

  validateField('firstName')
  validateField('lastName')
  validateField('email')
  validateField('password')
  validateField('confirmPassword')

  return (
    !errors.firstName &&
    !errors.lastName &&
    !errors.email &&
    !errors.password &&
    !errors.confirmPassword
  )
}

function openLegal(tab) {
  legalModalTab.value = tab
  isLegalModalOpen.value = true
}

function onLegalAgree() {
  agreeTerms.value = true
  termsError.value = ''
}

function onSwitchToLogin() {
  clearAuthMessages()
  setAuthMode('login')
}

async function onSubmit() {
  const isValid = validateAll()
  if (!agreeTerms.value) {
    termsError.value = 'Please agree to the Terms & Conditions and Privacy Policy.'
  }
  if (!isValid || !agreeTerms.value) {
    return
  }

  const success = await signupStudent({
    firstName: form.firstName,
    lastName: form.lastName,
    email: form.email,
    password: form.password,
    confirmPassword: form.confirmPassword,
    terms: agreeTerms.value,
  })
  if (success) {
    form.firstName = ''
    form.lastName = ''
    form.email = ''
    form.password = ''
    form.confirmPassword = ''
    errors.firstName = ''
    errors.lastName = ''
    errors.email = ''
    errors.password = ''
    errors.confirmPassword = ''
    touched.firstName = false
    touched.lastName = false
    touched.email = false
    touched.password = false
    touched.confirmPassword = false
    agreeTerms.value = false
    termsError.value = ''
  }
}
</script>

<template>
  <form id="studentSignupForm" novalidate @submit.prevent="onSubmit">
    <div class="form-row">
      <div class="form-group">
        <label for="studentFirstName">First Name</label>
        <input
          id="studentFirstName"
          v-model="form.firstName"
          type="text"
          placeholder="Karlo"
          maxlength="50"
          autocomplete="given-name"
          :class="{ 'has-error': errors.firstName }"
          @blur="onBlur('firstName')"
          @input="onInput('firstName')"
        />
        <span v-if="errors.firstName" class="field-error-msg" role="alert">{{
          errors.firstName
        }}</span>
      </div>
      <div class="form-group">
        <label for="studentLastName">Last Name</label>
        <input
          id="studentLastName"
          v-model="form.lastName"
          type="text"
          placeholder="Alatiit"
          maxlength="50"
          autocomplete="family-name"
          :class="{ 'has-error': errors.lastName }"
          @blur="onBlur('lastName')"
          @input="onInput('lastName')"
        />
        <span v-if="errors.lastName" class="field-error-msg" role="alert">{{
          errors.lastName
        }}</span>
      </div>
    </div>

    <div class="form-group">
      <label for="studentSignupEmail">Email Address</label>
      <input
        id="studentSignupEmail"
        v-model="form.email"
        type="email"
        placeholder="name@example.com"
        maxlength="254"
        autocomplete="email"
        :class="{ 'has-error': errors.email }"
        @blur="onBlur('email')"
        @input="onInput('email')"
      />
      <span v-if="errors.email" class="field-error-msg" role="alert">{{ errors.email }}</span>
    </div>

    <div class="form-group">
      <label for="studentSignupPassword">Password</label>
      <div class="password-input-wrapper" :class="{ 'has-error': errors.password }">
        <input
          id="studentSignupPassword"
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
          <svg
            v-if="!showPassword"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
          <svg
            v-else
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path
              d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"
            />
            <line x1="1" y1="1" x2="23" y2="23" />
          </svg>
        </button>
      </div>
      <span v-if="errors.password" class="field-error-msg" role="alert">{{ errors.password }}</span>
    </div>

    <div class="form-group">
      <label for="studentConfirmPassword">Confirm Password</label>
      <div class="password-input-wrapper" :class="{ 'has-error': errors.confirmPassword }">
        <input
          id="studentConfirmPassword"
          v-model="form.confirmPassword"
          :type="showConfirmPassword ? 'text' : 'password'"
          placeholder="Re-enter your password"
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
          <svg
            v-if="!showConfirmPassword"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
          <svg
            v-else
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path
              d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"
            />
            <line x1="1" y1="1" x2="23" y2="23" />
          </svg>
        </button>
      </div>
      <span v-if="errors.confirmPassword" class="field-error-msg" role="alert">{{
        errors.confirmPassword
      }}</span>
    </div>

    <div class="form-group terms-checkbox-group">
      <label class="terms-checkbox-label">
        <input
          id="studentAgreeTerms"
          v-model="agreeTerms"
          type="checkbox"
          class="terms-checkbox"
          required
          @change="termsError = ''"
        />
        <span class="terms-text">
          I agree to the
          <button type="button" class="legal-link-btn" @click.stop="openLegal('terms')">
            Terms &amp; Conditions
          </button>
          and
          <button type="button" class="legal-link-btn" @click.stop="openLegal('privacy')">
            Privacy Policy
          </button>
        </span>
      </label>
      <span v-if="termsError" class="terms-error-msg">{{ termsError }}</span>
    </div>

    <button type="submit" class="primary-btn auth-submit-btn" :disabled="isSubmitting">
      <span v-if="isSubmitting" class="btn-spinner"></span>
      <span>{{ isSubmitting ? 'Creating account...' : 'Create Account' }}</span>
    </button>

    <div class="auth-footer">
      <span>Already have an account?</span>
      <button type="button" class="auth-switch-link" @click="onSwitchToLogin">Log In</button>
    </div>

    <!-- Legal Modal for Terms & Privacy Policy -->
    <LegalModal
      :is-open="isLegalModalOpen"
      :initial-tab="legalModalTab"
      @close="isLegalModalOpen = false"
      @agree="onLegalAgree"
    />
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

.terms-checkbox-group {
  margin-top: 14px;
  margin-bottom: 12px;
}

.terms-checkbox-label {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  font-size: 13px;
  color: var(--text, #1d2b3a);
  line-height: 1.45;
  cursor: pointer;
  user-select: none;
}

.terms-checkbox {
  margin-top: 2px;
  width: 17px;
  height: 17px;
  accent-color: var(--blue, #2563a6);
  cursor: pointer;
  flex-shrink: 0;
}

.terms-text {
  font-weight: 400;
}

.legal-link-btn {
  background: none;
  border: none;
  padding: 0;
  margin: 0;
  color: var(--blue, #2563a6);
  font: inherit;
  font-weight: 600;
  text-decoration: underline;
  cursor: pointer;
  transition: color 0.15s ease;
}

.legal-link-btn:hover {
  color: #12344e;
}

.terms-error-msg {
  display: block;
  font-size: 12px;
  color: #dc2626;
  margin-top: 6px;
  font-weight: 500;
}

@keyframes btnSpin {
  to {
    transform: rotate(360deg);
  }
}
</style>
