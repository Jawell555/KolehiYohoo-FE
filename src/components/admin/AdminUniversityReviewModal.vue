<script setup>
import { computed, ref, watch } from 'vue'
import { useAdmin } from '../../composables/useAdmin'
import { useToast } from '../../composables/useToast'
import { useDialogFocus } from '../../composables/useDialogFocus'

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

const isEditRequest = computed(() => props.university?.request_type === 'edit')
const pendingEdit = computed(() => (isEditRequest.value ? props.university?.pending_edit || {} : {}))

function isFieldEdited(field) {
  if (!isEditRequest.value || !pendingEdit.value) return false
  if (!Object.prototype.hasOwnProperty.call(pendingEdit.value, field)) return false
  if (field === 'course_ids' || field === 'requirement_ids') return true
  const currentVal = props.university?.[field] ?? ''
  const nextVal = pendingEdit.value[field] ?? ''
  return String(currentVal) !== String(nextVal)
}

const hasLocationEdit = computed(
  () => isFieldEdited('latitude') || isFieldEdited('longitude'),
)

const changedFieldLabels = computed(() => {
  if (!isEditRequest.value) return []
  const labels = []
  if (isFieldEdited('name')) labels.push('University Name')
  if (isFieldEdited('abbreviation')) labels.push('Abbreviation')
  if (isFieldEdited('address')) labels.push('Address')
  if (isFieldEdited('website')) labels.push('Website')
  if (isFieldEdited('cover_image_url')) labels.push('Cover / Banner')
  if (isFieldEdited('graduate_programs')) labels.push('Graduate Programs')
  if (hasLocationEdit.value) labels.push('Map Pin Location')
  if (isFieldEdited('course_ids')) labels.push('Academic Programs')
  if (isFieldEdited('requirement_ids')) labels.push('Admission Requirements')
  return labels
})

const courseDiff = computed(() => {
  const current = props.university?.courses || []
  const proposed = props.university?.proposed_courses || []
  const currentIds = new Set(current.map((c) => String(c.id)))
  const proposedIds = new Set(proposed.map((c) => String(c.id)))
  return {
    added: proposed.filter((c) => !currentIds.has(String(c.id))),
    removed: current.filter((c) => !proposedIds.has(String(c.id))),
    unchanged: proposed.filter((c) => currentIds.has(String(c.id))),
  }
})

const requirementDiff = computed(() => {
  const current = props.university?.requirements || []
  const proposed = props.university?.proposed_requirements || []
  const currentIds = new Set(current.map((r) => String(r.id)))
  const proposedIds = new Set(proposed.map((r) => String(r.id)))
  return {
    added: proposed.filter((r) => !currentIds.has(String(r.id))),
    removed: current.filter((r) => !proposedIds.has(String(r.id))),
    unchanged: proposed.filter((r) => currentIds.has(String(r.id))),
  }
})

function handleClose() {
  if (isUniversityApproving.value || isUniversityRejecting.value) return
  universityRejectionReason.value = ''
  emit('close')
}

