<script setup>
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuth } from '../composables/useAuth'
import { useSchools } from '../composables/useSchools'
import { useDialogFocus } from '../composables/useDialogFocus'
import emptyAvatar from '../assets/empty.png'

const props = defineProps({
  isOpen: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['close'])

const router = useRouter()
const { currentUser } = useAuth()
const { savedSchoolIds } = useSchools()

const isInstitution = computed(() => {
  return (
    currentUser.value?.role === 'institution' ||
    currentUser.value?.role_id === 2 ||
    (!currentUser.value?.role &&
      Boolean(
        currentUser.value?.institution?.institution_id ||
          currentUser.value?.institution?.institution_name,
      ))
  )
})

const isAdmin = computed(() => {
  return currentUser.value?.role === 'admin' || currentUser.value?.role_id === 3
})

const institutionName = computed(() => {
  return (
    currentUser.value?.institution?.institution_name ||
    currentUser.value?.institution_name ||
    currentUser.value?.name ||
    'Institution'
  )
})

const representativeName = computed(() => {
  const inst = currentUser.value?.institution
  if (inst?.first_name || inst?.last_name) {
    return `${inst.first_name || ''} ${inst.last_name || ''}`.trim()
  }
  return currentUser.value?.name || 'Authorized Representative'
})

const institutionStatus = computed(() => {
  if (currentUser.value?.institution?.is_approved) return 'Approved'
  const s = (currentUser.value?.institution?.status || '').toLowerCase()
  if (s === 'appealed') return 'Appealed'
  if (s === 'rejected') return 'Rejected'
  return 'Pending'
})

const isInstitutionApproved = computed(() => {
  return Boolean(currentUser.value?.institution?.is_approved)
})

const institutionAddress = computed(() => {
  return (
    currentUser.value?.institution?.address ||
    currentUser.value?.address ||
    'Not provided'
  )
})

const institutionContact = computed(() => {
  return (
    currentUser.value?.institution?.contact_no ||
    currentUser.value?.phone ||
    'Not provided'
  )
})

function closeModal() {
  emit('close')
}

function handleGoToSaved() {
  closeModal()
  router.push('/saved')
}

function handleExploreSchools() {
  closeModal()
  router.push('/schools')
}

function handleEditProfile() {
  closeModal()
  router.push('/settings')
}

function handleManageUniversity() {
  closeModal()
  router.push('/institution/manage')
}

function handleInstitutionDashboard() {
  closeModal()
  router.push('/institution/home')
}

function handleApplicationStatus() {
  closeModal()
  router.push('/application-status')
}

function handleAdminDashboard() {
  closeModal()
  router.push('/admin/dashboard')
}

const dialogRef = ref(null)
useDialogFocus(dialogRef, computed(() => props.isOpen), closeModal)
</script>

<template>
  <Teleport to="body">
    <div
      v-if="isOpen"
      class="profile-modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profileModalTitle"
      @click.self="closeModal"
    >
      <div
        ref="dialogRef"
        tabindex="-1"
        class="profile-modal-card"
      >
        <!-- Close Button -->
        <button
          type="button"
          class="profile-modal-close"
          @click="closeModal"
          aria-label="Close profile"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.5"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>

        <!-- Profile banner -->
        <div
          class="profile-hero-banner"
          :class="{
            'banner-institution': isInstitution,
            'banner-admin': isAdmin,
          }"
        >
          <!-- Institution Avatar Badge -->
          <div v-if="isInstitution" class="profile-avatar-badge avatar-badge-institution">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <rect x="2" y="7" width="20" height="14" rx="2" ry="2" />
              <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
              <line x1="6" y1="11" x2="6" y2="11.01" />
              <line x1="10" y1="11" x2="10" y2="11.01" />
              <line x1="6" y1="15" x2="6" y2="15.01" />
              <line x1="10" y1="15" x2="10" y2="15.01" />
            </svg>
          </div>

          <!-- Admin Avatar Badge -->
          <div v-else-if="isAdmin" class="profile-avatar-badge avatar-badge-admin">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            </svg>
          </div>

          <!-- Student Avatar Badge -->
          <div v-else class="profile-avatar-badge">
            <img :src="emptyAvatar" alt="Profile Avatar" class="profile-avatar-img" />
          </div>
        </div>

        <!-- User info row -->
        <div class="profile-user-info-row">
          <div class="profile-user-details">
            <!-- Institution Heading -->
            <template v-if="isInstitution">
              <h2 id="profileModalTitle" class="profile-name">
                {{ institutionName }}
              </h2>
              <p class="profile-institution-rep">
                {{ representativeName }}
              </p>
              <p v-if="currentUser?.email" class="profile-email">
                {{ currentUser.email }}
              </p>
            </template>

            <!-- Admin Heading -->
            <template v-else-if="isAdmin">
              <h2 id="profileModalTitle" class="profile-name">
                {{ currentUser?.name || 'Administrator' }}
              </h2>
              <p class="profile-institution-rep">System Administrator</p>
              <p v-if="currentUser?.email" class="profile-email">
                {{ currentUser.email }}
              </p>
            </template>

            <!-- Student Heading -->
            <template v-else>
              <h2 id="profileModalTitle" class="profile-name">
                {{ currentUser?.name || 'User Profile' }}
              </h2>
              <p v-if="currentUser?.email" class="profile-email">{{ currentUser.email }}</p>
            </template>
          </div>

          <button
            type="button"
            class="profile-edit-btn"
            @click="handleEditProfile"
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.2"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
            </svg>
            <span>Edit Profile</span>
          </button>
        </div>

        <!-- Stats Grid -->
        <div class="profile-stats-grid">
          <!-- Institution Stats -->
          <template v-if="isInstitution">
            <div class="stat-card">
              <span
                class="stat-number stat-badge"
                :class="{
                  'status-approved': institutionStatus === 'Approved',
                  'status-pending': institutionStatus === 'Pending',
                  'status-appealed': institutionStatus === 'Appealed',
                  'status-rejected': institutionStatus === 'Rejected',
                }"
              >
                {{ institutionStatus }}
              </span>
              <span class="stat-label">Verification Status</span>
              <button
                v-if="!isInstitutionApproved"
                type="button"
                class="stat-action-btn"
                @click="handleApplicationStatus"
              >
                Check Application →
              </button>
              <span v-else class="stat-sub">Official Accreditation</span>
            </div>

            <div class="stat-card">
              <span class="stat-number">Active</span>
              <span class="stat-label">University Portal</span>
              <button
                v-if="isInstitutionApproved"
                type="button"
                class="stat-action-btn"
                @click="handleManageUniversity"
              >
                Manage Campus →
              </button>
              <span v-else class="stat-sub">Under Verification</span>
            </div>
          </template>

          <!-- Admin Stats -->
          <template v-else-if="isAdmin">
            <div class="stat-card">
              <span class="stat-number">Admin</span>
              <span class="stat-label">Role Access</span>
              <span class="stat-sub">Full Management</span>
            </div>
            <div class="stat-card">
              <span class="stat-number">Active</span>
              <span class="stat-label">Console Status</span>
              <button
                type="button"
                class="stat-action-btn"
                @click="handleAdminDashboard"
              >
                View Console →
              </button>
            </div>
          </template>

          <!-- Student Stats -->
          <template v-else>
            <div class="stat-card">
              <span class="stat-number">{{ savedSchoolIds.length }}</span>
              <span class="stat-label">Saved Colleges</span>
              <button
                type="button"
                class="stat-action-btn"
                @click="handleGoToSaved"
              >
                View Saved →
              </button>
            </div>
            <div class="stat-card">
              <span class="stat-number">Active</span>
              <span class="stat-label">Student Status</span>
              <span class="stat-sub">KolehiYohoo</span>
            </div>
          </template>
        </div>

        <!-- Details Section -->
        <div class="profile-details-section">
          <!-- Institution Details -->
          <template v-if="isInstitution">
            <h4 class="section-title">Institution & Contact Details</h4>
            <div class="details-list">
              <div class="detail-row">
                <span class="detail-label">Institution:</span>
                <span class="detail-val">{{ institutionName }}</span>
              </div>
              <div class="detail-row">
                <span class="detail-label">Representative:</span>
                <span class="detail-val">{{ representativeName }}</span>
              </div>
              <div class="detail-row">
                <span class="detail-label">Campus Address:</span>
                <span class="detail-val">{{ institutionAddress }}</span>
              </div>
              <div class="detail-row">
                <span class="detail-label">Contact Number:</span>
                <span class="detail-val">{{ institutionContact }}</span>
              </div>
            </div>
          </template>

          <!-- Admin Details -->
          <template v-else-if="isAdmin">
            <h4 class="section-title">Admin Information</h4>
            <div class="details-list">
              <div class="detail-row">
                <span class="detail-label">Role:</span>
                <span class="detail-val">System Administrator</span>
              </div>
              <div class="detail-row">
                <span class="detail-label">Console Email:</span>
                <span class="detail-val">{{ currentUser?.email }}</span>
              </div>
              <div class="detail-row">
                <span class="detail-label">Access Level:</span>
                <span class="detail-val">Full Privileges</span>
              </div>
            </div>
          </template>

          <!-- Student Details -->
          <template v-else>
            <h4 class="section-title">Academic & Personal Details</h4>
            <div class="details-list">
              <div class="detail-row">
                <span class="detail-label">Current School:</span>
                <span class="detail-val">
                  {{ currentUser?.student?.school_name || 'Not provided' }}
                </span>
              </div>
              <div class="detail-row">
                <span class="detail-label">Current Address:</span>
                <span class="detail-val">
                  {{ currentUser?.student?.address || 'Not provided' }}
                </span>
              </div>
              <div class="detail-row">
                <span class="detail-label">Phone Number:</span>
                <span class="detail-val">
                  {{ currentUser?.phone || currentUser?.student?.contact_no || 'Not provided' }}
                </span>
              </div>
            </div>
          </template>
        </div>

        <!-- Actions -->
        <div class="profile-modal-actions">
          <!-- Institution Actions -->
          <template v-if="isInstitution">
            <div v-if="isInstitutionApproved" class="institution-actions-group">
              <button type="button" class="profile-btn-explore" @click="handleManageUniversity">
                Manage University
              </button>
              <button type="button" class="profile-btn-secondary" @click="handleInstitutionDashboard">
                Dashboard
              </button>
            </div>
            <button v-else type="button" class="profile-btn-explore" @click="handleApplicationStatus">
              View Application Status
            </button>
          </template>

          <!-- Admin Actions -->
          <button v-else-if="isAdmin" type="button" class="profile-btn-explore" @click="handleAdminDashboard">
            Go to Admin Dashboard
          </button>

          <!-- Student Actions -->
          <button v-else type="button" class="profile-btn-explore" @click="handleExploreSchools">
            Explore Schools
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.profile-modal-overlay {
  position: fixed;
  inset: 0;
  z-index: 2200;
  background: rgba(18, 52, 91, 0.55);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  overscroll-behavior: contain;
  animation: profileOverlayFade 0.2s ease-out;
}

