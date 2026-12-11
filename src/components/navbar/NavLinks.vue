<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useAuth } from '../../composables/useAuth'
import { useAdmin } from '../../composables/useAdmin'

const route = useRoute()
const { currentUser, isPendingInstitution } = useAuth()
const { stats, pendingUniversities } = useAdmin()

const openDropdown = ref(null) // 'requests' | 'directory' | 'system' | null
const adminNavRef = ref(null)

const isRequestsActive = computed(
  () =>
    route.path.startsWith('/admin/requests') ||
    route.path.startsWith('/admin/university-requests'),
)

const isDirectoryActive = computed(
  () =>
    route.path.startsWith('/admin/schools') ||
    route.path.startsWith('/admin/institutions') ||
    route.path.startsWith('/admin/students'),
)

const isSystemActive = computed(
  () =>
    route.path.startsWith('/admin/courses') ||
    route.path.startsWith('/admin/requirement-types'),
)

function toggleDropdown(name) {
  openDropdown.value = openDropdown.value === name ? null : name
}

function closeDropdowns() {
  openDropdown.value = null
}

function handleOutsideClick(event) {
  if (openDropdown.value && adminNavRef.value && !adminNavRef.value.contains(event.target)) {
    closeDropdowns()
  }
}

function handleKeyDown(event) {
  if (event.key === 'Escape' && openDropdown.value) {
    closeDropdowns()
  }
}

watch(
  () => route.path,
  () => {
    closeDropdowns()
  },
)

onMounted(() => {
  document.addEventListener('click', handleOutsideClick)
  window.addEventListener('keydown', handleKeyDown)
})

onUnmounted(() => {
  document.removeEventListener('click', handleOutsideClick)
  window.removeEventListener('keydown', handleKeyDown)
})
</script>

<template>
  <!-- For Pending Institution so they only see their Application Status -->
  <nav v-if="isPendingInstitution" class="nav-links">
    <RouterLink to="/application-status" active-class="active">
      Application Status
    </RouterLink>
  </nav>

  <!-- Admin Navigation (Grouped Dropdowns) -->
  <nav v-else-if="currentUser?.role === 'admin'" ref="adminNavRef" class="nav-links admin-nav-links">
    <RouterLink to="/admin/dashboard" active-class="active">
      Dashboard
    </RouterLink>

    <!-- Requests Dropdown -->
    <div class="nav-dropdown-group">
      <button
        type="button"
        class="nav-dropdown-trigger"
        :class="{ active: isRequestsActive, open: openDropdown === 'requests' }"
        aria-haspopup="true"
        :aria-expanded="openDropdown === 'requests'"
        @click="toggleDropdown('requests')"
      >
        <span>Requests</span>
        <svg
          class="nav-dropdown-chevron"
          :class="{ rotated: openDropdown === 'requests' }"
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2.5"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      <div v-if="openDropdown === 'requests'" class="nav-dropdown-menu" role="menu">
        <RouterLink
          to="/admin/requests"
          class="nav-dropdown-item"
          active-class="active"
          role="menuitem"
          @click="closeDropdowns"
        >
          <span class="dropdown-item-label">Account Requests</span>
          <span v-if="stats.pending_requests > 0" class="nav-badge-alert">{{ stats.pending_requests }}</span>
        </RouterLink>

        <RouterLink
          to="/admin/university-requests"
          class="nav-dropdown-item"
          active-class="active"
          role="menuitem"
          @click="closeDropdowns"
        >
          <span class="dropdown-item-label">University Requests</span>
          <span v-if="pendingUniversities.length > 0" class="nav-badge-alert">{{ pendingUniversities.length }}</span>
        </RouterLink>
      </div>
    </div>

    <!-- Directory / Management Dropdown -->
    <div class="nav-dropdown-group">
      <button
        type="button"
        class="nav-dropdown-trigger"
        :class="{ active: isDirectoryActive, open: openDropdown === 'directory' }"
        aria-haspopup="true"
        :aria-expanded="openDropdown === 'directory'"
        @click="toggleDropdown('directory')"
      >
        <span>Management</span>
        <svg
          class="nav-dropdown-chevron"
          :class="{ rotated: openDropdown === 'directory' }"
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2.5"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      <div v-if="openDropdown === 'directory'" class="nav-dropdown-menu" role="menu">
        <RouterLink
          to="/admin/schools"
          class="nav-dropdown-item"
          active-class="active"
          role="menuitem"
          @click="closeDropdowns"
        >
          <span class="dropdown-item-label">Universities</span>
        </RouterLink>

        <RouterLink
          to="/admin/institutions"
          class="nav-dropdown-item"
          active-class="active"
          role="menuitem"
          @click="closeDropdowns"
        >
          <span class="dropdown-item-label">Institutions</span>
        </RouterLink>

        <RouterLink
          to="/admin/students"
          class="nav-dropdown-item"
          active-class="active"
          role="menuitem"
          @click="closeDropdowns"
        >
          <span class="dropdown-item-label">Students</span>
        </RouterLink>
      </div>
    </div>

    <!-- System Settings Dropdown -->
    <div class="nav-dropdown-group">
      <button
        type="button"
        class="nav-dropdown-trigger"
        :class="{ active: isSystemActive, open: openDropdown === 'system' }"
        aria-haspopup="true"
        :aria-expanded="openDropdown === 'system'"
        @click="toggleDropdown('system')"
      >
        <span>System Settings</span>
        <svg
          class="nav-dropdown-chevron"
          :class="{ rotated: openDropdown === 'system' }"
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2.5"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      <div v-if="openDropdown === 'system'" class="nav-dropdown-menu" role="menu">
        <RouterLink
          to="/admin/courses"
          class="nav-dropdown-item"
          active-class="active"
          role="menuitem"
          @click="closeDropdowns"
        >
          <span class="dropdown-item-label">Programs</span>
        </RouterLink>

        <RouterLink
          to="/admin/requirement-types"
          class="nav-dropdown-item"
          active-class="active"
          role="menuitem"
          @click="closeDropdowns"
        >
          <span class="dropdown-item-label">Requirement Types</span>
        </RouterLink>
      </div>
    </div>
  </nav>

  <!-- Institution Navigation -->
  <nav v-else-if="currentUser?.role === 'institution' || currentUser?.role_id === 2" class="nav-links">
    <RouterLink to="/institution/home" active-class="active">
      Home
    </RouterLink>
    <RouterLink to="/institution/manage" active-class="active">
      Manage University
    </RouterLink>
    <RouterLink to="/institution/apply" active-class="active">
      Submit University
    </RouterLink>
  </nav>

  <!-- Student / Public Navigation -->
  <nav v-else class="nav-links">
    <RouterLink to="/" active-class="active">
      Home
    </RouterLink>
    <RouterLink to="/schools" active-class="active">
      Schools
    </RouterLink>
    <RouterLink v-if="currentUser" to="/saved" active-class="active">
      Saved
    </RouterLink>
    <RouterLink to="/about" active-class="active">
      About Us
    </RouterLink>
  </nav>
