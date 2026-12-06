<script setup>
import { computed, ref } from 'vue'
import { useAuth } from '../composables/useAuth'
import { useNavigation } from '../composables/useNavigation'
import { showToast } from '../composables/useToast'

const { currentUser, isPendingInstitution } = useAuth()
const { showSection } = useNavigation()

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api'

const institutionStatus = computed(() => {
  return currentUser.value?.institution?.status || (isPendingInstitution.value ? 'pending' : 'approved')
})

const rejectionReason = computed(() => {
  return currentUser.value?.institution?.rejection_reason || 'Verification requirements were not fully satisfied.'
})

const repName = computed(() => {
  const inst = currentUser.value?.institution
  if (inst?.first_name || inst?.last_name) {
    return `${inst.first_name || ''} ${inst.last_name || ''}`.trim()
  }
  return currentUser.value?.name || 'Authorized Representative'
})

// Appeal Form State
const appealReason = ref('')
const appealFile = ref(null)
const isSubmittingAppeal = ref(false)
const appealError = ref('')
const appealReasonError = ref('')
const appealFileError = ref('')
const isReasonTouched = ref(false)

function validateAppealReason() {
  if (!appealReason.value.trim()) {
    appealReasonError.value = 'Please provide an explanation for your appeal.'
    return false
  }
  appealReasonError.value = ''
  return true
}

function handleFileChange(e) {
  const file = e.target.files?.[0]
  if (file) {
    if (file.size > 10 * 1024 * 1024) {
      appealFileError.value = 'File exceeds maximum 10MB limit.'
      appealFile.value = null
      return
    }
    appealFile.value = file
    appealFileError.value = ''
    appealError.value = ''
  }
}

async function submitAppeal() {
  appealError.value = ''
  isReasonTouched.value = true
  const validReason = validateAppealReason()
  if (!appealFile.value) {
    appealFileError.value = 'Please attach an updated verification document.'
  } else {
    appealFileError.value = ''
  }

  if (!validReason || !appealFile.value) {
    return
  }

  isSubmittingAppeal.value = true
  appealError.value = ''

  try {
    const token = typeof localStorage !== 'undefined' ? localStorage.getItem('token') : null
    const formData = new FormData()
    formData.append('appeal_reason', appealReason.value.trim())
    formData.append('document', appealFile.value)

    const res = await fetch(`${API_BASE}/institution/appeal`, {
      method: 'POST',
      headers: (token ? { Authorization: `Bearer ${token}` } : {}),
      body: formData,
    })

    const data = await res.json()

    if (!res.ok) {
      throw new Error(data.message || 'Failed to submit appeal')
    }

    if (currentUser.value?.institution) {
      currentUser.value.institution.status = 'appealed'
    }

    showToast('Appeal submitted successfully! Our team will review your document.', 'Appeal Submitted')
    appealReason.value = ''
    appealFile.value = null
  } catch (err) {
    appealError.value = err.message || 'Network error submitting appeal.'
    showToast(appealError.value, 'Error')
  } finally {
    isSubmittingAppeal.value = false
  }
}
</script>