.profile-modal-card {
  position: relative;
  background: var(--surface-elevated, #ffffff);
  width: 100%;
  max-width: 440px;
  max-height: calc(100dvh - 40px);
  overflow-y: auto;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  border-radius: 24px;
  border: 1px solid var(--border-modal, transparent);
  box-shadow:
    0 25px 60px -15px rgba(18, 52, 91, 0.35),
    0 0 0 1px rgba(0, 0, 0, 0.05);
  animation: profileSlideIn 0.25s cubic-bezier(0.16, 1, 0.3, 1);
  outline: none;
}

.profile-modal-close {
  position: absolute;
  top: 14px;
  right: 14px;
  z-index: 10;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  border: none;
  background: rgba(255, 255, 255, 0.9);
  color: #475569;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.15);
  transition: all 0.2s ease;
}

.profile-modal-close:hover {
  background: var(--surface-hover);
  color: var(--text);
  transform: rotate(90deg);
}

.profile-hero-banner {
  height: 95px;
  background: linear-gradient(135deg, #12345b 0%, #2563a6 65%, #5c9bd5 100%);
  position: relative;
  padding: 12px 16px;
  display: flex;
  justify-content: flex-end;
  align-items: flex-start;
  transition: background 0.3s ease;
}

.profile-hero-banner.banner-institution {
  background: linear-gradient(135deg, #1e1b4b 0%, #3730a3 50%, #4f46e5 100%);
}

.profile-hero-banner.banner-admin {
  background: linear-gradient(135deg, #450a0a 0%, #7f1d1d 50%, #991b1b 100%);
}

.profile-avatar-badge {
  position: absolute;
  bottom: -32px;
  left: 24px;
  width: 68px;
  height: 68px;
  border-radius: 20px;
  background: var(--surface-elevated, #ffffff);
  border: 4px solid var(--surface-elevated, #ffffff);
  box-shadow: 0 6px 18px rgba(18, 52, 91, 0.18);
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

.avatar-badge-institution {
  color: #4338ca;
  background: #eef2ff;
}

.avatar-badge-admin {
  color: #dc2626;
  background: #fef2f2;
}

.profile-avatar-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 16px;
}

.profile-user-info-row {
  padding: 42px 24px 16px;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
}

.profile-user-details {
  flex: 1;
  text-align: left;
  min-width: 0;
}

.profile-name {
  font-size: 20px;
  font-weight: 700;
  color: var(--text);
  margin-bottom: 2px;
  line-height: 1.25;
  word-break: break-word;
}

.profile-institution-rep {
  font-size: 13px;
  font-weight: 600;
  color: #4338ca;
  margin: 0 0 2px;
  line-height: 1.35;
  word-break: break-word;
}

.profile-email {
  font-size: 13px;
  color: var(--muted);
  margin: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.profile-edit-btn {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  background: var(--input-bg);
  border: 1px solid var(--border);
  color: var(--text);
  font-size: 13px;
  font-weight: 600;
  font-family: inherit;
  padding: 8px 14px;
  border-radius: 10px;
  cursor: pointer;
  transition: all 0.2s ease;
  flex-shrink: 0;
  user-select: none;
}

.profile-edit-btn:hover {
  background: var(--surface-hover);
  border-color: var(--blue-light);
  color: var(--blue);
  transform: translateY(-1px);
  box-shadow: 0 2px 8px rgba(37, 99, 166, 0.12);
}

.profile-stats-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  padding: 0 24px 18px;
}

.stat-card {
  background: var(--input-bg);
  border: 1px solid var(--border);
  border-radius: 14px;
  padding: 14px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  transition: all 0.2s ease;
}

.stat-number {
  font-size: 20px;
  font-weight: 800;
  color: var(--blue-dark);
  line-height: 1.2;
}

.stat-badge {
  font-size: 16px;
  font-weight: 800;
}

.status-approved {
  color: #16a34a !important;
}

.status-pending,
.status-appealed {
  color: #d97706 !important;
}

.status-rejected {
  color: #dc2626 !important;
}

.stat-label {
  font-size: 12px;
  font-weight: 600;
  color: #64748b;
  margin-top: 3px;
}

.stat-action-btn {
  background: none;
  border: none;
  padding: 0;
  margin-top: 6px;
  font-size: 11px;
  font-weight: 700;
  font-family: inherit;
  color: var(--blue);
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  transition: all 0.15s ease;
}

.stat-action-btn:hover {
  color: var(--blue-dark);
  text-decoration: underline;
}

.stat-sub {
  font-size: 11px;
  color: #94a3b8;
  margin-top: 6px;
}

.profile-details-section {
  padding: 0 24px 20px;
  text-align: left;
}

.section-title {
  font-size: 13px;
  font-weight: 700;
  color: var(--muted);
  text-transform: uppercase;
  letter-spacing: 0.5px;
  margin-bottom: 10px;
}

.details-list {
  background: var(--pale);
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.detail-row {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  font-size: 13px;
  gap: 12px;
}

.detail-label {
  color: var(--muted);
  font-weight: 500;
  flex-shrink: 0;
}

.detail-val {
  color: var(--text);
  font-weight: 600;
  text-align: right;
  word-break: break-word;
}

.profile-modal-actions {
  padding: 0 24px 24px;
}

.institution-actions-group {
  display: flex;
  gap: 10px;
  width: 100%;
}

.profile-btn-explore {
  width: 100%;
  flex: 1;
  background: var(--blue);
  color: #ffffff;
  border: none;
  font-size: 14px;
  font-weight: 700;
  font-family: inherit;
  padding: 12px 18px;
  border-radius: 10px;
  cursor: pointer;
  box-shadow: 0 3px 10px rgba(37, 99, 166, 0.25);
  transition: all 0.2s ease;
}

.profile-btn-explore:hover {
  background: var(--blue-dark);
  transform: translateY(-1px);
}

.profile-btn-secondary {
  flex: 1;
  background: #f1f5f9;
  color: #334155;
  border: 1px solid #cbd5e1;
  font-size: 14px;
  font-weight: 700;
  font-family: inherit;
  padding: 12px 16px;
  border-radius: 10px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.profile-btn-secondary:hover {
  background: #e2e8f0;
  color: #0f172a;
}

@keyframes profileOverlayFade {
  from { opacity: 0; }
  to { opacity: 1; }
}

@keyframes profileSlideIn {
  from {
    opacity: 0;
    transform: scale(0.95) translateY(12px);
  }
  to {
    opacity: 1;
    transform: scale(1) translateY(0);
  }
}

/* ==================== Dark Theme Overrides ==================== */
[data-theme='dark'] .profile-modal-close {
  background: var(--surface-hover);
  color: var(--text);
}

[data-theme='dark'] .profile-modal-close:hover {
  background: var(--input-bg);
  color: #ffffff;
}

[data-theme='dark'] .avatar-badge-institution {
  background: rgba(99, 102, 241, 0.2);
  color: #818cf8;
}

[data-theme='dark'] .avatar-badge-admin {
  background: rgba(220, 38, 38, 0.2);
  color: #f87171;
}

[data-theme='dark'] .profile-institution-rep {
  color: #818cf8;
}

[data-theme='dark'] .profile-btn-secondary {
  background: var(--surface-hover);
  border-color: var(--border);
  color: var(--text);
}

[data-theme='dark'] .profile-btn-secondary:hover {
  background: var(--input-bg);
  color: var(--blue);
}
</style>
