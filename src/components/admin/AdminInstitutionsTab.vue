<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useAdmin } from '../../composables/useAdmin'
import { useToast } from '../../composables/useToast'
import { useDialogFocus } from '../../composables/useDialogFocus'
import { api } from '../../services/api'
import AppSelect from '../AppSelect.vue'

const {
  institutionsList,
  isLoadingInstitutions,
  hasFetchedInstitutions,
  fetchInstitutionsList,
  toggleUserStatus,
} = useAdmin()
const { showToast } = useToast()

const searchQuery = ref('')
const statusFilter = ref('all')
const sortOrder = ref('newest')
const ITEMS_PER_PAGE = 15
const currentPage = ref(1)
const isRefreshing = ref(false)
const loadingDocId = ref(null)

// Confirm Modal state
const isConfirmModalOpen = ref(false)
const targetInstitution = ref(null)
const isUpdatingStatus = ref(false)

const STATUS_FILTER_OPTIONS = [
  { value: 'all', label: 'All Statuses' },
  { value: 'active', label: 'Active Only' },
  { value: 'inactive', label: 'Inactive Only' },
]

const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest First' },
  { value: 'oldest', label: 'Oldest First' },
  { value: 'name', label: 'Institution (A–Z)' },
]

watch([searchQuery, statusFilter, sortOrder], () => {
  currentPage.value = 1
})

onMounted(() => {
  if (!hasFetchedInstitutions.value) {
    fetchInstitutionsList()
  }
})

async function handleRefresh() {
  if (isRefreshing.value || isLoadingInstitutions.value) return
  isRefreshing.value = true
  try {
    await fetchInstitutionsList()
    showToast('Institution accounts list refreshed.', 'Success')
  } finally {
    isRefreshing.value = false
  }
}

async function viewDocument(inst) {
  if (!inst?.institution_id || loadingDocId.value) return
  const preview = window.open('', '_blank')
  if (!preview) {
    showToast('Allow pop-ups to preview this document.', 'Preview Blocked')
    return
  }
  preview.opener = null
  loadingDocId.value = inst.institution_id
  try {
    const blob = await api.get(`/admin/institutions/${inst.institution_id}/document`, {
      headers: { Accept: 'application/pdf, image/*' },
      responseType: 'blob',
    })
    const url = window.URL.createObjectURL(blob)
    if (!preview.closed) preview.location.replace(url)
    setTimeout(() => window.URL.revokeObjectURL(url), 60000)
  } catch (err) {
    preview.close()
    showToast(err.message || 'Error opening document', 'Error')
  } finally {
    loadingDocId.value = null
  }
}

function getInstTimestamp(inst) {
  const dateStr = inst.created_at
  const ts = dateStr ? new Date(dateStr).getTime() : 0
  return Number.isNaN(ts) ? 0 : ts
}

const filteredInstitutions = computed(() => {
  const query = searchQuery.value.trim().toLowerCase()
  const status = statusFilter.value

  const list = institutionsList.value.filter((inst) => {
    // Search
    if (query) {
      const name = (inst.institution_name || '').toLowerCase()
      const rep = (inst.representative_name || '').toLowerCase()
      const email = (inst.email || '').toLowerCase()
      const phone = (inst.contact_no || '').toLowerCase()
      const address = (inst.address || '').toLowerCase()
      const university = (inst.university_name || '').toLowerCase()

      const matches =
        name.includes(query) ||
        rep.includes(query) ||
        email.includes(query) ||
        phone.includes(query) ||
        address.includes(query) ||
        university.includes(query)

      if (!matches) return false
    }

    // Active Status
    if (status === 'active' && !inst.is_active) return false
    if (status === 'inactive' && inst.is_active) return false

    return true
  })

  // Sorting
  return list.sort((a, b) => {
    if (sortOrder.value === 'name') {
      return (a.institution_name || '').localeCompare(b.institution_name || '')
    }
    const timeA = getInstTimestamp(a)
    const timeB = getInstTimestamp(b)
    if (timeA === timeB) {
      return (Number(b.id) || 0) - (Number(a.id) || 0)
    }
    return sortOrder.value === 'oldest' ? timeA - timeB : timeB - timeA
  })
})

