<script setup>
import { computed, watch, onMounted, onUnmounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useAuth } from '../../composables/useAuth'
import { useAdmin } from '../../composables/useAdmin'
import { useTheme } from '../../composables/useTheme'
import { useNavigation } from '../../composables/useNavigation'
import { useScrollLock } from '../../composables/useDialogFocus'
import emptyAvatar from '../../assets/empty.png'

const props = defineProps({
  isOpen: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['close', 'open-profile', 'request-logout'])

const router = useRouter()
const route = useRoute()
const { currentUser, isPendingInstitution, openAuthModal } = useAuth()
const { stats, pendingUniversities } = useAdmin()
const { theme: currentTheme, setTheme } = useTheme()
const { showSection } = useNavigation()

useScrollLock(computed(() => props.isOpen))

function close() {
  emit('close')
}

function handleLinkClick(path) {
  close()
  router.push(path)
}

function handleSettingsClick() {
  close()
  showSection('settingsSection')
}

function handleProfileClick() {
  close()
  emit('open-profile')
}

function handleLogoutClick() {
  close()
  emit('request-logout')
}

function handleAuthClick(mode) {
  close()
  openAuthModal(mode)
}

function handleKeydown(e) {
  if (e.key === 'Escape' && props.isOpen) {
    close()
  }
}

// Close on route change
watch(
  () => route.path,
  () => {
    if (props.isOpen) {
      close()
    }
  },
)

onMounted(() => {
  window.addEventListener('keydown', handleKeydown)
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeydown)
})
</script>

