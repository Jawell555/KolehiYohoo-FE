<script setup>
import { useAdmin } from '../../composables/useAdmin'

defineEmits(['review-university'])

const { pendingUniversities, isLoadingUniversities } = useAdmin()

function universityId(university) {
  return university?.id ?? university?.university_id
}

function institutionName(university) {
  return (
    university?.institution?.institution_name ||
    university?.institution?.name ||
    university?.institution?.user?.email ||
    'Institution not specified'
  )
}
</script>

<template>
  <section class="tab-content requests-content">
    <div class="admin-tab-topbar">
      <div class="admin-tab-heading">
        <h2>University Requests</h2>
        <p>Review university submissions and approve or decline them.</p>
      </div>
    </div>

    <div v-if="isLoadingUniversities" class="schools-grid" aria-hidden="true">
      <div v-for="i in 3" :key="i" class="school-card request-card skeleton-card-wrapper admin-skeleton-card">
        <div class="skeleton skeleton-cover request-cover"></div>
        <div class="school-body">
          <div class="skeleton skeleton-badge" style="width: 120px;"></div>
          <div class="skeleton skeleton-title" style="width: 75%;"></div>
          <div class="skeleton skeleton-text" style="width: 85%;"></div>
          <div class="skeleton skeleton-text" style="width: 60%;"></div>
          <div class="skeleton skeleton-text" style="width: 45%; margin-bottom: 16px;"></div>
          <div class="card-actions" style="margin-top: auto;">
            <div class="skeleton skeleton-btn" style="width: 100%;"></div>
          </div>
        </div>
      </div>
    </div>

    <div v-else-if="pendingUniversities.length === 0" class="empty-state-large">
      <div class="empty-icon-shield">
        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
          <polyline points="22 4 12 14.01 9 11.01" />
        </svg>
      </div>
      <h4>All University Applications Handled</h4>
      <p>There are no pending university submissions at this moment.</p>
    </div>

    <div v-else class="schools-grid">
      <div
        v-for="university in pendingUniversities"
        :key="universityId(university)"
        class="school-card request-card"
      >
        <div class="school-cover request-cover">
          {{ (university.abbreviation || university.name || 'UNIV').substring(0, 4).toUpperCase() }}
        </div>
        <div class="school-body">
          <span class="school-tag alert-tag">Pending Approval</span>
          <h3 class="req-title">{{ university.name }}</h3>
          <p class="req-rep">Institution: <strong>{{ institutionName(university) }}</strong></p>
          <p class="req-email">{{ university.institution_type || 'University' }}</p>
          <p class="req-phone">{{ university.address || 'Address not specified' }}</p>
          <div class="card-actions">
            <button
              type="button"
              class="review-action-btn"
              @click="$emit('review-university', university)"
            >
              Review Application
            </button>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.admin-tab-topbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 16px;
  margin-bottom: 24px;
  padding-bottom: 16px;
  border-bottom: 1px solid #e2e8f0;
}

.admin-tab-topbar h2 {
  font-size: 24px;
  font-weight: 800;
  color: var(--text);
  margin: 0;
  letter-spacing: -0.3px;
}

.admin-tab-heading p {
  margin: 4px 0 0;
  font-size: 14px;
  color: var(--muted);
}

.schools-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 20px;
}

.school-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 16px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  box-shadow: 0 4px 12px rgba(18, 52, 91, 0.04);
  transition: all 0.2s;
}

.school-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 8px 24px rgba(18, 52, 91, 0.08);
}

.request-cover {
  height: 90px;
  background: linear-gradient(135deg, #1e293b 0%, #334155 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #ffffff;
  font-weight: 800;
  font-size: 24px;
  letter-spacing: 1px;
}

.school-body {
  padding: 20px;
  display: flex;
  flex-direction: column;
  flex: 1;
}

.school-tag {
  align-self: flex-start;
  font-size: 11px;
  font-weight: 700;
  padding: 3px 8px;
  border-radius: 6px;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  margin-bottom: 8px;
}

.alert-tag {
  background: #fef3c7;
  color: #b45309;
}

.req-title {
  font-size: 17px;
  font-weight: 700;
  color: var(--text);
  margin: 0 0 6px 0;
}

.req-rep,
.req-email,
.req-phone {
  font-size: 13px;
  color: var(--muted);
  margin-bottom: 4px;
}

.req-rep strong {
  color: var(--text);
}

.card-actions {
  margin-top: auto;
  padding-top: 16px;
}

.review-action-btn {
  width: 100%;
  background: var(--blue);
  color: #ffffff;
  border: none;
  font-size: 13px;
  font-weight: 600;
  padding: 10px 14px;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s;
}

.review-action-btn:hover {
  background: var(--blue-dark);
}

.empty-state-large {
  padding: 60px 20px;
  text-align: center;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 16px;
}

.empty-icon-shield {
  width: 64px;
  height: 64px;
  background: #f0fdf4;
  color: #16a34a;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto 16px;
}

.empty-state-large h4 {
  font-size: 18px;
  color: var(--text);
  margin-bottom: 6px;
}

.empty-state-large p {
  font-size: 13px;
  color: var(--muted);
}

.admin-skeleton-card {
  pointer-events: none;
}

.skeleton {
  background: linear-gradient(90deg, #f1f5f9 25%, #e2e8f0 50%, #f1f5f9 75%);
  background-size: 200% 100%;
  animation: skeletonPulse 1.5s infinite;
  border-radius: 4px;
}

.skeleton-cover {
  height: 90px;
}

.skeleton-badge {
  height: 18px;
  border-radius: 6px;
  margin-bottom: 10px;
}

.skeleton-title {
  height: 20px;
  margin-bottom: 10px;
}

.skeleton-text {
  height: 12px;
  margin-bottom: 6px;
}

.skeleton-btn {
  height: 38px;
  border-radius: 8px;
}

@keyframes skeletonPulse {
  0% {
    background-position: 200% 0;
  }
  100% {
    background-position: -200% 0;
  }
}
</style>