const totalPages = computed(() => Math.ceil(filteredInstitutions.value.length / ITEMS_PER_PAGE) || 1)

const paginatedInstitutions = computed(() => {
  const start = (currentPage.value - 1) * ITEMS_PER_PAGE
  return filteredInstitutions.value.slice(start, start + ITEMS_PER_PAGE)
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
  const total = filteredInstitutions.value.length
  if (total === 0) return ''
  const start = (currentPage.value - 1) * ITEMS_PER_PAGE + 1
  const end = Math.min(start + ITEMS_PER_PAGE - 1, total)
  return total > ITEMS_PER_PAGE
    ? `Showing ${start}–${end} of ${total} institutions`
    : `Showing all ${total} institutions`
})

function promptToggleStatus(inst) {
  targetInstitution.value = inst
  isConfirmModalOpen.value = true
}

function closeConfirmModal() {
  if (isUpdatingStatus.value) return
  isConfirmModalOpen.value = false
  targetInstitution.value = null
}

const confirmDialogRef = ref(null)
useDialogFocus(confirmDialogRef, isConfirmModalOpen, closeConfirmModal)

async function handleConfirmToggleStatus() {
  if (!targetInstitution.value || isUpdatingStatus.value) return
  const inst = targetInstitution.value
  const newStatus = !inst.is_active

  isUpdatingStatus.value = true
  const result = await toggleUserStatus(inst.user_id, newStatus)
  isUpdatingStatus.value = false

  if (result.success) {
    showToast(
      `${inst.institution_name} is now ${newStatus ? 'active' : 'inactive'}.`,
      'Success',
    )
    closeConfirmModal()
  } else {
    showToast(result.message || 'Failed to update account status.', 'Error')
  }
}

