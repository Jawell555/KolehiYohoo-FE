<script setup>
import { computed, ref, watch } from 'vue'
import { useAdmin } from '../../composables/useAdmin'
import AppSelect from '../AppSelect.vue'

defineEmits(['review-request'])

const { pendingRequests, isLoadingRequests } = useAdmin()

const searchQuery = ref('')
const typeFilter = ref('all') // 'all' | 'new' | 'appealed'
const sortOrder = ref('asc') // 'asc' = oldest first (default), 'desc' = newest first
const ITEMS_PER_PAGE = 20
const currentPage = ref(1)

const DATE_SORT_OPTIONS = [
  { value: 'asc', label: 'Oldest First' },
  { value: 'desc', label: 'Newest First' },
]

const newCount = computed(
  () => pendingRequests.value.filter((req) => req.status !== 'appealed').length,
)

const appealedCount = computed(
  () => pendingRequests.value.filter((req) => req.status === 'appealed').length,
)

watch([searchQuery, typeFilter, sortOrder], () => {
  currentPage.value = 1
})

function getRequestTimestamp(req) {
  const dateStr = req.created_at || req.updated_at
  const ts = dateStr ? new Date(dateStr).getTime() : 0
  return Number.isNaN(ts) ? 0 : ts
}

const filteredRequests = computed(() => {
  const query = searchQuery.value.trim().toLowerCase()

  const list = pendingRequests.value.filter((req) => {
    // Type filter
    if (typeFilter.value === 'new' && req.status === 'appealed') return false
    if (typeFilter.value === 'appealed' && req.status !== 'appealed') return false

    if (!query) return true

    const instName = (req.institution_name || '').toLowerCase()
    const repName = `${req.first_name || ''} ${req.last_name || ''}`.toLowerCase()
    const email = (req.user?.email || '').toLowerCase()
    const phone = (req.contact_no || '').toLowerCase()

    return (
      instName.includes(query) ||
      repName.includes(query) ||
      email.includes(query) ||
      phone.includes(query)
    )
  })

  return list.sort((a, b) => {
    const timeA = getRequestTimestamp(a)
    const timeB = getRequestTimestamp(b)
    if (timeA === timeB) {
      const idA = Number(a.institution_id) || 0
      const idB = Number(b.institution_id) || 0
      return sortOrder.value === 'asc' ? idA - idB : idB - idA
    }
    return sortOrder.value === 'asc' ? timeA - timeB : timeB - timeA
  })
})

const totalPages = computed(() => Math.ceil(filteredRequests.value.length / ITEMS_PER_PAGE) || 1)

const paginatedRequests = computed(() => {
  const start = (currentPage.value - 1) * ITEMS_PER_PAGE
  return filteredRequests.value.slice(start, start + ITEMS_PER_PAGE)
})

const pageItems = computed(() => {
  const total = totalPages.value
  const current = currentPage.value
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)

  const items = [1]
  const start = Math.max(2, current - 1)
  const end = Math.min(total - 1, current + 1)
  if (start > 2) items.push('…')
  for (let p = start; p <= end; p++) items.push(p)
  if (end < total - 1) items.push('…')
  items.push(total)
  return items
})

