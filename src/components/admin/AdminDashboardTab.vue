<script setup>
import { computed, ref } from 'vue'
import { useAdmin } from '../../composables/useAdmin'

defineEmits(['review-request', 'review-university', 'navigate'])

const {
  stats,
  pendingRequests,
  pendingUniversities,
  isLoadingStats,
  isLoadingRequests,
  isLoadingUniversities,
  fetchStats,
  fetchPendingRequests,
  fetchPendingUniversities,
} = useAdmin()

const isRefreshing = ref(false)

async function handleRefresh() {
  if (isRefreshing.value || isLoadingStats.value) return
  isRefreshing.value = true
  try {
    await Promise.all([
      fetchStats(true),
      fetchPendingRequests(true),
      fetchPendingUniversities(true),
    ])
  } finally {
    isRefreshing.value = false
  }
}

const oldestPendingRequests = computed(() => {
  return [...pendingRequests.value].sort((a, b) => {
    const timeA = a.created_at ? new Date(a.created_at).getTime() : 0
    const timeB = b.created_at ? new Date(b.created_at).getTime() : 0
    if (timeA === timeB) {
      return (Number(a.institution_id) || 0) - (Number(b.institution_id) || 0)
    }
    return timeA - timeB
  })
})

const oldestPendingUniversities = computed(() => {
  return [...pendingUniversities.value].sort((a, b) => {
    const rawA =
      a.request_type === 'edit'
        ? a.pending_edit?.submitted_at || a.updated_at || a.created_at
        : a.created_at || a.updated_at
    const rawB =
      b.request_type === 'edit'
        ? b.pending_edit?.submitted_at || b.updated_at || b.created_at
        : b.created_at || b.updated_at

    const timeA = rawA ? new Date(rawA).getTime() : 0
    const timeB = rawB ? new Date(rawB).getTime() : 0

    if (timeA === timeB) {
      const idA = Number(a.id ?? a.university_id) || 0
      const idB = Number(b.id ?? b.university_id) || 0
      return idA - idB
    }
    return timeA - timeB
  })
})
</script>

