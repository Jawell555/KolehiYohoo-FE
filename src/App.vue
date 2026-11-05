<script setup>
import { watch, defineAsyncComponent } from 'vue'
import { useNavigation } from './composables/useNavigation'
import { useAuth } from './composables/useAuth'
import AppNavbar from './components/AppNavbar.vue'
import HomeSection from './components/HomeSection.vue'
import SchoolFinderSection from './components/SchoolFinderSection.vue'
import SavedSchoolsSection from './components/SavedSchoolsSection.vue'
import SchoolDetailsSection from './components/SchoolDetailsSection.vue'
import ToastNotification from './components/ToastNotification.vue'

// Role-specific and modal sections loaded on demand via code-splitting
const SettingsSection = defineAsyncComponent(() => import('./components/SettingsSection.vue'))
const AdminSection = defineAsyncComponent(() => import('./components/AdminSection.vue'))
const ApplicationStatusSection = defineAsyncComponent(() => import('./components/ApplicationStatusSection.vue'))
const UniversityDashboardSection = defineAsyncComponent(() => import('./components/UniversityDashboardSection.vue'))
const AuthModal = defineAsyncComponent(() => import('./components/AuthModal.vue'))

const { activeSection, showSection } = useNavigation()
const { isAuthModalOpen, currentUser } = useAuth()

watch(currentUser, (newUser, oldUser) => {
  if (!newUser && oldUser) {
    showSection('homeSection')
    if (typeof window !== 'undefined') {
      window.location.hash = '#home'
      window.scrollTo(0, 0)
    }
  } else if (newUser) {
    showSection(activeSection.value, { pushHistory: false })
  }
})
</script>

<template>
  <div id="app-root">
    <div id="studentPage" class="page active">
      <AppNavbar />
      <main :class="{ 'main-full': activeSection === 'schoolDetailsSection' || activeSection === 'adminSection' }">
        <HomeSection v-show="activeSection === 'homeSection'" />
        <SchoolFinderSection v-show="activeSection === 'schoolsSection'" />
        <SavedSchoolsSection v-show="activeSection === 'savedSection'" />
        <SchoolDetailsSection v-show="activeSection === 'schoolDetailsSection'" />
        <SettingsSection v-if="activeSection === 'settingsSection'" />
        <AdminSection v-if="activeSection === 'adminSection'" />
        <ApplicationStatusSection v-if="activeSection === 'applicationStatusSection'" />
        <UniversityDashboardSection
          v-if="currentUser && (currentUser.role === 'institution' || currentUser.role_id === 2)"
          v-show="activeSection === 'universityDashboardSection'"
        />
      </main>
    </div>

    <AuthModal v-if="isAuthModalOpen" />
    <ToastNotification />
  </div>
</template>

<style scoped>
/* School overview spans the full screen width */
main.main-full {
  max-width: none;
}
</style>