<template>
  <Teleport to="body">
    <div
      v-if="isOpen"
      class="mobile-drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Navigation Menu"
      @click.self="close"
    >
      <aside class="mobile-drawer-panel">
        <!-- Drawer Header -->
        <div class="drawer-header">
          <div class="drawer-brand" @click="handleLinkClick('/')">
            <svg
              class="drawer-brand-icon"
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
              <path d="M6 12v5c3 3 9 3 12 0v-5" />
            </svg>
            <span class="drawer-brand-text">KolehiYohoo!</span>
          </div>
          <button
            type="button"
            class="drawer-close-btn"
            aria-label="Close navigation"
            @click="close"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <!-- Authenticated User Card -->
        <div v-if="currentUser" class="drawer-user-card">
          <div class="drawer-user-avatar">
            <img :src="emptyAvatar" alt="Avatar" class="avatar-img" />
          </div>
          <div class="drawer-user-info">
            <span class="drawer-user-name">{{ currentUser.name || 'Account' }}</span>
            <span class="drawer-user-email">{{ currentUser.email }}</span>
            <span class="drawer-role-badge">
              {{
                currentUser.role === 'admin'
                  ? 'Administrator'
                  : currentUser.role === 'institution' || currentUser.role_id === 2
                    ? 'Institution'
                    : isPendingInstitution
                      ? 'Pending Review'
                      : 'Student'
              }}
            </span>
          </div>
        </div>

        <!-- Scrollable Navigation Body -->
        <div class="drawer-body">
          <div class="drawer-section">
            <p class="drawer-section-title">Navigation</p>
            <nav class="drawer-nav-list">
              <!-- Pending Institution Nav -->
              <template v-if="isPendingInstitution">
                <button
                  type="button"
                  class="drawer-nav-link"
                  :class="{ active: route.path === '/application-status' }"
                  @click="handleLinkClick('/application-status')"
                >
                  <svg
                    class="nav-item-icon"
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
                    <rect x="8" y="2" width="8" height="4" rx="1" ry="1" />
                    <path d="M9 14l2 2 4-4" />
                  </svg>
                  <span>Application Status</span>
                </button>
              </template>

              <!-- Admin Navigation -->
              <template v-else-if="currentUser?.role === 'admin'">
                <button
                  type="button"
                  class="drawer-nav-link"
                  :class="{ active: route.path === '/admin/dashboard' }"
                  @click="handleLinkClick('/admin/dashboard')"
                >
                  <svg
                    class="nav-item-icon"
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <rect x="3" y="3" width="7" height="9" />
                    <rect x="14" y="3" width="7" height="5" />
                    <rect x="14" y="12" width="7" height="9" />
                    <rect x="3" y="16" width="7" height="5" />
                  </svg>
                  <span>Dashboard</span>
                </button>

                <div class="drawer-group-label">Requests</div>
                <button
                  type="button"
                  class="drawer-nav-link"
                  :class="{ active: route.path === '/admin/requests' }"
                  @click="handleLinkClick('/admin/requests')"
                >
                  <svg
                    class="nav-item-icon"
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                    <circle cx="9" cy="7" r="4" />
                    <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                  </svg>
                  <span>Account Requests</span>
                  <span v-if="stats.pending_requests > 0" class="drawer-badge-alert">
                    {{ stats.pending_requests }}
                  </span>
                </button>
                <button
                  type="button"
                  class="drawer-nav-link"
                  :class="{ active: route.path === '/admin/university-requests' }"
                  @click="handleLinkClick('/admin/university-requests')"
                >
                  <svg
                    class="nav-item-icon"
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <polyline points="14 2 14 8 20 8" />
                    <line x1="16" y1="13" x2="8" y2="13" />
                    <line x1="16" y1="17" x2="8" y2="17" />
                    <polyline points="10 9 9 9 8 9" />
                  </svg>
                  <span>University Requests</span>
                  <span v-if="pendingUniversities.length > 0" class="drawer-badge-alert">
                    {{ pendingUniversities.length }}
                  </span>
                </button>

                <div class="drawer-group-label">Management</div>
                <button
                  type="button"
                  class="drawer-nav-link"
                  :class="{ active: route.path === '/admin/schools' }"
                  @click="handleLinkClick('/admin/schools')"
                >
                  <svg
                    class="nav-item-icon"
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <line x1="3" y1="21" x2="21" y2="21" />
                    <line x1="3" y1="10" x2="21" y2="10" />
                    <polyline points="5 10 5 21" />
                    <polyline points="19 10 19 21" />
                    <polyline points="9 10 9 21" />
                    <polyline points="15 10 15 21" />
                    <polygon points="12 2 2 7 22 7 12 2" />
                  </svg>
                  <span>Universities</span>
                </button>
                <button
                  type="button"
                  class="drawer-nav-link"
                  :class="{ active: route.path === '/admin/institutions' }"
                  @click="handleLinkClick('/admin/institutions')"
                >
                  <svg
                    class="nav-item-icon"
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <rect x="2" y="7" width="20" height="14" rx="2" ry="2" />
                    <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
                  </svg>
                  <span>Institutions</span>
                </button>
                <button
                  type="button"
                  class="drawer-nav-link"
                  :class="{ active: route.path === '/admin/students' }"
                  @click="handleLinkClick('/admin/students')"
                >
                  <svg
                    class="nav-item-icon"
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                    <circle cx="12" cy="7" r="4" />
                  </svg>
                  <span>Students</span>
                </button>

                <div class="drawer-group-label">System Settings</div>
                <button
                  type="button"
                  class="drawer-nav-link"
                  :class="{ active: route.path === '/admin/courses' }"
                  @click="handleLinkClick('/admin/courses')"
                >
                  <svg
                    class="nav-item-icon"
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                    <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
                  </svg>
                  <span>Programs</span>
                </button>
                <button
                  type="button"
                  class="drawer-nav-link"
                  :class="{ active: route.path === '/admin/requirement-types' }"
                  @click="handleLinkClick('/admin/requirement-types')"
                >
                  <svg
                    class="nav-item-icon"
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M9 11l3 3L22 4" />
                    <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
                  </svg>
                  <span>Requirement Types</span>
                </button>
              </template>

              <!-- Institution Navigation -->
              <template v-else-if="currentUser?.role === 'institution' || currentUser?.role_id === 2">
                <button
                  type="button"
                  class="drawer-nav-link"
                  :class="{ active: route.path === '/institution/home' }"
                  @click="handleLinkClick('/institution/home')"
                >
                  <svg
                    class="nav-item-icon"
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                    <polyline points="9 22 9 12 15 12 15 22" />
                  </svg>
                  <span>Home</span>
                </button>
                <button
                  type="button"
                  class="drawer-nav-link"
                  :class="{ active: route.path === '/institution/manage' }"
                  @click="handleLinkClick('/institution/manage')"
                >
                  <svg
                    class="nav-item-icon"
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <line x1="4" y1="21" x2="4" y2="14" />
                    <line x1="4" y1="10" x2="4" y2="3" />
                    <line x1="12" y1="21" x2="12" y2="12" />
                    <line x1="12" y1="8" x2="12" y2="3" />
                    <line x1="20" y1="21" x2="20" y2="16" />
                    <line x1="20" y1="12" x2="20" y2="3" />
                    <line x1="1" y1="14" x2="7" y2="14" />
                    <line x1="9" y1="8" x2="15" y2="8" />
                    <line x1="17" y1="16" x2="23" y2="16" />
                  </svg>
                  <span>Manage University</span>
                </button>
                <button
                  type="button"
                  class="drawer-nav-link"
                  :class="{ active: route.path === '/institution/apply' }"
                  @click="handleLinkClick('/institution/apply')"
                >
                  <svg
                    class="nav-item-icon"
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <circle cx="12" cy="12" r="10" />
                    <line x1="12" y1="8" x2="12" y2="16" />
                    <line x1="8" y1="12" x2="16" y2="12" />
                  </svg>
                  <span>Submit University</span>
                </button>
              </template>

              <!-- Student / Public Navigation -->
              <template v-else>
                <button
                  type="button"
                  class="drawer-nav-link"
                  :class="{ active: route.path === '/' }"
                  @click="handleLinkClick('/')"
                >
                  <svg
                    class="nav-item-icon"
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                    <polyline points="9 22 9 12 15 12 15 22" />
                  </svg>
                  <span>Home</span>
                </button>
                <button
                  type="button"
                  class="drawer-nav-link"
                  :class="{ active: route.path === '/schools' }"
                  @click="handleLinkClick('/schools')"
                >
                  <svg
                    class="nav-item-icon"
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <line x1="3" y1="21" x2="21" y2="21" />
                    <line x1="3" y1="10" x2="21" y2="10" />
                    <polyline points="5 10 5 21" />
                    <polyline points="19 10 19 21" />
                    <polyline points="9 10 9 21" />
                    <polyline points="15 10 15 21" />
                    <polygon points="12 2 2 7 22 7 12 2" />
                  </svg>
                  <span>Schools</span>
                </button>
                <button
                  v-if="currentUser"
                  type="button"
                  class="drawer-nav-link"
                  :class="{ active: route.path === '/saved' }"
                  @click="handleLinkClick('/saved')"
                >
                  <svg
                    class="nav-item-icon"
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                  </svg>
                  <span>Saved Schools</span>
                </button>
                <button
                  type="button"
                  class="drawer-nav-link"
                  :class="{ active: route.path === '/about' }"
                  @click="handleLinkClick('/about')"
                >
                  <svg
                    class="nav-item-icon"
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <circle cx="12" cy="12" r="10" />
                    <line x1="12" y1="16" x2="12" y2="12" />
                    <line x1="12" y1="8" x2="12.01" y2="8" />
                  </svg>
                  <span>About Us</span>
                </button>
              </template>
            </nav>
          </div>

          <!-- Account Actions (Matching exact user profile/settings/sign out icons) -->
          <div v-if="currentUser" class="drawer-section">
            <p class="drawer-section-title">Account</p>
            <div class="drawer-nav-list">
              <button
                type="button"
                class="drawer-nav-link"
                @click="handleProfileClick"
              >
                <svg
                  class="nav-item-icon"
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
                <span>Profile</span>
              </button>
              <button
                type="button"
                class="drawer-nav-link"
                @click="handleSettingsClick"
              >
                <svg
                  class="nav-item-icon"
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="3" />
                  <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
                </svg>
                <span>Settings</span>
              </button>
              <button
                type="button"
                class="drawer-nav-link text-danger"
                @click="handleLogoutClick"
              >
                <svg
                  class="nav-item-icon text-danger-icon"
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                  <polyline points="16 17 21 12 16 7" />
                  <line x1="21" y1="12" x2="9" y2="12" />
                </svg>
                <span>Sign Out</span>
              </button>
            </div>
          </div>

          <!-- Guest Call-to-Actions (When Not Signed In) -->
          <div v-else-if="!route?.path?.startsWith('/admin')" class="drawer-section">
            <p class="drawer-section-title">Welcome</p>
            <div class="drawer-auth-buttons">
              <button
                type="button"
                class="drawer-primary-btn"
                @click="handleAuthClick('signup')"
              >
                Sign Up
              </button>
              <button
                type="button"
                class="drawer-secondary-btn"
                @click="handleAuthClick('login')"
              >
                Log In
              </button>
            </div>
          </div>

          <!-- Theme Appearance Switcher inside Drawer -->
          <div v-if="currentUser" class="drawer-section">
            <p class="drawer-section-title">Appearance</p>
            <div class="drawer-theme-group">
              <button
                type="button"
                class="drawer-theme-pill"
                :class="{ active: currentTheme === 'light' }"
                @click="setTheme('light')"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <circle cx="12" cy="12" r="5" />
                  <line x1="12" y1="1" x2="12" y2="3" />
                  <line x1="12" y1="21" x2="12" y2="23" />
                  <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
                  <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
                  <line x1="1" y1="12" x2="3" y2="12" />
                  <line x1="21" y1="12" x2="23" y2="12" />
                </svg>
                <span>Light</span>
              </button>

              <button
                type="button"
                class="drawer-theme-pill"
                :class="{ active: currentTheme === 'dark' }"
                @click="setTheme('dark')"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                </svg>
                <span>Dark</span>
              </button>

              <button
                type="button"
                class="drawer-theme-pill"
                :class="{ active: currentTheme === 'system' }"
                @click="setTheme('system')"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
                  <line x1="8" y1="21" x2="16" y2="21" />
                  <line x1="12" y1="17" x2="12" y2="21" />
                </svg>
                <span>System</span>
              </button>
            </div>
          </div>
        </div>
      </aside>
    </div>
  </Teleport>