function getInitials(name) {
  if (!name) return 'IN'
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

function formatDate(iso) {
  if (!iso) return 'Recent'
  try {
    const d = new Date(iso)
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  } catch {
    return 'Recent'
  }
}

function resetFilters() {
  searchQuery.value = ''
  statusFilter.value = 'all'
  sortOrder.value = 'newest'
}
</script>

<template>
  <section class="tab-content institutions-content">
    <div class="admin-tab-topbar">
      <div class="admin-tab-heading">
        <h2>Institution Accounts</h2>
        <p>Manage approved institution accounts, view associated campuses, and manage access permissions.</p>
      </div>

      <div class="filters-row">
        <button
          type="button"
          class="refresh-btn"
          :disabled="isRefreshing || isLoadingInstitutions"
          title="Refresh institutions list"
          @click="handleRefresh"
        >
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            :class="{ 'spin-icon': isRefreshing || isLoadingInstitutions }"
          >
            <path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67" />
          </svg>
          <span>{{ isRefreshing ? 'Refreshing...' : 'Refresh' }}</span>
        </button>

        <div class="admin-search-box">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            v-model="searchQuery"
            type="text"
            placeholder="Search institutions by name, rep, email..."
            maxlength="100"
          />
        </div>

        <div class="admin-type-filter">
          <AppSelect v-model="statusFilter" :options="STATUS_FILTER_OPTIONS" />
        </div>

        <div class="admin-type-filter">
          <AppSelect v-model="sortOrder" :options="SORT_OPTIONS" />
        </div>
      </div>
    </div>

    <!-- Empty State: Zero Institutions Registered -->
    <div v-if="!isLoadingInstitutions && institutionsList.length === 0" class="empty-state-large">
      <div class="empty-icon-shield">
        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M3 21h18" />
          <path d="M5 21V7l7-4 7 4v14" />
          <path d="M9 21v-6h6v6" />
        </svg>
      </div>
      <h4>No Institution Accounts</h4>
      <p>There are no approved institution accounts in the system yet.</p>
    </div>

    <!-- Empty State: Filter Matched 0 -->
    <div v-else-if="!isLoadingInstitutions && filteredInstitutions.length === 0" class="empty-state-filtered">
      <p>No institution accounts match your filter criteria.</p>
      <button type="button" class="reset-filter-btn" @click="resetFilters">
        Clear All Filters
      </button>
    </div>

    <!-- Institutions Table List -->
    <div v-else>
      <div v-if="paginationInfo" class="results-count-bar">
        {{ paginationInfo }}
      </div>

      <div class="table-card-wrapper">
        <div class="table-responsive">
          <table class="admin-data-table">
            <thead>
              <tr>
                <th class="th-institution">Institution</th>
                <th class="th-representative">Representative & Contact</th>
                <th class="th-campuses">Campuses & Location</th>
                <th class="th-doc">Accreditation</th>
                <th class="th-status">Account Status</th>
                <th class="th-actions text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              <!-- Loading Skeleton Rows -->
              <template v-if="isLoadingInstitutions">
                <tr v-for="i in 5" :key="'skel-inst-' + i" class="skeleton-row" aria-hidden="true">
                  <td>
                    <div class="institution-name-box">
                      <div class="table-avatar skeleton skeleton-box"></div>
                      <div>
                        <div class="skeleton skeleton-text" style="width: 170px; height: 14px; margin-bottom: 4px;"></div>
                        <div class="skeleton skeleton-text" style="width: 90px; height: 11px;"></div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <div class="skeleton skeleton-text" style="width: 130px; height: 13px; margin-bottom: 4px;"></div>
                    <div class="skeleton skeleton-text" style="width: 150px; height: 11px;"></div>
                  </td>
                  <td>
                    <div class="skeleton skeleton-text" style="width: 140px; height: 13px; margin-bottom: 4px;"></div>
                    <div class="skeleton skeleton-text" style="width: 110px; height: 11px;"></div>
                  </td>
                  <td>
                    <div class="skeleton skeleton-btn" style="width: 110px; height: 28px;"></div>
                  </td>
                  <td>
                    <div class="skeleton skeleton-badge" style="width: 80px; height: 22px; border-radius: 12px;"></div>
                  </td>
                  <td class="text-right">
                    <div class="skeleton skeleton-btn" style="width: 90px; height: 32px; margin-left: auto;"></div>
                  </td>
                </tr>
              </template>

              <!-- Real Institution Rows -->
              <template v-else>
                <tr
                  v-for="inst in paginatedInstitutions"
                  :key="inst.id"
                  :class="{ 'row-inactive': !inst.is_active }"
                >
                  <!-- Column 1: Institution Profile -->
                  <td>
                    <div class="institution-name-box">
                      <div class="table-avatar inst-avatar" :class="{ 'avatar-inactive': !inst.is_active }">
                        {{ getInitials(inst.institution_name) }}
                      </div>
                      <div class="institution-name-info">
                        <span class="institution-full-name">{{ inst.institution_name }}</span>
                        <span class="institution-registered-date">Registered {{ formatDate(inst.created_at) }}</span>
                      </div>
                    </div>
                  </td>

                  <!-- Column 2: Representative & Contact -->
                  <td>
                    <div class="rep-info-stack">
                      <span class="rep-name-entry" :title="'Representative: ' + inst.representative_name">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                          <circle cx="12" cy="7" r="4" />
                        </svg>
                        <strong>{{ inst.representative_name }}</strong>
                      </span>

                      <span class="contact-entry email-entry" :title="inst.email">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                          <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                          <polyline points="22,6 12,13 2,6" />
                        </svg>
                        <span>{{ inst.email || 'No email' }}</span>
                      </span>

                      <span v-if="inst.contact_no" class="contact-entry phone-entry">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                          <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                        </svg>
                        <span>{{ inst.contact_no }}</span>
                      </span>
                    </div>
                  </td>

                  <!-- Column 3: Campuses & Address -->
                  <td>
                    <div class="campus-info-stack">
                      <span class="campuses-badge" :title="'Total campuses registered'">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                          <path d="M3 21h18" />
                          <path d="M5 21V7l7-4 7 4v14" />
                          <path d="M9 21v-6h6v6" />
                        </svg>
                        <strong>{{ inst.campuses_count }}</strong> campus{{ inst.campuses_count === 1 ? '' : 'es' }}
                      </span>

                      <span v-if="inst.address" class="address-entry" :title="inst.address">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                          <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                          <circle cx="12" cy="10" r="3" />
                        </svg>
                        <span>{{ inst.address }}</span>
                      </span>
                    </div>
                  </td>

                  <!-- Column 4: Document Button -->
                  <td>
                    <button
                      v-if="inst.document_url"
                      type="button"
                      class="btn-doc-table"
                      :disabled="loadingDocId === inst.institution_id"
                      title="View uploaded SEC / CHED / DepEd accreditation document"
                      @click="viewDocument(inst)"
                    >
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                        <polyline points="14 2 14 8 20 8" />
                      </svg>
                      <span>{{ loadingDocId === inst.institution_id ? 'Loading...' : 'View Doc ↗' }}</span>
                    </button>
                    <span v-else class="text-muted-dash">—</span>
                  </td>

                  <!-- Column 5: Status -->
                  <td>
                    <div class="status-stack">
                      <span
                        class="status-pill"
                        :class="inst.is_active ? 'pill-active' : 'pill-inactive'"
                      >
                        <span class="status-dot"></span>
                        {{ inst.is_active ? 'Active' : 'Inactive' }}
                      </span>
                    </div>
                  </td>

                  <!-- Column 6: Actions -->
                  <td class="text-right">
                    <button
                      v-if="inst.is_active"
                      type="button"
                      class="btn-table-action btn-table-deactivate"
                      @click="promptToggleStatus(inst)"
                    >
                      Deactivate
                    </button>

                    <button
                      v-else
                      type="button"
                      class="btn-table-action btn-table-activate"
                      @click="promptToggleStatus(inst)"
                    >
                      Activate
                    </button>
                  </td>
                </tr>
              </template>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Pagination -->
      <nav v-if="totalPages > 1" class="pagination" aria-label="Institutions pages">
        <button
          type="button"
          class="page-btn page-nav"
          :disabled="currentPage === 1"
          @click="changePage(currentPage - 1)"
        >
          ‹ Prev
        </button>

        <template v-for="(p, idx) in pageItems" :key="idx">
          <span v-if="p === '…'" class="page-ellipsis">…</span>
          <button
            v-else
            type="button"
            class="page-btn"
            :class="{ active: p === currentPage }"
            :aria-current="p === currentPage ? 'page' : undefined"
            @click="changePage(p)"
          >
            {{ p }}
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

    <!-- Confirmation Modal -->
    <Teleport to="body">
      <div
        v-if="isConfirmModalOpen"
        class="modal-backdrop"
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-inst-modal-title"
        @click.self="closeConfirmModal"
      >
        <div
          ref="confirmDialogRef"
          tabindex="-1"
          class="confirm-modal-box"
        >
          <div class="confirm-modal-icon" :class="targetInstitution?.is_active ? 'icon-danger' : 'icon-success'">
            <svg v-if="targetInstitution?.is_active" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
              <line x1="12" y1="9" x2="12" y2="13" />
              <line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
            <svg v-else width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
              <polyline points="22 4 12 14.01 9 11.01" />
            </svg>
          </div>

          <h3 id="confirm-inst-modal-title">
            {{ targetInstitution?.is_active ? 'Deactivate Institution Account?' : 'Activate Institution Account?' }}
          </h3>

          <p class="confirm-modal-desc">
            <template v-if="targetInstitution?.is_active">
              Are you sure you want to deactivate <strong>{{ targetInstitution?.institution_name }}</strong> ({{ targetInstitution?.email }})?
              Their active session tokens will be revoked and their institutional portal access will be barred until reactivated.
            </template>
            <template v-else>
              Are you sure you want to restore portal access for <strong>{{ targetInstitution?.institution_name }}</strong> ({{ targetInstitution?.email }})?
              They will be able to log in and manage their universities and programs immediately.
            </template>
          </p>

          <div class="confirm-modal-actions">
            <button
              type="button"
              class="modal-btn btn-secondary"
              :disabled="isUpdatingStatus"
              @click="closeConfirmModal"
            >
              Cancel
            </button>
            <button
              type="button"
              class="modal-btn"
              :class="targetInstitution?.is_active ? 'btn-danger-fill' : 'btn-success-fill'"
              :disabled="isUpdatingStatus"
              @click="handleConfirmToggleStatus"
            >
              <span v-if="isUpdatingStatus" class="btn-spinner"></span>
              <span>{{ isUpdatingStatus ? 'Updating...' : (targetInstitution?.is_active ? 'Yes, Deactivate' : 'Yes, Activate') }}</span>
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </section>
</template>

<style scoped>
.institutions-content {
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
  margin-bottom: 20px;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--border);
}

