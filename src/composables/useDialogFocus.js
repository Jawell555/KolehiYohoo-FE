import { nextTick, onUnmounted, watch } from 'vue'

export function getFocusableElements(root) {
  return [...root.querySelectorAll('button, [href], input, select, textarea, [tabindex]')]
    .filter(element => element.tabIndex >= 0 && !element.matches(':disabled') &&
      !element.closest('[hidden], [inert], [aria-hidden="true"]') &&
      element.getClientRects().length > 0 && getComputedStyle(element).visibility !== 'hidden')
}

export function useDialogFocus(root, isOpen, onClose) {
  let previous = null
  let previousOverflow = ''
  let active = false
  function handleKey(event) {
    const dialog = root.value
    if (!active || !dialog) return
    const dialogs = [...document.querySelectorAll('[role="dialog"]')]
      .filter(element => element.getClientRects().length)
    if (dialogs.at(-1) !== dialog) return
    if (event.key === 'Escape') {
      event.preventDefault()
      onClose()
    }
    if (event.key !== 'Tab') return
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
    document.body.style.overflow = previousOverflow
    if (previous?.isConnected) previous.focus()
  }
  watch(isOpen, async open => {
    if (!open) { cleanup(); return }
    previous = document.activeElement
    previousOverflow = document.body.style.overflow
    active = true
    document.body.style.overflow = 'hidden'
    document.addEventListener('keydown', handleKey)
    await nextTick()
    if (active && root.value) (getFocusableElements(root.value)[0] || root.value).focus()
  }, { immediate: true, flush: 'post' })
  onUnmounted(cleanup)
}
