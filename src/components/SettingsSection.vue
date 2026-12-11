<script setup>
import { computed, ref } from 'vue'
import { useAuth } from '../composables/useAuth'
import AccountInfoTab from './settings/AccountInfoTab.vue'
import PreferencesTab from './settings/PreferencesTab.vue'
import SettingsEditModal from './settings/SettingsEditModal.vue'

const { currentUser } = useAuth()

const isInstitution = computed(() => {
  return (
    currentUser.value?.role === 'institution' ||
    currentUser.value?.role_id === 2 ||
    (!currentUser.value?.role &&
      Boolean(
        currentUser.value?.institution?.institution_id ||
          currentUser.value?.institution?.institution_name,
      ))
  )
})

// Active Settings Tab: 'account' or 'preferences'
const activeTab = ref('account')

// Edit Modal State
const isEditModalOpen = ref(false)
const currentEditKey = ref('')

function openEditModal(key) {
  currentEditKey.value = key
  isEditModalOpen.value = true
}

function closeEditModal() {
  isEditModalOpen.value = false
}
</script>

<template>
  <section id="settingsSection" class="section settings-page-section">
    <!-- Header -->
    <div class="settings-header">
      <h1 class="settings-title">Settings</h1>
      <p class="settings-subtitle">
        {{ isInstitution ? 'Manage your institution profile, representative details, and account security.' : 'Manage your personal profile, educational information, and account security.' }}
      </p>
    </div>

    <!-- Two-Column Layout -->
    <div class="settings-layout-container">
      <!-- Left Sidebar Tabs -->
      <aside class="settings-sidebar">
        <button
          type="button"
          class="settings-nav-item"
          :class="{ active: activeTab === 'account' }"
          @click="activeTab = 'account'"
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
            <circle cx="12" cy="7" r="4" />
          </svg>
          <span>Account info</span>
        </button>

        <button
          type="button"
          class="settings-nav-item"
          :class="{ active: activeTab === 'preferences' }"
          @click="activeTab = 'preferences'"
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <line x1="4" y1="21" x2="4" y2="14" />
            <line x1="4" y1="10" x2="4" y2="3" />
            <line x1="12" y1="21" x2="12" y2="12" />
            <line x1="12" y1="8" x2="12" y2="3" />
            <line x1="20" y1="21" x2="20" y2="16" />
            <line x1="20" y1="12" x2="20" y2="3" />
            <line x1="1" y1="14" x2="7" y2="14" />
            <line x1="9" y1="8" x2="15" y2="8" />
            <line x1="17" y1="16" x2="23" y2="16" />
          </svg>
          <span>Preferences</span>
        </button>
      </aside>

      <!-- Right Main Content Panel -->
      <div class="settings-content-card">
        <AccountInfoTab
          v-if="activeTab === 'account'"
          @edit="openEditModal"
        />

        <PreferencesTab
          v-else-if="activeTab === 'preferences'"
        />
      </div>
    </div>

    <!-- Edit Modal -->
    <SettingsEditModal
      :is-open="isEditModalOpen"
      :field-key="currentEditKey"
      @close="closeEditModal"
    />
  </section>
</template>

<style scoped>
.settings-page-section {
  max-width: 1040px;
  margin: 0 auto;
  padding: 36px 24px 80px;
}

.settings-header {
  margin-bottom: 24px;
}

.settings-title {
  font-size: 32px;
  font-weight: 800;
  color: var(--blue-dark);
  letter-spacing: -0.5px;
  margin: 0;
}

.settings-subtitle {
  font-size: 14px;
  color: var(--muted);
  margin: 6px 0 0;
}

/* Two-Column Layout */
.settings-layout-container {
  display: grid;
  grid-template-columns: 210px 1fr;
  gap: 28px;
  align-items: start;
}

/* Left Sidebar Navigation */
.settings-sidebar {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.settings-nav-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 14px;
  border-radius: 8px;
  background: transparent;
  border: none;
  font-family: inherit;
  font-size: 14px;
  font-weight: 600;
  color: var(--muted);
  cursor: pointer;
  text-align: left;
  transition: all 0.15s ease;
}

.settings-nav-item:hover {
  background: var(--surface-hover, #e6eef8);
  color: var(--blue-dark);
}

.settings-nav-item.active {
  background: var(--white);
  color: var(--blue-dark);
  font-weight: 700;
  box-shadow: var(--shadow-sm, 0 2px 6px rgba(18, 52, 91, 0.08));
}

/* Right Content Panel */
.settings-content-card {
  background: var(--white);
  border: 1px solid var(--border);
  border-radius: 14px;
  padding: 32px;
  box-shadow: var(--shadow-sm, 0 4px 16px rgba(18, 52, 91, 0.04));
}

@media (max-width: 768px) {
  .settings-layout-container {
    grid-template-columns: 1fr;
  }

  .settings-sidebar {
    flex-direction: row;
    overflow-x: auto;
  }
}
</style>
