<script setup>
import { computed } from 'vue'
import { useAuth } from '../composables/useAuth'
import AuthRoleSelect from './auth/AuthRoleSelect.vue'
import AuthHeader from './auth/AuthHeader.vue'
import AuthGoogleButton from './auth/AuthGoogleButton.vue'
import StudentLoginForm from './auth/StudentLoginForm.vue'
import StudentSignupForm from './auth/StudentSignupForm.vue'
import InstitutionLoginForm from './auth/InstitutionLoginForm.vue'
import InstitutionSignupForm from './auth/InstitutionSignupForm.vue'
import AuthOtpForm from './auth/AuthOtpForm.vue'
import ForgotPasswordForm from './auth/ForgotPasswordForm.vue'
import ResetPasswordForm from './auth/ResetPasswordForm.vue'

const {
  isRoleChosen,
  currentRole,
  currentAuthMode,
  setAuthMode,
  clearAuthMessages,
} = useAuth()

const showTabs = computed(() => {
  return currentAuthMode.value === 'login' || currentAuthMode.value === 'signup'
})

const showGoogleAuth = computed(() => {
  return showTabs.value && !(currentRole.value === 'institution' && currentAuthMode.value === 'signup')
})

function handleModeChange(mode) {
  setAuthMode(mode)
  clearAuthMessages()
}
</script>

<template>
  <div class="login-card">
    <!-- Choose Account Type -->
    <AuthRoleSelect v-if="!isRoleChosen" />

    <!-- Auth Form View -->
    <div v-else id="authFormView">
      <AuthHeader />

      <!-- Auth Mode Tabs (Log In vs Sign Up) -->
      <div v-if="showTabs" class="auth-tabs">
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

      <!-- Google Sign In Option -->
      <AuthGoogleButton v-if="showGoogleAuth" />

      <!-- Dedicated Authentication Forms -->
      <StudentLoginForm v-if="currentRole === 'student' && currentAuthMode === 'login'" />
      <StudentSignupForm v-else-if="currentRole === 'student' && currentAuthMode === 'signup'" />
      <InstitutionLoginForm v-else-if="currentRole === 'institution' && currentAuthMode === 'login'" />
      <InstitutionSignupForm v-else-if="currentRole === 'institution' && currentAuthMode === 'signup'" />
      <AuthOtpForm v-else-if="currentAuthMode === 'otp'" />
      <ForgotPasswordForm v-else-if="currentAuthMode === 'forgot-password'" />
      <ResetPasswordForm v-else-if="currentAuthMode === 'reset-password'" />
    </div>
  </div>
</template>