<template>
  <section class="tab-content dashboard-content">
    <div class="admin-tab-topbar">
      <div class="admin-tab-heading">
        <h2>Dashboard</h2>
        <p>A quick overview of the universities, programs, and pending requests in the system.</p>
      </div>

      <button
        type="button"
        class="refresh-btn"
        :disabled="isRefreshing || isLoadingStats"
        title="Refresh dashboard overview"
        @click="handleRefresh"
      >
        <svg
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          :class="{ 'spin-icon': isRefreshing || isLoadingStats }"
        >
          <path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67" />
        </svg>
        <span>{{ isRefreshing ? 'Refreshing...' : 'Refresh' }}</span>
      </button>
    </div>

    <!-- Stat Cards Grid -->
    <div class="stats-grid">
      <div class="stat-card clickable-stat" @click="$emit('navigate', 'schools')">
        <div class="stat-icon-wrapper icon-blue">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
            <path d="M6 12v5c3 3 9 3 12 0v-5" />
          </svg>
        </div>
        <div class="stat-info">
          <div v-if="isLoadingStats" class="skeleton skeleton-stat-num" aria-hidden="true"></div>
          <span v-else class="stat-value">{{ stats.total_schools }}</span>
          <span class="stat-label">Total Universities</span>
        </div>
      </div>

      <div class="stat-card clickable-stat" @click="$emit('navigate', 'courses')">
        <div class="stat-icon-wrapper icon-purple">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
            <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
          </svg>
        </div>
        <div class="stat-info">
          <div v-if="isLoadingStats" class="skeleton skeleton-stat-num" aria-hidden="true"></div>
          <span v-else class="stat-value">{{ stats.total_courses }}</span>
          <span class="stat-label">Academic Programs</span>
        </div>
      </div>

      <div class="stat-card clickable-stat" @click="$emit('navigate', 'students')">
        <div class="stat-icon-wrapper icon-green">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
            <path d="M16 3.13a4 4 0 0 1 0 7.75" />
          </svg>
        </div>
        <div class="stat-info">
          <div v-if="isLoadingStats" class="skeleton skeleton-stat-num" aria-hidden="true"></div>
          <span v-else class="stat-value">{{ stats.total_students || 0 }}</span>
          <span class="stat-label">Student Accounts</span>
        </div>
      </div>

      <div class="stat-card clickable-stat" @click="$emit('navigate', 'institutions')">
        <div class="stat-icon-wrapper icon-indigo">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <rect x="2" y="7" width="20" height="14" rx="2" ry="2" />
            <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
          </svg>
        </div>
        <div class="stat-info">
          <div v-if="isLoadingStats" class="skeleton skeleton-stat-num" aria-hidden="true"></div>
          <span v-else class="stat-value">{{ stats.total_institutions || 0 }}</span>
          <span class="stat-label">Institution Accounts</span>
        </div>
      </div>

      <div class="stat-card" :class="{ 'has-pending': pendingRequests.length > 0 }">
        <div class="stat-icon-wrapper icon-amber">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="10" />
            <polyline points="12 6 12 12 16 14" />
          </svg>
        </div>
        <div class="stat-info">
          <div v-if="isLoadingRequests || isLoadingStats" class="skeleton skeleton-stat-num" aria-hidden="true"></div>
          <span v-else class="stat-value">{{ pendingRequests.length }}</span>
          <span class="stat-label">Pending Account Requests</span>
        </div>
      </div>

      <div class="stat-card" :class="{ 'has-pending': pendingUniversities.length > 0 }">
        <div class="stat-icon-wrapper icon-amber">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M3 21h18" />
            <path d="M5 21V7l7-4 7 4v14" />
            <path d="M9 21v-6h6v6" />
          </svg>
        </div>
        <div class="stat-info">
          <div v-if="isLoadingUniversities" class="skeleton skeleton-stat-num" aria-hidden="true"></div>
          <span v-else class="stat-value">{{ pendingUniversities.length }}</span>
          <span class="stat-label">Pending University Requests</span>
        </div>
      </div>
    </div>

    <!-- Quick requests -->
    <div class="dashboard-panels">
      <div class="dashboard-panel full-width institution-request-panel">
        <div class="panel-header">
          <h3>Pending Institution Account Applications</h3>
          <button
            v-if="pendingRequests.length > 0"
            type="button"
            class="panel-action-btn"
            @click="$emit('navigate', 'requests')"
          >
            View all ({{ pendingRequests.length }})
          </button>
        </div>

        <!-- Loading skeleton -->
        <div v-if="isLoadingRequests" class="requests-quick-list" aria-hidden="true">
          <div v-for="i in 3" :key="i" class="request-quick-item skeleton-item-wrapper">
            <div class="req-quick-info">
              <div class="skeleton skeleton-title" style="width: 160px; height: 16px; margin-bottom: 6px;"></div>
              <div class="skeleton skeleton-text" style="width: 250px; height: 12px; margin-bottom: 0;"></div>
            </div>
            <div class="skeleton skeleton-btn" style="width: 110px; height: 32px; border-radius: 8px;"></div>
          </div>
        </div>

        <div v-else-if="pendingRequests.length === 0" class="empty-state-small">
          <p>No pending verification requests. All applications have been reviewed.</p>
        </div>

        <div v-else class="requests-quick-list">
          <div
            v-for="req in oldestPendingRequests.slice(0, 5)"
            :key="req.institution_id"
            class="request-quick-item"
          >
            <div class="req-quick-info">
              <strong>{{ req.institution_name }}</strong>
              <span class="req-quick-rep">
                Representative: {{ req.first_name }} {{ req.last_name }} ({{ req.user?.email }})
              </span>
            </div>
            <button
              type="button"
              class="review-quick-btn"
              @click="$emit('review-request', req)"
            >
              Review Request
            </button>
          </div>
        </div>
      </div>

      <div class="dashboard-panel full-width university-request-panel">
        <div class="panel-header">
          <h3>Pending University Applications</h3>
          <button
            v-if="pendingUniversities.length > 0"
            type="button"
            class="panel-action-btn"
            @click="$emit('navigate', 'university-requests')"
          >
            View all ({{ pendingUniversities.length }})
          </button>
        </div>

        <div v-if="isLoadingUniversities" class="requests-quick-list" aria-hidden="true">
          <div v-for="i in 3" :key="i" class="request-quick-item skeleton-item-wrapper">
            <div class="req-quick-info">
              <div class="skeleton skeleton-title" style="width: 180px; height: 16px; margin-bottom: 6px;"></div>
              <div class="skeleton skeleton-text" style="width: 250px; height: 12px; margin-bottom: 0;"></div>
            </div>
            <div class="skeleton skeleton-btn" style="width: 110px; height: 32px; border-radius: 8px;"></div>
          </div>
        </div>

        <div v-else-if="pendingUniversities.length === 0" class="empty-state-small">
          <p>No pending university submissions. All university applications have been reviewed.</p>
        </div>

        <div v-else class="requests-quick-list">
          <div
            v-for="university in oldestPendingUniversities.slice(0, 5)"
            :key="university.id || university.university_id"
            class="request-quick-item"
          >
            <div class="req-quick-info">
              <div class="req-quick-title-row">
                <span
                  class="type-pill"
                  :class="university.request_type === 'edit' ? 'type-pill-edit' : 'type-pill-new'"
                >
                  {{ university.request_type === 'edit' ? 'Edit Request' : 'Application' }}
                </span>
                <strong>{{ university.pending_edit?.name || university.name }}</strong>
              </div>
              <span class="req-quick-rep">
                {{ university.institution?.institution_name || university.institution?.user?.email || 'Institution submission' }}
              </span>
            </div>
            <button
              type="button"
              class="review-quick-btn"
              @click="$emit('review-university', university)"
            >
              {{ university.request_type === 'edit' ? 'Review Edit' : 'Review Request' }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.tab-content {
  animation: fadeIn 0.2s ease-out;
}

@keyframes fadeIn {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.admin-tab-topbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 16px;
  margin-bottom: 24px;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--border);
}

