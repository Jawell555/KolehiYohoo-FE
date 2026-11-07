<script setup>
import { ref } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useAuth } from '../composables/useAuth'
import ProfileModal from './ProfileModal.vue'
import NavLinks from './navbar/NavLinks.vue'
import NavUserDropdown from './navbar/NavUserDropdown.vue'
import NavLogoutModal from './navbar/NavLogoutModal.vue'

const router = useRouter()
const route = useRoute()
const { currentUser, isPendingInstitution, logout, openAuthModal } = useAuth()

const isLogoutConfirmOpen = ref(false)
const isProfileModalOpen = ref(false)

function handleBrandClick() {
  if (currentUser.value?.role === 'admin') {
    router.push('/admin/dashboard')
  } else if (isPendingInstitution.value) {
    router.push('/application-status')
  } else if (currentUser.value?.role === 'institution' || currentUser.value?.role_id === 2) {
    router.push('/institution/home')
  } else {
    router.push('/')
  }
}

function confirmLogout() {
  isLogoutConfirmOpen.value = false
  logout()
  router.push('/')
  if (typeof window !== 'undefined') {
    if (window.location.hash) {
      window.history.replaceState(null, '', '/')
    }
    window.scrollTo(0, 0)
  }
}
</script>

<template>
  <header class="navbar">
    <!-- Left Navigation: Brand + Links aligned with content margin -->
    <div class="nav-left">
      <div
        class="nav-brand"
        role="button"
        tabindex="0"
        @click="handleBrandClick"
        @keydown.enter="handleBrandClick"
        @keydown.space.prevent="handleBrandClick"
      >
        KolehiYohoo!
      </div>

      <NavLinks />
    </div>

    <!-- Right Controls: Profile Dropdown or Log In / Sign Up -->
    <div class="nav-right">
      <!-- Authenticated User Dropdown Menu -->
      <NavUserDropdown
        v-if="currentUser"
        @open-profile="isProfileModalOpen = true"
        @request-logout="isLogoutConfirmOpen = true"
      />

      <!-- Visitor / Guest Controls -->
      <template v-else-if="!route?.path?.startsWith('/admin')">
        <button type="button" class="nav-login-btn" @click="openAuthModal('login')">
          Log In
        </button>
        <button type="button" class="nav-signup-btn" @click="openAuthModal('signup')">
          Sign Up
        </button>
      </template>
    </div>
  </header>

  <!-- Profile Modal -->
  <ProfileModal
    :is-open="isProfileModalOpen"
    @close="isProfileModalOpen = false"
  />

  <!-- Logout Modal -->
  <NavLogoutModal
    :is-open="isLogoutConfirmOpen"
    @close="isLogoutConfirmOpen = false"
    @confirm="confirmLogout"
  />
</template>

<style scoped>

.nav-brand {
  cursor: pointer;
  user-select: none;
  transition: opacity 0.2s;
}

.nav-brand:hover {
  opacity: 0.9;
}

.nav-login-btn {
  background: none;
  border: none;
  color: var(--blue);
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  font-family: inherit;
  padding: 8px 14px;
  border-radius: 8px;
  transition: all 0.2s ease;
}

.nav-login-btn:hover {
  background: #eef6ff;
  color: var(--blue-dark);
}

.nav-signup-btn {
  background: var(--blue);
  color: #ffffff;
  border: none;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  font-family: inherit;
  padding: 9px 18px;
  border-radius: 10px;
  box-shadow: 0 2px 8px rgba(37, 99, 166, 0.25);
  transition: all 0.2s ease;
}

.nav-signup-btn:hover {
  background: var(--blue-dark);
  box-shadow: 0 4px 12px rgba(18, 52, 91, 0.3);
  transform: translateY(-1px);
}
@media (max-width: 600px) {
  .nav-brand { font-size: 20px; }
  .nav-right { gap: 6px; }
  .nav-login-btn, .nav-signup-btn { font-size: 12px; padding: 8px 10px; }
}
</style>