const dialogRef = ref(null)
useDialogFocus(dialogRef, computed(() => props.isOpen && !!props.university), handleClose)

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
      role="dialog"
      aria-modal="true"
      aria-labelledby="universityReviewTitle"
      @click.self="handleClose"
    >
      <div
        ref="dialogRef"
        tabindex="-1"
        class="admin-modal-card review-modal-card"
      >
        <div class="modal-header">
          <div>
            <span :class="university.request_type === 'edit' ? 'modal-badge-edit' : 'modal-badge-pending'">
              {{ university.request_type === 'edit' ? 'EDIT UNIVERSITY REQUEST' : 'APPLICATION' }}
            </span>
            <h3 id="universityReviewTitle">{{ university.request_type === 'edit' ? 'Review University Edit Request' : 'Review University Application' }}</h3>
          </div>
          <button type="button" class="modal-close-btn" aria-label="Close dialog" @click="handleClose">✕</button>
        </div>

        <div class="review-details">
          <div v-if="isEditRequest" class="edit-banner-box">
            <div>
              This institution is requesting updates to their existing university. Approving will publish these changes live on KolehiYohoo.
            </div>
            <div v-if="changedFieldLabels.length" class="changed-summary-row">
              <span class="changed-summary-label">Changed:</span>
              <span v-for="label in changedFieldLabels" :key="label" class="changed-summary-chip">
                {{ label }}
              </span>
            </div>
          </div>

          <div class="review-row" :class="{ 'review-row-changed': isFieldEdited('name') }">
            <div class="label-row">
              <span class="detail-label">University Name</span>
              <span v-if="isFieldEdited('name')" class="modified-pill">Modified</span>
            </div>
            <strong class="detail-value text-lg">{{ university.pending_edit?.name || university.name }}</strong>
            <span
              v-if="isFieldEdited('name')"
              class="current-diff"
            >
              Current live: {{ university.name }}
            </span>
          </div>

          <div class="review-row">
            <span class="detail-label">Institution</span>
            <span class="detail-value">{{ institutionName(university) }}</span>
          </div>

          <div class="review-row" :class="{ 'review-row-changed': isFieldEdited('abbreviation') }">
            <div class="label-row">
              <span class="detail-label">Abbreviation</span>
              <span v-if="isFieldEdited('abbreviation')" class="modified-pill">Modified</span>
            </div>
            <span class="detail-value">{{ university.pending_edit?.abbreviation || university.abbreviation || 'Not specified' }}</span>
            <span
              v-if="isFieldEdited('abbreviation')"
              class="current-diff"
            >
              Current live: {{ university.abbreviation || 'None' }}
            </span>
          </div>

          <div class="review-row">
            <span class="detail-label">Institution Type</span>
            <span class="detail-value">{{ university.pending_edit?.institution_type || university.institution_type || 'Not specified' }}</span>
          </div>

          <div class="review-row" :class="{ 'review-row-changed': isFieldEdited('address') }">
            <div class="label-row">
              <span class="detail-label">Address</span>
              <span v-if="isFieldEdited('address')" class="modified-pill">Modified</span>
            </div>
            <span class="detail-value">{{ university.pending_edit?.address || university.address || 'Not specified' }}</span>
            <span
              v-if="isFieldEdited('address')"
              class="current-diff"
            >
              Current live: {{ university.address || 'None' }}
            </span>
          </div>

          <div class="review-row" :class="{ 'review-row-changed': isFieldEdited('website') }">
            <div class="label-row">
              <span class="detail-label">Website</span>
              <span v-if="isFieldEdited('website')" class="modified-pill">Modified</span>
            </div>
            <template v-if="isEditRequest && university.pending_edit && ('website' in university.pending_edit)">
              <span v-if="!university.pending_edit.website" class="detail-value text-red-600 font-medium">
                [Removal Requested]
              </span>
              <a
                v-else
                class="detail-value"
                :href="university.pending_edit.website"
                target="_blank"
                rel="noopener noreferrer"
              >
                {{ university.pending_edit.website }}
              </a>
              <span v-if="isFieldEdited('website')" class="current-diff">
                Current live: {{ university.website || 'None' }}
              </span>
            </template>
            <a
              v-else-if="university.website"
              class="detail-value"
              :href="university.website"
              target="_blank"
              rel="noopener noreferrer"
            >
              {{ university.website }}
            </a>
            <span v-else class="detail-value">Not specified</span>
          </div>

          <div v-if="hasLocationEdit || university.latitude != null" class="review-row" :class="{ 'review-row-changed': hasLocationEdit }">
            <div class="label-row">
              <span class="detail-label">Map Pin Coordinates</span>
              <span v-if="hasLocationEdit" class="modified-pill">Modified</span>
            </div>
            <span class="detail-value font-mono">
              {{ (pendingEdit.latitude ?? university.latitude) != null ? `${Number(pendingEdit.latitude ?? university.latitude).toFixed(5)}, ${Number(pendingEdit.longitude ?? university.longitude).toFixed(5)}` : 'Cleared / Not pinned' }}
            </span>
            <span v-if="hasLocationEdit" class="current-diff">
              Current live: {{ university.latitude != null ? `${Number(university.latitude).toFixed(5)}, ${Number(university.longitude).toFixed(5)}` : 'Not pinned' }}
            </span>
          </div>

          <div v-if="(university.pending_edit && ('cover_image_url' in university.pending_edit)) || university.cover_image_url" class="review-row" :class="{ 'review-row-changed': isFieldEdited('cover_image_url') }">
            <div class="label-row">
              <span class="detail-label">Cover / Banner Image</span>
              <span v-if="isFieldEdited('cover_image_url')" class="modified-pill">Modified</span>
            </div>
            <div v-if="isEditRequest && university.pending_edit && university.pending_edit.cover_image_url === null" class="detail-value text-red-600 font-medium">
              [Removal of banner requested]
            </div>
            <div v-else class="banner-review-preview">
              <img
                :src="university.pending_edit?.cover_image_url || university.cover_image_url"
                alt="University cover banner preview"
                class="review-banner-img"
              />
            </div>
            <span
              v-if="isFieldEdited('cover_image_url')"
              class="current-diff"
            >
              Updated banner image pending approval
            </span>
          </div>

          <div v-if="isFieldEdited('graduate_programs') || university.graduate_programs" class="review-row" :class="{ 'review-row-changed': isFieldEdited('graduate_programs') }">
            <div class="label-row">
              <span class="detail-label">Graduate Programs</span>
              <span v-if="isFieldEdited('graduate_programs')" class="modified-pill">Modified</span>
            </div>
            <span class="detail-value">{{ (isFieldEdited('graduate_programs') ? pendingEdit.graduate_programs : university.graduate_programs) || '[Removed]' }}</span>
            <span v-if="isFieldEdited('graduate_programs')" class="current-diff">
              Current live: {{ university.graduate_programs || 'None' }}
            </span>
          </div>

          <!-- Academic Programs -->
          <div v-if="isFieldEdited('course_ids')" class="review-row review-row-changed">
            <div class="label-row">
              <span class="detail-label">Academic Programs</span>
              <span class="modified-pill">Modified</span>
            </div>
            <div class="diff-chips-list">
              <span v-for="course in courseDiff.added" :key="'c-add-' + course.id" class="diff-chip diff-added">
                + {{ course.name }}
              </span>
              <span v-for="course in courseDiff.removed" :key="'c-rem-' + course.id" class="diff-chip diff-removed">
                − {{ course.name }}
              </span>
              <span v-for="course in courseDiff.unchanged" :key="'c-same-' + course.id" class="diff-chip diff-unchanged">
                {{ course.name }}
              </span>
              <span v-if="!courseDiff.added.length && !courseDiff.removed.length && !courseDiff.unchanged.length" class="detail-value text-red-600 font-medium">
                [All academic programs removed]
              </span>
            </div>
          </div>
          <div v-else-if="university.courses?.length" class="review-row">
            <span class="detail-label">Academic Programs</span>
            <span class="detail-value">
              {{ university.courses.map((course) => course.name).join(', ') }}
            </span>
          </div>

          <!-- Admission Requirements -->
          <div v-if="isFieldEdited('requirement_ids')" class="review-row review-row-changed">
            <div class="label-row">
              <span class="detail-label">Admission Requirements</span>
              <span class="modified-pill">Modified</span>
            </div>
            <div class="diff-chips-list">
              <span v-for="req in requirementDiff.added" :key="'r-add-' + req.id" class="diff-chip diff-added">
                + {{ req.name }}
              </span>
              <span v-for="req in requirementDiff.removed" :key="'r-rem-' + req.id" class="diff-chip diff-removed">
                − {{ req.name }}
              </span>
              <span v-for="req in requirementDiff.unchanged" :key="'r-same-' + req.id" class="diff-chip diff-unchanged">
                {{ req.name }}
              </span>
              <span v-if="!requirementDiff.added.length && !requirementDiff.removed.length && !requirementDiff.unchanged.length" class="detail-value text-red-600 font-medium">
                [All admission requirements removed]
              </span>
            </div>
          </div>
          <div v-else-if="university.requirements?.length" class="review-row">
            <span class="detail-label">Admission Requirements</span>
            <div class="diff-chips-list">
              <span v-for="req in university.requirements" :key="'r-live-' + req.id" class="diff-chip diff-unchanged">
                {{ req.name }}
              </span>
            </div>
          </div>
          <div v-else class="review-row">
            <span class="detail-label">Admission Requirements</span>
            <span class="detail-value">None specified</span>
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
            :placeholder="university.request_type === 'edit' ? 'Explain why these university edits cannot be approved.' : 'Explain why this university submission cannot be approved.'"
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
            {{ isUniversityRejecting ? 'Declining...' : (university.request_type === 'edit' ? 'Decline Edits' : 'Confirm Decline') }}
          </button>
          <button
            type="button"
            class="btn-approve"
            :disabled="isUniversityApproving || isUniversityRejecting"
            @click="handleApprove"
          >
            <span v-if="isUniversityApproving" class="btn-spinner"></span>
            {{ isUniversityApproving ? 'Approving...' : (university.request_type === 'edit' ? 'Approve & Apply Edits' : 'Approve University') }}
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
  overscroll-behavior: contain;
}

