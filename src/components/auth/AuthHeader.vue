<script setup>
import { useAuth } from '../../composables/useAuth'

const {
  currentRole,
  currentAuthMode,
  authError,
  roleMismatchTarget,
  authSuccess,
  showAccountSelect,
  clearAuthMessages,
  selectRole,
} = useAuth()

function handleBackToRoles() {
  showAccountSelect()
  clearAuthMessages()
}

function handleQuickRoleSwitch(targetRole) {
  selectRole(targetRole)
}
</script>

<template>
  <div>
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

.auth-success-text {
  line-height: 1.4;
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
</style>
