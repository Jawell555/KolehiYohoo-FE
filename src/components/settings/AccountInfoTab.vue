<script setup>
import { computed, ref } from 'vue'
import { useAuth } from '../../composables/useAuth'
import { useToast } from '../../composables/useToast'
import { useDialogFocus } from '../../composables/useDialogFocus'
import { api } from '../../services/api'
import OtpInput from '../OtpInput.vue'

const emit = defineEmits(['edit'])

const { currentUser } = useAuth()
const { showToast } = useToast()

// Verification flow state (ACCOUNT-02)
const isVerifyingModalOpen = ref(false)
const isSendingVerification = ref(false)
const isSubmittingVerification = ref(false)
const verificationOtp = ref('')
const verificationError = ref('')
const verifyDialogRef = ref(null)

useDialogFocus(verifyDialogRef, isVerifyingModalOpen, () => {
  isVerifyingModalOpen.value = false
})

async function handleSendVerification() {
  if (isSendingVerification.value) return
  isSendingVerification.value = true
  verificationError.value = ''
  try {
    const res = await api.post('/user/send-email-verification')
    showToast(res.message || 'Verification code sent to your email!', 'Code Sent')
    isVerifyingModalOpen.value = true
    verificationOtp.value = ''
  } catch (err) {
    showToast(err.message || 'Failed to send verification code.', 'Error')
  } finally {
    isSendingVerification.value = false
  }
}

async function handleVerifyOtp() {
  if (isSubmittingVerification.value) return
  const code = verificationOtp.value.trim()
  if (!/^\d{6}$/.test(code)) {
    verificationError.value = 'Please enter the complete 6-digit code.'
    return
  }

  isSubmittingVerification.value = true
  verificationError.value = ''

  try {
    const res = await api.post('/user/verify-email', { otp: code })
    showToast(res.message || 'Email verified successfully!', 'Verified')
    if (currentUser.value) {
      currentUser.value.email_verified_at = new Date().toISOString()
      currentUser.value.email_verified = true
    }
    isVerifyingModalOpen.value = false
  } catch (err) {
    verificationError.value = err.message || 'Invalid or expired verification code.'
  } finally {
    isSubmittingVerification.value = false
  }
}

// Role identification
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

// Institution-specific computed values
const institutionName = computed(() => {
  return (currentUser.value?.institution?.institution_name || '').trim()
})

const institutionStatus = computed(() => {
  if (currentUser.value?.institution?.is_approved) {
    return 'approved'
  }
  return currentUser.value?.institution?.status || 'pending'
})

const documentName = computed(() => {
  return (currentUser.value?.institution?.document_original_name || '').trim()
})

// Shared & Student Computed Data
const displayFirstName = computed(() => {
  if (currentUser.value?.student?.first_name) {
    return currentUser.value.student.first_name.trim()
  }
  if (currentUser.value?.institution?.first_name) {
    return currentUser.value.institution.first_name.trim()
  }
  const name = currentUser.value?.admin?.name || currentUser.value?.name
  if (!name || name.includes('@')) return ''
  return name.split(' ')[0].trim()
})

const displayLastName = computed(() => {
  if (currentUser.value?.student?.last_name) {
    return currentUser.value.student.last_name.trim()
  }
  if (currentUser.value?.institution?.last_name) {
    return currentUser.value.institution.last_name.trim()
  }
  const name = currentUser.value?.admin?.name || currentUser.value?.name
  if (!name || name.includes('@')) return ''
  return name.split(' ').slice(1).join(' ').trim()
})

const displayAddress = computed(() => {
  return (
    currentUser.value?.student?.address ||
    currentUser.value?.institution?.address ||
    ''
  ).trim()
})

const displaySchool = computed(() => {
  return (currentUser.value?.student?.school_name || '').trim()
})

const userEmail = computed(() => {
  return (currentUser.value?.email || '').trim()
})

const displayPhone = computed(() => {
  return (
    currentUser.value?.phone ||
    currentUser.value?.student?.contact_no ||
    currentUser.value?.institution?.contact_no ||
    ''
  ).trim()
})

const isEmailVerified = computed(() => {
  return !!(currentUser.value?.email_verified || currentUser.value?.email_verified_at)
})
</script>

