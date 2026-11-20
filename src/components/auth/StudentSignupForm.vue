<script setup>
import { reactive, ref } from 'vue'
import { useAuth } from '../../composables/useAuth'

const { isSubmitting, signupStudent, setAuthMode, clearAuthMessages } = useAuth()

const form = reactive({
  firstName: '',
  lastName: '',
  email: '',
  password: '',
  confirmPassword: '',
})

const showPassword = ref(false)
const showConfirmPassword = ref(false)

function onSwitchToLogin() {
  clearAuthMessages()
  setAuthMode('login')
}

async function onSubmit() {
  const success = await signupStudent({
    firstName: form.firstName,
    lastName: form.lastName,
    email: form.email,
    password: form.password,
    confirmPassword: form.confirmPassword,
  })
  if (success) {
    form.firstName = ''
    form.lastName = ''
    form.email = ''
    form.password = ''
    form.confirmPassword = ''
  }
}
</script>

<template>
  <form id="studentSignupForm" @submit.prevent="onSubmit">
    <div class="form-row">
      <div class="form-group">
        <label for="studentFirstName">First Name</label>
        <input
          id="studentFirstName"
          v-model="form.firstName"
          type="text"
          placeholder="Rene"
          maxlength="50"
          required
          autocomplete="given-name"
        />
      </div>
      <div class="form-group">
        <label for="studentLastName">Last Name</label>
        <input
          id="studentLastName"
          v-model="form.lastName"
          type="text"
          placeholder="Baterbonia"
          maxlength="50"
          required
          autocomplete="family-name"
        />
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
        required
        autocomplete="email"
      />
    </div>

    <div class="form-group">
      <label for="studentSignupPassword">Password</label>
      <div class="password-input-wrapper">
        <input
          id="studentSignupPassword"
          v-model="form.password"
          :type="showPassword ? 'text' : 'password'"
          placeholder="At least 8 characters"
          minlength="8"
          maxlength="64"
          required
          autocomplete="new-password"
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
    </div>

    <div class="form-group">
      <label for="studentConfirmPassword">Confirm Password</label>
      <div class="password-input-wrapper">
        <input
          id="studentConfirmPassword"
          v-model="form.confirmPassword"
          :type="showConfirmPassword ? 'text' : 'password'"
          placeholder="Re-enter your password"
          minlength="8"
          maxlength="64"
          required
          autocomplete="new-password"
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
    </div>

    <button type="submit" class="primary-btn auth-submit-btn" :disabled="isSubmitting">
      <span v-if="isSubmitting" class="btn-spinner"></span>
      <span>{{ isSubmitting ? 'Creating account...' : 'Create Account' }}</span>
    </button>

    <div class="auth-footer">
      <span>Already have an account?</span>
      <button type="button" class="auth-switch-link" @click="onSwitchToLogin">
        Log In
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
