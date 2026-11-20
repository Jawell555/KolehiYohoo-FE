import { ref, computed } from 'vue'
import { getAuthToken } from '../services/api.js'

const THEME_KEY = 'kolehiyohoo_theme'
const DEFAULT_GUEST_THEME = 'light'

function getSavedTheme() {
  if (typeof localStorage !== 'undefined') {
    const saved = localStorage.getItem(THEME_KEY)
    if (saved === 'light' || saved === 'dark' || saved === 'system') {
      return saved
    }
  }
  return 'light'
}

// User's configured preference (persisted in localStorage across sessions)
const theme = ref(getSavedTheme())

const systemPrefersDark = ref(
  typeof window !== 'undefined' && window.matchMedia
    ? window.matchMedia('(prefers-color-scheme: dark)').matches
    : false,
)

function applyTheme(resolvedTheme) {
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', resolvedTheme)
  }
}

export const effectiveTheme = computed(() => {
  if (theme.value === 'system') {
    return systemPrefersDark.value ? 'dark' : 'light'
  }
  return theme.value
})

/**
 * Apply the user's saved theme preference when signed in.
 */
export function applySavedTheme() {
  theme.value = getSavedTheme()
  applyTheme(effectiveTheme.value)
}

/**
 * Apply the default guest theme (light) when not signed in or after logout.
 * Keeps the user's saved preference in localStorage intact.
 */
export function applyGuestTheme() {
  applyTheme(DEFAULT_GUEST_THEME)
}

/**
 * Update user's theme preference and persist to localStorage.
 */
export function setTheme(newTheme) {
  if (newTheme !== 'light' && newTheme !== 'dark' && newTheme !== 'system') return
  theme.value = newTheme
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(THEME_KEY, newTheme)
  }
  // If user is currently signed in, apply immediately
  if (getAuthToken()) {
    applyTheme(effectiveTheme.value)
  }
}

export function resetTheme() {
  applyGuestTheme()
}

// Listen to system dark mode changes if user chose 'system' and is signed in
if (typeof window !== 'undefined' && window.matchMedia) {
  const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
  const handleMediaChange = (e) => {
    systemPrefersDark.value = e.matches
    if (getAuthToken() && theme.value === 'system') {
      applyTheme(e.matches ? 'dark' : 'light')
    }
  }

  if (mediaQuery.addEventListener) {
    mediaQuery.addEventListener('change', handleMediaChange)
  } else if (mediaQuery.addListener) {
    mediaQuery.addListener(handleMediaChange)
  }
}

// Initial application on boot
if (typeof window !== 'undefined') {
  if (getAuthToken()) {
    applySavedTheme()
  } else {
    applyGuestTheme()
  }
}

export function useTheme() {
  return {
    theme,
    effectiveTheme,
    setTheme,
    applySavedTheme,
    applyGuestTheme,
    resetTheme,
  }
}
