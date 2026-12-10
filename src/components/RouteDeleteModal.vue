<script setup>
import { computed, ref } from 'vue'
import { useDialogFocus } from '../composables/useDialogFocus'

const props = defineProps({
  route: { type: Object, default: null },
  isDeleting: { type: Boolean, default: false },
  error: { type: String, default: '' },
})

const emit = defineEmits(['close', 'confirm'])

const dialogRef = ref(null)
const isOpen = computed(() => Boolean(props.route))

function handleClose() {
  if (props.isDeleting) return
  emit('close')
}

useDialogFocus(dialogRef, isOpen, handleClose)

const stepCount = computed(() => (Array.isArray(props.route?.legs) ? props.route.legs.length : 0))
</script>

<template>
  <Teleport to="body">
    <div
      v-if="route"
      class="route-delete-overlay"
      role="presentation"
      @click.self="handleClose"
      @wheel.prevent.self
      @touchmove.prevent.self
    >
      <div
        ref="dialogRef"
        tabindex="-1"
        class="route-delete-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="route-delete-title"
        aria-describedby="route-delete-desc"
      >
        <button
          type="button"
          class="route-delete-close"
          aria-label="Close dialog"
          :disabled="isDeleting"
          @click="handleClose"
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
            aria-hidden="true"
          >
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>

        <div class="route-delete-icon" aria-hidden="true">
          <svg
            width="26"
            height="26"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <polyline points="3 6 5 6 21 6" />
            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
            <line x1="10" y1="11" x2="10" y2="17" />
            <line x1="14" y1="11" x2="14" y2="17" />
          </svg>
        </div>

        <h3 id="route-delete-title" class="route-delete-title">Delete verified route?</h3>
        <p id="route-delete-desc" class="route-delete-desc">
          Are you sure you want to delete <strong>{{ route.title }}</strong>? Students will no longer see this verified
          route, and this action cannot be undone.
        </p>

        <div class="route-delete-summary">
          <span>{{ stepCount }} step{{ stepCount === 1 ? '' : 's' }}</span>
          <template v-if="route.total_fare">
            <span aria-hidden="true">·</span>
            <span>{{ route.total_fare }}</span>
          </template>
          <template v-if="route.total_minutes">
            <span aria-hidden="true">·</span>
            <span>{{ route.total_minutes }} min</span>
          </template>
        </div>

        <p v-if="error" class="route-delete-error" role="alert">{{ error }}</p>

        <div class="route-delete-actions">
          <button
            type="button"
            class="route-delete-btn cancel"
            :disabled="isDeleting"
            @click="handleClose"
          >
            Cancel
          </button>
          <button
            type="button"
            class="route-delete-btn danger"
            :disabled="isDeleting"
            @click="emit('confirm')"
          >
            <span v-if="isDeleting" class="route-delete-spinner" aria-hidden="true"></span>
            <span>{{ isDeleting ? 'Deleting…' : 'Delete route' }}</span>
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.route-delete-overlay {
  position: fixed;
  inset: 0;
  z-index: 2200;
  background: rgba(15, 23, 42, 0.55);
  backdrop-filter: blur(4px);
  -webkit-backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  touch-action: none;
  overscroll-behavior: contain;
  animation: routeDeleteFadeIn 0.18s ease-out;
}

.route-delete-modal {
  position: relative;
  width: 100%;
  max-width: 430px;
  max-height: calc(100dvh - 40px);
  overflow-y: auto;
  overscroll-behavior: contain;
  outline: none;
  overflow-wrap: anywhere;
  background: var(--surface-elevated, #ffffff);
  border: 1px solid var(--border);
  border-radius: 18px;
  padding: 28px 24px 24px;
  text-align: center;
  box-shadow: var(--shadow-lg, 0 25px 50px -12px rgba(15, 23, 42, 0.3));
  animation: routeDeleteScaleIn 0.2s cubic-bezier(0.16, 1, 0.3, 1);
}

.route-delete-close {
  position: absolute;
  top: 14px;
  right: 14px;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  border: 1px solid var(--border);
  background: var(--pale);
  color: var(--muted);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    color 0.15s ease;
}

.route-delete-close:hover:not(:disabled) {
  background: var(--surface-hover);
  color: var(--text);
}

.route-delete-close:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.route-delete-icon {
  width: 56px;
  height: 56px;
  border-radius: 50%;
  background: rgba(220, 38, 38, 0.1);
  border: 1px solid rgba(220, 38, 38, 0.2);
  color: #dc2626;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 16px;
}

.route-delete-title {
  margin: 0 0 8px;
  font-size: 19px;
  font-weight: 700;
  color: var(--blue-dark);
}

.route-delete-desc {
  margin: 0 0 14px;
  font-size: 14px;
  line-height: 1.55;
  color: var(--muted);
}

.route-delete-desc strong {
  color: var(--text);
}

.route-delete-summary {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 6px;
  padding: 6px 12px;
  margin-bottom: 18px;
  border-radius: 999px;
  border: 1px solid var(--border);
  background: var(--pale);
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
}

.route-delete-error {
  margin: 0 0 16px;
  padding: 8px 12px;
  border-radius: 8px;
  background: rgba(220, 38, 38, 0.1);
  color: #b42318;
  font-size: 13px;
  font-weight: 500;
}

.route-delete-actions {
  display: flex;
  gap: 10px;
  justify-content: center;
}

.route-delete-btn {
  flex: 1;
  height: 42px;
  padding: 0 16px;
  border-radius: 10px;
  font: inherit;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease,
    opacity 0.15s ease;
}

.route-delete-btn.cancel {
  background: var(--white);
  border: 1px solid var(--border);
  color: var(--text);
}

.route-delete-btn.cancel:hover:not(:disabled) {
  background: var(--surface-hover);
}

.route-delete-btn.danger {
  background: #dc2626;
  border: 1px solid #dc2626;
  color: #ffffff;
  font-weight: 700;
}

.route-delete-btn.danger:hover:not(:disabled) {
  background: #b91c1c;
  border-color: #b91c1c;
}

.route-delete-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.route-delete-spinner {
  width: 14px;
  height: 14px;
  border: 2px solid rgba(255, 255, 255, 0.35);
  border-top-color: #ffffff;
  border-radius: 50%;
  animation: routeDeleteSpin 0.7s linear infinite;
}

@keyframes routeDeleteFadeIn {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

@keyframes routeDeleteScaleIn {
  from {
    opacity: 0;
    transform: scale(0.95) translateY(6px);
  }
  to {
    opacity: 1;
    transform: scale(1) translateY(0);
  }
}

@keyframes routeDeleteSpin {
  to {
    transform: rotate(360deg);
  }
}

[data-theme='dark'] .route-delete-icon {
  background: rgba(239, 68, 68, 0.18);
  border-color: rgba(239, 68, 68, 0.32);
  color: #f87171;
}

[data-theme='dark'] .route-delete-error {
  background: rgba(239, 68, 68, 0.16);
  color: #fca5a5;
}
</style>
