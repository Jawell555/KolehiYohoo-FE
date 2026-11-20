<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import { useAuth } from '../../composables/useAuth'
import { useNavigation } from '../../composables/useNavigation'
import emptyAvatar from '../../assets/empty.png'

const emit = defineEmits(['open-profile', 'request-logout'])

const { currentUser, isPendingInstitution } = useAuth()
const { showSection } = useNavigation()

const isUserDropdownOpen = ref(false)
const userMenuRef = ref(null)

function toggleUserDropdown() {
  isUserDropdownOpen.value = !isUserDropdownOpen.value
}

function closeUserDropdown() {
  isUserDropdownOpen.value = false
}

function handleProfileClick() {
  closeUserDropdown()
  emit('open-profile')
}

function handleSettingsClick() {
  closeUserDropdown()
  showSection('settingsSection')
}

function handleSignOutFromMenu() {
  closeUserDropdown()
  emit('request-logout')
}

function handleOutsideClick(event) {
  if (
    isUserDropdownOpen.value &&
    userMenuRef.value &&
    !userMenuRef.value.contains(event.target)
  ) {
    closeUserDropdown()
  }
}

function handleKeyDown(event) {
  if (event.key === 'Escape' && isUserDropdownOpen.value) {
    closeUserDropdown()
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleKeyDown)
  document.addEventListener('click', handleOutsideClick)
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeyDown)
  document.removeEventListener('click', handleOutsideClick)
})
</script>

<template>
  <div ref="userMenuRef" class="nav-user-menu">
    <button
      type="button"
      class="nav-user-dropdown-btn"
      :class="{ active: isUserDropdownOpen }"
      aria-haspopup="true"
      :aria-expanded="isUserDropdownOpen"
      @click="toggleUserDropdown"
    >
      <span class="user-btn-avatar">
        <img :src="emptyAvatar" alt="Avatar" class="nav-avatar-img" />
      </span>
      <span class="user-btn-name">
        {{ currentUser?.name ? currentUser.name.split(' ')[0] : 'Account' }}
        <small v-if="currentUser?.role === 'admin'" class="role-badge-pill">Admin</small>
      </span>
      <svg
        class="user-btn-chevron"
        :class="{ rotated: isUserDropdownOpen }"
        width="12"
        height="12"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2.5"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <polyline points="6 9 12 15 18 9" />
      </svg>
    </button>

    <!-- Floating Dropdown Choices: Profile, Settings, Sign Out -->
    <div v-if="isUserDropdownOpen" class="nav-user-dropdown">
      <button
        v-if="currentUser?.role !== 'admin' && !isPendingInstitution"
        type="button"
        class="dropdown-item"
        @click="handleProfileClick"
      >
        <svg
          class="dropdown-item-icon"
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
          <circle cx="12" cy="7" r="4" />
        </svg>
        <span>Profile</span>
      </button>

      <button
        type="button"
        class="dropdown-item"
        @click="handleSettingsClick"
      >
        <svg
          class="dropdown-item-icon"
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
        </svg>
        <span>Settings</span>
      </button>

      <div class="dropdown-divider"></div>

      <button
        type="button"
        class="dropdown-item dropdown-item-danger"
        @click="handleSignOutFromMenu"
      >
        <svg
          class="dropdown-item-icon"
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
          <polyline points="16 17 21 12 16 7" />
          <line x1="21" y1="12" x2="9" y2="12" />
        </svg>
        <span>Sign Out</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.role-badge-pill {
  font-size: 10px;
  font-weight: 800;
  background: rgba(76, 158, 235, 0.14);
  color: var(--blue);
  padding: 2px 6px;
  border-radius: 4px;
  margin-left: 4px;
  vertical-align: middle;
}

.nav-user-menu {
  position: relative;
  display: inline-flex;
  align-items: center;
}

.nav-user-dropdown-btn {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  background: none;
  border: 1px solid var(--border);
  color: var(--text);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  font-family: inherit;
  padding: 6px 12px;
  border-radius: 8px;
  transition: all 0.2s ease;
  user-select: none;
}

.nav-user-dropdown-btn:hover,
.nav-user-dropdown-btn.active {
  border-color: var(--blue-light);
  background: var(--surface-hover);
  color: var(--blue-dark);
}

.user-btn-avatar {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.nav-avatar-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.user-btn-name {
  max-width: 100px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.user-btn-chevron {
  transition: transform 0.2s ease;
  color: var(--muted);
}

.user-btn-chevron.rotated {
  transform: rotate(180deg);
}

.nav-user-dropdown {
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  width: 180px;
  background: var(--surface-elevated, #ffffff);
  border: 1px solid var(--border, #e2e8f0);
  border-radius: 12px;
  box-shadow: var(--shadow-md, 0 12px 28px -4px rgba(18, 52, 91, 0.16));
  padding: 6px;
  z-index: 1000;
  animation: dropdownFadeIn 0.15s ease-out;
}

.dropdown-item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 8px 12px;
  border: none;
  background: none;
  color: var(--text);
  font-size: 13px;
  font-weight: 500;
  font-family: inherit;
  text-align: left;
  border-radius: 7px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.dropdown-item:hover {
  background: var(--surface-hover, #f1f5f9);
  color: var(--blue-dark);
}

.dropdown-item-icon {
  color: var(--muted);
  flex-shrink: 0;
  transition: color 0.15s ease;
}

.dropdown-item:hover .dropdown-item-icon {
  color: var(--blue);
}

.dropdown-divider {
  height: 1px;
  background: var(--border, #edf2f7);
  margin: 4px 6px;
}

.dropdown-item-danger {
  color: #dc2626;
}

.dropdown-item-danger:hover {
  background: rgba(239, 68, 68, 0.08);
  color: #b91c1c;
}

.dropdown-item-danger .dropdown-item-icon {
  color: #ef4444;
}

.dropdown-item-danger:hover .dropdown-item-icon {
  color: #b91c1c;
}

[data-theme='dark'] .dropdown-item-danger {
  color: #ef4444;
}

[data-theme='dark'] .dropdown-item-danger:hover {
  background: rgba(239, 68, 68, 0.16);
  color: #fca5a5;
}

[data-theme='dark'] .dropdown-item-danger:hover .dropdown-item-icon {
  color: #fca5a5;
}

@keyframes dropdownFadeIn {
  from {
    opacity: 0;
    transform: translateY(-6px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}
</style>