<template>
  <div class="tab-panel">
    <!-- ==================== INSTITUTION ACCOUNT VIEW ==================== -->
    <template v-if="isInstitution">
      <!-- Subgroup 1: Institution Details -->
      <div class="settings-group">
        <h2 class="group-heading">Institution Profile</h2>

        <!-- Institution Name Row -->
        <div class="roblox-setting-row">
          <div class="row-info">
            <span class="row-label">Institution Name:</span>
            <span v-if="institutionName" class="row-value bold-value">{{ institutionName }}</span>
            <button
              v-else
              type="button"
              class="row-add-link"
              @click="emit('edit', 'institutionName')"
            >
              Add Institution Name
            </button>
          </div>
          <button
            v-if="institutionName"
            type="button"
            class="row-edit-btn"
            title="Edit Institution Name"
            aria-label="Edit Institution Name"
            @click="emit('edit', 'institutionName')"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
            </svg>
          </button>
        </div>

        <!-- Campus Address Row -->
        <div class="roblox-setting-row">
          <div class="row-info">
            <span class="row-label">Campus Address:</span>
            <span v-if="displayAddress" class="row-value">{{ displayAddress }}</span>
            <button
              v-else
              type="button"
              class="row-add-link"
              @click="emit('edit', 'address')"
            >
              Add Campus Address
            </button>
          </div>
          <button
            v-if="displayAddress"
            type="button"
            class="row-edit-btn"
            title="Edit Campus Address"
            aria-label="Edit Campus Address"
            @click="emit('edit', 'address')"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
            </svg>
          </button>
        </div>

        <!-- Verification Status Row -->
        <div class="roblox-setting-row">
          <div class="row-info">
            <span class="row-label">Status:</span>
            <span
              v-if="institutionStatus === 'approved'"
              class="status-pill-badge pill-approved"
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              Verified & Approved Institution
            </span>
            <span
              v-else-if="institutionStatus === 'pending'"
              class="status-pill-badge pill-pending"
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
              Pending Admin Verification
            </span>
            <span
              v-else
              class="status-pill-badge pill-rejected"
            >
              Application Rejected
            </span>
          </div>
        </div>

        <!-- Accreditation Document Row -->
        <div v-if="documentName" class="roblox-setting-row">
          <div class="row-info">
            <span class="row-label">Accreditation:</span>
            <span class="document-pill">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
              </svg>
              <span>{{ documentName }}</span>
            </span>
          </div>
        </div>
      </div>

      <div class="settings-card-divider"></div>

      <!-- Subgroup 2: Authorized Representative -->
      <div class="settings-group">
        <h2 class="group-heading">Authorized Representative</h2>

        <!-- Representative First Name -->
        <div class="roblox-setting-row">
          <div class="row-info">
            <span class="row-label">First Name:</span>
            <span v-if="displayFirstName" class="row-value">{{ displayFirstName }}</span>
            <button
              v-else
              type="button"
              class="row-add-link"
              @click="emit('edit', 'firstName')"
            >
              Add Representative First Name
            </button>
          </div>
          <button
            v-if="displayFirstName"
            type="button"
            class="row-edit-btn"
            title="Edit Representative First Name"
            aria-label="Edit Representative First Name"
            @click="emit('edit', 'firstName')"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
            </svg>
          </button>
        </div>

        <!-- Representative Last Name -->
        <div class="roblox-setting-row">
          <div class="row-info">
            <span class="row-label">Last Name:</span>
            <span v-if="displayLastName" class="row-value">{{ displayLastName }}</span>
            <button
              v-else
              type="button"
              class="row-add-link"
              @click="emit('edit', 'lastName')"
            >
              Add Representative Last Name
            </button>
          </div>
          <button
            v-if="displayLastName"
            type="button"
            class="row-edit-btn"
            title="Edit Representative Last Name"
            aria-label="Edit Representative Last Name"
            @click="emit('edit', 'lastName')"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
            </svg>
          </button>
        </div>

        <!-- Representative Contact Number -->
        <div class="roblox-setting-row">
          <div class="row-info">
            <span class="row-label">Contact Number:</span>
            <span v-if="displayPhone" class="row-value">{{ displayPhone }}</span>
            <button
              v-else
              type="button"
              class="row-add-link"
              @click="emit('edit', 'phone')"
            >
              Add Contact Number
            </button>
          </div>
          <button
            v-if="displayPhone"
            type="button"
            class="row-edit-btn"
            title="Edit Contact Number"
            aria-label="Edit Contact Number"
            @click="emit('edit', 'phone')"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
            </svg>
          </button>
        </div>
      </div>

      <div class="settings-card-divider"></div>

      <!-- Subgroup 3: Security & Credentials -->
      <div class="settings-group">
        <h2 class="group-heading">Security & Credentials</h2>

        <!-- Official Email Row -->
        <div class="roblox-setting-row">
          <div class="row-info">
            <span class="row-label">Official Email:</span>
            <span v-if="userEmail" class="row-value">{{ userEmail }}</span>
            <button
              v-else
              type="button"
              class="row-add-link"
              @click="emit('edit', 'email')"
            >
              Add Email
            </button>

            <!-- Verify button -->
            <button
              v-if="userEmail && !isEmailVerified"
              type="button"
              class="verify-btn-red"
              :disabled="isSendingVerification"
              title="Click to receive a verification code"
              @click="handleSendVerification"
            >
              {{ isSendingVerification ? 'Sending...' : 'Verify' }}
            </button>

            <!-- Verified badge -->
            <span v-else-if="userEmail && isEmailVerified" class="verified-pill">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              Verified
            </span>
          </div>
          <button
            v-if="userEmail"
            type="button"
            class="row-edit-btn"
            title="Edit Official Email"
            aria-label="Edit Official Email"
            @click="emit('edit', 'email')"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
            </svg>
          </button>
        </div>

        <!-- Password Row -->
        <div class="roblox-setting-row">
          <div class="row-info">
            <span class="row-label">Password:</span>
            <span class="row-value password-dots">••••••••</span>
          </div>
          <button
            type="button"
            class="row-edit-btn"
            title="Change Password"
            aria-label="Change Password"
            @click="emit('edit', 'password')"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
            </svg>
          </button>
        </div>
      </div>
    </template>

    <!-- ==================== STUDENT / STANDARD USER VIEW ==================== -->
    <template v-else>
      <!-- Subgroup 1: Personal -->
      <div class="settings-group">
        <h2 class="group-heading">Personal Information</h2>

        <!-- First Name Row -->
        <div class="roblox-setting-row">
          <div class="row-info">
            <span class="row-label">First Name:</span>
            <span v-if="displayFirstName" class="row-value">{{ displayFirstName }}</span>
            <button
              v-else
              type="button"
              class="row-add-link"
              @click="emit('edit', 'firstName')"
            >
              Add First Name
            </button>
          </div>
          <button
            v-if="displayFirstName"
            type="button"
            class="row-edit-btn"
            title="Edit First Name"
            aria-label="Edit First Name"
            @click="emit('edit', 'firstName')"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
            </svg>
          </button>
        </div>

        <!-- Last Name Row -->
        <div class="roblox-setting-row">
          <div class="row-info">
            <span class="row-label">Last Name:</span>
            <span v-if="displayLastName" class="row-value">{{ displayLastName }}</span>
            <button
              v-else
              type="button"
              class="row-add-link"
              @click="emit('edit', 'lastName')"
            >
              Add Last Name
            </button>
          </div>
          <button
            v-if="displayLastName"
            type="button"
            class="row-edit-btn"
            title="Edit Last Name"
            aria-label="Edit Last Name"
            @click="emit('edit', 'lastName')"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
            </svg>
          </button>
        </div>

        <!-- Address Row -->
        <div class="roblox-setting-row">
          <div class="row-info">
            <span class="row-label">Home Address:</span>
            <span v-if="displayAddress" class="row-value">{{ displayAddress }}</span>
            <button
              v-else
              type="button"
              class="row-add-link"
              @click="emit('edit', 'address')"
            >
              Add Home Address
            </button>
          </div>
          <button
            v-if="displayAddress"
            type="button"
            class="row-edit-btn"
            title="Edit Address"
            aria-label="Edit Address"
            @click="emit('edit', 'address')"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
            </svg>
          </button>
        </div>

        <!-- Current School Row -->
        <div class="roblox-setting-row">
          <div class="row-info">
            <span class="row-label">Current School:</span>
            <span v-if="displaySchool" class="row-value">{{ displaySchool }}</span>
            <button
              v-else
              type="button"
              class="row-add-link"
              @click="emit('edit', 'schoolName')"
            >
              Add Current School
            </button>
          </div>
          <button
            v-if="displaySchool"
            type="button"
            class="row-edit-btn"
            title="Edit Current School"
            aria-label="Edit Current School"
            @click="emit('edit', 'schoolName')"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
            </svg>
          </button>
        </div>
      </div>

      <div class="settings-card-divider"></div>

      <!-- Subgroup 2: Security & Contact -->
      <div class="settings-group">
        <h2 class="group-heading">Security & Contact</h2>

        <!-- Email Row -->
        <div class="roblox-setting-row">
          <div class="row-info">
            <span class="row-label">Email:</span>
            <span v-if="userEmail" class="row-value">{{ userEmail }}</span>
            <button
              v-else
              type="button"
              class="row-add-link"
              @click="emit('edit', 'email')"
            >
              Add Email
            </button>

            <!-- Verify button -->
            <button
              v-if="userEmail && !isEmailVerified"
              type="button"
              class="verify-btn-red"
              :disabled="isSendingVerification"
              title="Click to receive a verification code"
              @click="handleSendVerification"
            >
              {{ isSendingVerification ? 'Sending...' : 'Verify' }}
            </button>

            <!-- Verified badge -->
            <span v-else-if="userEmail && isEmailVerified" class="verified-pill">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              Verified
            </span>
          </div>
          <button
            v-if="userEmail"
            type="button"
            class="row-edit-btn"
            title="Edit Email"
            aria-label="Edit Email"
            @click="emit('edit', 'email')"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
            </svg>
          </button>
        </div>

        <!-- Phone Number Row -->
        <div class="roblox-setting-row">
          <div class="row-info">
            <span class="row-label">Phone Number:</span>
            <span v-if="displayPhone" class="row-value">{{ displayPhone }}</span>
            <button
              v-else
              type="button"
              class="row-add-link"
              @click="emit('edit', 'phone')"
            >
              Add Phone Number
            </button>
          </div>
          <button
            v-if="displayPhone"
            type="button"
            class="row-edit-btn"
            title="Edit Phone Number"
            aria-label="Edit Phone Number"
            @click="emit('edit', 'phone')"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
            </svg>
          </button>
        </div>

        <!-- Password Row -->
        <div class="roblox-setting-row">
          <div class="row-info">
            <span class="row-label">Password:</span>
            <span class="row-value password-dots">••••••••</span>
          </div>
          <button
            type="button"
            class="row-edit-btn"
            title="Change Password"
            aria-label="Change Password"
            @click="emit('edit', 'password')"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
            </svg>
          </button>
        </div>
      </div>
    </template>

    <!-- Email Verification Modal Dialog (ACCOUNT-02) -->
    <Teleport to="body">
      <div
        v-if="isVerifyingModalOpen"
        class="admin-modal-overlay"
        role="dialog"
        aria-modal="true"
        aria-labelledby="accountVerifyModalTitle"
        style="position: fixed; inset: 0; background: rgba(0,0,0,0.5); display: flex; align-items: center; justify-content: center; z-index: 1000; overscroll-behavior: contain;"
        @click.self="isVerifyingModalOpen = false"
      >
        <div
          ref="verifyDialogRef"
          tabindex="-1"
          class="status-card"
          style="max-width: 440px; margin: 20px; padding: 28px; background: var(--surface-elevated, #fff); color: var(--text); border: 1px solid var(--border); border-radius: 16px; box-shadow: 0 20px 40px rgba(0,0,0,0.2); overscroll-behavior: contain; outline: none;"
        >
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
            <h3 id="accountVerifyModalTitle" style="margin: 0; font-size: 18px; color: var(--blue-dark);">Verify Your Email</h3>
            <button
              type="button"
              style="background: transparent; border: none; font-size: 18px; cursor: pointer; color: var(--muted);"
              aria-label="Close verification modal"
              @click="isVerifyingModalOpen = false"
            >
              ✕
            </button>
          </div>

          <p style="font-size: 13px; color: var(--muted); margin: 0 0 16px 0;">
            A 6-digit verification code has been sent to <strong>{{ userEmail }}</strong>. Enter the code below to verify your account.
          </p>

          <div v-if="verificationError" id="account-verification-error" role="alert" style="background: #fee2e2; color: #b91c1c; padding: 8px 12px; border-radius: 6px; font-size: 13px; margin-bottom: 14px;">
            {{ verificationError }}
          </div>

          <div style="margin-bottom: 16px;">
            <OtpInput
              id="accountVerificationCode"
              v-model="verificationOtp"
              :disabled="isSubmittingVerification"
              :invalid="!!verificationError"
              :described-by="verificationError ? 'account-verification-error' : undefined"
              @submit="handleVerifyOtp"
            />
          </div>

          <div style="display: flex; gap: 10px;">
            <button
              type="button"
              style="flex: 1; padding: 10px; border: 1px solid var(--border); background: var(--white); color: var(--text); border-radius: 8px; font-weight: 600; cursor: pointer;"
              @click="isVerifyingModalOpen = false"
            >
              Cancel
            </button>
            <button
              type="button"
              class="primary-btn"
              style="flex: 1; padding: 10px; border: none; background: #2563eb; color: #fff; border-radius: 8px; font-weight: 600; cursor: pointer;"
              :disabled="isSubmittingVerification || !/^\d{6}$/.test(verificationOtp)"
              @click="handleVerifyOtp"
            >
              {{ isSubmittingVerification ? 'Verifying...' : 'Confirm' }}
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
.settings-group {
  margin-bottom: 20px;
}

