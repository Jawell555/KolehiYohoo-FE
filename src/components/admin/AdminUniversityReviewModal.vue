<script setup>
import { ref, watch } from 'vue'
import { useAdmin } from '../../composables/useAdmin'
import { useToast } from '../../composables/useToast'

const props = defineProps({
  isOpen: {
    type: Boolean,
    default: false,
  },
  university: {
    type: Object,
    default: null,
  },
})

const emit = defineEmits(['close'])

const {
  approveUniversity: useAdminApproveUniversity,
  rejectUniversity: useAdminRejectUniversity,
} = useAdmin()
const { showToast } = useToast()

const isUniversityRejecting = ref(false)
const isUniversityApproving = ref(false)
const universityRejectionReason = ref('')

watch(
  () => props.isOpen,
  (open) => {
    if (open) {
      universityRejectionReason.value = ''
    }
  },
)

function universityId(university) {
  return university?.id ?? university?.university_id
}

function institutionName(university) {
  return (
    university?.institution?.institution_name ||
    university?.institution?.name ||
    university?.institution?.user?.email ||
    'Institution not specified'
  )
}

function handleClose() {
  if (isUniversityApproving.value || isUniversityRejecting.value) return
  universityRejectionReason.value = ''
  emit('close')
}

async function handleApprove() {
  const id = universityId(props.university)
  if (!id || isUniversityApproving.value || isUniversityRejecting.value) return
  isUniversityApproving.value = true
  const result = await useAdminApproveUniversity(id)
  isUniversityApproving.value = false
  showToast(result.message, result.success ? 'Success' : 'Error')
  if (result.success) handleClose()
}

async function handleReject() {
  const id = universityId(props.university)
  if (!id || !universityRejectionReason.value.trim() || isUniversityApproving.value || isUniversityRejecting.value) return
  isUniversityRejecting.value = true
  const result = await useAdminRejectUniversity(id, universityRejectionReason.value.trim())
  isUniversityRejecting.value = false
  showToast(result.message, result.success ? 'Success' : 'Error')
  if (result.success) handleClose()
}
</script>

<template>
  <Teleport to="body">
    <div
      v-if="isOpen && university"
      class="admin-modal-overlay"
      @click.self="handleClose"
    >
      <div class="admin-modal-card review-modal-card">
        <div class="modal-header">
          <div>
            <span class="modal-badge-pending">PENDING APPROVAL</span>
            <h3>Review University Application</h3>
          </div>
          <button type="button" class="modal-close-btn" @click="handleClose">✕</button>
        </div>

        <div class="review-details">
          <div class="review-row">
            <span class="detail-label">University Name</span>
            <strong class="detail-value text-lg">{{ university.name }}</strong>
          </div>
          <div class="review-row">
            <span class="detail-label">Institution</span>
            <span class="detail-value">{{ institutionName(university) }}</span>
          </div>
          <div class="review-row">
            <span class="detail-label">Abbreviation</span>
            <span class="detail-value">{{ university.abbreviation || 'Not specified' }}</span>
          </div>
          <div class="review-row">
            <span class="detail-label">Institution Type</span>
            <span class="detail-value">{{ university.institution_type || 'Not specified' }}</span>
          </div>
          <div class="review-row">
            <span class="detail-label">Address</span>
            <span class="detail-value">{{ university.address || 'Not specified' }}</span>
          </div>
          <div class="review-row">
            <span class="detail-label">Website</span>
            <a
              v-if="university.website"
              class="detail-value"
              :href="university.website"
              target="_blank"
              rel="noopener noreferrer"
            >
              {{ university.website }}
            </a>
            <span v-else class="detail-value">Not specified</span>
          </div>
          <div v-if="university.courses?.length" class="review-row">
            <span class="detail-label">Programs</span>
            <span class="detail-value">
              {{ university.courses.map((course) => course.name).join(', ') }}
            </span>
          </div>
        </div>

        <div class="review-row reject-form">
          <label class="detail-label" for="university-rejection-reason">
            Reason for declining <span class="required-star">*</span>
          </label>
          <textarea
            id="university-rejection-reason"
            v-model="universityRejectionReason"
            rows="3"
            maxlength="1000"
            required
            placeholder="Explain why this university submission cannot be approved."
          ></textarea>
        </div>

        <div class="modal-actions review-actions">
          <button
            type="button"
            class="btn-decline"
            :disabled="isUniversityApproving || isUniversityRejecting || !universityRejectionReason.trim()"
            @click="handleReject"
          >
            <span v-if="isUniversityRejecting" class="btn-spinner"></span>
            {{ isUniversityRejecting ? 'Declining...' : 'Confirm Decline' }}
          </button>
          <button
            type="button"
            class="btn-approve"
            :disabled="isUniversityApproving || isUniversityRejecting"
            @click="handleApprove"
          >
            <span v-if="isUniversityApproving" class="btn-spinner"></span>
            {{ isUniversityApproving ? 'Approving...' : 'Approve University' }}
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.admin-modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.6);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1100;
  padding: 20px;
}

