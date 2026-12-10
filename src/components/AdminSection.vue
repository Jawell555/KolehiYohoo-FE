<script setup>
import { onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useAuth } from '../composables/useAuth'
import { useAdmin } from '../composables/useAdmin'
import AdminLoginView from './admin/AdminLoginView.vue'
import AdminSchoolEditModal from './admin/AdminSchoolEditModal.vue'
import AdminAccountReviewModal from './admin/AdminAccountReviewModal.vue'
import AdminUniversityReviewModal from './admin/AdminUniversityReviewModal.vue'
import UniversityDeleteModal from './university/UniversityDeleteModal.vue'

const router = useRouter()
const { currentUser } = useAuth()
const {
  fetchStats,
  fetchPendingRequests,
  fetchPendingUniversities,
} = useAdmin()

// Modal states
const isEditSchoolModalOpen = ref(false)
const editingSchool = ref(null)
const isCreateSchoolModalOpen = ref(false)
const isDeleteSchoolModalOpen = ref(false)
const deletingSchool = ref(null)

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

function openAddUniversityModal() {
  editingSchool.value = null
  isCreateSchoolModalOpen.value = true
}

function closeAddUniversityModal() {
  isCreateSchoolModalOpen.value = false
  editingSchool.value = null
}

function openDeleteSchoolModal(school) {
  deletingSchool.value = school
  isDeleteSchoolModalOpen.value = true
}

function closeDeleteSchoolModal() {
  isDeleteSchoolModalOpen.value = false
  deletingSchool.value = null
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

function loadAdminData(force = false) {
  if (currentUser.value?.role === 'admin') {
    fetchStats(force)
    fetchPendingRequests(force)
    fetchPendingUniversities(force)
  }
}

onMounted(() => {
  loadAdminData()
})

watch(
  () => currentUser.value?.id ?? null,
  (newId, oldId) => {
    if (currentUser.value?.role === 'admin' && newId !== oldId) {
      loadAdminData(true)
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
      <button type="button" class="primary-btn" @click="router.push('/')">
        Return to Home
      </button>
    </div>

    <!-- Admin Login (guests only) -->
    <AdminLoginView
      v-else-if="!currentUser"
      @login-success="loadAdminData(true)"
    />

    <!-- Admin Portal Views -->
    <div v-else class="admin-portal">
      <RouterView v-slot="{ Component }">
        <keep-alive>
          <component
            :is="Component"
            @review-request="openReviewModal"
            @review-university="openUniversityReview"
            @edit-school="openEditSchoolModal"
            @add-university="openAddUniversityModal"
            @remove-university="openDeleteSchoolModal"
            @navigate="(tab) => router.push('/admin/' + tab)"
          />
        </keep-alive>
      </RouterView>
    </div>

    <!-- Modals -->
    <AdminSchoolEditModal
      :is-open="isEditSchoolModalOpen || isCreateSchoolModalOpen"
      :school="editingSchool"
      :is-create="isCreateSchoolModalOpen"
      @close="isCreateSchoolModalOpen ? closeAddUniversityModal() : closeEditSchoolModal()"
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

    <UniversityDeleteModal
      :is-open="isDeleteSchoolModalOpen"
      :university="deletingSchool"
      :is-admin="true"
      @close="closeDeleteSchoolModal"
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
  color: var(--text);
  margin-bottom: 12px;
}

.admin-unauthorized-box p {
  font-size: 14px;
  color: var(--muted);
  margin-bottom: 24px;
}
</style>