</template>

<style scoped>
.nav-dropdown-group {
  position: relative;
  display: inline-flex;
  align-items: center;
}

.nav-dropdown-trigger {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  background: transparent;
  border: none;
  font-family: inherit;
  font-size: 14px;
  font-weight: 600;
  color: var(--muted);
  padding: 8px 14px;
  border-radius: 9px;
  cursor: pointer;
  transition: all 0.2s ease;
  white-space: nowrap;
}

.nav-dropdown-trigger:hover,
.nav-dropdown-trigger.open {
  color: var(--blue-dark);
  background: var(--surface-hover);
}

.nav-dropdown-trigger.active {
  background: var(--blue);
  color: #ffffff;
  font-weight: 700;
  box-shadow: 0 2px 8px rgba(37, 99, 166, 0.28);
}

.nav-dropdown-trigger.active .nav-dropdown-chevron {
  color: #ffffff;
}

.nav-dropdown-chevron {
  color: var(--muted);
  transition: transform 0.2s ease;
  flex-shrink: 0;
}

.nav-dropdown-chevron.rotated {
  transform: rotate(180deg);
}

.nav-dropdown-menu {
  position: absolute;
  top: calc(100% + 8px);
  left: 0;
  min-width: 215px;
  background: var(--surface-elevated);
  border: 1px solid var(--border);
  border-radius: 12px;
  box-shadow: var(--shadow-md);
  padding: 6px;
  z-index: 200;
  display: flex;
  flex-direction: column;
  gap: 2px;
  animation: dropdownFade 0.14s cubic-bezier(0.16, 1, 0.3, 1);
}

@keyframes dropdownFade {
  from {
    opacity: 0;
    transform: translateY(-4px) scale(0.97);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

.nav-links .nav-dropdown-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 9px 12px;
  border-radius: 8px;
  font-size: 13.5px;
  font-weight: 600;
  color: var(--text);
  text-decoration: none;
  transition: background 0.15s ease, color 0.15s ease;
  white-space: nowrap;
}

.nav-links .nav-dropdown-item:hover {
  background: var(--surface-hover);
  color: var(--blue-dark);
}

.nav-links .nav-dropdown-item.active {
  background: rgba(37, 99, 166, 0.12);
  color: var(--blue);
  font-weight: 700;
  box-shadow: none;
}

[data-theme='dark'] .nav-links .nav-dropdown-item.active {
  background: rgba(76, 158, 235, 0.18);
  color: var(--blue-light);
}

.nav-badge-alert {
  background: #ef4444;
  color: #ffffff;
  font-size: 10px;
  font-weight: 800;
  padding: 1px 6px;
  border-radius: 10px;
  margin-left: 2px;
  line-height: 1.4;
}
</style>
