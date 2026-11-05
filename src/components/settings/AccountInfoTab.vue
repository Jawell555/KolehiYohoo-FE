<script setup>
import { computed } from 'vue'
import { useAuth } from '../../composables/useAuth'

const emit = defineEmits(['edit'])

const { currentUser } = useAuth()

// User Computed Data
const displayFirstName = computed(() => {
  if (currentUser.value?.student?.first_name) {
    return currentUser.value.student.first_name.trim()
  }
  const name = currentUser.value?.admin?.name || currentUser.value?.name
  if (!name || name.includes('@')) return ''
  return name.split(' ')[0].trim()
})

const displayLastName = computed(() => {
  if (currentUser.value?.student?.last_name) {
    return currentUser.value.student.last_name.trim()
  }
  const name = currentUser.value?.admin?.name || currentUser.value?.name
  if (!name || name.includes('@')) return ''
  return name.split(' ').slice(1).join(' ').trim()
})

const displayAddress = computed(() => {
  return (currentUser.value?.student?.address || '').trim()
})

const displaySchool = computed(() => {
  return (currentUser.value?.student?.school_name || '').trim()
})

const userEmail = computed(() => {
  return (currentUser.value?.email || '').trim()
})

const displayPhone = computed(() => {
  return (
    currentUser.value?.phone ||
    currentUser.value?.student?.contact_no ||
    ''
  ).trim()
})

const isEmailVerified = computed(() => {
  return !!(currentUser.value?.email_verified || currentUser.value?.email_verified_at)
})
</script>

<template>
  <div class="tab-panel">
    <!-- Personal Subgroup -->
    <div class="settings-group">
      <h2 class="group-heading">Personal</h2>

      <!-- First Name Row -->
      <div class="roblox-setting-row">
        <div class="row-info">
          <span class="row-label">First Name:</span>
          <span v-if="displayFirstName" class="row-value">{{ displayFirstName }}</span>
          <button
            v-else
            type="button"
            class="row-add-link"
            @click="emit('edit', 'firstName')"
          >
            Add First Name
          </button>
        </div>
        <button
          v-if="displayFirstName"
          type="button"
          class="row-edit-btn"
          title="Edit First Name"
          aria-label="Edit First Name"
          @click="emit('edit', 'firstName')"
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
            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
          </svg>
        </button>
      </div>

      <!-- Last Name Row -->
      <div class="roblox-setting-row">
        <div class="row-info">
          <span class="row-label">Last Name:</span>
          <span v-if="displayLastName" class="row-value">{{ displayLastName }}</span>
          <button
            v-else
            type="button"
            class="row-add-link"
            @click="emit('edit', 'lastName')"
          >
            Add Last Name
          </button>
        </div>
        <button
          v-if="displayLastName"
          type="button"
          class="row-edit-btn"
          title="Edit Last Name"
          aria-label="Edit Last Name"
          @click="emit('edit', 'lastName')"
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
            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
          </svg>
        </button>
      </div>

      <!-- Address Row -->
      <div class="roblox-setting-row">
        <div class="row-info">
          <span class="row-label">Address:</span>
          <span v-if="displayAddress" class="row-value">{{ displayAddress }}</span>
          <button
            v-else
            type="button"
            class="row-add-link"
            @click="emit('edit', 'address')"
          >
            Add Address
          </button>
        </div>
        <button
          v-if="displayAddress"
          type="button"
          class="row-edit-btn"
          title="Edit Address"
          aria-label="Edit Address"
          @click="emit('edit', 'address')"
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
            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
          </svg>
        </button>
      </div>

      <!-- Current School Row -->
      <div class="roblox-setting-row">
        <div class="row-info">
          <span class="row-label">Current School:</span>
          <span v-if="displaySchool" class="row-value">{{ displaySchool }}</span>
          <button
            v-else
            type="button"
            class="row-add-link"
            @click="emit('edit', 'schoolName')"
          >
            Add Current School
          </button>
        </div>
        <button
          v-if="displaySchool"
          type="button"
          class="row-edit-btn"
          title="Edit Current School"
          aria-label="Edit Current School"
          @click="emit('edit', 'schoolName')"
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
            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
          </svg>
        </button>
      </div>
    </div>

    <div class="settings-card-divider"></div>

    <!-- Security Subgroup -->
    <div class="settings-group">
      <h2 class="group-heading">Security</h2>

      <!-- Email Row -->
      <div class="roblox-setting-row">
        <div class="row-info">
          <span class="row-label">Email:</span>
          <span v-if="userEmail" class="row-value">{{ userEmail }}</span>
          <button
            v-else
            type="button"
            class="row-add-link"
            @click="emit('edit', 'email')"
          >
            Add Email
          </button>

          <!-- Verify button -->
          <button
            v-if="userEmail && !isEmailVerified"
            type="button"
            class="verify-btn-red"
            title="Email verification is not available yet"
            disabled
          >
            Verify
          </button>

          <!-- Verified badge -->
          <span v-else-if="userEmail && isEmailVerified" class="verified-pill">
            <svg
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="3"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <polyline points="20 6 9 17 4 12" />
            </svg>
            Verified
          </span>
        </div>
        <button
          v-if="userEmail"
          type="button"
          class="row-edit-btn"
          title="Edit Email"
          aria-label="Edit Email"
          @click="emit('edit', 'email')"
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
            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
          </svg>
        </button>
      </div>

      <!-- Phone Number Row -->
      <div class="roblox-setting-row">
        <div class="row-info">
          <span class="row-label">Phone Number:</span>
          <span v-if="displayPhone" class="row-value">{{ displayPhone }}</span>
          <button
            v-else
            type="button"
            class="row-add-link"
            @click="emit('edit', 'phone')"
          >
            Add Phone Number
          </button>
        </div>
        <button
          v-if="displayPhone"
          type="button"
          class="row-edit-btn"
          title="Edit Phone Number"
          aria-label="Edit Phone Number"
          @click="emit('edit', 'phone')"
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
            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
          </svg>
        </button>
      </div>

      <!-- Password Row -->
      <div class="roblox-setting-row">
        <div class="row-info">
          <span class="row-label">Password:</span>
          <span class="row-value password-dots">••••••••</span>
        </div>
        <button
          type="button"
          class="row-edit-btn"
          title="Change Password"
          aria-label="Change Password"
          @click="emit('edit', 'password')"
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
            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
          </svg>
        </button>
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

