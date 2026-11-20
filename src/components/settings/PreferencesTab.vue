<script setup>
import { useTheme } from '../../composables/useTheme'

const { theme: currentTheme, setTheme } = useTheme()
</script>

<template>
  <div class="tab-panel">
    <div class="settings-group">
      <h2 class="group-heading">Appearance</h2>

      <div class="roblox-setting-row">
        <div class="row-info">
          <span id="theme-label" class="row-label">Theme:</span>
          <!-- Theme Selector -->
          <div
            class="ghost-theme-control"
            role="radiogroup"
            aria-labelledby="theme-label"
          >
            <button
              type="button"
              class="theme-pill"
              role="radio"
              :aria-checked="currentTheme === 'light'"
              :class="{ active: currentTheme === 'light' }"
              @click="setTheme('light')"
            >
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="5" />
                <line x1="12" y1="1" x2="12" y2="3" />
                <line x1="12" y1="21" x2="12" y2="23" />
                <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
                <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
                <line x1="1" y1="12" x2="3" y2="12" />
                <line x1="21" y1="12" x2="23" y2="12" />
                <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
                <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
              </svg>
              <span>Light</span>
            </button>

            <button
              type="button"
              class="theme-pill"
              role="radio"
              :aria-checked="currentTheme === 'dark'"
              :class="{ active: currentTheme === 'dark' }"
              @click="setTheme('dark')"
            >
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
              </svg>
              <span>Dark</span>
            </button>

            <button
              type="button"
              class="theme-pill"
              role="radio"
              :aria-checked="currentTheme === 'system'"
              :class="{ active: currentTheme === 'system' }"
              @click="setTheme('system')"
            >
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
                <line x1="8" y1="21" x2="16" y2="21" />
                <line x1="12" y1="17" x2="12" y2="21" />
              </svg>
              <span>System</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.settings-group {
  margin-bottom: 20px;
}

.group-heading {
  font-size: 22px;
  font-weight: 800;
  color: var(--blue-dark);
  margin-bottom: 18px;
  letter-spacing: -0.3px;
}

.roblox-setting-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 13px 0;
  border-bottom: 1px solid var(--border);
}

.row-info {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  flex-wrap: wrap;
}

.row-label {
  font-weight: 700;
  color: var(--text);
  min-width: 120px;
}

.ghost-theme-control {
  display: inline-flex;
  background: var(--input-bg, #f1f5f9);
  padding: 3px;
  border-radius: 8px;
  gap: 4px;
  border: 1px solid var(--border);
}

.theme-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 14px;
  border-radius: 6px;
  background: transparent;
  border: none;
  font-family: inherit;
  font-size: 13px;
  font-weight: 600;
  color: var(--muted, #64748b);
  cursor: pointer;
  transition: all 0.15s ease;
}

.theme-pill:hover {
  color: var(--text);
}

.theme-pill.active {
  background: var(--white);
  color: var(--blue-dark);
  font-weight: 700;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.12);
}

.ghost-theme-note {
  font-size: 13px;
  color: var(--muted);
  margin-top: 14px;
  font-style: italic;
}

@media (max-width: 768px) {
  .row-label {
    min-width: 90px;
  }
}
</style>
