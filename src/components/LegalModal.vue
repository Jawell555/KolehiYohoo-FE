<script setup>
import { computed, ref } from 'vue'
import { useDialogFocus } from '../composables/useDialogFocus'
import { PRIVACY_POLICY } from '../data/legal/privacyContent'
import { TERMS_AND_CONDITIONS } from '../data/legal/termsAndConditions'

const props = defineProps({
  isOpen: {
    type: Boolean,
    default: false,
  },
  initialTab: {
    type: String,
    default: 'terms', // 'terms' | 'privacy'
  },
})

const emit = defineEmits(['close', 'agree'])

const currentTab = ref(props.initialTab || 'terms')
const dialogRef = ref(null)
const scrollContainerRef = ref(null)

useDialogFocus(dialogRef, computed(() => props.isOpen), () => emit('close'))

function setTab(tab) {
  if (currentTab.value !== tab) {
    currentTab.value = tab
    if (scrollContainerRef.value) {
      scrollContainerRef.value.scrollTop = 0
    }
  }
}

// Module-level pre-parsed HTML to avoid runtime markdown parsing overhead
function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
}

function renderInlines(text) {
  let parsed = text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
  parsed = parsed.replace(/\[(.*?)\]\((.*?)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
  return parsed
}

function parseMarkdownToHtml(markdown) {
  const blocks = markdown.split(/\n\s*\n/)
  const htmlBlocks = []

  for (const block of blocks) {
    const trimmed = block.trim()
    if (!trimmed) continue

    if (trimmed.startsWith('### ')) {
      const text = escapeHtml(trimmed.slice(4))
      htmlBlocks.push(`<h3>${renderInlines(text)}</h3>`)
      continue
    }
    if (trimmed.startsWith('## ')) {
      const text = escapeHtml(trimmed.slice(3))
      htmlBlocks.push(`<h2>${renderInlines(text)}</h2>`)
      continue
    }
    if (trimmed.startsWith('# ')) {
      const text = escapeHtml(trimmed.slice(2))
      htmlBlocks.push(`<h1>${renderInlines(text)}</h1>`)
      continue
    }

    const lines = trimmed.split('\n')
    if (lines.every((line) => line.trim().startsWith('- '))) {
      const items = lines.map((line) => {
        const itemContent = escapeHtml(line.trim().slice(2))
        return `<li>${renderInlines(itemContent)}</li>`
      })
      htmlBlocks.push(`<ul>${items.join('')}</ul>`)
      continue
    }

    const pContent = lines.map((l) => escapeHtml(l.trim())).join('<br/>')
    htmlBlocks.push(`<p>${renderInlines(pContent)}</p>`)
  }

  return htmlBlocks.join('')
}

const termsHtml = parseMarkdownToHtml(TERMS_AND_CONDITIONS)
const privacyHtml = parseMarkdownToHtml(PRIVACY_POLICY)

const renderedContent = computed(() => {
  return currentTab.value === 'privacy' ? privacyHtml : termsHtml
})

function handleAgree() {
  emit('agree')
  emit('close')
}
</script>

<template>
  <Teleport to="body">
    <div
      v-if="isOpen"
      class="legal-modal-overlay"
      role="presentation"
      @click.self="$emit('close')"
    >
      <div
        ref="dialogRef"
        tabindex="-1"
        class="legal-modal"
        role="dialog"
        aria-modal="true"
        :aria-labelledby="currentTab === 'privacy' ? 'privacy-title' : 'terms-title'"
      >
        <div class="legal-header">
          <div class="legal-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              class="legal-tab-btn"
              :class="{ active: currentTab === 'terms' }"
              :aria-selected="currentTab === 'terms'"
              @click="setTab('terms')"
            >
              Terms & Conditions
            </button>
            <button
              type="button"
              role="tab"
              class="legal-tab-btn"
              :class="{ active: currentTab === 'privacy' }"
              :aria-selected="currentTab === 'privacy'"
              @click="setTab('privacy')"
            >
              Privacy Policy
            </button>
          </div>
          <button
            type="button"
            class="legal-close-btn"
            aria-label="Close dialog"
            @click="$emit('close')"
          >
            ✕
          </button>
        </div>

        <div
          ref="scrollContainerRef"
          class="legal-content-body"
          v-html="renderedContent"
        ></div>

        <div class="legal-footer">
          <button type="button" class="legal-secondary-btn" @click="$emit('close')">
            Close
          </button>
          <button type="button" class="legal-primary-btn" @click="handleAgree">
            I Understand & Agree
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.legal-modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(12, 28, 48, 0.68);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 2500;
  padding: 16px;
  overscroll-behavior: contain;
  animation: fadeIn 0.12s ease-out;
}

.legal-modal {
  background: #ffffff;
  border-radius: 16px;
  box-shadow: 0 24px 64px rgba(10, 25, 45, 0.35);
  max-width: 700px;
  width: 100%;
  max-height: calc(100dvh - 48px);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  overscroll-behavior: contain;
  outline: none;
  transform: translateZ(0);
  will-change: transform;
  animation: modalPop 0.16s cubic-bezier(0.16, 1, 0.3, 1);
}

.legal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 20px;
  border-bottom: 1px solid var(--border, #d9e6f2);
  background: #f8fafc;
  flex-shrink: 0;
}

.legal-tabs {
  display: flex;
  gap: 8px;
}

.legal-tab-btn {
  padding: 8px 14px;
  font-size: 13px;
  font-weight: 600;
  border: 1px solid transparent;
  border-radius: 8px;
  background: transparent;
  color: var(--muted, #64748b);
  cursor: pointer;
  transition: color 0.15s ease, background 0.15s ease;
}

.legal-tab-btn:hover {
  color: var(--blue, #2563a6);
  background: #f1f5f9;
}

.legal-tab-btn.active {
  background: #ffffff;
  color: var(--blue, #2563a6);
  border-color: var(--border, #d9e6f2);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
}

.legal-close-btn {
  background: none;
  border: none;
  font-size: 18px;
  line-height: 1;
  color: #94a3b8;
  cursor: pointer;
  padding: 6px 10px;
  border-radius: 6px;
  transition: color 0.15s ease, background 0.15s ease;
}

.legal-close-btn:hover {
  color: #ef4444;
  background: #fee2e2;
}

.legal-content-body {
  padding: 24px 28px;
  overflow-y: auto;
  overflow-x: hidden;
  flex: 1;
  color: var(--text, #1d2b3a);
  font-size: 13.5px;
  line-height: 1.65;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  transform: translateZ(0);
}

.legal-content-body :deep(h1) {
  font-size: 20px;
  font-weight: 800;
  margin: 0 0 12px 0;
  color: var(--blue-dark, #12344e);
}

.legal-content-body :deep(h2) {
  font-size: 15px;
  font-weight: 700;
  margin: 20px 0 8px 0;
  color: var(--blue-dark, #12344e);
  border-bottom: 1px solid #f1f5f9;
  padding-bottom: 4px;
}

.legal-content-body :deep(h3) {
  font-size: 14px;
  font-weight: 600;
  margin: 14px 0 6px 0;
  color: #334155;
}

.legal-content-body :deep(p) {
  margin: 0 0 12px 0;
}

.legal-content-body :deep(ul) {
  margin: 0 0 14px 20px;
  padding: 0;
}

.legal-content-body :deep(li) {
  margin-bottom: 6px;
}

.legal-content-body :deep(a) {
  color: var(--blue, #2563a6);
  text-decoration: underline;
}

.legal-footer {
  padding: 14px 24px;
  border-top: 1px solid var(--border, #d9e6f2);
  background: #f8fafc;
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  flex-shrink: 0;
}

.legal-secondary-btn {
  padding: 9px 18px;
  font-size: 13px;
  font-weight: 600;
  color: #475569;
  background: #ffffff;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  cursor: pointer;
  transition: background 0.15s ease, border-color 0.15s ease;
}

.legal-secondary-btn:hover {
  background: #f1f5f9;
  border-color: #94a3b8;
}

.legal-primary-btn {
  padding: 9px 20px;
  font-size: 13px;
  font-weight: 600;
  color: #ffffff;
  background: var(--blue, #2563a6);
  border: none;
  border-radius: 8px;
  cursor: pointer;
  box-shadow: 0 2px 6px rgba(37, 99, 166, 0.28);
  transition: background 0.15s ease;
}

.legal-primary-btn:hover {
  background: #1d4e83;
}

@keyframes fadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

@keyframes modalPop {
  from { transform: scale(0.97); opacity: 0; }
  to { transform: scale(1); opacity: 1; }
}
</style>
