<script setup>
import { computed } from 'vue'
import { useAuth } from '../../composables/useAuth'

defineEmits(['navigate'])

const { currentUser } = useAuth()

const institutionName = computed(() => {
  return (
    currentUser.value?.institution?.institution_name ||
    currentUser.value?.name ||
    'Institution Partner'
  )
})

const representativeName = computed(() => {
  const inst = currentUser.value?.institution
  if (inst?.first_name || inst?.last_name) {
    return `${inst.first_name || ''} ${inst.last_name || ''}`.trim()
  }
  return currentUser.value?.name || ''
})
</script>

<template>
  <div class="university-view home-view">
    <!-- Top Welcome Header (exact match with manage & apply views) -->
    <div class="university-heading">
      <div>
        <p class="eyebrow">INSTITUTION PORTAL</p>
        <h1>Welcome, {{ institutionName }}</h1>
        <p>Manage your institution listings, publish academic programs, and guide prospective students.</p>
      </div>

      <div class="university-heading-actions">
        <button
          type="button"
          class="primary-btn submit-university-btn"
          @click="$emit('navigate', 'manage')"
        >
          Manage Universities
        </button>
      </div>
    </div>

    <!-- Institution Overview Card -->
    <div class="university-list-card overview-card">
      <div class="list-card-heading">
        <div class="card-title-row">
          <span class="guidance-icon" aria-hidden="true">🏛️</span>
          <h2>Institution Overview</h2>
        </div>
        <span class="partner-pill">Verified Institutional Partner</span>
      </div>

      <div class="overview-body">
        <h3>Empower students to discover your campus</h3>
        <p>
          Students throughout the Philippines search KolehiYohoo daily for accredited universities, degree programs, and campus commute routes. Keep your institutional information up to date to ensure prospective students have the most accurate guidance.
        </p>
        <div v-if="representativeName" class="rep-meta">
          Authorized Representative: <strong>{{ representativeName }}</strong>
          <span v-if="currentUser?.email"> ({{ currentUser.email }})</span>
        </div>
      </div>
    </div>

    <!-- Guidance Cards Grid -->
    <div class="guidance-grid">
      <div class="guidance-card">
        <div class="card-title-row">
          <span class="guidance-icon" aria-hidden="true">📍</span>
          <h3>Verified Location &amp; Commute</h3>
        </div>
        <p>
          Students use our interactive route planner to compute direct transit and commute directions to your campus. Keep your campus address exact.
        </p>
      </div>

      <div class="guidance-card">
        <div class="card-title-row">
          <span class="guidance-icon" aria-hidden="true">📚</span>
          <h3>Degrees &amp; Academic Programs</h3>
        </div>
        <p>
          Link your undergraduate majors and graduate programs so incoming students searching by specific course will find your campus.
        </p>
      </div>

      <div class="guidance-card">
        <div class="card-title-row">
          <span class="guidance-icon" aria-hidden="true">💬</span>
          <h3>Student Community Reviews</h3>
        </div>
        <p>
          Authentic forum feedback from Filipino student communities is summarized on KolehiYohoo to help prospective applicants learn about your campus culture.
        </p>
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

.university-heading-actions {
  display: flex;
  align-items: center;
  gap: 12px;
}

.university-list-card {
  background: var(--white);
  border: 1px solid var(--border);
  border-radius: 16px;
  box-shadow: 0 10px 28px rgba(18, 52, 91, 0.06);
  padding: 28px;
  margin-bottom: 24px;
}

.list-card-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 18px;
  border-bottom: 1px solid var(--border);
  padding-bottom: 14px;
}

.list-card-heading h2 {
  color: var(--blue-dark);
  font-size: 19px;
  margin: 0;
}

.partner-pill {
  background: #ecfdf5;
  color: #065f46;
  border: 1px solid #a7f3d0;
  font-size: 12px;
  font-weight: 700;
  padding: 4px 10px;
  border-radius: 20px;
}

.overview-body h3 {
  color: var(--blue-dark);
  font-size: 18px;
  font-weight: 700;
  margin: 0 0 10px;
}

.overview-body p {
  color: var(--muted);
  font-size: 14px;
  line-height: 1.6;
  margin: 0 0 16px;
}

.rep-meta {
  font-size: 13px;
  color: var(--muted);
  border-top: 1px dashed var(--border);
  padding-top: 14px;
}

.rep-meta strong {
  color: var(--blue-dark);
}

.guidance-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 20px;
}

.guidance-card {
  background: var(--white);
  border: 1px solid var(--border);
  border-radius: 16px;
  box-shadow: 0 10px 28px rgba(18, 52, 91, 0.06);
  padding: 24px;
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}

.guidance-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 12px 32px rgba(18, 52, 91, 0.09);
}

.card-title-row {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}

.list-card-heading .card-title-row {
  margin-bottom: 0;
}

.guidance-icon {
  font-size: 24px;
  line-height: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.guidance-card h3 {
  color: var(--blue-dark);
  font-size: 16.5px;
  font-weight: 700;
  margin: 0;
  line-height: 1.3;
}

.guidance-card p {
  color: var(--muted);
  font-size: 13px;
  line-height: 1.6;
  margin: 0;
}

@media (max-width: 760px) {
  .university-heading {
    align-items: flex-start;
    flex-direction: column;
    gap: 16px;
  }
}
</style>
