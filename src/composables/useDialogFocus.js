import { nextTick, onUnmounted, watch } from 'vue'

let scrollLockCount = 0
let originalBodyOverflow = ''
let originalHtmlOverflow = ''

export function lockScroll() {
  if (typeof document === 'undefined') return
  if (scrollLockCount === 0) {
    originalBodyOverflow = document.body.style.overflow
    originalHtmlOverflow = document.documentElement.style.overflow
    document.body.style.overflow = 'hidden'
    document.documentElement.style.overflow = 'hidden'
  }
  scrollLockCount++
}

export function unlockScroll() {
  if (typeof document === 'undefined') return
  scrollLockCount = Math.max(0, scrollLockCount - 1)
  if (scrollLockCount === 0) {
    document.body.style.overflow = originalBodyOverflow
    document.documentElement.style.overflow = originalHtmlOverflow
  }
}

export function useScrollLock(isOpen) {
  let isLocked = false

  function applyLock(open) {
    if (open && !isLocked) {
      lockScroll()
      isLocked = true
    } else if (!open && isLocked) {
      unlockScroll()
      isLocked = false
    }
  }

  watch(
    isOpen,
    (open) => {
      applyLock(Boolean(open))
    },
    { immediate: true, flush: 'post' },
  )

  onUnmounted(() => {
    if (isLocked) {
      unlockScroll()
      isLocked = false
    }
  })
}

export function getFocusableElements(root) {
  if (!root) return []
  return [...root.querySelectorAll('button, [href], input, select, textarea, [tabindex]')]
    .filter(element => element.tabIndex >= 0 && !element.matches(':disabled') &&
      !element.closest('[hidden], [inert], [aria-hidden="true"]') &&
      element.getClientRects().length > 0 && getComputedStyle(element).visibility !== 'hidden')
}

export function useDialogFocus(root, isOpen, onClose) {
  let previous = null
  let active = false

  function handleKey(event) {
    const dialog = root?.value
    if (!active) return

    if (dialog) {
      const dialogs = [...document.querySelectorAll('[role="dialog"]')]
        .filter(element => element.getClientRects().length)
      if (dialogs.length && dialogs.at(-1) !== dialog) return
    }

    if (event.key === 'Escape') {
      event.preventDefault()
      onClose?.()
      return
    }

    if (event.key !== 'Tab' || !dialog) return
    const elements = getFocusableElements(dialog)
    const first = elements[0]
    const last = elements.at(-1)
    if (!first) { event.preventDefault(); dialog.focus(); return }
    if (!dialog.contains(document.activeElement) ||
      (event.shiftKey && (document.activeElement === first || document.activeElement === dialog))) {
      event.preventDefault()
      ;(event.shiftKey ? last : first).focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }

  function cleanup() {
    if (!active) return
    active = false
    document.removeEventListener('keydown', handleKey)
    unlockScroll()
    if (previous?.isConnected) previous.focus()
  }

  watch(
    isOpen,
    async (open) => {
      if (!open) {
        cleanup()
        return
      }
      previous = document.activeElement
      active = true
      lockScroll()
      document.addEventListener('keydown', handleKey)
      await nextTick()
      if (active && root?.value) (getFocusableElements(root.value)[0] || root.value).focus()
    },
    { immediate: true, flush: 'post' },
  )

  onUnmounted(cleanup)
}