.review-modal-card {
  background: var(--surface-elevated);
  border: 1px solid var(--border);
  border-radius: 20px;
  width: 100%;
  max-width: 540px;
  max-height: 90vh;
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

.modal-badge-edit {
  display: inline-block;
  background: #f5f3ff;
  color: #6d28d9;
  border: 1px solid #ddd6fe;
  font-size: 11px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 4px;
  letter-spacing: 0.5px;
  margin-bottom: 4px;
}

[data-theme='dark'] .modal-badge-edit {
  background: rgba(139, 92, 246, 0.2);
  color: #c084fc;
  border-color: rgba(139, 92, 246, 0.4);
}

.edit-banner-box {
  background: #f5f3ff;
  border: 1px solid #c4b5fd;
  color: #5b21b6;
  border-radius: 8px;
  padding: 10px 14px;
  font-size: 13px;
  line-height: 1.5;
  font-weight: 500;
  word-break: break-word;
  overflow-wrap: anywhere;
}

[data-theme='dark'] .edit-banner-box {
  background: rgba(139, 92, 246, 0.15);
  border-color: rgba(139, 92, 246, 0.35);
  color: #c084fc;
}

.current-diff {
  display: inline-block;
  margin-top: 2px;
  font-size: 12px;
  color: #dc2626;
  background: #fef2f2;
  border: 1px solid #fecaca;
  padding: 3px 8px;
  border-radius: 4px;
  font-family: inherit;
  word-break: break-word;
  overflow-wrap: anywhere;
  max-width: 100%;
  box-sizing: border-box;
}

[data-theme='dark'] .current-diff {
  background: rgba(239, 68, 68, 0.15);
  border-color: rgba(239, 68, 68, 0.35);
  color: #fca5a5;
}

.banner-review-preview {
  width: 100%;
  max-width: 480px;
  height: 120px;
  border-radius: 8px;
  overflow: hidden;
  border: 1px solid #cbd5e1;
  background: #f8fafc;
  margin: 6px 0;
}

[data-theme='dark'] .banner-review-preview {
  background: var(--pale);
  border-color: var(--border);
}

.review-banner-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.modal-header h3 {
  font-size: 18px;
  font-weight: 700;
  color: var(--text);
  margin: 0;
  word-break: break-word;
  overflow-wrap: anywhere;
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
  padding: 20px 24px 10px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
}

.review-row {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  max-width: 100%;
}

.review-row-changed {
  background: rgba(139, 92, 246, 0.06);
  border-left: 3px solid #8b5cf6;
  padding: 10px 12px;
  border-radius: 8px;
}

.label-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.modified-pill {
  background: #ede9fe;
  color: #6d28d9;
  border: 1px solid #c4b5fd;
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.4px;
  padding: 1px 7px;
  border-radius: 999px;
}

.changed-summary-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}

