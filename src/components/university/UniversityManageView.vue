<script setup>
import { computed, ref } from 'vue'
import { useUniversityDashboard, formatStatus } from '../../composables/useUniversityDashboard'
import AppSelect from '../AppSelect.vue'

defineEmits(['apply', 'select-university', 'delete-university'])

const { universities } = useUniversityDashboard()

const statusFilter = ref('all')

const STATUS_FILTER_OPTIONS = [
  { value: 'all', label: 'All Statuses' },
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
]

const currentFilterOption = computed(() => {
  return (
    STATUS_FILTER_OPTIONS.find((opt) => opt.value === statusFilter.value) ||
    STATUS_FILTER_OPTIONS[0]
  )
})

const filteredUniversities = computed(() => {
  if (!statusFilter.value || statusFilter.value === 'all') {
    return universities.value
  }

  const target = statusFilter.value.toLowerCase()

  return universities.value.filter((univ) => {
    const s = String(univ.status || '').toLowerCase()
    if (target === 'approved') {
      return (
        s === 'approved' ||
        (Boolean(univ.is_approved) && s !== 'rejected' && s !== 'declined')
      )
    }
    if (target === 'pending') {
      return (
        s === 'pending' ||
        (!univ.is_approved && s !== 'rejected' && s !== 'declined') ||
        univ.edit_status === 'pending'
      )
    }
    if (target === 'rejected') {
      return s === 'rejected' || s === 'declined'
    }
    return s === target
  })
})

const listingCountText = computed(() => {
  const total = universities.value.length
  if (total === 0) return '0 listings'
  if (statusFilter.value === 'all') {
    return `${total} ${total === 1 ? 'listing' : 'listings'}`
  }
  const filtered = filteredUniversities.value.length
  return `${filtered} of ${total} ${total === 1 ? 'listing' : 'listings'}`
})
</script>

<template>
  <div class="university-view">
    <div class="university-heading">
      <div>
        <p class="eyebrow">INSTITUTION PORTAL</p>
        <h1>Manage your university</h1>
        <p>Review your institution listings and their verification status.</p>
      </div>
      <button
        type="button"
        class="primary-btn submit-university-btn"
        @click="$emit('apply')"
      >
        <span aria-hidden="true">+</span> Submit University
      </button>
    </div>

    <div class="university-list-card">
      <div class="list-card-heading">
        <div class="list-card-heading-left">
          <h2>Your Universities</h2>
          <span class="listings-count">{{ listingCountText }}</span>
        </div>

        <div v-if="universities.length" class="list-card-filters">
          <div class="status-filter-wrapper">
            <AppSelect
              v-model="statusFilter"
              :options="STATUS_FILTER_OPTIONS"
              aria-label="Filter universities by status"
            />
          </div>
        </div>
      </div>

      <div v-if="universities.length === 0" class="empty-universities-box">
        <p>No universities found under your institution account.</p>
        <button
          type="button"
          class="primary-btn submit-university-btn"
          @click="$emit('apply')"
        >
          + Submit University
        </button>
      </div>

      <div v-else-if="filteredUniversities.length === 0" class="empty-filter-box">
        <p>No {{ currentFilterOption.label.toLowerCase() }} universities found.</p>
      </div>

      <div v-else class="university-list">
        <article
          v-for="university in filteredUniversities"
          :key="university.id"
          class="university-row"
        >
          <div>
            <h3>{{ university.name }}</h3>
            <div class="status-tags">
              <span class="university-status" :class="university.statusClass">
                {{ formatStatus(university.status) }}
              </span>
              <span v-if="university.edit_status === 'pending'" class="edit-pending-badge">
                Edit Pending
              </span>
            </div>
          </div>
          <div class="university-row-actions">
            <button
              type="button"
              class="text-btn"
              @click="$emit('select-university', university)"
            >
              View
            </button>
            <button
              type="button"
              class="danger-text-btn"
              @click="$emit('delete-university', university)"
            >
              Delete
            </button>
          </div>
        </article>
      </div>
    </div>
  </div>
