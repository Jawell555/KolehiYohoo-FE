<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useAdmin } from '../../composables/useAdmin'
import { useToast } from '../../composables/useToast'
import { useDialogFocus } from '../../composables/useDialogFocus'
import AppSelect from '../AppSelect.vue'

const { students, isLoadingStudents, hasFetchedStudents, fetchStudents, toggleUserStatus } = useAdmin()
const { showToast } = useToast()

const searchQuery = ref('')
const statusFilter = ref('all')
const sortOrder = ref('newest')
const ITEMS_PER_PAGE = 15
const currentPage = ref(1)
const isRefreshing = ref(false)

// Confirm Modal state
const isConfirmModalOpen = ref(false)
const targetStudent = ref(null)
const isUpdatingStatus = ref(false)

const STATUS_FILTER_OPTIONS = [
  { value: 'all', label: 'All Accounts' },
  { value: 'active', label: 'Active Only' },
  { value: 'inactive', label: 'Inactive Only' },
]

const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest First' },
  { value: 'oldest', label: 'Oldest First' },
  { value: 'name', label: 'Name (A–Z)' },
  { value: 'saved_schools', label: 'Most Saved Universities' },
  { value: 'saved_courses', label: 'Most Saved Courses' },
]

watch([searchQuery, statusFilter, sortOrder], () => {
  currentPage.value = 1
})

onMounted(() => {
  if (!hasFetchedStudents.value) {
    fetchStudents()
  }
})

async function handleRefresh() {
  if (isRefreshing.value || isLoadingStudents.value) return
  isRefreshing.value = true
  try {
    await fetchStudents()
    showToast('Student accounts list refreshed.', 'Success')
  } finally {
    isRefreshing.value = false
  }
}

function getStudentTimestamp(student) {
  const dateStr = student.created_at
  const ts = dateStr ? new Date(dateStr).getTime() : 0
  return Number.isNaN(ts) ? 0 : ts
}

const filteredStudents = computed(() => {
  const query = searchQuery.value.trim().toLowerCase()
  const status = statusFilter.value

  const list = students.value.filter((s) => {
    // Search filter
    if (query) {
      const name = (s.full_name || '').toLowerCase()
      const email = (s.email || '').toLowerCase()
      const phone = (s.contact_no || '').toLowerCase()

      const matches =
        name.includes(query) ||
        email.includes(query) ||
        phone.includes(query)

      if (!matches) return false
    }

    // Status filter
    if (status === 'active' && !s.is_active) return false
    if (status === 'inactive' && s.is_active) return false

    return true
  })

  // Sorting
  return list.sort((a, b) => {
    if (sortOrder.value === 'saved_schools') {
      return (b.saved_schools_count || 0) - (a.saved_schools_count || 0)
    }
    if (sortOrder.value === 'saved_courses') {
      return (b.saved_courses_count || 0) - (a.saved_courses_count || 0)
    }
    if (sortOrder.value === 'name') {
      return (a.full_name || '').localeCompare(b.full_name || '')
    }
    const timeA = getStudentTimestamp(a)
    const timeB = getStudentTimestamp(b)
    if (timeA === timeB) {
      return (Number(b.id) || 0) - (Number(a.id) || 0)
    }
    return sortOrder.value === 'oldest' ? timeA - timeB : timeB - timeA
  })
})

const totalPages = computed(() => Math.ceil(filteredStudents.value.length / ITEMS_PER_PAGE) || 1)

const paginatedStudents = computed(() => {
  const start = (currentPage.value - 1) * ITEMS_PER_PAGE
  return filteredStudents.value.slice(start, start + ITEMS_PER_PAGE)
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
  const total = filteredStudents.value.length
  if (total === 0) return ''
  const start = (currentPage.value - 1) * ITEMS_PER_PAGE + 1
  const end = Math.min(start + ITEMS_PER_PAGE - 1, total)
  return total > ITEMS_PER_PAGE
    ? `Showing ${start}–${end} of ${total} students`
    : `Showing all ${total} students`
})

