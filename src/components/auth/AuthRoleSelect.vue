<script setup>
import { useAuth } from '../../composables/useAuth'

const { selectRole, clearAuthMessages } = useAuth()

function handleRoleSelect(role) {
  selectRole(role)
  clearAuthMessages()
}
</script>

<template>
  <div id="roleSelectView">
    <h2>Welcome</h2>
    <p class="subtitle">Choose your account type to continue</p>
    <div class="account-options">
      <button type="button" class="account-btn" @click="handleRoleSelect('student')">
        <div class="account-btn-icon">🎓</div>
        <div class="account-btn-text">
          <span>Student</span>
          <small>Find schools and explore courses</small>
        </div>
      </button>
      <button type="button" class="account-btn" @click="handleRoleSelect('institution')">
        <div class="account-btn-icon">🏛️</div>
        <div class="account-btn-text">
          <span>School / Institution</span>
          <small>Manage offerings and institution profile</small>
        </div>
      </button>
    </div>
  </div>
</template>