function changePage(page) {
  if (page === currentPage.value || page < 1 || page > totalPages.value) return
  currentPage.value = page
  if (typeof window !== 'undefined') {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
}

const paginationInfo = computed(() => {
  const total = filteredRequests.value.length
  if (total === 0) return ''
  const start = (currentPage.value - 1) * ITEMS_PER_PAGE + 1
  const end = Math.min(start + ITEMS_PER_PAGE - 1, total)
  return total > ITEMS_PER_PAGE
    ? `Showing ${start}–${end} of ${total} requests`
    : `Showing all ${total} requests`
})
</script>

<template>
  <section class="tab-content requests-content">
    <div class="admin-tab-topbar">
      <div class="admin-tab-heading">
        <h2>Institution Account Requests</h2>
        <p>Review institution sign-up applications and approve or decline them.</p>
      </div>

      <div class="filters-row">
        <div class="admin-search-box">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            v-model="searchQuery"
            type="text"
            placeholder="Search requests..."
            maxlength="100"
          />
        </div>

        <div class="admin-type-filter">
          <AppSelect v-model="sortOrder" :options="DATE_SORT_OPTIONS" />
        </div>
      </div>
    </div>

    <!-- Filter Pills / Tabs -->
    <div class="filter-toolbar">
      <div class="filter-pills-group" role="tablist" aria-label="Request type filter">
        <button
          type="button"
          class="filter-pill-btn"
          :class="{ active: typeFilter === 'all' }"
          @click="typeFilter = 'all'"
        >
          <span>All Requests</span>
          <span class="pill-counter">{{ pendingRequests.length }}</span>
        </button>

        <button
          type="button"
          class="filter-pill-btn"
          :class="{ active: typeFilter === 'new' }"
          @click="typeFilter = 'new'"
        >
          <span class="pill-dot dot-new"></span>
          <span>Applications</span>
          <span class="pill-counter">{{ newCount }}</span>
        </button>

        <button
          type="button"
          class="filter-pill-btn"
          :class="{ active: typeFilter === 'appealed' }"
          @click="typeFilter = 'appealed'"
        >
          <span class="pill-dot dot-appealed"></span>
          <span>Appeals</span>
          <span class="pill-counter">{{ appealedCount }}</span>
        </button>
      </div>
    </div>

    <!-- Loading skeleton (single column rows) -->
    <div v-if="isLoadingRequests" class="requests-row-list" aria-hidden="true">
      <div v-for="i in 3" :key="i" class="request-row-card skeleton-row-card">
        <div class="req-row-main">
          <div class="skeleton skeleton-title" style="width: 260px; height: 18px; margin-bottom: 8px;"></div>
          <div class="skeleton skeleton-text" style="width: 380px; height: 13px;"></div>
        </div>
        <div class="skeleton skeleton-btn" style="width: 140px; height: 38px;"></div>
      </div>
    </div>

    <!-- Empty State: No requests -->
    <div v-else-if="pendingRequests.length === 0" class="empty-state-large">
      <div class="empty-icon-shield">
        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
          <polyline points="22 4 12 14.01 9 11.01" />
        </svg>
      </div>
      <h4>All Applications Handled</h4>
      <p>There are no pending institutional verification requests at this moment.</p>
    </div>

    <!-- Empty State: Filter matched 0 -->
    <div v-else-if="filteredRequests.length === 0" class="empty-state-filtered">
      <p>No institution requests match your search or filter criteria.</p>
    </div>

    <!-- 1 request per row list -->
    <div v-else>
      <div v-if="paginationInfo" class="results-count-bar">
        {{ paginationInfo }}
      </div>

      <div class="requests-row-list">
        <article
          v-for="req in paginatedRequests"
          :key="req.institution_id"
          class="request-row-card"
        >
        <div class="req-row-main">
          <div class="req-row-title-bar">
            <h3 class="req-row-title">{{ req.institution_name }}</h3>
            <span v-if="req.status === 'appealed'" class="req-badge badge-appeal">
              Under Appeal
            </span>
            <span v-else class="req-badge badge-new">
              New Application
            </span>
          </div>

          <div class="req-row-meta">
            <span class="meta-item">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                <circle cx="12" cy="7" r="4" />
              </svg>
              Representative: <strong>{{ req.first_name }} {{ req.last_name }}</strong>
            </span>

            <span class="meta-divider">•</span>

            <span class="meta-item">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                <polyline points="22,6 12,13 2,6" />
              </svg>
              {{ req.user?.email || 'No email provided' }}
            </span>

            <template v-if="req.contact_no">
              <span class="meta-divider">•</span>
              <span class="meta-item">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                </svg>
                {{ req.contact_no }}
              </span>
            </template>
          </div>
        </div>

        <div class="req-row-action">
          <button
            type="button"
            class="review-action-btn"
            @click="$emit('review-request', req)"
          >
            Review Request
          </button>
        </div>
      </article>
    </div>

    <nav v-if="totalPages > 1" class="pagination" aria-label="Requests pages">
      <button
        type="button"
        class="page-btn page-nav"
        :disabled="currentPage === 1"
        @click="changePage(currentPage - 1)"
      >
        ‹ Prev
      </button>
      <template v-for="(item, idx) in pageItems" :key="`${item}-${idx}`">
        <span v-if="item === '…'" class="page-ellipsis">…</span>
        <button
          v-else
          type="button"
          class="page-btn"
          :class="{ active: item === currentPage }"
          :aria-current="item === currentPage ? 'page' : undefined"
          @click="changePage(item)"
        >
          {{ item }}
        </button>
      </template>
      <button
        type="button"
        class="page-btn page-nav"
        :disabled="currentPage === totalPages"
        @click="changePage(currentPage + 1)"
      >
        Next ›
      </button>
    </nav>
  </div>
  </section>
</template>

<style scoped>
.results-count-bar {
  font-size: 13px;
  color: var(--muted);
  font-weight: 600;
  margin-bottom: 16px;
}

.pagination {
  display: flex;
  justify-content: center;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 28px;
}

.page-btn {
  min-width: 36px;
  height: 36px;
  padding: 0 12px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--input-bg);
  color: var(--text);
  font-family: inherit;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.15s ease, border-color 0.15s ease, color 0.15s ease;
}