</template>

<style scoped>
.mobile-drawer-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1000;
  background: rgba(10, 17, 30, 0.6);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  display: flex;
  justify-content: flex-start;
  overscroll-behavior: contain;
  animation: drawerBackdropFade 0.2s ease-out;
}

.mobile-drawer-panel {
  width: 84%;
  max-width: 320px;
  height: 100dvh;
  background: var(--surface-elevated);
  border-right: 1px solid var(--border);
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.35);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  overscroll-behavior: contain;
  animation: drawerSlideIn 0.24s cubic-bezier(0.16, 1, 0.3, 1);
  box-sizing: border-box;
}

.drawer-header {
  height: 65px;
  padding: 0 20px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid var(--border);
  flex-shrink: 0;
}

.drawer-brand {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  cursor: pointer;
  user-select: none;
}

.drawer-brand-icon {
  color: var(--blue);
  flex-shrink: 0;
}

.drawer-brand-text {
  font-family: 'Playfair Display', serif;
  font-size: 20px;
  font-weight: 700;
  color: var(--blue-dark);
}

.drawer-close-btn {
  width: 36px;
  height: 36px;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: var(--pale);
  color: var(--muted);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  touch-action: manipulation;
  transition: all 0.15s ease;
}

.drawer-close-btn:active {
  transform: scale(0.94);
  background: var(--surface-hover);
  color: var(--blue);
}

