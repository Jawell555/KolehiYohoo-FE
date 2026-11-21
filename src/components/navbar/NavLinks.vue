<script setup>
import { useAuth } from '../../composables/useAuth'
import { useAdmin } from '../../composables/useAdmin'

const { currentUser, isPendingInstitution } = useAuth()
const {  stats, pendingUniversities} = useAdmin()

</script>

<template>
  <!-- For Pending Institution so they only see their Application Status -->
  <nav v-if="isPendingInstitution" class="nav-links">
    <RouterLink to="/application-status" active-class="active">
      Application Status
    </RouterLink>
  </nav>

  <!-- Admin Navigation -->
  <nav v-else-if="currentUser?.role === 'admin'" class="nav-links">
    <RouterLink to="/admin/dashboard" active-class="active">
      Dashboard
    </RouterLink>
    <RouterLink to="/admin/requests" active-class="active">
      Account Requests
      <span v-if="stats.pending_requests > 0" class="nav-badge-alert">{{ stats.pending_requests }}</span>
    </RouterLink>
    <RouterLink to="/admin/university-requests" active-class="active">
      University Requests
      <span v-if="pendingUniversities.length > 0" class="nav-badge-alert">{{ pendingUniversities.length }}</span>
    </RouterLink>
    <RouterLink to="/admin/schools" active-class="active">
      Universities
    </RouterLink>
    <RouterLink to="/admin/students" active-class="active">
      Students
    </RouterLink>
    <RouterLink to="/admin/institutions" active-class="active">
      Institutions
    </RouterLink>
    <RouterLink to="/admin/courses" active-class="active">
      Courses
    </RouterLink>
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