.changed-summary-label {
  font-size: 11.5px;
  font-weight: 700;
}

.changed-summary-chip {
  background: rgba(109, 40, 217, 0.12);
  color: #5b21b6;
  border: 1px solid rgba(109, 40, 217, 0.25);
  border-radius: 999px;
  font-size: 11px;
  font-weight: 700;
  padding: 2px 8px;
}

.diff-chips-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 4px;
}

.diff-chip {
  font-size: 12px;
  font-weight: 600;
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid transparent;
}

.diff-added {
  background: #ecfdf5;
  color: #065f46;
  border-color: #a7f3d0;
}

.diff-removed {
  background: #fef2f2;
  color: #991b1b;
  border-color: #fecaca;
  text-decoration: line-through;
}

.diff-unchanged {
  background: #f1f5f9;
  color: #475569;
  border-color: #e2e8f0;
}

[data-theme='dark'] .review-row-changed {
  background: rgba(139, 92, 246, 0.1);
}

[data-theme='dark'] .modified-pill {
  background: rgba(139, 92, 246, 0.2);
  color: #c4b5fd;
  border-color: rgba(139, 92, 246, 0.4);
}

[data-theme='dark'] .changed-summary-chip {
  background: rgba(139, 92, 246, 0.25);
  color: #ddd6fe;
  border-color: rgba(139, 92, 246, 0.45);
}

[data-theme='dark'] .diff-added {
  background: rgba(16, 185, 129, 0.15);
  color: #34d399;
  border-color: rgba(16, 185, 129, 0.35);
}

[data-theme='dark'] .diff-removed {
  background: rgba(239, 68, 68, 0.15);
  color: #fca5a5;
  border-color: rgba(239, 68, 68, 0.35);
}

[data-theme='dark'] .diff-unchanged {
  background: var(--surface-hover);
  color: var(--muted);
  border-color: var(--border);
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

.reject-form {
  padding: 10px 24px 20px;
  min-width: 0;
  box-sizing: border-box;
}

.reject-form textarea {
  width: 100%;
  max-width: 100%;
  box-sizing: border-box;
  padding: 10px 14px;
  background: var(--input-bg);
  color: var(--text);
  border: 1px solid var(--border);
  border-radius: 8px;
  font-size: 13px;
  font-family: inherit;
  outline: none;
  transition: all 0.2s;
  resize: vertical;
  word-break: break-word;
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

[data-theme='dark'] .btn-decline {
  background: rgba(239, 68, 68, 0.1);
  border-color: rgba(239, 68, 68, 0.4);
  color: #f87171;
}

[data-theme='dark'] .btn-decline:hover {
  background: rgba(239, 68, 68, 0.2);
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