</template>

<style scoped>
.university-view {
  max-width: 1080px;
  margin: 0 auto;
}

.university-heading {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 24px;
  margin-bottom: 30px;
}

.eyebrow {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 1px;
  color: var(--blue);
  margin-bottom: 4px;
}

.university-heading h1 {
  color: var(--blue-dark);
  font-family: 'Playfair Display', serif;
  font-size: clamp(32px, 4vw, 44px);
  margin-bottom: 8px;
}

.university-heading > div > p:last-child {
  color: var(--muted);
}

.submit-university-btn {
  white-space: nowrap;
}

.university-list-card {
  background: var(--white);
  border: 1px solid var(--border);
  border-radius: 16px;
  box-shadow: 0 10px 28px rgba(18, 52, 91, 0.06);
  padding: 28px;
}

.list-card-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 18px;
  flex-wrap: wrap;
}

.list-card-heading-left {
  display: flex;
  align-items: baseline;
  gap: 12px;
}

.list-card-heading h2 {
  color: var(--blue-dark);
  font-size: 19px;
  margin: 0;
}

.listings-count {
  color: var(--muted);
  font-size: 13px;
}

.list-card-filters {
  display: flex;
  align-items: center;
  gap: 12px;
}

.status-filter-wrapper {
  width: 170px;
  --select-height: 38px;
  --select-font-size: 13px;
}

.university-list {
  display: grid;
  gap: 12px;
}

.university-row {
  align-items: center;
  background: #f8fbff;
  border: 1px solid #e3edf7;
  border-radius: 12px;
  display: flex;
  justify-content: space-between;
  gap: 20px;
  padding: 20px 22px;
}

.university-row h3 {
  color: var(--text);
  font-size: 16px;
  margin-bottom: 8px;
}

.status-tags {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.university-status {
  font-size: 13px;
  font-weight: 700;
  text-transform: capitalize;
}

.university-status.approved {
  color: #20a765;
}

.university-status.pending {
  color: #d88a27;
}

.university-status.declined,
.university-status.rejected {
  color: #dc4d58;
}

.edit-pending-badge {
  background: #fef3c7;
  color: #92400e;
  border: 1px solid #fde68a;
  font-size: 11px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 9999px;
  letter-spacing: 0.3px;
}

.university-row-actions {
  align-items: center;
  display: flex;
  flex-shrink: 0;
  gap: 18px;
}

.text-btn {
  background: none;
  border: 0;
  color: var(--blue);
  cursor: pointer;
  font: 700 14px 'DM Sans', sans-serif;
}

.danger-text-btn {
  background: none;
  border: 0;
  color: #c83b46;
  cursor: pointer;
  font: 700 14px 'DM Sans', sans-serif;
}

.empty-filter-box {
  background: #f8fbff;
  border: 1px dashed #cfe2f7;
  border-radius: 12px;
  padding: 36px 20px;
  text-align: center;
}

.empty-filter-box p {
  color: var(--muted);
  font-size: 14px;
  margin: 0;
}

.empty-universities-box {
  background: #f8fbff;
  border: 1px dashed #cfe2f7;
  border-radius: 12px;
  padding: 36px 20px;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
}

.empty-universities-box p {
  color: var(--muted);
  font-size: 14px;
  margin: 0;
}

.primary-btn {
  background: var(--blue, #1a56db);
  color: #ffffff;
  border: none;
  border-radius: 8px;
  padding: 10px 18px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  font-family: inherit;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
}

.primary-btn:hover {
  background: var(--blue-dark, #12345b);
}

@media (max-width: 760px) {
  .university-heading {
    align-items: flex-start;
    flex-direction: column;
  }
  .list-card-heading {
    align-items: flex-start;
    flex-direction: column;
    gap: 12px;
  }
  .list-card-filters {
    width: 100%;
  }
  .status-filter-wrapper {
    width: 100%;
  }
  .university-row {
    align-items: flex-start;
    flex-direction: column;
  }
  .university-row-actions {
    width: 100%;
  }
}
</style>
