<script setup>
import { computed, nextTick, onUnmounted, ref, watch } from 'vue'
import { useAdmin } from '../../composables/useAdmin'
import { useToast } from '../../composables/useToast'
import { useDialogFocus } from '../../composables/useDialogFocus'
import { api } from '../../services/api'

const props = defineProps({
  isOpen: {
    type: Boolean,
    default: false,
  },
  request: {
    type: Object,
    default: null,
  },
})

const emit = defineEmits(['close'])

const { approveRequest, rejectRequest } = useAdmin()
const { showToast } = useToast()

const isApproving = ref(false)
const isDeclining = ref(false)
const isLoadingDoc = ref(false)
const isLoadingAppealDoc = ref(false)

function isProtectedDocumentUrl(url) {
  return /\/api\/admin\/institutions\/\d+\/(?:appeal-)?document(?:\?|$)/i.test(url)
}

/**
 * Manage inline preview state (direct Cloudinary URL or authenticated blob fallback)
 * for a single proof document slot.
 */
function createDocumentPreview(getUrl, getOriginalName, getApiEndpoint) {
  const previewUrl = ref('')
  const error = ref('')
  const isLoading = ref(false)
  const legacyBlobMime = ref('')
  let activeBlobUrl = null

  function cleanup() {
    if (activeBlobUrl) {
      window.URL.revokeObjectURL(activeBlobUrl)
      activeBlobUrl = null
    }
  }

  onUnmounted(cleanup)

  const isPdf = computed(() => {
    if (legacyBlobMime.value === 'application/pdf') return true
    const source = (getOriginalName() || getUrl() || '').toLowerCase()
    return /\.pdf(\?|$)/.test(source)
  })

  const isImage = computed(() => {
    if (legacyBlobMime.value.startsWith('image/')) return true
    const source = (getOriginalName() || getUrl() || '').toLowerCase()
    return /\.(png|jpe?g|webp|gif)(\?|$)/.test(source)
  })

  watch(
    [() => props.isOpen, () => props.request?.institution_id, getUrl],
    async ([open, institutionId, docUrl]) => {
      cleanup()
      previewUrl.value = ''
      error.value = ''
      legacyBlobMime.value = ''

      if (!open || !institutionId || !docUrl) return

      if (
        (docUrl.startsWith('http://') || docUrl.startsWith('https://')) &&
        !isProtectedDocumentUrl(docUrl)
      ) {
        previewUrl.value = docUrl
        return
      }

      isLoading.value = true
      try {
        const blob = await api.get(getApiEndpoint(institutionId), {
          headers: { Accept: 'application/pdf, image/*' },
          responseType: 'blob',
        })
        if (!props.isOpen || props.request?.institution_id !== institutionId) return
        legacyBlobMime.value = blob.type || ''
        activeBlobUrl = window.URL.createObjectURL(blob)
        previewUrl.value = activeBlobUrl
      } catch (err) {
        error.value = err.message || 'Unable to load document preview.'
      } finally {
        isLoading.value = false
      }
    },
    { immediate: true },
  )

  return { previewUrl, error, isLoading, isPdf, isImage }
}

const initialDoc = createDocumentPreview(
  () => props.request?.document_url || '',
  () => props.request?.document_original_name || '',
  (id) => `/admin/institutions/${id}/document`,
)

const appealOriginalName = computed(
  () =>
    props.request?.appeal_document_original_name ||
    props.request?.appeals?.[0]?.document_original_name ||
    '',
)

const appealDoc = createDocumentPreview(
  () => props.request?.appeal_document_url || '',
  () => appealOriginalName.value,
  (id) => `/admin/institutions/${id}/appeal-document`,
)

function formatDate(iso) {
  if (!iso) return ''
  try {
    return new Date(iso).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return ''
  }
}

async function openProtectedDocument(endpoint, loadingRef, errorFallback) {
  if (!props.request?.institution_id || loadingRef.value) return
  const preview = window.open('', '_blank')
  if (!preview) {
    showToast('Allow pop-ups to preview this document.', 'Preview Blocked')
    return
  }
  preview.opener = null
  loadingRef.value = true
  try {
    const blob = await api.get(`/admin/institutions/${props.request.institution_id}/${endpoint}`, {
      headers: { Accept: 'application/pdf, image/*' },
      responseType: 'blob',
    })
    const url = window.URL.createObjectURL(blob)
    if (!preview.closed) preview.location.replace(url)
    setTimeout(() => window.URL.revokeObjectURL(url), 60000)
  } catch (err) {
    preview.close()
    showToast(err.message || errorFallback, 'Error')
  } finally {
    loadingRef.value = false
  }
}

