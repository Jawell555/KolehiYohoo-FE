<script setup>
import { computed, ref } from 'vue'
import { useAuth } from '../../composables/useAuth'
import { useDialogFocus } from '../../composables/useDialogFocus'

const props = defineProps({
  isOpen: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['close', 'confirm'])

const { currentUser } = useAuth()
const dialogRef = ref(null)

useDialogFocus(dialogRef, computed(() => props.isOpen), () => emit('close'))
</script>

<template>
  <Teleport to="body">
    <div
      v-if="isOpen"
      class="logout-modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="logoutModalTitle"
      @click.self="emit('close')"
    >
      <div
        ref="dialogRef"
        tabindex="-1"
        class="logout-modal-card"
      >
        <button
          type="button"
          class="logout-modal-close"
          aria-label="Close dialog"
          @click="emit('close')"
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

        <div class="logout-icon-wrapper">
          <svg
            width="26"
            height="26"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#dc2626"
            stroke-width="2.2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
            <polyline points="16 17 21 12 16 7" />
            <line x1="21" y1="12" x2="9" y2="12" />
          </svg>
        </div>

        <h3 id="logoutModalTitle" class="logout-modal-title">Sign Out</h3>
        <p class="logout-modal-text">
          Are you sure you want to sign out,
          <strong>{{ currentUser?.name || 'Student' }}</strong>?
        </p>

        <div class="logout-modal-actions">
          <button
            type="button"
            class="logout-btn-cancel"
            @click="emit('close')"
          >
            Cancel
          </button>
          <button
            type="button"
            class="logout-btn-confirm"
            @click="emit('confirm')"
          >
            Sign Out
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.logout-modal-overlay {
  position: fixed;
  inset: 0;
  z-index: 2500;
  background: rgba(18, 52, 91, 0.5);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  overscroll-behavior: contain;
  animation: logoutFadeIn 0.2s ease-out;
}

.logout-modal-card {
  position: relative;
  background: var(--surface-elevated, #ffffff);
  border: 1px solid var(--border-modal, transparent);
  width: 100%;
  max-width: 400px;
  overscroll-behavior: contain;
  outline: none;
  border-radius: 20px;
  padding: 32px 28px 24px;
  box-shadow:
    0 25px 50px -12px rgba(18, 52, 91, 0.3),
    0 0 0 1px rgba(0, 0, 0, 0.05);
  text-align: center;
  animation: logoutScaleIn 0.22s cubic-bezier(0.16, 1, 0.3, 1);
}

.logout-modal-close {
  position: absolute;
  top: 14px;
  right: 14px;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  border: 1px solid var(--border);
  background: var(--pale);
  color: var(--muted);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.2s ease;
}

.logout-modal-close:hover {
  background: var(--surface-hover);
  color: var(--text);
  transform: rotate(90deg);
}

.logout-icon-wrapper {
  width: 56px;
  height: 56px;
  border-radius: 50%;
  background: rgba(239, 68, 68, 0.1);
  border: 1px solid rgba(239, 68, 68, 0.2);
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto 16px;
}

.logout-modal-title {
  font-size: 20px;
  font-weight: 700;
  color: var(--text);
  margin-bottom: 8px;
}

.logout-modal-text {
  font-size: 14px;
  color: var(--muted);
  line-height: 1.5;
  margin-bottom: 24px;
}

.logout-modal-text strong {
  color: var(--text);
}

.logout-modal-actions {
  display: flex;
  gap: 12px;
  justify-content: center;
}

.logout-btn-cancel {
  flex: 1;
  background: var(--white);
  color: var(--text);
  border: 1px solid var(--border);
  font-size: 14px;
  font-weight: 600;
  font-family: inherit;
  padding: 10px 18px;
  border-radius: 10px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.logout-btn-cancel:hover {
  background: var(--surface-hover);
  color: var(--text);
}

.logout-btn-confirm {
  flex: 1;
  background: #dc2626;
  color: #ffffff;
  border: none;
  font-size: 14px;
  font-weight: 700;
  font-family: inherit;
  padding: 10px 18px;
  border-radius: 10px;
  cursor: pointer;
  box-shadow: 0 3px 10px rgba(220, 38, 38, 0.3);
  transition: all 0.2s ease;
}

.logout-btn-confirm:hover {
  background: #b91c1c;
  box-shadow: 0 4px 14px rgba(185, 28, 28, 0.4);
  transform: translateY(-1px);
}

@keyframes logoutFadeIn {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

@keyframes logoutScaleIn {
  from {
    opacity: 0;
    transform: scale(0.94) translateY(8px);
  }
  to {
    opacity: 1;
    transform: scale(1) translateY(0);
  }
}
</style>