.admin-tab-heading h2 {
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

.admin-search-box {
  display: flex;
  align-items: center;
  gap: 8px;
  background: #ffffff;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  padding: 0 12px;
  height: 38px;
  color: #64748b;
  width: 420px;
  transition: all 0.2s ease;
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
  width: 175px;
  --select-height: 38px;
}

.results-count-bar {
  font-size: 13px;
  font-weight: 600;
  color: var(--muted);
  margin-bottom: 14px;
}

/* Modern Data Table */
.table-card-wrapper {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  overflow: hidden;
  box-shadow: 0 2px 8px rgba(18, 52, 91, 0.04);
}

.table-responsive {
  width: 100%;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
}

.admin-data-table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
  font-size: 13px;
}

.admin-data-table th {
  background: #f8fafc;
  color: #475569;
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  padding: 14px 18px;
  border-bottom: 1px solid #e2e8f0;
  white-space: nowrap;
}

.admin-data-table td {
  padding: 14px 18px;
  border-bottom: 1px solid #f1f5f9;
  vertical-align: middle;
  color: var(--text);
  transition: background 0.15s ease;
}

.admin-data-table tbody tr:hover td {
  background: #f8fafc;
}

.admin-data-table tbody tr:last-child td {
  border-bottom: none;
}

.row-inactive td {
  background: #fafaf9;
  opacity: 0.85;
}

