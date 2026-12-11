<script setup>
import { computed, ref, watch } from 'vue'
import { useUniversityDashboard } from '../../composables/useUniversityDashboard'
import { useDialogFocus } from '../../composables/useDialogFocus'
import { useToast } from '../../composables/useToast'
import { useAdmin } from '../../composables/useAdmin'

const props = defineProps({
  isOpen: {
    type: Boolean,
    default: false,
  },
  university: {
    type: Object,
    default: null,
  },
  isAdmin: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['close'])

const { deleteUniversity } = useUniversityDashboard()
const { deleteSchool } = useAdmin()

const deleteConfirmation = ref('')
const isDeleting = ref(false)
const dialog = ref(null)
const { showToast } = useToast()
function close() {
  if (!isDeleting.value) emit('close')
}
useDialogFocus(dialog, computed(() => props.isOpen && !!props.university), close)

watch(
  () => props.isOpen,
  (open) => {
    if (open) {
      deleteConfirmation.value = ''
    }
  },
)

async function handleDelete() {
  if (
    !props.university ||
    deleteConfirmation.value.trim() !== props.university.name.trim() ||
    isDeleting.value
  ) {
    return
  }

  isDeleting.value = true
  try {
    const universityId = props.university.id || props.university.university_id
    const result = props.isAdmin
      ? await deleteSchool(universityId)
      : await deleteUniversity(universityId)
    if (result.success) emit('close')
  } catch (error) {
    showToast(error.message || 'Unable to delete university. Please try again.', 'Delete Failed')
  } finally {
    isDeleting.value = false
  }
}
</script>

<template>
  <Teleport to="body">
    <div
      v-if="isOpen && university"
      class="delete-modal-overlay"
      role="presentation"
      @click.self="close"
      @wheel.prevent.self
      @touchmove.prevent.self
    >
      <div
        class="delete-modal"
        ref="dialog"
        tabindex="-1"
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-university-title"
      >
        <h2 id="delete-university-title">Delete university?</h2>
        <p>
          This permanently removes <strong>{{ university.name }}</strong> and its course links.
          Type the exact university name to confirm.
        </p>
        <input
          v-model="deleteConfirmation"
          :placeholder="university.name"
          :maxlength="Math.max(100, university.name.length)"
          aria-label="University name confirmation"
          @keyup.enter="handleDelete"
        />
        <div class="delete-modal-actions">
          <button
            type="button"
            class="secondary-modal-btn"
            :disabled="isDeleting"
            @click="close"
          >
            Cancel
          </button>
          <button
            type="button"
            class="danger-modal-btn"
            :disabled="deleteConfirmation.trim() !== university.name.trim() || isDeleting"
            @click="handleDelete"
          >
            <span v-if="isDeleting" class="btn-spinner" aria-hidden="true"></span>
            <span>{{ isDeleting ? 'Deleting...' : 'Delete University' }}</span>
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.delete-modal-overlay {
  align-items: center;
  background: rgba(18, 52, 91, 0.35);
  display: flex;
  inset: 0;
  justify-content: center;
  padding: 20px;
  position: fixed;
  z-index: 300;
  touch-action: none;
  overscroll-behavior: contain;
}

.delete-modal {
  background: var(--surface-elevated);
  border: 1px solid var(--border);
  border-radius: 16px;
  box-shadow: 0 20px 60px rgba(18, 52, 91, 0.22);
  max-width: 480px;
  max-height: calc(100dvh - 40px);
  overflow-y: auto;
  overscroll-behavior: contain;
  outline: none;
  overflow-wrap: anywhere;
  padding: 28px;
  width: 100%;
}

.delete-modal h2 {
  color: var(--blue-dark);
  font-size: 21px;
  margin-bottom: 10px;
}

.delete-modal p {
  color: var(--muted);
  font-size: 14px;
  line-height: 1.6;
  margin-bottom: 18px;
}

.delete-modal input {
  width: 100%;
  padding: 10px 14px;
  border: 1px solid var(--border);
  background: var(--input-bg);
  color: var(--text);
  border-radius: 8px;
  font-size: 14px;
  margin-bottom: 20px;
  outline: none;
  font-family: inherit;
}

.delete-modal input:focus {
  border-color: #c83b46;
  box-shadow: 0 0 0 3px rgba(200, 59, 70, 0.15);
}

.delete-modal-actions {
  display: flex;
  gap: 10px;
  justify-content: flex-end;
}

.secondary-modal-btn,
.danger-modal-btn {
  border-radius: 8px;
  cursor: pointer;
  font: 700 13px 'DM Sans', sans-serif;
  padding: 11px 16px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.secondary-modal-btn {
  background: var(--white);
  border: 1px solid var(--border);
  color: var(--text);
}

.danger-modal-btn {
  background: #c83b46;
  border: 1px solid #c83b46;
  color: #ffffff;
}

.danger-modal-btn:disabled {
  cursor: not-allowed;
  opacity: 0.45;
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

@keyframes btnSpin {
  to {
    transform: rotate(360deg);
  }
}
</style>