.group-heading {
  font-size: 22px;
  font-weight: 800;
  color: var(--blue-dark);
  margin: 0 0 18px;
  letter-spacing: -0.3px;
}

.settings-card-divider {
  height: 1px;
  background: var(--border, #eef2f6);
  margin: 28px 0 24px;
}

.roblox-setting-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 13px 0;
  border-bottom: 1px solid var(--border, #f8fafc);
}

.row-info {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  flex-wrap: wrap;
}

.row-label {
  font-weight: 700;
  color: var(--text);
  min-width: 140px;
}

.row-value {
  color: var(--text);
  font-weight: 500;
}

.bold-value {
  font-weight: 700;
  color: var(--blue-dark);
}

.row-add-link {
  background: none;
  border: none;
  padding: 0;
  color: var(--blue);
  font-family: inherit;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  text-decoration: none;
  display: inline-flex;
  align-items: center;
  transition: color 0.15s ease, text-decoration 0.15s ease;
}

.row-add-link:hover {
  text-decoration: underline;
  color: var(--blue-dark);
}

.password-dots {
  letter-spacing: 2px;
  font-size: 15px;
}

.status-pill-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11.5px;
  font-weight: 700;
  padding: 3px 10px;
  border-radius: 999px;
}

.pill-approved {
  background: #dcfce7;
  color: #15803d;
  border: 1px solid #bbf7d0;
}