function viewAppealDocument() {
  return openProtectedDocument('appeal-document', isLoadingAppealDoc, 'Error opening appeal document')
}

function viewDocument() {
  return openProtectedDocument('document', isLoadingDoc, 'Error opening document')
}

async function handleApprove() {
  if (!props.request?.institution_id || isApproving.value || isDeclining.value) return
  isApproving.value = true
  try {
    const result = await approveRequest(props.request.institution_id)
    if (result.success) {
      showToast(`Approved ${props.request.institution_name}`, 'Success')
      emit('close')
    } else {
      showToast(result.message || 'Failed to approve request', 'Error')
    }
  } finally {
    isApproving.value = false
  }
}

const isDeclineFormOpen = ref(false)
const rejectionReason = ref('')
const rejectionError = ref('')
const rejectionInputRef = ref(null)

function resetDeclineForm() {
  isDeclineFormOpen.value = false
  rejectionReason.value = ''
  rejectionError.value = ''
}

watch(
  [() => props.isOpen, () => props.request?.institution_id],
  () => {
    resetDeclineForm()
  },
)

async function startDecline() {
  if (isApproving.value || isDeclining.value) return
  isDeclineFormOpen.value = true
  rejectionError.value = ''
  await nextTick()
  rejectionInputRef.value?.focus()
}

function cancelDecline() {
  if (isDeclining.value) return
  resetDeclineForm()
}

async function handleReject() {
  if (!props.request?.institution_id || isApproving.value || isDeclining.value) return

  const trimmedReason = rejectionReason.value.trim()
  if (trimmedReason.length < 5) {
    rejectionError.value = 'Please enter at least 5 characters explaining the reason for declining.'
    rejectionInputRef.value?.focus()
    return
  }

  rejectionError.value = ''
  isDeclining.value = true
  try {
    const result = await rejectRequest(props.request.institution_id, trimmedReason)
    if (result.success) {
      showToast(result.message || `Declined ${props.request.institution_name}`, 'Success')
      resetDeclineForm()
      emit('close')
    } else {
      rejectionError.value = result.message || 'Failed to decline request'
      showToast(rejectionError.value, 'Error')
    }
  } finally {
    isDeclining.value = false
  }
}

const dialogRef = ref(null)
function handleClose() {
  if (isApproving.value || isDeclining.value) return
  resetDeclineForm()
  emit('close')
}
useDialogFocus(
  dialogRef,
  computed(() => props.isOpen && !!props.request),
  handleClose,
)
</script>