.settings-card-divider {
  height: 1px;
  background: #eef2f6;
  margin: 28px 0 24px;
}

.roblox-setting-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 13px 0;
  border-bottom: 1px solid #f8fafc;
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

.row-value {
  color: var(--text);
  font-weight: 500;
}

.row-add-link {
  background: none;
  border: none;
  padding: 0;
  color: var(--blue);
  font-family: inherit;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  text-decoration: none;
  display: inline-flex;
  align-items: center;
  transition: color 0.15s ease, text-decoration 0.15s ease;
}

.row-add-link:hover {
  text-decoration: underline;
  color: var(--blue-dark);
}

.password-dots {
  letter-spacing: 2px;
  font-size: 15px;
}

.verify-btn-red {
  background: #dc2626;
  color: #ffffff;
  border: none;
  font-size: 11px;
  font-weight: 700;
  padding: 3px 9px;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.15s ease;
  box-shadow: 0 1px 3px rgba(220, 38, 38, 0.3);
  font-family: inherit;
  display: inline-flex;
  align-items: center;
}

.verify-btn-red:hover {
  background: #b91c1c;
  transform: translateY(-1px);
}

.verify-btn-red:disabled {
  opacity: 0.85;
  cursor: default;
  transform: none;
  box-shadow: none;
}

.verified-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  background: #f1f5f9;
  color: #0f172a;
  border: 1px solid #e2e8f0;
  font-size: 11px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 999px;
}

.verified-pill svg {
  color: #16a34a;
}

.row-edit-btn {
  background: none;
  border: none;
  color: #64748b;
  cursor: pointer;
  padding: 6px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.15s ease;
}

.row-edit-btn:hover {
  background: #f1f5f9;
  color: var(--blue);
  transform: scale(1.05);
}

@media (max-width: 768px) {
  .row-label {
    min-width: 90px;
  }
}
</style>
