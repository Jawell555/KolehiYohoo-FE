<script setup>
import { onMounted, ref, watch } from 'vue'
import { useAuth } from '../composables/useAuth'
import { useNavigation } from '../composables/useNavigation'
import { useAdmin } from '../composables/useAdmin'
import AdminLoginView from './admin/AdminLoginView.vue'
import AdminDashboardTab from './admin/AdminDashboardTab.vue'
import AdminSchoolsTab from './admin/AdminSchoolsTab.vue'
import AdminAccountRequestsTab from './admin/AdminAccountRequestsTab.vue'
import AdminUniversityRequestsTab from './admin/AdminUniversityRequestsTab.vue'
import AdminSchoolEditModal from './admin/AdminSchoolEditModal.vue'
import AdminAccountReviewModal from './admin/AdminAccountReviewModal.vue'
import AdminUniversityReviewModal from './admin/AdminUniversityReviewModal.vue'

const { currentUser } = useAuth()
const { showSection, activeSection } = useNavigation()
const {
  adminTab,
  setAdminTab,
  fetchStats,
  fetchPendingRequests,
  fetchPendingUniversities,
  fetchSchools,
} = useAdmin()

// Modal states
const isEditSchoolModalOpen = ref(false)
const editingSchool = ref(null)

const isReviewModalOpen = ref(false)
const activeRequest = ref(null)

const isUniversityReviewModalOpen = ref(false)
const activeUniversity = ref(null)

function openEditSchoolModal(school) {
  editingSchool.value = school
  isEditSchoolModalOpen.value = true
}

function closeEditSchoolModal() {
  isEditSchoolModalOpen.value = false
  editingSchool.value = null
}

function openReviewModal(req) {
  activeRequest.value = req
  isReviewModalOpen.value = true
}

function closeReviewModal() {
  isReviewModalOpen.value = false
  activeRequest.value = null
}

function openUniversityReview(university) {
  activeUniversity.value = university
  isUniversityReviewModalOpen.value = true
}

function closeUniversityReview() {
  isUniversityReviewModalOpen.value = false
  activeUniversity.value = null
}

function loadAdminData() {
  if (currentUser.value?.role === 'admin') {
    fetchStats()
    fetchPendingRequests()
    fetchPendingUniversities()
    fetchSchools()
  }
}

function navigateAdminTab(tab) {
  setAdminTab(tab)
  if (activeSection.value !== 'adminSection') {
    showSection('adminSection')
  }
}

onMounted(() => {
  loadAdminData()
})

watch(
  () => [currentUser.value, activeSection.value],
  ([user, section]) => {
    if (user?.role === 'admin' && section === 'adminSection') {
      loadAdminData()
    }
  },
)
</script>

<template>
  <div class="admin-container">
    <!-- Admin Login -->
    <AdminLoginView
      v-if="currentUser?.role !== 'admin'"
      @login-success="loadAdminData"
    />

    <!-- Admin Portal Views -->
    <div v-else class="admin-portal">
      <AdminDashboardTab
        v-if="adminTab === 'dashboard'"
        @review-request="openReviewModal"
        @review-university="openUniversityReview"
        @navigate="navigateAdminTab"
      />

      <AdminUniversityRequestsTab
        v-else-if="adminTab === 'university-requests'"
        @review-university="openUniversityReview"
      />

      <AdminSchoolsTab
        v-else-if="adminTab === 'schools'"
        @edit-school="openEditSchoolModal"
      />

      <AdminAccountRequestsTab
        v-else-if="adminTab === 'requests'"
        @review-request="openReviewModal"
      />
    </div>

    <!-- Modals -->
    <AdminSchoolEditModal
      :is-open="isEditSchoolModalOpen"
      :school="editingSchool"
      @close="closeEditSchoolModal"
    />

    <AdminAccountReviewModal
      :is-open="isReviewModalOpen"
      :request="activeRequest"
      @close="closeReviewModal"
    />

    <AdminUniversityReviewModal
      :is-open="isUniversityReviewModalOpen"
      :university="activeUniversity"
      @close="closeUniversityReview"
    />
  </div>
</template>

<style scoped>
.admin-container {
  width: 100%;
  max-width: 1160px;
  margin: 0 auto;
  padding: 32px 20px 60px;
}
</style>
