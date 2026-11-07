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

function handleFileChange(e) {
  const file = e.target.files?.[0]
  if (file) {
    if (file.size > 10 * 1024 * 1024) {
      appealError.value = 'File exceeds maximum 10MB limit.'
      appealFile.value = null
      return
    }
    appealFile.value = file
    appealError.value = ''
  }
}

async function submitAppeal() {
  if (!appealReason.value.trim()) {
    appealError.value = 'Please provide an explanation for your appeal.'
    return
  }
  if (!appealFile.value) {
    appealError.value = 'Please attach an updated verification document.'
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
      <div class="status-badge" style="background: #fee2e2; color: #dc2626;">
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
      <div class="status-badge" style="background: #fee2e2; color: #dc2626;">
        <span>Application Declined</span>
      </div>

      <p class="status-message" style="color: #991b1b; font-weight: 500;">
        Your institutional application could not be approved at this time.
      </p>

      <div class="details-box" style="border-left: 4px solid #dc2626; margin-bottom: 24px;">
        <h3 style="color: #991b1b;">Reason for Decision</h3>
        <p style="margin: 8px 0 0 0; color: #475569; font-size: 14px;">{{ rejectionReason }}</p>
      </div>

      <!-- Appeal Form -->
      <div class="details-box" style="background: #f8fafc; border: 1px solid #e2e8f0;">
        <h3>Submit an Appeal</h3>
        <p style="font-size: 13px; color: #64748b; margin-top: 4px;">
          If you believe this was an error or you have updated accreditation documents, please submit your appeal below.
        </p>

        <div v-if="appealError" class="modal-error-banner" style="color: #b91c1c; background: #fee2e2; padding: 8px 12px; border-radius: 6px; font-size: 13px; margin: 12px 0;">
          {{ appealError }}
        </div>

        <div style="margin-top: 14px;">
          <label style="display: block; font-size: 13px; font-weight: 600; color: #334155; margin-bottom: 6px;">
            Appeal Explanation
          </label>
          <textarea
            v-model="appealReason"
            rows="3"
            class="edit-input"
            style="width: 100%; border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px; font-family: inherit; font-size: 13px; resize: vertical;"
            placeholder="Explain corrections or provide context regarding your school accreditation..."
          ></textarea>
        </div>

        <div style="margin-top: 14px;">
          <label style="display: block; font-size: 13px; font-weight: 600; color: #334155; margin-bottom: 6px;">
            Supporting Accreditation Document (PDF, PNG, JPG - Max 10MB)
          </label>
          <input
            type="file"
            accept=".pdf,.png,.jpg,.jpeg"
            style="font-size: 13px;"
            @change="handleFileChange"
          />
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
  background: #ffffff;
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

.status-message {
  color: var(--blue-dark);
  font-size: 15px;
  line-height: 1.6;
  margin-bottom: 30px;
  font-weight: 700;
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