<template>
  <section id="applicationStatusSection" class="status-section">
    <div v-if="!isPendingInstitution && institutionStatus !== 'rejected' && institutionStatus !== 'appealed'" class="status-card">
      <div class="status-badge status-badge-declined">
        <span>Access Restricted</span>
      </div>
      <p class="status-message">
        This section is only accessible to institutions with pending verification requests.
      </p>
      <button type="button" class="primary-btn" @click="showSection('homeSection')">
        Return to Home
      </button>
    </div>

    <!-- Application Rejected State with Appeal Flow (ADMIN-02) -->
    <div v-else-if="institutionStatus === 'rejected'" class="status-card">
      <div class="status-badge status-badge-declined">
        <span>Application Declined</span>
      </div>

      <p class="status-message status-message-declined">
        Your institutional application could not be approved at this time.
      </p>

      <div class="details-box decision-reason-box">
        <h3>Reason for Decision</h3>
        <p class="decision-reason-text">{{ rejectionReason }}</p>
      </div>

      <!-- Appeal Form -->
      <div class="details-box appeal-form-box">
        <h3>Submit an Appeal</h3>
        <p class="appeal-hint">
          If you believe this was an error or you have updated accreditation documents, please submit your appeal below.
        </p>

        <div v-if="appealError" class="appeal-error-banner" role="alert">
          {{ appealError }}
        </div>

        <div style="margin-top: 14px;">
          <label for="appealExplanationInput" class="appeal-field-label">
            Appeal Explanation
          </label>
          <textarea
            id="appealExplanationInput"
            v-model="appealReason"
            rows="3"
            class="edit-input appeal-textarea"
            :class="{ 'has-error': appealReasonError }"
            placeholder="Explain corrections or provide context regarding your school accreditation..."
            @blur="isReasonTouched = true; validateAppealReason()"
            @input="isReasonTouched && validateAppealReason()"
          ></textarea>
          <span v-if="appealReasonError" class="field-error-msg" role="alert">
            {{ appealReasonError }}
          </span>
        </div>

        <div style="margin-top: 14px;">
          <label class="appeal-field-label">
            Supporting Accreditation Document (PDF, PNG, JPG - Max 10MB)
          </label>
          <input
            type="file"
            accept=".pdf,.png,.jpg,.jpeg"
            style="font-size: 13px;"
            @change="handleFileChange"
          />
          <span v-if="appealFileError" class="field-error-msg" role="alert">
            {{ appealFileError }}
          </span>
        </div>

        <button
          type="button"
          class="primary-btn"
          style="margin-top: 18px; width: 100%;"
          :disabled="isSubmittingAppeal"
          @click="submitAppeal"
        >
          {{ isSubmittingAppeal ? 'Submitting Appeal...' : 'Submit Appeal for Review' }}
        </button>
      </div>
    </div>

    <!-- Appeal Submitted State -->
    <div v-else-if="institutionStatus === 'appealed'" class="status-card">
      <div class="status-badge" style="background: #fef3c7; color: #b45309;">
        <span>Appeal Under Review</span>
      </div>

      <p class="status-message">
        Your appeal and supporting documentation have been received and are currently under review by our administration team.
        You will be notified by email once a decision has been reached.
      </p>

      <div class="details-box">
        <h3>Application Summary</h3>
        <div class="details-grid">
          <div class="detail-row">
            <span class="detail-label">Representative:</span>
            <span class="detail-value">{{ repName }}</span>
          </div>
          <div class="detail-row">
            <span class="detail-label">Official Email:</span>
            <span class="detail-value">{{ currentUser?.email }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- Default Pending Review State -->
    <div v-else class="status-card">
      <div class="status-badge">
        <span>Application Under Review</span>
      </div>

      <p class="status-message">
        Your institution application has been submitted and is currently being verified by the
        KolehiYohoo administration team. We'll send you an email once your account is activated.
        Please wait for further notice.
      </p>

      <!-- Details Summary -->
      <div class="details-box">
        <h3>Application Details</h3>
        <div class="details-grid">
          <div class="detail-row">
            <span class="detail-label">Representative:</span>
            <span class="detail-value">{{ repName }}</span>
          </div>
          <div class="detail-row">
            <span class="detail-label">Official Email:</span>
            <span class="detail-value">{{ currentUser?.email }}</span>
          </div>
          <div class="detail-row">
            <span class="detail-label">Contact Phone:</span>
            <span class="detail-value">{{ currentUser?.institution?.contact_no || currentUser?.phone || 'N/A' }}</span>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.status-section {
  display: flex;
  justify-content: center;
  align-items: center;
  padding: 60px 20px;
}

.status-card {
  background: var(--white);
  border-radius: 20px;
  padding: 40px;
  max-width: 680px;
  width: 100%;
  box-shadow: 0 10px 40px rgba(18, 52, 91, 0.08);
  border: 1px solid var(--border);
}

.status-badge {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  background: #fffbeb;
  color: #b45309;
  border: 1px solid #fde68a;
  padding: 6px 14px;
  border-radius: 20px;
  font-size: 13px;
  font-weight: 700;
  margin-bottom: 20px;
}

[data-theme='dark'] .status-badge {
  background: rgba(245, 158, 11, 0.15);
  color: #fbbf24;
  border-color: rgba(245, 158, 11, 0.35);
}

.status-badge-declined {
  background: #fee2e2;
  color: #dc2626;
  border-color: #fecaca;
}

[data-theme='dark'] .status-badge-declined {
  background: rgba(239, 68, 68, 0.15);
  color: #fca5a5;
  border-color: rgba(239, 68, 68, 0.35);
}

.status-message {
  color: var(--blue-dark);
  font-size: 15px;
  line-height: 1.6;
  margin-bottom: 30px;
  font-weight: 700;
}

.status-message-declined {
  color: #991b1b;
  font-weight: 500;
}

[data-theme='dark'] .status-message-declined {
  color: #fca5a5;
}

.decision-reason-box {
  border-left: 4px solid #dc2626;
  margin-bottom: 24px;
  background: var(--pale);
  padding: 16px 20px;
  border-radius: 8px;
}

.decision-reason-box h3 {
  color: #991b1b;
  margin: 0;
  font-size: 15px;
}

[data-theme='dark'] .decision-reason-box h3 {
  color: #fca5a5;
}

.decision-reason-text {
  margin: 8px 0 0 0;
  color: var(--text);
  font-size: 14px;
  line-height: 1.5;
}

.appeal-form-box {
  background: var(--pale);
  border: 1px solid var(--border);
  padding: 20px;
  border-radius: 12px;
}

.appeal-form-box h3 {
  color: var(--text);
  margin: 0;
  font-size: 16px;
}

.appeal-hint {
  font-size: 13px;
  color: var(--muted);
  margin-top: 4px;
  line-height: 1.5;
}

.appeal-field-label {
  display: block;
  font-size: 13px;
  font-weight: 600;
  color: var(--text);
  margin-bottom: 6px;
}

.appeal-textarea {
  width: 100%;
  border: 1px solid var(--border);
  background: var(--input-bg);
  color: var(--text);
  border-radius: 8px;
  padding: 10px;
  font-family: inherit;
  font-size: 13px;
  resize: vertical;
  transition: border-color 0.15s ease, box-shadow 0.15s ease, background-color 0.15s ease;
}

.appeal-error-banner {
  background: #fef2f2;
  border: 1px solid #fecaca;
  color: #dc2626;
  border-radius: 10px;
  padding: 10px 14px;
  font-size: 13px;
  font-weight: 500;
  margin-top: 12px;
}

[data-theme='dark'] .appeal-error-banner {
  background: rgba(239, 68, 68, 0.12);
  border-color: rgba(248, 113, 113, 0.35);
  color: #fca5a5;
}

.step-item {
  display: flex;
  gap: 14px;
  align-items: flex-start;
  position: relative;
}

.step-info strong {
  display: block;
  font-size: 14px;
  color: var(--blue-dark);
}

.step-info p {
  font-size: 13px;
  color: var(--muted);
}

.details-box {
  background: var(--pale);
  border-radius: 12px;
  padding: 20px;
  margin-bottom: 28px;
}

.details-box h3 {
  font-size: 15px;
  color: var(--blue-dark);
  margin-bottom: 14px;
}

.details-grid {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.detail-row {
  display: flex;
  justify-content: space-between;
  font-size: 14px;
}

.detail-label {
  color: var(--muted);
}

.detail-value {
  font-weight: 600;
  color: var(--text);
}

.status-actions {
  display: flex;
  justify-content: flex-end;
}
</style>