<template>
  <Teleport to="body">
    <div
      v-if="isOpen && request"
      class="admin-modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="accountReviewTitle"
      @click.self="handleClose"
    >
      <div ref="dialogRef" tabindex="-1" class="admin-modal-card review-modal-card">
        <div class="modal-header">
          <div class="modal-title-with-badge">
            <h3 id="accountReviewTitle">Review Institutional Request</h3>
            <span v-if="request.status === 'appealed'" class="status-pill-modal pill-appealed">
              Under Appeal
            </span>
            <span v-else class="status-pill-modal pill-new"> New Application </span>
          </div>
          <button
            type="button"
            class="modal-close-btn"
            aria-label="Close dialog"
            @click="handleClose"
          >
            ✕
          </button>
        </div>

        <div class="review-details">
          <!-- Appeal Details Section (if under appeal) -->
          <div v-if="request.status === 'appealed' || request.appeal_notes" class="appeal-box">
            <div class="appeal-box-header">
              <span class="appeal-badge-pill">⚠️ Appeal Information</span>
              <span v-if="request.appealed_at" class="appeal-date-label">
                Submitted {{ formatDate(request.appealed_at) }}
              </span>
            </div>

            <div v-if="request.rejection_reason" class="appeal-field">
              <span class="appeal-field-title">Previous Rejection Reason:</span>
              <p class="appeal-field-desc">{{ request.rejection_reason }}</p>
            </div>

            <div class="appeal-field">
              <span class="appeal-field-title">Institution's Appeal Explanation:</span>
              <p class="appeal-field-desc">
                {{ request.appeal_notes || 'No explanation provided.' }}
              </p>
            </div>

            <div class="appeal-doc-row">
              <div class="doc-label-row">
                <span class="appeal-field-title">Appeal Proof Document</span>
                <a
                  v-if="appealDoc.previewUrl.value"
                  :href="appealDoc.previewUrl.value"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="doc-external-link"
                >
                  Open in new tab ↗
                </a>
              </div>

              <p v-if="appealOriginalName" class="doc-filename">
                {{ appealOriginalName }}
              </p>

              <div v-if="appealDoc.isLoading.value" class="doc-embed-state">
                Loading appeal document preview...
              </div>

              <div v-else-if="appealDoc.error.value" class="doc-embed-state doc-embed-error">
                <span>{{ appealDoc.error.value }}</span>
                <button
                  type="button"
                  class="doc-action-btn appeal-btn"
                  :disabled="isLoadingAppealDoc"
                  @click="viewAppealDocument"
                >
                  {{ isLoadingAppealDoc ? 'Loading Appeal Document...' : 'Open Appeal Document ↗' }}
                </button>
              </div>

              <div v-else-if="appealDoc.previewUrl.value" class="doc-embed-container">
                <img
                  v-if="appealDoc.isImage.value"
                  :src="appealDoc.previewUrl.value"
                  :alt="appealOriginalName || 'Appeal proof document'"
                  class="doc-embed-image"
                />
                <iframe
                  v-else-if="appealDoc.isPdf.value"
                  :src="`${appealDoc.previewUrl.value}#view=FitH`"
                  title="Appeal Proof Document Preview"
                  class="doc-embed-frame"
                />
                <div v-else class="doc-embed-state">
                  <span>Inline preview is unavailable for this file type.</span>
                  <a
                    :href="appealDoc.previewUrl.value"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="doc-action-btn appeal-btn"
                  >
                    Open Appeal Document ↗
                  </a>
                </div>
              </div>

              <span v-else class="appeal-field-desc">No appeal document attached.</span>
            </div>
          </div>

          <div class="review-row">
            <span class="detail-label">Institution / School</span>
            <strong class="detail-value text-lg">{{ request.institution_name }}</strong>
          </div>

          <div class="review-row">
            <span class="detail-label">Representative Name</span>
            <span class="detail-value"> {{ request.first_name }} {{ request.last_name }} </span>
          </div>

          <div class="review-row">
            <span class="detail-label">Official Email</span>
            <span class="detail-value font-mono">{{ request.user?.email }}</span>
          </div>

          <div class="review-row">
            <span class="detail-label">Contact Number</span>
            <span class="detail-value">{{ request.contact_no || 'Not specified' }}</span>
          </div>

          <div v-if="request.address" class="review-row">
            <span class="detail-label">Address</span>
            <span class="detail-value">{{ request.address }}</span>
          </div>

          <div class="review-row">
            <div class="doc-label-row">
              <span class="detail-label">Initial Proof Document</span>
              <a
                v-if="initialDoc.previewUrl.value"
                :href="initialDoc.previewUrl.value"
                target="_blank"
                rel="noopener noreferrer"
                class="doc-external-link"
              >
                Open in new tab ↗
              </a>
            </div>

            <p v-if="request.document_original_name" class="doc-filename">
              {{ request.document_original_name }}
            </p>

            <div v-if="initialDoc.isLoading.value" class="doc-embed-state">
              Loading document preview...
            </div>

            <div v-else-if="initialDoc.error.value" class="doc-embed-state doc-embed-error">
              <span>{{ initialDoc.error.value }}</span>
              <button type="button" class="doc-action-btn" :disabled="isLoadingDoc" @click="viewDocument">
                {{ isLoadingDoc ? 'Loading Document...' : 'Open Document ↗' }}
              </button>
            </div>

            <div v-else-if="initialDoc.previewUrl.value" class="doc-embed-container">
              <img
                v-if="initialDoc.isImage.value"
                :src="initialDoc.previewUrl.value"
                :alt="request.document_original_name || 'Institution proof document'"
                class="doc-embed-image"
              />
              <iframe
                v-else-if="initialDoc.isPdf.value"
                :src="`${initialDoc.previewUrl.value}#view=FitH`"
                title="Institution Proof Document Preview"
                class="doc-embed-frame"
              />
              <div v-else class="doc-embed-state">
                <span>Inline preview is unavailable for this file type.</span>
                <a
                  :href="initialDoc.previewUrl.value"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="doc-action-btn"
                >
                  Open Document ↗
                </a>
              </div>
            </div>

            <span v-else class="detail-value">No document attached.</span>
          </div>
        </div>

        <div v-if="isDeclineFormOpen" class="review-row reject-form">
          <div class="reject-form-header">
            <label class="detail-label" for="institution-rejection-reason">
              Reason for declining <span class="required-star">*</span>
            </label>
            <span class="reject-char-count">{{ rejectionReason.trim().length }} / 1000</span>
          </div>
          <textarea
            id="institution-rejection-reason"
            ref="rejectionInputRef"
            v-model="rejectionReason"
            rows="3"
            minlength="5"
            maxlength="1000"
            required
            :disabled="isDeclining"
            :aria-invalid="!!rejectionError"
            aria-describedby="institution-rejection-hint"
            placeholder="Explain why this institutional verification request cannot be approved (minimum 5 characters)..."
            @input="rejectionError = ''"
          ></textarea>
          <p
            id="institution-rejection-hint"
            class="reject-hint"
            :class="{ 'is-error': !!rejectionError }"
            :role="rejectionError ? 'alert' : undefined"
          >
            {{
              rejectionError ||
              'This reason will be emailed to the applicant and shown on their application status page so they can appeal.'
            }}
          </p>
        </div>

        <div class="modal-actions review-actions">
          <template v-if="!isDeclineFormOpen">
            <button
              type="button"
              class="btn-decline"
              :disabled="isDeclining || isApproving"
              @click="startDecline"
            >
              <span>Decline Application</span>
            </button>

            <button
              type="button"
              class="btn-approve"
              :disabled="isDeclining || isApproving"
              @click="handleApprove"
            >
              <span v-if="isApproving" class="btn-spinner"></span>
              <span>{{ isApproving ? 'Approving...' : 'Approve Institution' }}</span>
            </button>
          </template>

          <template v-else>
            <button
              type="button"
              class="btn-cancel-decline"
              :disabled="isDeclining"
              @click="cancelDecline"
            >
              Cancel
            </button>

            <button
              type="button"
              class="btn-decline"
              :disabled="isDeclining || isApproving || rejectionReason.trim().length < 5"
              @click="handleReject"
            >
              <span v-if="isDeclining" class="btn-spinner"></span>
              <span>{{ isDeclining ? 'Declining...' : 'Confirm Decline' }}</span>
            </button>
          </template>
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
  overscroll-behavior: contain;
}

