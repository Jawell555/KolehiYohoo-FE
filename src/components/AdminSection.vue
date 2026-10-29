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
    <!-- Logged in as non-admin: Access Denied -->
    <div v-if="currentUser && currentUser.role !== 'admin'" class="admin-unauthorized-box">
      <h2>Access Denied</h2>
      <p>Your current account ({{ currentUser.role }}) does not have administrative privileges.</p>
      <button type="button" class="primary-btn" @click="showSection('homeSection')">
        Return to Home
      </button>
    </div>

    <!-- Admin Login (guests only) -->
    <AdminLoginView
      v-else-if="!currentUser"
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

.admin-unauthorized-box {
  background: var(--white);
  border: 1px solid var(--border);
  border-radius: 16px;
  padding: 48px 32px;
  text-align: center;
  max-width: 520px;
  margin: 40px auto;
  box-shadow: 0 4px 18px rgba(0, 0, 0, 0.04);
}

.admin-unauthorized-box h2 {
  font-size: 24px;
  font-weight: 800;
  color: var(--text-dark);
  margin-bottom: 12px;
}

.admin-unauthorized-box p {
  font-size: 14px;
  color: var(--text-muted);
  margin-bottom: 24px;
}
</style>