.drawer-user-card {
  padding: 16px 20px;
  background: var(--pale);
  border-bottom: 1px solid var(--border);
  display: flex;
  align-items: center;
  gap: 12px;
  flex-shrink: 0;
}

.drawer-user-avatar {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  overflow: hidden;
  border: 2px solid var(--border);
  flex-shrink: 0;
}

.avatar-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.drawer-user-info {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.drawer-user-name {
  font-size: 14px;
  font-weight: 700;
  color: var(--text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.drawer-user-email {
  font-size: 12px;
  color: var(--muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  margin-bottom: 4px;
}

.drawer-role-badge {
  display: inline-block;
  align-self: flex-start;
  font-size: 10px;
  font-weight: 700;
  padding: 2px 7px;
  border-radius: 4px;
  background: rgba(76, 158, 235, 0.14);
  color: var(--blue);
  text-transform: uppercase;
  letter-spacing: 0.3px;
}

.drawer-body {
  flex: 1;
  overflow-y: auto;
  padding: 16px 16px max(24px, env(safe-area-inset-bottom));
  display: flex;
  flex-direction: column;
  gap: 20px;
  -webkit-overflow-scrolling: touch;
}

.drawer-section {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.drawer-section-title {
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.6px;
  color: var(--muted);
  padding: 0 8px;
  margin-bottom: 2px;
}

.drawer-nav-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.drawer-group-label {
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.6px;
  color: var(--muted);
  padding: 10px 12px 4px;
}

.drawer-nav-link {
  width: 100%;
  min-height: 44px;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 12px;
  border-radius: 10px;
  border: none;
  background: transparent;
  color: var(--text);
  font-family: inherit;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  text-align: left;
  touch-action: manipulation;
  transition: all 0.15s ease;
}

.drawer-nav-link:active {
  transform: scale(0.98);
  background: var(--surface-hover);
}

.drawer-nav-link.active {
  background: var(--blue);
  color: #ffffff;
  font-weight: 700;
}

.drawer-nav-link.active .nav-item-icon {
  color: #ffffff;
}

.drawer-nav-link.text-danger {
  color: #ef4444;
}

.drawer-nav-link.text-danger:active {
  background: rgba(239, 68, 68, 0.1);
}

.nav-item-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  flex-shrink: 0;
  color: var(--muted);
  transition: color 0.15s ease;
}

.drawer-nav-link:hover:not(.active) .nav-item-icon {
  color: var(--blue);
}

.text-danger-icon {
  color: #ef4444 !important;
}

.drawer-badge-alert {
  background: #ef4444;
  color: #ffffff;
  font-size: 10px;
  font-weight: 800;
  padding: 1px 7px;
  border-radius: 10px;
  margin-left: auto;
}

.drawer-auth-buttons {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 4px 8px;
}

.drawer-primary-btn {
  width: 100%;
  min-height: 44px;
  background: var(--blue);
  color: #ffffff;
  border: none;
  border-radius: 10px;
  font-family: inherit;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  touch-action: manipulation;
  transition: all 0.15s ease;
}

.drawer-primary-btn:active {
  transform: scale(0.97);
  background: var(--blue-dark);
}

.drawer-secondary-btn {
  width: 100%;
  min-height: 44px;
  background: var(--pale);
  color: var(--text);
  border: 1px solid var(--border);
  border-radius: 10px;
  font-family: inherit;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  touch-action: manipulation;
  transition: all 0.15s ease;
}

.drawer-secondary-btn:active {
  transform: scale(0.97);
  background: var(--surface-hover);
}

.drawer-theme-group {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
  background: var(--pale);
  padding: 4px;
  border-radius: 10px;
  border: 1px solid var(--border);
}

.drawer-theme-pill {
  min-height: 36px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  background: transparent;
  border: none;
  border-radius: 7px;
  color: var(--muted);
  font-family: inherit;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  touch-action: manipulation;
  transition: all 0.15s ease;
}

.drawer-theme-pill.active {
  background: var(--white);
  color: var(--blue);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
  font-weight: 700;
}

@keyframes drawerBackdropFade {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

@keyframes drawerSlideIn {
  from {
    transform: translateX(-100%);
  }
  to {
    transform: translateX(0);
  }
}
</style>
