<script setup>
import { useAuth } from '../../composables/useAuth'
import { useNavigation } from '../../composables/useNavigation'
import { useAdmin } from '../../composables/useAdmin'

const { currentUser, isPendingInstitution } = useAuth()
const { activeSection, universityTab, showSection } = useNavigation()
const { adminTab, stats, pendingUniversities, setAdminTab } = useAdmin()

function navigateAdmin(tab) {
  setAdminTab(tab)
  showSection('adminSection')
}

function navigateUniversity(tab) {
  universityTab.value = tab
  showSection('universityDashboardSection')
}
</script>

<template>
  <!-- For Pending Institution so they only see their Application Status -->
  <nav v-if="isPendingInstitution" class="nav-links">
    <a
      href="#"
      :class="{ active: activeSection === 'applicationStatusSection' }"
      @click.prevent="showSection('applicationStatusSection')"
    >
      Application Status
    </a>
  </nav>

  <!-- Admin Navigation -->
  <nav v-else-if="currentUser?.role === 'admin'" class="nav-links">
    <a
      href="#"
      :class="{ active: activeSection === 'adminSection' && adminTab === 'dashboard' }"
      @click.prevent="navigateAdmin('dashboard')"
    >
      Dashboard
    </a>
    <a
      href="#"
      :class="{ active: activeSection === 'adminSection' && adminTab === 'schools' }"
      @click.prevent="navigateAdmin('schools')"
    >
      Schools
    </a>
    <a
      href="#"
      :class="{ active: activeSection === 'adminSection' && adminTab === 'requests' }"
      @click.prevent="navigateAdmin('requests')"
    >
      Account Requests
      <span v-if="stats.pending_requests > 0" class="nav-badge-alert">
        {{ stats.pending_requests }}
      </span>
    </a>
    <a
      href="#"
      :class="{ active: activeSection === 'adminSection' && adminTab === 'university-requests' }"
      @click.prevent="navigateAdmin('university-requests')"
    >
      University Requests
      <span v-if="pendingUniversities.length > 0" class="nav-badge-alert">
        {{ pendingUniversities.length }}
      </span>
    </a>
  </nav>

  <!-- Institution Navigation -->
  <nav v-else-if="currentUser?.role === 'institution' || currentUser?.role_id === 2" class="nav-links">
    <a
      href="#"
      :class="{ active: activeSection === 'universityDashboardSection' && universityTab === 'home' }"
      @click.prevent="navigateUniversity('home')"
    >
      Home
    </a>
    <a
      href="#"
      :class="{ active: activeSection === 'universityDashboardSection' && universityTab === 'manage' }"
      @click.prevent="navigateUniversity('manage')"
    >
      Manage University
    </a>
    <a
      href="#"
      :class="{ active: activeSection === 'universityDashboardSection' && universityTab === 'apply' }"
      @click.prevent="navigateUniversity('apply')"
    >
      Submit University
    </a>
  </nav>

  <!-- Student / Public Navigation -->
  <nav v-else class="nav-links">
    <a
      href="#"
      :class="{ active: activeSection === 'homeSection' }"
      @click.prevent="showSection('homeSection')"
    >
      Home
    </a>
    <a
      href="#"
      :class="{ active: activeSection === 'schoolsSection' }"
      @click.prevent="showSection('schoolsSection')"
    >
      Find Schools
    </a>
    <a
      href="#"
      :class="{ active: activeSection === 'savedSection' }"
      @click.prevent="showSection('savedSection')"
    >
      Saved Schools
    </a>
  </nav>
</template>

<style scoped>
.nav-badge-alert {
  background: #ef4444;
  color: #ffffff;
  font-size: 10px;
  font-weight: 800;
  padding: 1px 6px;
  border-radius: 10px;
  margin-left: 4px;
}
</style>