.text-right {
  text-align: right;
}

.text-muted-dash {
  color: #cbd5e1;
}

/* Column Dimensions */
.th-institution {
  min-width: 240px;
}

.th-representative {
  min-width: 220px;
}

.th-campuses {
  min-width: 200px;
}

.th-doc {
  min-width: 130px;
}

.th-status {
  min-width: 140px;
}

.th-actions {
  min-width: 110px;
}

/* Cell Specific Styles */
.institution-name-box {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.table-avatar {
  width: 38px;
  height: 38px;
  border-radius: 10px;
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  color: #1d4ed8;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  font-weight: 800;
  flex-shrink: 0;
}

.inst-avatar {
  background: #f5f3ff;
  border-color: #ddd6fe;
  color: #6d28d9;
}

.avatar-inactive {
  background: #f3f4f6 !important;
  border-color: #d1d5db !important;
  color: #6b7280 !important;
}

.institution-name-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.institution-full-name {
  font-size: 14px;
  font-weight: 700;
  color: var(--text);
  word-break: break-word;
  overflow-wrap: anywhere;
  line-height: 1.3;
}

.institution-registered-date {
  font-size: 11px;
  color: var(--muted);
}

.rep-info-stack,
.campus-info-stack {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.rep-name-entry {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--text);
  word-break: break-word;
  overflow-wrap: anywhere;
}

.rep-name-entry svg {
  color: #94a3b8;
  flex-shrink: 0;
}

.contact-entry,
.address-entry {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--text-dark, #334155);
  word-break: break-word;
  overflow-wrap: anywhere;
}

.contact-entry svg,
.address-entry svg {
  color: #94a3b8;
  flex-shrink: 0;
}

.address-entry {
  font-size: 11px;
  color: var(--muted);
}

.campuses-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  color: #0369a1;
  background: #f0f9ff;
  border: 1px solid #bae6fd;
  padding: 2px 7px;
  border-radius: 6px;
  width: fit-content;
}