.review-modal-card {
  background: var(--surface-elevated);
  border: 1px solid var(--border);
  border-radius: 20px;
  width: 100%;
  max-width: 680px;
  max-height: 90dvh;
  overflow-y: auto;
  overflow-x: hidden;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  transform: translateZ(0);
  box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25);
  animation: modalEnter 0.2s ease-out;
  box-sizing: border-box;
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  padding: 20px 24px;
  border-bottom: 1px solid var(--border);
  gap: 16px;
  min-width: 0;
}

.modal-header > div {
  min-width: 0;
  flex: 1;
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

[data-theme='dark'] .modal-badge-pending {
  background: rgba(245, 158, 11, 0.2);
  color: #fbbf24;
}

.proof-doc-btn {
  padding: 6px 12px;
  background: var(--input-bg);
  color: var(--blue);
  border: 1px solid var(--border);
  border-radius: 6px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  transition: all 0.2s ease;
}

.proof-doc-btn:hover:not(:disabled) {
  background: var(--surface-hover);
  border-color: var(--blue);
}

.modal-header h3 {
  font-size: 18px;
  font-weight: 700;
  color: var(--text);
  margin: 0;
  word-break: break-word;
  overflow-wrap: anywhere;
}

.modal-title-with-badge {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.status-pill-modal {
  font-size: 11px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 12px;
  white-space: nowrap;
}

.pill-appealed {
  background: #faf5ff;
  color: #7e22ce;
  border: 1px solid #e9d5ff;
}

.pill-new {
  background: #eff6ff;
  color: #1d4ed8;
  border: 1px solid #bfdbfe;
}

/* Appeal Box */
.appeal-box {
  background: #fdf4ff;
  border: 1px solid #f0abfc;
  border-radius: 12px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
  max-width: 100%;
}

.appeal-box-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.appeal-badge-pill {
  font-size: 12px;
  font-weight: 700;
  color: #86198f;
}

.appeal-date-label {
  font-size: 11px;
  color: #a21caf;
  font-weight: 500;
}

.appeal-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.appeal-field-title {
  font-size: 11px;
  font-weight: 700;
  color: #701a75;
  text-transform: uppercase;
  letter-spacing: 0.4px;
}

.appeal-field-desc {
  font-size: 13px;
  color: #4a044e;
  line-height: 1.5;
  margin: 0;
  background: rgba(255, 255, 255, 0.7);
  padding: 8px 12px;
  border-radius: 8px;
  border: 1px solid #f5d0fe;
  word-break: break-word;
  overflow-wrap: anywhere;
}

.appeal-prev-rejection .appeal-field-desc {
  background: #fff1f2;
  border-color: #fecdd3;
  color: #9f1239;
}

.appeal-doc-row {
  margin-top: 4px;
}

/* Document Buttons */
.doc-action-btn {
  padding: 7px 14px;
  background: #eff6ff;
  color: #2563eb;
  border: 1px solid #bfdbfe;
  border-radius: 8px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  transition: all 0.2s ease;
  font-family: inherit;
  word-break: break-word;
  overflow-wrap: anywhere;
}

.doc-action-btn:hover:not(:disabled) {
  background: #2563eb;
  color: #ffffff;
}

.doc-action-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.doc-action-btn.appeal-btn {
  background: #86198f;
  color: #ffffff;
  border-color: #86198f;
}

.doc-action-btn.appeal-btn:hover:not(:disabled) {
  background: #701a75;
}

[data-theme='dark'] .doc-action-btn {
  background: rgba(37, 99, 235, 0.15);
  color: #60a5fa;
  border-color: rgba(96, 165, 250, 0.3);
}

[data-theme='dark'] .doc-action-btn:hover:not(:disabled) {
  background: #2563eb;
  color: #ffffff;
}

[data-theme='dark'] .doc-action-btn.appeal-btn {
  background: rgba(134, 25, 143, 0.25);
  color: #f0abfc;
  border-color: rgba(240, 171, 252, 0.3);
}

[data-theme='dark'] .doc-action-btn.appeal-btn:hover:not(:disabled) {
  background: #86198f;
  color: #ffffff;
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
  flex-shrink: 0;
}

.modal-close-btn:hover {
  background: var(--surface-hover);
  color: var(--text);
}

.review-details {
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}

.review-row {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  max-width: 100%;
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
  word-break: break-word;
  overflow-wrap: anywhere;
  max-width: 100%;
}

.detail-value.text-lg {
  font-size: 16px;
  color: var(--blue-dark);
  line-height: 1.4;
  word-break: break-word;
  overflow-wrap: anywhere;
}

.detail-value.font-mono {
  font-family: monospace;
  word-break: break-all;
}

.review-actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  padding: 16px 24px;
  background: var(--pale);
  border-top: 1px solid var(--border);
  border-bottom-left-radius: 20px;
  border-bottom-right-radius: 20px;
  flex-wrap: wrap;
}

.btn-decline {
  background: var(--white);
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

/* ==================== Dark Theme Overrides ==================== */
[data-theme='dark'] .review-modal-card {
  background: var(--surface-elevated);
  border: 1px solid var(--border-modal, var(--border));
  box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.5);
}

[data-theme='dark'] .modal-close-btn:hover {
  background: var(--surface-hover);
  color: var(--text);
}

[data-theme='dark'] .appeal-box {
  background: rgba(134, 25, 143, 0.12);
  border-color: rgba(240, 171, 252, 0.25);
}

[data-theme='dark'] .appeal-badge-pill {
  color: #f0abfc;
}

[data-theme='dark'] .appeal-date-label {
  color: #e879f9;
}

[data-theme='dark'] .appeal-field-title {
  color: #f5d0fe;
}

[data-theme='dark'] .appeal-field-desc {
  background: var(--input-bg);
  border-color: rgba(240, 171, 252, 0.2);
  color: var(--text);
}

[data-theme='dark'] .appeal-prev-rejection .appeal-field-desc {
  background: rgba(225, 29, 72, 0.15);
  border-color: rgba(254, 205, 211, 0.2);
  color: #fca5a5;
}

[data-theme='dark'] .pill-appealed {
  background: rgba(126, 34, 206, 0.15);
  color: #d8b4fe;
  border-color: rgba(216, 180, 254, 0.3);
}

[data-theme='dark'] .pill-new {
  background: rgba(37, 99, 235, 0.15);
  color: #93c5fd;
  border-color: rgba(147, 197, 253, 0.3);
}

[data-theme='dark'] .btn-decline {
  background: rgba(239, 68, 68, 0.1);
  border-color: rgba(239, 68, 68, 0.4);
  color: #f87171;
}

[data-theme='dark'] .btn-decline:hover {
  background: rgba(239, 68, 68, 0.2);
}

.doc-label-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.doc-external-link {
  font-size: 12px;
  font-weight: 600;
  color: var(--blue);
  text-decoration: none;
  touch-action: manipulation;
  transition: transform 140ms cubic-bezier(0.23, 1, 0.32, 1);
}

@media (hover: hover) and (pointer: fine) {
  .doc-external-link:hover {
    text-decoration: underline;
  }
}

.doc-external-link:active {
  transform: scale(0.97);
}

.doc-filename {
  margin: 0;
  font-size: 12px;
  color: var(--muted);
  word-break: break-all;
}

.doc-embed-container {
  margin-top: 6px;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--input-bg);
  overflow: hidden;
}