.refresh-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 38px;
  padding: 0 14px;
  background: #ffffff;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 600;
  color: var(--text);
  cursor: pointer;
  transition: all 0.2s ease;
  font-family: inherit;
}

.refresh-btn:hover:not(:disabled) {
  border-color: var(--blue);
  color: var(--blue);
  background: #f8fafc;
}

.refresh-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.spin-icon {
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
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

.stats-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 20px;
  margin-bottom: 28px;
}

.stat-card {
  background: var(--white);
  border: 1px solid var(--border);
  border-radius: 16px;
  padding: 22px 20px;
  display: flex;
  align-items: center;
  gap: 16px;
  box-shadow: 0 4px 12px rgba(18, 52, 91, 0.04);
  transition: transform 0.2s;
}

.stat-card:hover {
  transform: translateY(-2px);
}

.stat-card.has-pending {
  border-color: #fde68a;
  background: #fffbeb;
}

[data-theme='dark'] .stat-card.has-pending {
  border-color: rgba(245, 158, 11, 0.4);
  background: rgba(245, 158, 11, 0.1);
}

.stat-icon-wrapper {
  width: 48px;
  height: 48px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.icon-blue {
  background: #eff6ff;
  color: var(--blue);
}

.icon-purple {
  background: #f5f3ff;
  color: #7c3aed;
}

.icon-amber {
  background: #fef3c7;
  color: #d97706;
}

.icon-green {
  background: #ecfdf5;
  color: #059669;
}

.icon-indigo {
  background: #eef2ff;
  color: #4f46e5;
}

.clickable-stat {
  cursor: pointer;
}

.clickable-stat:hover {
  border-color: #cbd5e1;
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(18, 52, 91, 0.08);
}

[data-theme='dark'] .icon-blue {
  background: rgba(37, 99, 166, 0.2);
  color: #60a5fa;
}

[data-theme='dark'] .icon-purple {
  background: rgba(124, 58, 237, 0.2);
  color: #a78bfa;
}

[data-theme='dark'] .icon-amber {
  background: rgba(217, 119, 6, 0.2);
  color: #fbbf24;
}

[data-theme='dark'] .icon-green {
  background: rgba(5, 150, 105, 0.2);
  color: #34d399;
}

[data-theme='dark'] .icon-indigo {
  background: rgba(79, 70, 229, 0.2);
  color: #818cf8;
}

[data-theme='dark'] .clickable-stat:hover {
  border-color: #475569;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.25);
}

[data-theme='dark'] .refresh-btn {
  background: var(--surface);
  border-color: var(--border);
  color: var(--text);
}

[data-theme='dark'] .refresh-btn:hover:not(:disabled) {
  border-color: var(--blue);
  color: var(--blue-light);
  background: var(--surface-hover);
}

[data-theme='dark'] .skeleton {
  background: linear-gradient(90deg, #1b2a45 25%, #233554 50%, #1b2a45 75%);
}

.stat-info {
  display: flex;
  flex-direction: column;
}

.stat-value {
  font-size: 28px;
  font-weight: 800;
  color: var(--text);
  line-height: 1.1;
}

.skeleton-stat-num {
  width: 54px;
  height: 30px;
  border-radius: 6px;
}

.stat-label {
  font-size: 13px;
  color: var(--muted);
  font-weight: 500;
  margin-top: 4px;
}

.dashboard-panels {
  display: flex;
  flex-direction: column;
  gap: 20px;
  width: 100%;
}

.institution-request-panel,
.university-request-panel {
  margin: 0;
}

.dashboard-panel {
  background: var(--white);
  border: 1px solid var(--border);
  border-radius: 16px;
  padding: 24px;
  box-shadow: 0 4px 12px rgba(18, 52, 91, 0.04);
}

.dashboard-panel.full-width {
  width: 100%;
}

.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 18px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--border);
}

