<script setup>
import { watch } from 'vue'
import { useNavigation } from './composables/useNavigation'
import { useAuth } from './composables/useAuth'
import AppNavbar from './components/AppNavbar.vue'
import HomeSection from './components/HomeSection.vue'
import SchoolFinderSection from './components/SchoolFinderSection.vue'
import SavedSchoolsSection from './components/SavedSchoolsSection.vue'
import SchoolDetailsSection from './components/SchoolDetailsSection.vue'
import SettingsSection from './components/SettingsSection.vue'
import AdminSection from './components/AdminSection.vue'
import ApplicationStatusSection from './components/ApplicationStatusSection.vue'
import UniversityDashboardSection from './components/UniversityDashboardSection.vue'
import AuthModal from './components/AuthModal.vue'
import ToastNotification from './components/ToastNotification.vue'

const { activeSection, showSection } = useNavigation()
const { isAuthModalOpen, currentUser } = useAuth()

watch(currentUser, (newUser, oldUser) => {
  if (!newUser && oldUser) {
    showSection('homeSection')
    if (typeof window !== 'undefined') {
      window.location.hash = '#home'
      window.scrollTo(0, 0)
    }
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
        <SettingsSection v-show="activeSection === 'settingsSection'" />
        <AdminSection v-show="activeSection === 'adminSection'" />
        <ApplicationStatusSection v-show="activeSection === 'applicationStatusSection'" />
        <UniversityDashboardSection v-show="activeSection === 'universityDashboardSection'" />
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