.doc-embed-image {
  display: block;
  width: 100%;
  max-height: 380px;
  object-fit: contain;
  background: rgba(15, 23, 42, 0.04);
}

[data-theme='dark'] .doc-embed-image {
  background: rgba(255, 255, 255, 0.04);
}

.doc-embed-frame {
  display: block;
  width: 100%;
  height: 420px;
  border: none;
  background: #ffffff;
}

@media (max-width: 640px) {
  .doc-embed-frame {
    height: 320px;
  }
}

.doc-embed-state {
  margin-top: 6px;
  padding: 20px;
  border: 1px dashed var(--border);
  border-radius: 12px;
  text-align: center;
  font-size: 13px;
  color: var(--muted);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}

.doc-embed-error {
  color: #dc2626;
}

[data-theme='dark'] .doc-embed-error {
  color: #f87171;
}

.reject-form {
  padding: 14px 24px 18px;
  border-top: 1px solid var(--border);
  background: rgba(220, 38, 38, 0.03);
  min-width: 0;
  box-sizing: border-box;
  gap: 8px;
}

.reject-form-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.reject-char-count {
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  color: var(--muted);
}

.required-star {
  color: #dc2626;
}

.reject-form textarea {
  width: 100%;
  max-width: 100%;
  box-sizing: border-box;
  padding: 10px 14px;
  background: var(--input-bg);
  color: var(--text);
  border: 1px solid var(--border);
  border-radius: 10px;
  font-size: 13px;
  font-family: inherit;
  line-height: 1.5;
  outline: none;
  resize: vertical;
  word-break: break-word;
  transition:
    border-color 150ms cubic-bezier(0.23, 1, 0.32, 1),
    box-shadow 150ms cubic-bezier(0.23, 1, 0.32, 1);
}