.campuses-badge strong {
  font-weight: 700;
}

.btn-doc-table {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 10px;
  background: #eff6ff;
  color: var(--blue);
  border: 1px solid #bfdbfe;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
  font-family: inherit;
  white-space: nowrap;
}

.btn-doc-table:hover:not(:disabled) {
  background: var(--blue);
  color: #ffffff;
}

.btn-doc-table:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.status-stack {
  display: flex;
  flex-direction: column;
  gap: 5px;
  align-items: flex-start;
}

.approval-pill {
  font-size: 11px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 12px;
  white-space: nowrap;
}

.pill-approved {
  background: #f0fdf4;
  color: #15803d;
  border: 1px solid #bbf7d0;
}

.status-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 12px;
  white-space: nowrap;
}

.status-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
}

.pill-active {
  background: #ecfdf5;
  color: #065f46;
  border: 1px solid #a7f3d0;
}

.pill-active .status-dot {
  background: #10b981;
}

.pill-inactive {
  background: #fef2f2;
  color: #991b1b;
  border: 1px solid #fecaca;
}

.pill-inactive .status-dot {
  background: #ef4444;
}

/* Action Buttons */
.btn-table-action {
  font-size: 12px;
  font-weight: 600;
  padding: 6px 12px;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.2s ease;
  font-family: inherit;
  border: 1px solid transparent;
}

.btn-table-deactivate {
  background: #fff1f2;
  color: #e11d48;
  border-color: #fecdd3;
}

.btn-table-deactivate:hover {
  background: #e11d48;
  color: #ffffff;
  border-color: #e11d48;
}

.btn-table-activate {
  background: #f0fdf4;
  color: #16a34a;
  border-color: #bbf7d0;
}

.btn-table-activate:hover {
  background: #16a34a;
  color: #ffffff;
  border-color: #16a34a;
}

/* Empty States */
.empty-state-large {
  padding: 56px 24px;
  text-align: center;
  background: #ffffff;
  border: 1px dashed #cbd5e1;
  border-radius: 16px;
  margin-top: 10px;
}

.empty-icon-shield {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 72px;
  height: 72px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 50%;
  color: #94a3b8;
  margin-bottom: 16px;
}

.empty-state-large h4 {
  font-size: 18px;
  font-weight: 800;
  color: var(--text);
  margin-bottom: 6px;
}

.empty-state-large p {
  font-size: 14px;
  color: var(--muted);
}

.empty-state-filtered {
  padding: 40px 24px;
  text-align: center;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
}

.empty-state-filtered p {
  font-size: 14px;
  color: var(--muted);
  margin-bottom: 12px;
}

