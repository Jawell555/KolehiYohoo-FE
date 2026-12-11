<script setup>
import { computed, reactive, ref } from 'vue'
import { useUniversityDashboard } from '../../composables/useUniversityDashboard'
import { useToast } from '../../composables/useToast'

const props = defineProps({
  requirements: {
    type: Array,
    default: () => [],
  },
  disabled: {
    type: Boolean,
    default: false,
  },
  isDetail: {
    type: Boolean,
    default: false,
  },
  schoolId: {
    type: [Number, String],
    default: null,
  },
  isPending: {
    type: Boolean,
    default: false,
  },
  liveCount: {
    type: Number,
    default: null,
  },
  requirementCatalog: {
    type: Array,
    default: null,
  },
})

const emit = defineEmits(['add-local', 'remove-local', 'requirements-updated'])

const {
  requirementCatalog: institutionRequirementCatalog,
  linkRequirement,
  unlinkRequirement,
} = useUniversityDashboard()
const availableCatalog = computed(
  () => props.requirementCatalog || institutionRequirementCatalog.value || [],
)
const { showToast } = useToast()

const isAddOpen = ref(false)
const newRequirement = reactive({ reqTypeId: '' })
const isAdding = ref(false)
const removingId = ref(null)

async function onAddRequirement() {
  if (!newRequirement.reqTypeId || isAdding.value) return
  const reqType = availableCatalog.value.find(
    (item) => String(item.id) === String(newRequirement.reqTypeId),
  )
  if (!reqType || props.requirements.some((item) => String(item.id) === String(reqType.id))) return

  if (!props.isDetail || !props.schoolId) {
    emit('add-local', {
      id: reqType.id,
      name: reqType.name,
    })
    newRequirement.reqTypeId = ''
    isAddOpen.value = false
    showToast('Requirement added.', 'Success')
  } else {
    isAdding.value = true
    const result = await linkRequirement(props.schoolId, reqType.id)
    isAdding.value = false
    if (result.success) {
      newRequirement.reqTypeId = ''
      isAddOpen.value = false
      const updatedList = result.isPending && result.proposedRequirements?.length
        ? result.proposedRequirements
        : result.requirements
      emit('requirements-updated', updatedList)
    }
  }
}

async function onRemoveRequirement(requirement, index) {
  if (props.disabled) return

  if (!props.isDetail || !props.schoolId) {
    emit('remove-local', index)
    showToast('Requirement removed.', 'Success')
    return
  }

  if (removingId.value) return
  removingId.value = requirement.id

  const result = await unlinkRequirement(props.schoolId, requirement.id)
  removingId.value = null
  if (result.success) {
    const updatedList = result.isPending
      ? result.proposedRequirements
      : result.requirements
    emit('requirements-updated', updatedList)
  }
}
</script>

<template>
  <div class="requirements-panel">
    <div class="requirements-heading">
      <div>
        <div class="requirements-title-row">
          <h2>Admission requirements</h2>
          <span v-if="isPending" class="pending-field-pill">
            Requirement Changes Pending Approval
          </span>
        </div>
        <p v-if="isDetail">Manage the admission requirements listed for this university.</p>
        <span
          v-if="isPending && liveCount !== null"
          class="live-diff-note"
        >
          Currently published live requirements: {{ liveCount }} requirement{{ liveCount === 1 ? '' : 's' }}
        </span>
      </div>
      <button
        type="button"
        class="primary-btn add-requirement-btn"
        :disabled="disabled"
        @click="isAddOpen = !isAddOpen"
      >
        + Add Requirement
      </button>
    </div>

    <div v-if="isAddOpen" class="add-requirement-form">
      <select
        v-model="newRequirement.reqTypeId"
        class="requirement-select"
        aria-label="Requirement Type"
        :disabled="disabled || isAdding"
      >
        <option value="" disabled>Select a requirement type</option>
        <option
          v-for="item in availableCatalog"
          :key="item.id"
          :value="item.id"
          :disabled="requirements.some((existing) => String(existing.id) === String(item.id))"
        >
          {{ item.name }}
        </option>
      </select>
      <button
        type="button"
        class="primary-btn btn-add-requirement"
        :disabled="disabled || isAdding || !newRequirement.reqTypeId"
        @click="onAddRequirement"
      >
        <span v-if="isAdding" class="btn-spinner" aria-hidden="true"></span>
        <span>{{ isAdding ? 'Adding...' : 'Add' }}</span>
      </button>
    </div>

    <div v-if="requirements.length" class="requirement-list">
      <div
        v-for="(requirement, index) in requirements"
        :key="`${requirement.id}-${index}`"
        class="requirement-row"
      >
        <span>{{ requirement.name }}</span>
        <button
          type="button"
          class="requirement-remove-btn"
          :disabled="disabled || removingId === requirement.id"
          aria-label="Remove requirement"
          @click="onRemoveRequirement(requirement, index)"
        >
          <span v-if="removingId === requirement.id" class="mini-spinner" aria-hidden="true"></span>
          <span v-else>×</span>
        </button>
      </div>
    </div>
    <p v-else class="empty-requirements">
      {{ isDetail ? 'No requirements have been added yet.' : 'Add the admission requirements for this university.' }}
    </p>
  </div>