.panel-header h3 {
  font-size: 16px;
  font-weight: 700;
  color: var(--text);
  margin: 0;
}

.panel-action-btn {
  background: none;
  border: none;
  color: var(--blue);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 6px;
  transition: all 0.2s;
}

.panel-action-btn:hover {
  background: var(--surface-hover);
  color: var(--blue-dark);
}

.requests-quick-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.request-quick-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 14px 16px;
  background: var(--pale);
  border: 1px solid var(--border);
  border-radius: 12px;
  gap: 16px;
  transition: all 0.2s;
}

.request-quick-item:hover {
  background: var(--surface-hover);
  border-color: var(--blue-light);
}

.req-quick-info {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.req-quick-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.type-pill {
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  padding: 2px 6px;
  border-radius: 4px;
  letter-spacing: 0.4px;
  flex-shrink: 0;
}

.type-pill-new {
  background: #ecfdf5;
  color: #047857;
  border: 1px solid #a7f3d0;
}

.type-pill-edit {
  background: #f5f3ff;
  color: #6d28d9;
  border: 1px solid #ddd6fe;
}

[data-theme='dark'] .type-pill-new {
  background: rgba(16, 185, 129, 0.15);
  color: #34d399;
  border-color: rgba(16, 185, 129, 0.35);
}

[data-theme='dark'] .type-pill-edit {
  background: rgba(139, 92, 246, 0.15);
  color: #c084fc;
  border-color: rgba(139, 92, 246, 0.35);
}

.req-quick-info strong {
  font-size: 14px;
  color: var(--text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.req-quick-rep {
  font-size: 12px;
  color: var(--muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.review-quick-btn {
  background: var(--input-bg);
  border: 1px solid var(--border);
  color: var(--text);
  font-size: 12px;
  font-weight: 600;
  padding: 7px 14px;
  border-radius: 8px;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.2s;
  flex-shrink: 0;
}

.review-quick-btn:hover {
  background: var(--blue);
  color: #ffffff;
  border-color: var(--blue);
}

.empty-state-small {
  padding: 24px;
  text-align: center;
  color: var(--muted);
  font-size: 13px;
}

.skeleton-item-wrapper {
  background: var(--white) !important;
}

/* Skeleton Loading Helpers */
.skeleton {
  background: linear-gradient(90deg, #f1f5f9 25%, #e2e8f0 50%, #f1f5f9 75%);
  background-size: 200% 100%;
  animation: skeletonPulse 1.5s infinite;
  border-radius: 4px;
}

@keyframes skeletonPulse {
  0% {
    background-position: 200% 0;
  }
  100% {
    background-position: -200% 0;
  }
}

@media (max-width: 540px) {
  .request-quick-item {
    flex-direction: column;
    align-items: flex-start;
    gap: 12px;
  }

  .review-quick-btn {
    width: 100%;
    text-align: center;
  }
}
</style>