.reset-filter-btn {
  background: #f1f5f9;
  border: 1px solid #cbd5e1;
  color: var(--text);
  font-size: 13px;
  font-weight: 600;
  padding: 6px 14px;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.reset-filter-btn:hover {
  background: #e2e8f0;
}

/* Pagination */
.pagination {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 6px;
  margin-top: 24px;
}

.page-btn {
  height: 36px;
  min-width: 36px;
  padding: 0 10px;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 600;
  color: var(--text);
  cursor: pointer;
  transition: all 0.2s;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.page-btn:hover:not(:disabled):not(.active) {
  border-color: var(--blue);
  color: var(--blue);
}

.page-btn.active {
  background: var(--blue);
  color: #ffffff;
  border-color: var(--blue);
}

.page-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.page-ellipsis {
  color: var(--muted);
  padding: 0 4px;
}

/* Confirmation Modal */
.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.6);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1200;
  padding: 20px;
  overscroll-behavior: contain;
}

.confirm-modal-box {
  background: #ffffff;
  border-radius: 20px;
  width: 100%;
  max-width: 440px;
  max-height: calc(100dvh - 40px);
  overflow-y: auto;
  overscroll-behavior: contain;
  outline: none;
  padding: 28px;
  box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25);
  animation: modalEnter 0.2s ease-out;
  text-align: center;
}

