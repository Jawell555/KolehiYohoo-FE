<script setup>
import { useUniversityDashboard, formatStatus } from '../../composables/useUniversityDashboard'

defineEmits(['apply', 'select-university', 'delete-university'])

const { universities } = useUniversityDashboard()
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
        <h2>Your Universities</h2>
        <span>{{ universities.length }} listings</span>
      </div>

      <div v-if="universities.length" class="university-list">
        <article
          v-for="university in universities"
          :key="university.id"
          class="university-row"
        >
          <div>
            <h3>{{ university.name }}</h3>
            <span class="university-status" :class="university.statusClass">
              {{ formatStatus(university.status) }}
            </span>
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

      <div v-else class="empty-universities-box">
        <p>No universities found under your institution account.</p>
        <button
          type="button"
          class="primary-btn submit-university-btn"
          @click="$emit('apply')"
        >
          + Submit University
        </button>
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
}

.list-card-heading h2 {
  color: var(--blue-dark);
  font-size: 19px;
  margin: 0;
}

.list-card-heading span {
  color: var(--muted);
  font-size: 13px;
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

.university-status.declined {
  color: #dc4d58;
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
  .university-row {
    align-items: flex-start;
    flex-direction: column;
  }
  .university-row-actions {
    width: 100%;
  }
}
</style>