.page-btn:hover:not(:disabled):not(.active) {
  background: var(--surface-hover);
  border-color: var(--blue);
}

.page-btn.active {
  background: var(--blue);
  border-color: var(--blue);
  color: #fff;
  cursor: default;
}

.page-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.page-ellipsis {
  padding: 0 4px;
  color: var(--muted);
}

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

.filters-row {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.admin-search-box {
  display: flex;
  align-items: center;
  gap: 8px;
  background: var(--input-bg);
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 0 12px;
  height: 38px;
  color: var(--muted);
  width: 240px;
}

.admin-search-box:focus-within {
  border-color: var(--blue);
  box-shadow: 0 0 0 3px rgba(37, 99, 166, 0.15);
}

.admin-search-box input {
  border: none;
  background: transparent;
  outline: none;
  font-size: 13px;
  font-family: inherit;
  color: var(--text);
  width: 100%;
}

.admin-type-filter {
  width: 190px;
  --select-height: 38px;
}

/* Filter Pills / Tabs Toolbar */
.filter-toolbar {
  margin-bottom: 20px;
  display: flex;
  align-items: center;
}

.filter-pills-group {
  display: flex;
  align-items: center;
  gap: 8px;
  background: var(--pale);
  border: 1px solid var(--border);
  padding: 4px;
  border-radius: 10px;
}

.filter-pill-btn {
  background: transparent;
  border: none;
  font-size: 13px;
  font-weight: 600;
  color: var(--muted);
  padding: 6px 14px;
  border-radius: 8px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  transition: all 0.18s ease;
  font-family: inherit;
}

.filter-pill-btn:hover {
  color: var(--text);
}

.filter-pill-btn.active {
  background: var(--white);
  color: var(--blue-dark);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
}

.pill-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  display: inline-block;
}

.dot-new {
  background: #10b981;
}

.dot-appealed {
  background: #f59e0b;
}

.pill-counter {
  font-size: 11px;
  font-weight: 700;
  background: #e2e8f0;
  color: #475569;
  padding: 1px 6px;
  border-radius: 999px;
  line-height: 1.4;
}

.filter-pill-btn.active .pill-counter {
  background: #eff6ff;
  color: var(--blue);
}

/* 1 Request per row list */
.requests-row-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.request-row-card {
  background: var(--white);
  border: 1px solid var(--border);
  border-radius: 14px;
  padding: 16px 20px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 20px;
  box-shadow: 0 1px 4px rgba(18, 52, 91, 0.04);
  transition: all 0.2s ease;
  min-width: 0;
  overflow: hidden;
  box-sizing: border-box;
}

.request-row-card:hover {
  border-color: var(--blue-light);
  box-shadow: 0 4px 14px rgba(18, 52, 91, 0.08);
  transform: translateY(-1px);
}

.req-row-main {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  flex: 1;
  overflow: hidden;
}

.req-row-badges {
  display: flex;
  align-items: center;
  gap: 8px;
}

.school-tag {
  font-size: 11px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 5px;
  text-transform: uppercase;
  letter-spacing: 0.4px;
}

.alert-tag {
  background: #fef3c7;
  color: #b45309;
}

[data-theme='dark'] .alert-tag {
  background: rgba(245, 158, 11, 0.15);
  color: #fbbf24;
}

.req-row-title-bar {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  flex-wrap: wrap;
  min-width: 0;
  max-width: 100%;
}

.req-row-title {
  font-size: 17px;
  font-weight: 700;
  color: var(--text);
  margin: 0;
  min-width: 0;
  max-width: 100%;
  word-break: break-word;
  overflow-wrap: anywhere;
  white-space: normal;
  line-height: 1.35;
  flex: 1 1 auto;
}