.review-modal-card {
  background: #ffffff;
  border-radius: 20px;
  width: 100%;
  max-width: 540px;
  max-height: 90vh;
  overflow-y: auto;
  box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25);
  animation: modalEnter 0.2s ease-out;
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  padding: 20px 24px;
  border-bottom: 1px solid #e2e8f0;
}

.modal-badge-pending {
  display: inline-block;
  background: #fef3c7;
  color: #b45309;
  font-size: 11px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 4px;
  letter-spacing: 0.5px;
  margin-bottom: 4px;
}

.modal-header h3 {
  font-size: 18px;
  font-weight: 700;
  color: var(--text);
  margin: 0;
}

.modal-close-btn {
  background: none;
  border: none;
  font-size: 18px;
  color: var(--muted);
  cursor: pointer;
  padding: 4px;
  border-radius: 6px;
  transition: all 0.2s;
}

.modal-close-btn:hover {
  background: #f1f5f9;
  color: var(--text);
}

.review-details {
  padding: 20px 24px 10px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.review-row {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.detail-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--muted);
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.detail-value {
  font-size: 14px;
  color: var(--text);
}

.detail-value.text-lg {
  font-size: 16px;
  color: var(--blue-dark);
}

.reject-form {
  padding: 10px 24px 20px;
}

.reject-form textarea {
  width: 100%;
  padding: 10px 14px;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  font-size: 13px;
  font-family: inherit;
  outline: none;
  transition: all 0.2s;
  resize: vertical;
}

.reject-form textarea:focus {
  border-color: #dc2626;
  box-shadow: 0 0 0 3px rgba(220, 38, 38, 0.15);
}

.required-star {
  color: #dc2626;
}

.review-actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  padding: 16px 24px;
  background: #f8fafc;
  border-top: 1px solid #e2e8f0;
  border-bottom-left-radius: 20px;
  border-bottom-right-radius: 20px;
}

.btn-decline {
  background: #ffffff;
  border: 1px solid #f87171;
  color: #dc2626;
  font-size: 13px;
  font-weight: 600;
  padding: 9px 18px;
  border-radius: 8px;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 6px;
  transition: all 0.2s;
}

.btn-decline:hover {
  background: #fef2f2;
}

.btn-decline:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-approve {
  background: #16a34a;
  border: none;
  color: #ffffff;
  font-size: 13px;
  font-weight: 600;
  padding: 9px 20px;
  border-radius: 8px;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 6px;
  transition: all 0.2s;
}

.btn-approve:hover {
  background: #15803d;
}

.btn-approve:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-spinner {
  width: 14px;
  height: 14px;
  border: 2px solid rgba(255, 255, 255, 0.4);
  border-top-color: #ffffff;
  border-radius: 50%;
  display: inline-block;
  animation: btnSpin 0.7s linear infinite;
}

.btn-decline .btn-spinner {
  border-color: rgba(220, 38, 38, 0.2);
  border-top-color: #dc2626;
}

@keyframes modalEnter {
  from {
    opacity: 0;
    transform: scale(0.95);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}

@keyframes btnSpin {
  to {
    transform: rotate(360deg);
  }
}
</style>
