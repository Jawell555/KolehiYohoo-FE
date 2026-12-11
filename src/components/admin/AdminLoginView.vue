<script setup>
import { reactive, ref } from 'vue'
import { useAuth } from '../../composables/useAuth'
import { useNavigation } from '../../composables/useNavigation'
import { useToast } from '../../composables/useToast'
import { validateEmailField, validatePasswordField } from '../../utils/validators'

const emit = defineEmits(['login-success'])

const { loginAdmin, isSubmitting, authError } = useAuth()
const { showSection } = useNavigation()
const { showToast } = useToast()

const loginEmail = ref('')
const loginPassword = ref('')
const loginErrorMsg = ref('')
const showAdminPassword = ref(false)

const errors = reactive({
  email: '',
  password: '',
})

const touched = reactive({
  email: false,
  password: false,
})

function validateField(field) {
  if (field === 'email') {
    errors.email = validateEmailField(loginEmail.value, 'administrator email')
  } else if (field === 'password') {
    errors.password = validatePasswordField(loginPassword.value)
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

async function handleAdminLogin() {
  loginErrorMsg.value = ''
  if (!validateAll()) return

  const ok = await loginAdmin(loginEmail.value, loginPassword.value)
  if (ok) {
    loginPassword.value = ''
    errors.email = ''
    errors.password = ''
    touched.email = false
    touched.password = false
    showToast('Signed in to Admin Portal', 'Welcome Administrator')
    emit('login-success')
  } else {
    loginErrorMsg.value = authError.value || 'Invalid credentials or non-admin account.'
  }
}
</script>

<template>
  <div class="admin-login-wrapper">
    <div class="admin-login-card">
      <h1 class="admin-login-title">Admin Portal</h1>

      <div v-if="loginErrorMsg" class="admin-error-banner" role="alert">
        <span>{{ loginErrorMsg }}</span>
      </div>

      <form class="admin-login-form" novalidate @submit.prevent="handleAdminLogin">
        <div class="admin-form-group">
          <label for="adminEmail">Administrator Email</label>
          <input
            id="adminEmail"
            v-model="loginEmail"
            type="email"
            placeholder="admin@example.com"
            maxlength="254"
            autocomplete="email"
            :class="{ 'has-error': errors.email }"
            @blur="onBlur('email')"
            @input="onInput('email')"
          />
          <span v-if="errors.email" class="field-error-msg" role="alert">{{ errors.email }}</span>
        </div>

        <div class="admin-form-group">
          <label for="adminPassword">Password</label>
          <div class="password-input-wrapper" :class="{ 'has-error': errors.password }">
            <input
              id="adminPassword"
              v-model="loginPassword"
              :type="showAdminPassword ? 'text' : 'password'"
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
              :aria-label="showAdminPassword ? 'Hide password' : 'Show password'"
              @click="showAdminPassword = !showAdminPassword"
            >
              <svg v-if="!showAdminPassword" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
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

        <button type="submit" class="admin-submit-btn" :disabled="isSubmitting">
          <span v-if="isSubmitting" class="btn-spinner"></span>
          <span>{{ isSubmitting ? 'Verifying access...' : 'Sign In as Administrator' }}</span>
        </button>
      </form>

      <div class="admin-login-footer">
        <a href="#" class="return-link" @click.prevent="showSection('homeSection')">
          ← Return to Student Website
        </a>
      </div>
    </div>
  </div>
</template>

<style scoped>
.admin-login-wrapper {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 60vh;
}

.admin-login-card {
  width: 100%;
  max-width: 440px;
  background: var(--surface-elevated);
  border: 1px solid var(--border);
  border-radius: 20px;
  padding: 36px 32px;
  box-shadow: 0 16px 36px -8px rgba(18, 52, 91, 0.12);
  text-align: center;
}

.admin-login-title {
  font-size: 24px;
  font-weight: 800;
  color: var(--text);
  margin-bottom: 20px;
}

.admin-error-banner {
  background: #fef2f2;
  border: 1px solid #fee2e2;
  color: #dc2626;
  font-size: 13px;
  font-weight: 500;
  padding: 10px 14px;
  border-radius: 8px;
  margin-bottom: 20px;
  text-align: left;
}

.admin-login-form {
  display: flex;
  flex-direction: column;
  gap: 16px;
  text-align: left;
}

.admin-form-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.admin-form-group label {
  font-size: 13px;
  font-weight: 600;
  color: var(--text);
}

.admin-form-group input {
  padding: 11px 14px;
  background: var(--input-bg);
  color: var(--text);
  border: 1px solid var(--border);
  border-radius: 10px;
  font-size: 14px;
  outline: none;
  transition: all 0.2s ease;
  font-family: inherit;
}

.admin-form-group input:focus {
  border-color: var(--blue);
  box-shadow: 0 0 0 3px rgba(37, 99, 166, 0.15);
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

.admin-submit-btn {
  background: var(--blue);
  color: #ffffff;
  border: none;
  font-size: 14px;
  font-weight: 700;
  padding: 12px;
  border-radius: 10px;
  cursor: pointer;
  margin-top: 8px;
  transition: all 0.2s ease;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

.admin-submit-btn:hover {
  background: var(--blue-dark);
  transform: translateY(-1px);
}

.admin-submit-btn:disabled {
  opacity: 0.75;
  cursor: not-allowed;
  transform: none;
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

@keyframes btnSpin {
  to {
    transform: rotate(360deg);
  }
}

.admin-login-footer {
  margin-top: 24px;
}

.return-link {
  color: var(--muted);
  font-size: 13px;
  text-decoration: none;
  font-weight: 500;
  transition: color 0.2s;
}

.return-link:hover {
  color: var(--blue);
}

[data-theme='dark'] .admin-error-banner {
  background: rgba(239, 68, 68, 0.15);
  border-color: rgba(239, 68, 68, 0.35);
  color: #fca5a5;
}

[data-theme='dark'] .password-toggle-btn:hover {
  background: var(--surface-hover);
  color: var(--blue-light);
}
</style>