@media (pointer: coarse) {
  .reject-form textarea {
    font-size: 16px;
  }
}

.reject-form textarea:focus {
  border-color: #dc2626;
  box-shadow: 0 0 0 3px rgba(220, 38, 38, 0.15);
}

.reject-form textarea[aria-invalid='true'] {
  border-color: #dc2626;
}

.reject-hint {
  margin: 0;
  font-size: 12px;
  line-height: 1.45;
  color: var(--muted);
}

.reject-hint.is-error {
  color: #dc2626;
  font-weight: 500;
}

[data-theme='dark'] .reject-form {
  background: rgba(239, 68, 68, 0.06);
}

[data-theme='dark'] .reject-hint.is-error {
  color: #f87171;
}

.btn-cancel-decline {
  background: transparent;
  border: 1px solid var(--border);
  color: var(--text);
  font-size: 13px;
  font-weight: 600;
  padding: 9px 16px;
  border-radius: 8px;
  cursor: pointer;
  touch-action: manipulation;
  user-select: none;
  -webkit-user-select: none;
  transition:
    background-color 150ms cubic-bezier(0.23, 1, 0.32, 1),
    transform 150ms cubic-bezier(0.23, 1, 0.32, 1);
}

@media (hover: hover) and (pointer: fine) {
  .btn-cancel-decline:hover:not(:disabled) {
    background: var(--surface-hover);
  }
}

.btn-cancel-decline:active:not(:disabled),
.btn-decline:active:not(:disabled),
.btn-approve:active:not(:disabled) {
  transform: scale(0.97);
}

.btn-cancel-decline:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

@media (prefers-reduced-motion: reduce) {
  .review-modal-card,
  .btn-spinner {
    animation: none;
  }

  .doc-external-link,
  .reject-form textarea,
  .btn-cancel-decline {
    transition: none;
  }
}
</style>