</template>

<style scoped>
.requirements-panel {
  border: 1px solid var(--border);
  border-radius: 12px;
  grid-column: 1 / -1;
  overflow: hidden;
  background: var(--white);
}

.requirements-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  border-bottom: 1px solid var(--border);
  padding: 12px 16px;
}

.requirements-heading h2 {
  color: var(--blue-dark);
  font-size: 19px;
  margin: 0;
}

.requirements-title-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.pending-field-pill {
  background: #fef3c7;
  border: 1px solid #fde68a;
  border-radius: 999px;
  color: #92400e;
  font-size: 11px;
  font-weight: 700;
  padding: 2px 8px;
}

[data-theme='dark'] .pending-field-pill {
  background: rgba(245, 158, 11, 0.15);
  color: #fbbf24;
  border-color: rgba(245, 158, 11, 0.35);
}

.live-diff-note {
  display: inline-block;
  font-size: 11.5px;
  color: #92400e;
  background: #fffbeb;
  border: 1px dashed #fde68a;
  border-radius: 6px;
  padding: 3px 8px;
  margin-top: 5px;
}

[data-theme='dark'] .live-diff-note {
  background: rgba(245, 158, 11, 0.12);
  color: #fde68a;
  border-color: rgba(245, 158, 11, 0.35);
}

.requirements-heading p {
  color: var(--muted);
  font-size: 13px;
  margin: 2px 0 0;
}

.add-requirement-btn {
  font-size: 12px;
  padding: 9px 15px;
}

.add-requirement-form {
  background: var(--pale);
  border-bottom: 1px solid var(--border);
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  width: 100%;
  box-sizing: border-box;
}

.add-requirement-form .requirement-select {
  flex: 1 1 auto;
  min-width: 0;
  width: 100%;
  padding: 8px 14px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--input-bg);
  font-size: 13.5px;
  color: var(--text);
  height: 38px;
}

.add-requirement-form .btn-add-requirement {
  align-items: center;
  border-radius: 8px;
  display: inline-flex;
  flex: 0 0 auto;
  font-size: 12.5px;
  font-weight: 700;
  gap: 6px;
  height: 36px;
  justify-content: center;
  min-width: 74px;
  padding: 6px 16px;
  white-space: nowrap;
}

.add-requirement-form .btn-add-requirement:disabled,
.primary-btn:disabled {
  cursor: not-allowed;
  opacity: 0.65;
  transform: none !important;
}

.requirement-list {
  display: flex;
  flex-direction: column;
}

.requirement-row {
  align-items: center;
  border-bottom: 1px solid var(--border);
  display: flex;
  justify-content: space-between;
  gap: 16px;
  padding: 14px 16px;
}

.requirement-row:last-child {
  border-bottom: 0;
}

.requirement-row span:first-child {
  color: var(--text);
  font-weight: 600;
  font-size: 14px;
}

.requirement-remove-btn {
  align-items: center;
  background: none;
  border: 0;
  border-radius: 6px;
  color: var(--muted);
  cursor: pointer;
  display: inline-flex;
  font-size: 20px;
  height: 28px;
  justify-content: center;
  padding: 0;
  transition: all 0.2s ease;
  width: 28px;
}

.requirement-remove-btn:hover:not(:disabled) {
  background: #fee2e2;
  color: #dc2626;
}

[data-theme='dark'] .requirement-remove-btn:hover:not(:disabled) {
  background: rgba(239, 68, 68, 0.2);
  color: #fca5a5;
}

.requirement-remove-btn:disabled {
  cursor: not-allowed;
  opacity: 0.7;
}

.empty-requirements {
  color: var(--muted);
  font-size: 14px;
  padding: 20px 16px;
  margin: 0;
}

.primary-btn {
  background: var(--blue, #1a56db);
  color: #ffffff;
  border: none;
  border-radius: 8px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  font-family: inherit;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
}

.primary-btn:hover:not(:disabled) {
  background: var(--blue-dark, #12345b);
}

.btn-spinner {
  width: 14px;
  height: 14px;
  border: 2px solid rgba(255, 255, 255, 0.4);
  border-top-color: #ffffff;
  border-radius: 50%;
  display: inline-block;
  animation: btnSpin 0.7s linear infinite;
  flex-shrink: 0;
}

.mini-spinner {
  width: 14px;
  height: 14px;
  border: 2px solid rgba(180, 35, 45, 0.3);
  border-top-color: #b4232d;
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
  .add-requirement-form {
    flex-direction: column;
    align-items: stretch;
    gap: 8px;
  }
  .add-requirement-form .btn-add-requirement {
    width: 100%;
    height: 38px;
  }
}
</style>
