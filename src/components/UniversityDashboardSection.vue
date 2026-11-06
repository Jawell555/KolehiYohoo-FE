<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useAuth } from '../composables/useAuth'
import { useNavigation } from '../composables/useNavigation'
import { useUniversityDashboard } from '../composables/useUniversityDashboard'
import UniversityHomeView from './university/UniversityHomeView.vue'
import UniversityManageView from './university/UniversityManageView.vue'
import UniversityDetailView from './university/UniversityDetailView.vue'
import UniversityApplyView from './university/UniversityApplyView.vue'
import UniversityDeleteModal from './university/UniversityDeleteModal.vue'
import UniversityDashboardSkeleton from './university/UniversityDashboardSkeleton.vue'

const { currentUser } = useAuth()
const { universityTab } = useNavigation()
const {
  isLoading,
  errorMessage,
  selectedUniversity,
  loadDashboard,
} = useUniversityDashboard()

// Check for approved institution status
const isInstitution = computed(() => {
  return (
    currentUser.value &&
    (currentUser.value.role === 'institution' || currentUser.value.role_id === 2) &&
    currentUser.value.institution?.is_approved
  )
})

const isDeleteModalOpen = ref(false)
const universityToDelete = ref(null)

function handleNavigate(tab) {
  universityTab.value = tab
}

function handleSelectUniversity(university) {
  selectedUniversity.value = university
  universityTab.value = 'detail'
}

function handleDeleteUniversity(university) {
  universityToDelete.value = university
  isDeleteModalOpen.value = true
}

function closeDeleteModal() {
  isDeleteModalOpen.value = false
  universityToDelete.value = null
}

function handleBackToManage() {
  universityTab.value = 'manage'
}

onMounted(() => {
  loadDashboard()
})

watch(
  () => [currentUser.value?.id, currentUser.value?.role, currentUser.value?.role_id],
  loadDashboard,
)
</script>

<template>
  <section class="university-dashboard">
    <div v-if="!isInstitution" class="dashboard-message dashboard-error">
      <span>Unauthorized access. Only approved institution accounts can access the university dashboard.</span>
    </div>

    <!-- Skeleton Loading instead of spinner -->
    <UniversityDashboardSkeleton v-else-if="isLoading" />

    <div v-else-if="errorMessage && !selectedUniversity" class="dashboard-message dashboard-error">
      {{ errorMessage }}
    </div>

    <template v-else>
      <UniversityHomeView
        v-if="universityTab === 'home'"
        @navigate="handleNavigate"
      />

      <UniversityManageView
        v-else-if="universityTab === 'manage'"
        @apply="universityTab = 'apply'"
        @select-university="handleSelectUniversity"
        @delete-university="handleDeleteUniversity"
      />

      <UniversityDetailView
        v-else-if="universityTab === 'detail'"
        :university="selectedUniversity"
        @back="handleBackToManage"
      />

      <UniversityApplyView
        v-else-if="universityTab === 'apply'"
        @cancel="handleBackToManage"
      />
    </template>

    <UniversityDeleteModal
      :is-open="isDeleteModalOpen"
      :university="universityToDelete"
      @close="closeDeleteModal"
    />
  </section>
</template>

<style scoped>
.university-dashboard {
  min-height: calc(100vh - 75px);
  padding: 54px 7% 80px;
}

.dashboard-message {
  align-items: center;
  background: var(--white);
  border: 1px solid var(--border);
  border-radius: 12px;
  color: var(--muted);
  display: flex;
  gap: 12px;
  justify-content: center;
  margin: 0 auto;
  max-width: 760px;
  padding: 22px 24px;
  text-align: center;
}

.dashboard-error {
  border-color: #f3c7cb;
  color: #b4232d;
}

.page-spinner {
  width: 20px;
  height: 20px;
  border: 3px solid rgba(26, 86, 219, 0.2);
  border-top-color: var(--blue, #1a56db);
  border-radius: 50%;
  display: inline-block;
  animation: btnSpin 0.7s linear infinite;
  flex-shrink: 0;
}

@keyframes btnSpin {
  to {
    transform: rotate(360deg);
  }
}

@media (max-width: 760px) {
  .university-dashboard {
    padding: 36px 20px 60px;
  }
}
</style>