function promptToggleStatus(student) {
  targetStudent.value = student
  isConfirmModalOpen.value = true
}

function closeConfirmModal() {
  if (isUpdatingStatus.value) return
  isConfirmModalOpen.value = false
  targetStudent.value = null
}

const confirmDialogRef = ref(null)
useDialogFocus(confirmDialogRef, isConfirmModalOpen, closeConfirmModal)

async function handleConfirmToggleStatus() {
  if (!targetStudent.value || isUpdatingStatus.value) return
  const s = targetStudent.value
  const newStatus = !s.is_active

  isUpdatingStatus.value = true
  const result = await toggleUserStatus(s.user_id, newStatus)
  isUpdatingStatus.value = false

  if (result.success) {
    showToast(
      `${s.full_name} is now ${newStatus ? 'active' : 'inactive'}.`,
      'Success',
    )
    closeConfirmModal()
  } else {
    showToast(result.message || 'Failed to update account status.', 'Error')
  }
}

function getInitials(name) {
  if (!name) return 'ST'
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
  <section class="tab-content students-content">
    <div class="admin-tab-topbar">
      <div class="admin-tab-heading">
        <h2>Student Accounts</h2>
        <p>Manage registered student users, view student engagement, and update access permissions.</p>
      </div>

      <div class="filters-row">
        <button
          type="button"
          class="refresh-btn"
          :disabled="isRefreshing || isLoadingStudents"
          title="Refresh students list"
          @click="handleRefresh"
        >
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            :class="{ 'spin-icon': isRefreshing || isLoadingStudents }"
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
            placeholder="Search students by name, email, contact..."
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

    <!-- Empty State: Zero Students Registered -->
    <div v-if="!isLoadingStudents && students.length === 0" class="empty-state-large">
      <div class="empty-icon-shield">
        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      </div>
      <h4>No Student Accounts</h4>
      <p>There are no registered student accounts in the system yet.</p>
    </div>

    <!-- Empty State: Filter Matched 0 -->
    <div v-else-if="!isLoadingStudents && filteredStudents.length === 0" class="empty-state-filtered">
      <p>No student accounts match your filter criteria.</p>
      <button type="button" class="reset-filter-btn" @click="resetFilters">
        Clear All Filters
      </button>
    </div>

    <!-- Student Table List -->
    <div v-else>
      <div v-if="paginationInfo" class="results-count-bar">
        {{ paginationInfo }}
      </div>

      <div class="table-card-wrapper">
        <div class="table-responsive">
          <table class="admin-data-table">
            <thead>
              <tr>
                <th class="th-student">Student Name</th>
                <th class="th-contact">Email & Contact</th>
                <th class="th-status">Account Status</th>
                <th class="th-activity">Activity</th>
                <th class="th-actions text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              <!-- Loading Skeleton Rows -->
              <template v-if="isLoadingStudents">
                <tr v-for="i in 5" :key="'skel-' + i" class="skeleton-row" aria-hidden="true">
                  <td>
                    <div class="student-name-box">
                      <div class="table-avatar skeleton skeleton-circle"></div>
                      <div>
                        <div class="skeleton skeleton-text" style="width: 140px; height: 14px; margin-bottom: 4px;"></div>
                        <div class="skeleton skeleton-text" style="width: 90px; height: 11px;"></div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <div class="skeleton skeleton-text" style="width: 150px; height: 13px; margin-bottom: 4px;"></div>
                    <div class="skeleton skeleton-text" style="width: 100px; height: 11px;"></div>
                  </td>
                  <td>
                    <div class="skeleton skeleton-badge" style="width: 80px; height: 22px; border-radius: 12px;"></div>
                  </td>
                  <td>
                    <div class="skeleton skeleton-badge" style="width: 90px; height: 22px; border-radius: 6px;"></div>
                  </td>
                  <td class="text-right">
                    <div class="skeleton skeleton-btn" style="width: 90px; height: 32px; margin-left: auto;"></div>
                  </td>
                </tr>
              </template>

              <!-- Real Student Rows -->
              <template v-else>
                <tr
                  v-for="student in paginatedStudents"
                  :key="student.id"
                  :class="{ 'row-inactive': !student.is_active }"
                >
                  <!-- Column 1: Student Profile -->
                  <td>
                    <div class="student-name-box">
                      <div class="table-avatar" :class="{ 'avatar-inactive': !student.is_active }">
                        {{ getInitials(student.full_name) }}
                      </div>
                      <div class="student-name-info">
                        <span class="student-full-name">{{ student.full_name }}</span>
                        <span class="student-joined-date">Joined {{ formatDate(student.created_at) }}</span>
                      </div>
                    </div>
                  </td>

                  <!-- Column 2: Email & Phone -->
                  <td>
                    <div class="contact-info-stack">
                      <span class="contact-entry email-entry" :title="student.email">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                          <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                          <polyline points="22,6 12,13 2,6" />
                        </svg>
                        <span>{{ student.email || 'No email' }}</span>
                      </span>

                      <span v-if="student.contact_no" class="contact-entry phone-entry">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                          <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                        </svg>
                        <span>{{ student.contact_no }}</span>
                      </span>
                    </div>
                  </td>

                  <!-- Column 3: Status -->
                  <td>
                    <div class="status-stack">
                      <span
                        class="status-pill"
                        :class="student.is_active ? 'pill-active' : 'pill-inactive'"
                      >
                        <span class="status-dot"></span>
                        {{ student.is_active ? 'Active' : 'Inactive' }}
                      </span>
                    </div>
                  </td>

                  <!-- Column 4: Activity (Saved Universities & Saved Courses) -->
                  <td>
                    <div class="activity-stack">
                      <span class="stat-pill-sm pill-saved-schools" title="Saved universities">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                          <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                        </svg>
                        <strong>{{ student.saved_schools_count }}</strong> {{ student.saved_schools_count === 1 ? 'university' : 'universities' }}
                      </span>
                      <span class="stat-pill-sm pill-saved-courses" title="Saved courses">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                          <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                          <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
                        </svg>
                        <strong>{{ student.saved_courses_count || 0 }}</strong> {{ student.saved_courses_count === 1 ? 'course' : 'courses' }}
                      </span>
                    </div>
                  </td>

                  <!-- Column 5: Actions -->
                  <td class="text-right">
                    <button
                      v-if="student.is_active"
                      type="button"
                      class="btn-table-action btn-table-deactivate"
                      @click="promptToggleStatus(student)"
                    >
                      Deactivate
                    </button>

                    <button
                      v-else
                      type="button"
                      class="btn-table-action btn-table-activate"
                      @click="promptToggleStatus(student)"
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
      <nav v-if="totalPages > 1" class="pagination" aria-label="Students pages">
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
        aria-labelledby="confirm-modal-title"
        @click.self="closeConfirmModal"
      >
        <div
          ref="confirmDialogRef"
          tabindex="-1"
          class="confirm-modal-box"
        >
          <div class="confirm-modal-icon" :class="targetStudent?.is_active ? 'icon-danger' : 'icon-success'">
            <svg v-if="targetStudent?.is_active" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
              <line x1="12" y1="9" x2="12" y2="13" />
              <line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
            <svg v-else width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
              <polyline points="22 4 12 14.01 9 11.01" />
            </svg>
          </div>

          <h3 id="confirm-modal-title">
            {{ targetStudent?.is_active ? 'Deactivate Student Account?' : 'Activate Student Account?' }}
          </h3>

          <p class="confirm-modal-desc">
            <template v-if="targetStudent?.is_active">
              Are you sure you want to deactivate <strong>{{ targetStudent?.full_name }}</strong> ({{ targetStudent?.email }})?
              Their active session tokens will be revoked and they will be barred from signing in until reactivated.
            </template>
            <template v-else>
              Are you sure you want to restore access for <strong>{{ targetStudent?.full_name }}</strong> ({{ targetStudent?.email }})?
              They will be able to log in and use their account immediately.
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
              :class="targetStudent?.is_active ? 'btn-danger-fill' : 'btn-success-fill'"
              :disabled="isUpdatingStatus"
              @click="handleConfirmToggleStatus"
            >
              <span v-if="isUpdatingStatus" class="btn-spinner"></span>
              <span>{{ isUpdatingStatus ? 'Updating...' : (targetStudent?.is_active ? 'Yes, Deactivate' : 'Yes, Activate') }}</span>
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </section>
</template>

<style scoped>
.students-content {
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

/* Modern Data Table Styling */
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

/* Column Dimensions */
.th-student {
  min-width: 240px;
}

.th-contact {
  min-width: 220px;
}

.th-status {
  min-width: 140px;
}

.th-activity {
  min-width: 140px;
}

.th-actions {
  min-width: 120px;
}

/* Cell Specific Styles */
.student-name-box {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.table-avatar {
  width: 38px;
  height: 38px;
  border-radius: 50%;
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

.avatar-inactive {
  background: #f3f4f6 !important;
  border-color: #d1d5db !important;
  color: #6b7280 !important;
}

.student-name-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.student-full-name {
  font-size: 14px;
  font-weight: 700;
  color: var(--text);
  word-break: break-word;
  overflow-wrap: anywhere;
  line-height: 1.3;
}

.student-joined-date {
  font-size: 11px;
  color: var(--muted);
}

.contact-info-stack,
.school-info-stack {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.contact-entry,
.school-entry,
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
.school-entry svg,
.address-entry svg {
  color: #94a3b8;
  flex-shrink: 0;
}

.address-entry {
  font-size: 11px;
  color: var(--muted);
}

.status-stack {
  display: flex;
  flex-direction: column;
  gap: 5px;
  align-items: flex-start;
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

.verify-pill {
  font-size: 11px;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: 12px;
  white-space: nowrap;
}

.pill-verified {
  background: #f0fdf4;
  color: #15803d;
  border: 1px solid #bbf7d0;
}

.pill-unverified {
  background: #fffbeb;
  color: #b45309;
  border: 1px solid #fde68a;
}

.activity-stack {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.stat-pill-sm {
  font-size: 11px;
  color: #475569;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  padding: 2px 7px;
  border-radius: 6px;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  width: fit-content;
  white-space: nowrap;
}

.stat-pill-sm svg {
  color: #64748b;
  flex-shrink: 0;
}

.stat-pill-sm strong {
  font-weight: 700;
}

.pill-saved-schools {
  background: #eff6ff;
  border-color: #dbeafe;
  color: #1e40af;
}

.pill-saved-schools svg {
  color: #3b82f6;
}

.pill-saved-schools strong {
  color: #1d4ed8;
}

.pill-saved-courses {
  background: #faf5ff;
  border-color: #f3e8ff;
  color: #6b21a8;
}

.pill-saved-courses svg {
  color: #a855f7;
}

.pill-saved-courses strong {
  color: #7e22ce;
}

/* Action Button */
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
.skeleton-circle {
  border-radius: 50% !important;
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

[data-theme='dark'] .table-avatar {
  background: rgba(37, 99, 166, 0.2);
  border-color: rgba(37, 99, 166, 0.4);
  color: #60a5fa;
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

[data-theme='dark'] .pill-saved-schools {
  background: rgba(37, 99, 235, 0.15);
  border-color: rgba(37, 99, 235, 0.3);
  color: #93c5fd;
}

[data-theme='dark'] .pill-saved-schools strong,
[data-theme='dark'] .pill-saved-schools svg {
  color: #60a5fa;
}

[data-theme='dark'] .pill-saved-courses {
  background: rgba(168, 85, 247, 0.15);
  border-color: rgba(168, 85, 247, 0.3);
  color: #d8b4fe;
}

[data-theme='dark'] .pill-saved-courses strong,
[data-theme='dark'] .pill-saved-courses svg {
  color: #c084fc;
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