.req-badge {
  font-size: 11px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 12px;
  white-space: nowrap;
  letter-spacing: 0.2px;
}

.badge-appeal {
  background: #faf5ff;
  color: #7e22ce;
  border: 1px solid #e9d5ff;
}

.badge-new {
  background: #eff6ff;
  color: #1d4ed8;
  border: 1px solid #bfdbfe;
}

.req-row-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 13px;
  color: var(--muted);
  word-break: break-word;
  overflow-wrap: anywhere;
}

.meta-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  word-break: break-word;
  overflow-wrap: anywhere;
}

.meta-item strong {
  color: var(--text);
}

.meta-divider {
  color: #cbd5e1;
}

.req-row-action {
  flex-shrink: 0;
}

.review-action-btn {
  background: var(--blue);
  color: #ffffff;
  border: none;
  font-size: 13px;
  font-weight: 600;
  padding: 9px 18px;
  border-radius: 8px;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.2s;
  font-family: inherit;
}

.review-action-btn:hover {
  background: var(--blue-dark);
}

.empty-state-large {
  padding: 60px 20px;
  text-align: center;
  background: var(--white);
  border: 1px solid var(--border);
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

.empty-state-filtered {
  padding: 40px 20px;
  text-align: center;
  background: var(--white);
  border: 1px dashed var(--border);
  border-radius: 12px;
  color: var(--muted);
  font-size: 14px;
}

/* Skeleton Loading Helpers */
.skeleton-row-card {
  pointer-events: none;
}

.skeleton {
  background: linear-gradient(90deg, #f1f5f9 25%, #e2e8f0 50%, #f1f5f9 75%);
  background-size: 200% 100%;
  animation: skeletonPulse 1.5s infinite;
  border-radius: 4px;
}

.skeleton-badge {
  height: 20px;
  border-radius: 5px;
}

.skeleton-btn {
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

@media (max-width: 768px) {
  .admin-tab-topbar {
    flex-direction: column;
    align-items: flex-start;
  }
  .filters-row {
    width: 100%;
  }
  .admin-search-box {
    width: 100%;
  }
  .admin-type-filter {
    width: 100%;
  }
  .request-row-card {
    flex-direction: column;
    align-items: flex-start;
  }
  .req-row-action {
    width: 100%;
    margin-top: 8px;
  }
  .review-action-btn {
    width: 100%;
  }
}

/* ==================== Dark Theme Overrides ==================== */
[data-theme='dark'] .filter-pills-group {
  background: var(--input-bg);
  border-color: var(--border);
}

[data-theme='dark'] .filter-pill-btn {
  color: var(--muted);
}

[data-theme='dark'] .filter-pill-btn:hover {
  color: var(--text);
}

[data-theme='dark'] .filter-pill-btn.active {
  background: var(--surface-hover);
  color: var(--blue-light);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.3);
}

[data-theme='dark'] .pill-counter {
  background: var(--surface-hover);
  color: var(--muted);
}

[data-theme='dark'] .filter-pill-btn.active .pill-counter {
  background: rgba(76, 158, 235, 0.2);
  color: var(--blue);
}

[data-theme='dark'] .admin-search-box {
  background: var(--input-bg);
  border-color: var(--border);
  color: var(--text);
}

[data-theme='dark'] .request-row-card {
  background: var(--surface);
  border-color: var(--border);
}

[data-theme='dark'] .request-row-card:hover {
  border-color: var(--blue);
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.3);
}

[data-theme='dark'] .badge-appeal {
  background: rgba(168, 85, 247, 0.15);
  color: #c084fc;
  border-color: rgba(168, 85, 247, 0.35);
}

[data-theme='dark'] .badge-new {
  background: rgba(37, 99, 235, 0.15);
  color: #60a5fa;
  border-color: rgba(37, 99, 235, 0.35);
}

[data-theme='dark'] .meta-divider {
  color: var(--border);
}

[data-theme='dark'] .empty-state-large,
[data-theme='dark'] .empty-state-filtered {
  background: var(--surface);
  border-color: var(--border);
}

[data-theme='dark'] .empty-icon-shield {
  background: rgba(16, 185, 129, 0.15);
  color: #34d399;
}

[data-theme='dark'] .skeleton {
  background: linear-gradient(90deg, #1b2a45 25%, #233554 50%, #1b2a45 75%);
}
</style>