@keyframes modalEnter {
  from {
    opacity: 0;
    transform: scale(0.95);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}

.confirm-modal-icon {
  width: 56px;
  height: 56px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto 16px;
}

.icon-danger {
  background: #fee2e2;
  color: #dc2626;
}

.icon-success {
  background: #dcfce7;
  color: #16a34a;
}

.confirm-modal-box h3 {
  font-size: 18px;
  font-weight: 800;
  color: var(--text);
  margin: 0 0 10px;
}

.confirm-modal-desc {
  font-size: 14px;
  color: var(--muted);
  line-height: 1.5;
  margin-bottom: 24px;
  word-break: break-word;
  overflow-wrap: anywhere;
}

.confirm-modal-actions {
  display: flex;
  gap: 12px;
  justify-content: center;
}

.modal-btn {
  height: 40px;
  padding: 0 18px;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
  font-family: inherit;
  border: 1px solid transparent;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.btn-secondary {
  background: #f1f5f9;
  color: var(--text);
  border-color: #cbd5e1;
}

.btn-secondary:hover:not(:disabled) {
  background: #e2e8f0;
}

.btn-danger-fill {
  background: #dc2626;
  color: #ffffff;
}

.btn-danger-fill:hover:not(:disabled) {
  background: #b91c1c;
}

.btn-success-fill {
  background: #16a34a;
  color: #ffffff;
}

.btn-success-fill:hover:not(:disabled) {
  background: #15803d;
}

.btn-spinner {
  width: 14px;
  height: 14px;
  border: 2px solid rgba(255, 255, 255, 0.4);
  border-top-color: #ffffff;
  border-radius: 50%;
  animation: spin 0.6s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

/* Skeleton Helpers */
.skeleton-box {
  border-radius: 10px !important;
}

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

/* ==================== Dark Theme Overrides ==================== */
[data-theme='dark'] .refresh-btn {
  background: var(--surface);
  border-color: var(--border);
  color: var(--text);
}

[data-theme='dark'] .refresh-btn:hover:not(:disabled) {
  background: var(--surface-hover);
  border-color: var(--blue);
}

[data-theme='dark'] .admin-search-box {
  background: var(--input-bg);
  border-color: var(--border);
  color: var(--muted);
}

[data-theme='dark'] .table-card-wrapper {
  background: var(--surface);
  border-color: var(--border);
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3);
}

[data-theme='dark'] .admin-data-table th {
  background: var(--surface-hover);
  color: var(--muted);
  border-color: var(--border);
}

[data-theme='dark'] .admin-data-table td {
  border-color: var(--border);
  color: var(--text);
}

[data-theme='dark'] .admin-data-table tbody tr:hover td {
  background: var(--surface-hover);
}

[data-theme='dark'] .row-inactive td {
  background: rgba(14, 23, 38, 0.7);
}

[data-theme='dark'] .inst-avatar {
  background: rgba(99, 102, 241, 0.2);
  border-color: rgba(99, 102, 241, 0.4);
  color: #818cf8;
}

[data-theme='dark'] .avatar-inactive {
  background: var(--surface-hover) !important;
  border-color: var(--border) !important;
  color: var(--muted) !important;
}

[data-theme='dark'] .contact-entry,
[data-theme='dark'] .school-entry,
[data-theme='dark'] .address-entry {
  color: var(--text);
}

[data-theme='dark'] .pill-active {
  background: rgba(16, 185, 129, 0.15);
  color: #34d399;
  border-color: rgba(16, 185, 129, 0.3);
}

[data-theme='dark'] .pill-inactive {
  background: rgba(239, 68, 68, 0.15);
  color: #f87171;
  border-color: rgba(239, 68, 68, 0.3);
}

[data-theme='dark'] .doc-link-btn {
  background: rgba(37, 99, 235, 0.15);
  border-color: rgba(37, 99, 235, 0.3);
  color: #93c5fd;
}

[data-theme='dark'] .doc-link-btn:hover:not(:disabled) {
  background: #2563eb;
  color: #ffffff;
}

[data-theme='dark'] .no-doc-badge {
  background: var(--surface-hover);
  border-color: var(--border);
  color: var(--muted);
}

[data-theme='dark'] .campus-count-badge {
  background: rgba(22, 163, 74, 0.15);
  border-color: rgba(22, 163, 74, 0.3);
  color: #86efac;
}

[data-theme='dark'] .campus-name-tag {
  background: var(--surface-hover);
  border-color: var(--border);
  color: var(--text);
}

[data-theme='dark'] .btn-table-deactivate {
  background: rgba(225, 29, 72, 0.15);
  color: #fda4af;
  border-color: rgba(225, 29, 72, 0.3);
}

[data-theme='dark'] .btn-table-deactivate:hover {
  background: #e11d48;
  color: #ffffff;
}

[data-theme='dark'] .btn-table-activate {
  background: rgba(22, 163, 74, 0.15);
  color: #86efac;
  border-color: rgba(22, 163, 74, 0.3);
}

[data-theme='dark'] .btn-table-activate:hover {
  background: #16a34a;
  color: #ffffff;
}

[data-theme='dark'] .empty-state-large,
[data-theme='dark'] .empty-state-filtered {
  background: var(--surface);
  border-color: var(--border);
}

[data-theme='dark'] .empty-icon-shield {
  background: var(--surface-hover);
  border-color: var(--border);
  color: var(--muted);
}

[data-theme='dark'] .reset-filter-btn {
  background: var(--surface-hover);
  border-color: var(--border);
  color: var(--text);
}

[data-theme='dark'] .reset-filter-btn:hover {
  background: var(--input-bg);
  border-color: var(--blue);
}

[data-theme='dark'] .page-btn {
  background: var(--surface);
  border-color: var(--border);
  color: var(--text);
}

[data-theme='dark'] .page-btn:hover:not(:disabled):not(.active) {
  background: var(--surface-hover);
  border-color: var(--blue);
  color: var(--blue);
}

[data-theme='dark'] .confirm-modal-box {
  background: var(--surface-elevated);
  border: 1px solid var(--border-modal, var(--border));
  box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.5);
}

[data-theme='dark'] .btn-secondary {
  background: var(--surface-hover);
  border-color: var(--border);
  color: var(--text);
}

[data-theme='dark'] .btn-secondary:hover:not(:disabled) {
  background: var(--input-bg);
}

[data-theme='dark'] .icon-danger {
  background: rgba(220, 38, 38, 0.2);
  color: #f87171;
}

[data-theme='dark'] .icon-success {
  background: rgba(22, 163, 74, 0.2);
  color: #4ade80;
}

[data-theme='dark'] .skeleton {
  background: linear-gradient(90deg, #1b2a45 25%, #233554 50%, #1b2a45 75%);
}
</style>