.pill-pending {
  background: #fef3c7;
  color: #92400e;
  border: 1px solid #fde68a;
}

.pill-rejected {
  background: #fee2e2;
  color: #b91c1c;
  border: 1px solid #fecaca;
}

.document-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: #f8fafc;
  color: var(--blue-dark);
  border: 1px solid #cbd5e1;
  padding: 4px 10px;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 600;
}

.verify-btn-red {
  background: #dc2626;
  color: #ffffff;
  border: none;
  font-size: 11px;
  font-weight: 700;
  padding: 3px 9px;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.15s ease;
  box-shadow: 0 1px 3px rgba(220, 38, 38, 0.3);
  font-family: inherit;
  display: inline-flex;
  align-items: center;
}

.verify-btn-red:hover {
  background: #b91c1c;
  transform: translateY(-1px);
}

.verify-btn-red:disabled {
  opacity: 0.85;
  cursor: default;
  transform: none;
  box-shadow: none;
}

.verified-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  background: var(--input-bg, #f1f5f9);
  color: var(--text, #0f172a);
  border: 1px solid var(--border, #e2e8f0);
  font-size: 11px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 999px;
}

.verified-pill svg {
  color: #16a34a;
}

.row-edit-btn {
  background: none;
  border: none;
  color: var(--muted, #64748b);
  cursor: pointer;
  padding: 6px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.15s ease;
}

.row-edit-btn:hover {
  background: var(--surface-hover, #f1f5f9);
  color: var(--blue);
  transform: scale(1.05);
}

[data-theme='dark'] .document-pill {
  background: var(--input-bg);
  border-color: var(--border);
  color: var(--text);
}

[data-theme='dark'] .pill-approved {
  background: rgba(34, 197, 94, 0.15);
  color: #4ade80;
  border-color: rgba(74, 222, 128, 0.3);
}

[data-theme='dark'] .pill-pending {
  background: rgba(245, 158, 11, 0.15);
  color: #fbbf24;
  border-color: rgba(251, 191, 36, 0.3);
}

[data-theme='dark'] .pill-rejected {
  background: rgba(239, 68, 68, 0.15);
  color: #f87171;
  border-color: rgba(248, 113, 113, 0.3);
}

[data-theme='dark'] .verified-pill {
  background: rgba(255, 255, 255, 0.05);
  border-color: var(--border);
  color: var(--text);
}

[data-theme='dark'] .row-edit-btn:hover {
  background: var(--surface-hover);
  color: var(--blue-light);
}

@media (max-width: 768px) {
  .row-label {
    min-width: 110px;
  }
}
</style>
