<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useAdmin } from '../../composables/useAdmin'
import { useToast } from '../../composables/useToast'
import { useDialogFocus } from '../../composables/useDialogFocus'

const {
  requirementTypes,
  isLoadingRequirementTypes,
  hasFetchedRequirementTypes,
  fetchRequirementTypes,
  createRequirementType,
  updateRequirementType,
  deleteRequirementType,
} = useAdmin()

const { showToast } = useToast()

const searchQuery = ref('')
const ITEMS_PER_PAGE = 15
const currentPage = ref(1)
const isRefreshing = ref(false)

// Add / Edit Modal State
const isFormModalOpen = ref(false)
const isEditing = ref(false)
const editingId = ref(null)
const isSaving = ref(false)
const formErrors = reactive({
  name: '',
})

const formState = reactive({
  name: '',
})

// Delete Modal State
const isDeleteModalOpen = ref(false)
const itemToDelete = ref(null)
const isDeleting = ref(false)

const formDialogRef = ref(null)
const deleteDialogRef = ref(null)

watch(searchQuery, () => {
  currentPage.value = 1
})

onMounted(() => {
  if (!hasFetchedRequirementTypes.value) {
    fetchRequirementTypes()
  }
})

async function handleRefresh() {
  if (isRefreshing.value || isLoadingRequirementTypes.value) return
  isRefreshing.value = true
  try {
    await fetchRequirementTypes(true)
    showToast('Requirement types list refreshed.', 'Success')
  } finally {
    isRefreshing.value = false
  }
}

const filteredItems = computed(() => {
  const query = searchQuery.value.trim().toLowerCase()

  const list = requirementTypes.value.filter((item) => {
    if (!query) return true
    return (item.name || '').toLowerCase().includes(query)
  })

  return list.sort((a, b) => (a.name || '').localeCompare(b.name || ''))
})

const totalPages = computed(() => Math.ceil(filteredItems.value.length / ITEMS_PER_PAGE) || 1)

const paginatedItems = computed(() => {
  const start = (currentPage.value - 1) * ITEMS_PER_PAGE
  return filteredItems.value.slice(start, start + ITEMS_PER_PAGE)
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

const paginationInfo = computed(() => {
  const total = filteredItems.value.length
  if (total === 0) return ''
  const start = (currentPage.value - 1) * ITEMS_PER_PAGE + 1
  const end = Math.min(start + ITEMS_PER_PAGE - 1, total)
  return `Showing ${start}–${end} of ${total} requirement ${total === 1 ? 'type' : 'types'}`
})

function changePage(page) {
  if (page < 1 || page > totalPages.value || page === currentPage.value) return
  currentPage.value = page
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function resetFilters() {
  searchQuery.value = ''
  currentPage.value = 1
}

function resetFormErrors() {
  formErrors.name = ''
}

function validateName() {
  const name = formState.name.trim()
  if (!name) {
    formErrors.name = 'Requirement type name is required.'
    return false
  }
  if (name.length < 2) {
    formErrors.name = 'Name must be at least 2 characters.'
    return false
  }
  formErrors.name = ''
  return true
}

function onNameInput() {
  if (formErrors.name) validateName()
}

function openAddModal() {
  isEditing.value = false
  editingId.value = null
  formState.name = ''
  resetFormErrors()
  isFormModalOpen.value = true
}

function openEditModal(item) {
  isEditing.value = true
  editingId.value = item.id
  formState.name = item.name || ''
  resetFormErrors()
  isFormModalOpen.value = true
}

function closeFormModal() {
  if (isSaving.value) return
  isFormModalOpen.value = false
  resetFormErrors()
}

async function handleSave() {
  if (!validateName()) return

  isSaving.value = true
  try {
    const payload = {
      name: formState.name.trim(),
    }

    const res = isEditing.value
      ? await updateRequirementType(editingId.value, payload)
      : await createRequirementType(payload)

    if (res.success) {
      showToast(res.message, 'Success')
      isFormModalOpen.value = false
      resetFormErrors()
    } else {
      showToast(res.message || 'Failed to save requirement type.', 'Error')
    }
  } finally {
    isSaving.value = false
  }
}

function promptDelete(item) {
  itemToDelete.value = item
  isDeleteModalOpen.value = true
}

function closeDeleteModal() {
  if (isDeleting.value) return
  isDeleteModalOpen.value = false
  itemToDelete.value = null
}

useDialogFocus(formDialogRef, isFormModalOpen, closeFormModal)
useDialogFocus(deleteDialogRef, isDeleteModalOpen, closeDeleteModal)

async function handleConfirmDelete() {
  if (!itemToDelete.value) return
  isDeleting.value = true
  try {
    const res = await deleteRequirementType(itemToDelete.value.id)
    if (res.success) {
      showToast('Requirement type removed successfully.', 'Success')
      isDeleteModalOpen.value = false
      itemToDelete.value = null
    } else {
      showToast(res.message || 'Could not delete requirement type.', 'Error')
    }
  } finally {
    isDeleting.value = false
  }
}
</script>

<template>
  <section class="tab-content requirement-types-content">
    <div class="admin-tab-topbar">
      <div class="admin-tab-heading">
        <h2>Requirement Types</h2>
        <p>Manage standardized admission requirement types and document categories used across the system.</p>
      </div>

      <div class="actions-header-row">
        <button
          type="button"
          class="primary-btn add-item-btn"
          @click="openAddModal"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
          <span>Add Requirement Type</span>
        </button>
      </div>
    </div>

    <!-- Filters & Search Toolbar -->
    <div class="filters-row">
      <button
        type="button"
        class="refresh-btn"
        :disabled="isRefreshing || isLoadingRequirementTypes"
        title="Refresh requirement types list"
        @click="handleRefresh"
      >
        <svg
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          :class="{ 'spin-icon': isRefreshing || isLoadingRequirementTypes }"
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
          placeholder="Search requirement types by name..."
          maxlength="100"
        />
      </div>
    </div>

    <!-- Empty State: Zero Items in DB -->
    <div v-if="!isLoadingRequirementTypes && requirementTypes.length === 0" class="empty-state-large">
      <div class="empty-icon-shield">
        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M9 11l3 3L22 4" />
          <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
        </svg>
      </div>
      <h4>No Requirement Types Found</h4>
      <p>There are no requirement types configured yet. Click "+ Add Requirement Type" to create one.</p>
      <button type="button" class="primary-btn mt-3" @click="openAddModal">
        Add Your First Requirement Type
      </button>
    </div>

    <!-- Empty State: Filter Matched 0 -->
    <div v-else-if="!isLoadingRequirementTypes && filteredItems.length === 0" class="empty-state-filtered">
      <p>No requirement types match your search and filter criteria.</p>
      <button type="button" class="reset-filter-btn" @click="resetFilters">
        Clear All Filters
      </button>
    </div>

    <!-- Requirement Types Table List -->
    <div v-else>
      <div v-if="paginationInfo" class="results-count-bar">
        {{ paginationInfo }}
      </div>

      <div class="table-card-wrapper">
        <div class="table-responsive">
          <table class="admin-data-table">
            <thead>
              <tr>
                <th class="th-name">Requirement Type</th>
                <th class="th-actions text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              <!-- Loading Skeleton Rows -->
              <template v-if="isLoadingRequirementTypes">
                <tr v-for="i in 5" :key="'skel-' + i" class="skeleton-row" aria-hidden="true">
                  <td><div class="skel-cell skel-w-70"></div></td>
                  <td class="text-right"><div class="skel-cell skel-w-20 inline-right"></div></td>
                </tr>
              </template>

              <!-- Data Rows -->
              <template v-else>
                <tr
                  v-for="item in paginatedItems"
                  :key="item.id"
                  class="req-type-row"
                >
                  <!-- Column 1: Name -->
                  <td>
                    <div class="item-main-cell">
                      <span class="item-title">{{ item.name }}</span>
                    </div>
                  </td>

                  <!-- Column 2: Actions -->
                  <td class="text-right">
                    <div class="table-actions-group">
                      <button
                        type="button"
                        class="btn-table-action btn-table-edit"
                        title="Edit requirement type"
                        @click="openEditModal(item)"
                      >
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                          <path d="M12 20h9" />
                          <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                        </svg>
                        <span>Edit</span>
                      </button>

                      <button
                        type="button"
                        class="btn-table-action btn-table-delete"
                        title="Delete requirement type"
                        @click="promptDelete(item)"
                      >
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                          <polyline points="3 6 5 6 21 6" />
                          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                        </svg>
                        <span>Delete</span>
                      </button>
                    </div>
                  </td>
                </tr>
              </template>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Pagination -->
      <nav v-if="totalPages > 1" class="admin-pagination" aria-label="Requirement types pagination">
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

    <!-- Add / Edit Requirement Type Modal -->
    <Teleport to="body">
      <div
        v-if="isFormModalOpen"
        class="modal-backdrop"
        role="dialog"
        aria-modal="true"
        aria-labelledby="req-type-modal-title"
        @click.self="closeFormModal"
      >
        <div
          ref="formDialogRef"
          tabindex="-1"
          class="req-type-modal-box"
        >
          <div class="modal-head">
            <div>
              <h3 id="req-type-modal-title">
                {{ isEditing ? 'Edit Requirement Type' : 'Add Requirement Type' }}
              </h3>
              <p class="modal-sub">
                {{ isEditing ? 'Update the requirement type name.' : 'Create a standardized requirement type for admission checklists.' }}
              </p>
            </div>
            <button
              type="button"
              class="modal-close-btn"
              aria-label="Close dialog"
              @click="closeFormModal"
            >
              ✕
            </button>
          </div>

          <form novalidate class="modal-body-form" @submit.prevent="handleSave">
            <div class="form-group">
              <label for="reqTypeNameInput">
                Requirement Type Name <span class="required-star">*</span>
              </label>
              <input
                id="reqTypeNameInput"
                v-model="formState.name"
                type="text"
                maxlength="150"
                placeholder="e.g. Form 137 (High School Transcript)"
                :class="{ 'has-error': formErrors.name }"
                @blur="validateName"
                @input="onNameInput"
              />
              <span v-if="formErrors.name" class="field-error-msg" role="alert">{{ formErrors.name }}</span>
            </div>

            <div class="modal-actions-bar">
              <button type="button" class="btn-cancel" :disabled="isSaving" @click="closeFormModal">
                Cancel
              </button>
              <button type="submit" class="btn-save" :disabled="isSaving">
                <span v-if="isSaving" class="btn-spinner"></span>
                <span>{{ isSaving ? 'Saving...' : (isEditing ? 'Save Changes' : 'Add Requirement Type') }}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </Teleport>

    <!-- Delete Confirmation Modal -->
    <Teleport to="body">
      <div
        v-if="isDeleteModalOpen && itemToDelete"
        class="modal-backdrop"
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-req-type-title"
        @click.self="closeDeleteModal"
      >
        <div
          ref="deleteDialogRef"
          tabindex="-1"
          class="confirm-modal-box"
        >
          <div class="confirm-modal-icon icon-danger">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="3 6 5 6 21 6" />
              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
              <line x1="10" y1="11" x2="10" y2="17" />
              <line x1="14" y1="11" x2="14" y2="17" />
            </svg>
          </div>

          <h3 id="delete-req-type-title">Delete Requirement Type?</h3>
          <p class="confirm-modal-desc">
            Are you sure you want to delete <strong>{{ itemToDelete.name }}</strong>? This action cannot be undone.
          </p>

          <div class="confirm-modal-actions">
            <button type="button" class="modal-btn btn-secondary" :disabled="isDeleting" @click="closeDeleteModal">
              Cancel
            </button>
            <button type="button" class="modal-btn btn-danger" :disabled="isDeleting" @click="handleConfirmDelete">
              <span v-if="isDeleting" class="btn-spinner"></span>
              <span>{{ isDeleting ? 'Deleting...' : 'Delete' }}</span>
            </button>
          </div>
        </div>
      </div>
    </Teleport>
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
  margin-bottom: 20px;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--border);
}

.admin-tab-heading h2 {
  font-size: 22px;
  font-weight: 800;
  color: var(--blue-dark, #12345b);
  margin-bottom: 4px;
}

.admin-tab-heading p {
  font-size: 13.5px;
  color: var(--muted, #64748b);
}

.actions-header-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.add-item-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  background: var(--blue, #1a56db);
  color: #ffffff;
  border: none;
  border-radius: 9px;
  padding: 10px 18px;
  font-size: 13.5px;
  font-weight: 600;
  cursor: pointer;
  box-shadow: 0 2px 6px rgba(26, 86, 219, 0.25);
  transition: all 0.2s ease;
}

.add-item-btn:hover {
  background: var(--blue-dark, #12345b);
  transform: translateY(-1px);
}

.filters-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 20px;
}

.refresh-btn {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 38px;
  padding: 0 14px;
  background: #ffffff;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  color: var(--muted, #64748b);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
}

.refresh-btn:hover:not(:disabled) {
  background: #f1f5f9;
  color: #0f172a;
}

.refresh-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.spin-icon {
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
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
  color: var(--muted);
  width: 340px;
  max-width: 100%;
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
  color: var(--text);
  width: 100%;
  font-family: inherit;
}

.admin-type-filter {
  width: 175px;
  --select-height: 38px;
}

.results-count-bar {
  font-size: 13px;
  font-weight: 600;
  color: var(--muted, #64748b);
  margin-bottom: 12px;
}

/* Table Card Wrapper */
.table-card-wrapper {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  box-shadow: 0 4px 16px rgba(18, 52, 91, 0.04);
  overflow: hidden;
}

.table-responsive {
  width: 100%;
  overflow-x: auto;
}

.admin-data-table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
  min-width: 680px;
}

.admin-data-table th {
  background: #f8fafc;
  color: var(--blue-dark, #12345b);
  font-size: 12px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.4px;
  padding: 13px 18px;
  border-bottom: 1px solid #e2e8f0;
}

.admin-data-table td {
  padding: 14px 18px;
  font-size: 13.5px;
  border-bottom: 1px solid #f1f5f9;
  vertical-align: middle;
}

.req-type-row:hover td {
  background: #f8fafc;
}

.req-type-row:last-child td {
  border-bottom: none;
}

.row-inactive td {
  background: #fafaf9;
}

.text-right {
  text-align: right !important;
}

.item-main-cell {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.item-title {
  font-weight: 700;
  color: var(--blue-dark, #12345b);
  line-height: 1.35;
}

.category-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: #f0fdf4;
  color: #166534;
  border: 1px solid #bbf7d0;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
}

.category-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #16a34a;
}

.status-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 11.5px;
  font-weight: 700;
  padding: 4px 10px;
  border-radius: 999px;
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

.table-actions-group {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.btn-table-action {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 6px 12px;
  border-radius: 7px;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  border: 1px solid transparent;
  transition: all 0.15s ease;
}

.btn-table-edit {
  background: #f1f5f9;
  border-color: #cbd5e1;
  color: var(--blue-dark, #12345b);
}

.btn-table-edit:hover {
  background: #e2e8f0;
  color: var(--blue, #1a56db);
}

.btn-table-delete {
  background: #ffffff;
  border-color: #fecaca;
  color: #dc2626;
}

.btn-table-delete:hover {
  background: #fef2f2;
  border-color: #f87171;
}

/* Pagination */
.admin-pagination {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 6px;
  margin-top: 22px;
}

.page-btn {
  min-width: 34px;
  height: 34px;
  padding: 0 10px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 600;
  color: var(--blue-dark, #12345b);
  cursor: pointer;
  transition: all 0.15s ease;
}

.page-btn:hover:not(:disabled):not(.active) {
  background: #f1f5f9;
}

.page-btn.active {
  background: var(--blue, #1a56db);
  border-color: var(--blue, #1a56db);
  color: #ffffff;
}

.page-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.page-ellipsis {
  padding: 0 4px;
  color: var(--muted, #64748b);
}

/* Empty States */
.empty-state-large {
  background: #ffffff;
  border: 1px dashed #cbd5e1;
  border-radius: 16px;
  padding: 56px 24px;
  text-align: center;
}

.empty-icon-shield {
  width: 68px;
  height: 68px;
  border-radius: 50%;
  background: #f1f5f9;
  color: var(--muted, #64748b);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 16px;
}

.empty-state-large h4 {
  font-size: 18px;
  font-weight: 700;
  color: var(--blue-dark, #12345b);
  margin-bottom: 8px;
}

.empty-state-large p {
  font-size: 14px;
  color: var(--muted, #64748b);
  margin-bottom: 18px;
}

.empty-state-filtered {
  background: #ffffff;
  border: 1px dashed #cbd5e1;
  border-radius: 14px;
  padding: 40px 20px;
  text-align: center;
}

.empty-state-filtered p {
  font-size: 14px;
  color: var(--muted, #64748b);
  margin-bottom: 14px;
}

.reset-filter-btn {
  background: transparent;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  padding: 8px 16px;
  font-size: 13px;
  font-weight: 600;
  color: var(--blue, #1a56db);
  cursor: pointer;
}

.reset-filter-btn:hover {
  background: #f1f5f9;
}

/* Modals */
.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.55);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1200;
  padding: 20px;
}

.req-type-modal-box {
  background: #ffffff;
  border-radius: 18px;
  width: 100%;
  max-width: 520px;
  overflow: hidden;
  box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25);
  animation: modalEnter 0.2s ease-out;
}

@keyframes modalEnter {
  from {
    opacity: 0;
    transform: scale(0.96);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}

.modal-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  padding: 20px 24px;
  border-bottom: 1px solid #e2e8f0;
  gap: 16px;
}

.modal-head h3 {
  font-size: 18px;
  font-weight: 700;
  color: var(--blue-dark, #12345b);
  margin: 0 0 4px;
}

.modal-sub {
  font-size: 13px;
  color: var(--muted, #64748b);
  margin: 0;
}

.modal-close-btn {
  background: none;
  border: none;
  font-size: 18px;
  color: var(--muted, #64748b);
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 6px;
}

.modal-close-btn:hover {
  background: #f1f5f9;
  color: #0f172a;
}

.modal-body-form {
  padding: 22px 24px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.form-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.form-group label {
  font-size: 13px;
  font-weight: 600;
  color: var(--blue-dark, #12345b);
}

.required-star {
  color: #dc2626;
}

.form-group input {
  width: 100%;
  box-sizing: border-box;
  height: 40px;
  padding: 0 12px;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  font-size: 13.5px;
  font-family: inherit;
  outline: none;
  transition: border-color 0.15s;
}

.form-group input:focus {
  border-color: var(--blue, #1a56db);
  box-shadow: 0 0 0 3px rgba(37, 99, 166, 0.15);
}

.form-group input.has-error {
  border-color: #dc2626;
}

.field-error-msg {
  font-size: 12px;
  color: #dc2626;
  font-weight: 500;
}

.modal-actions-bar {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding-top: 10px;
  border-top: 1px solid #f1f5f9;
}

.btn-cancel {
  padding: 9px 18px;
  background: #ffffff;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  color: var(--muted, #64748b);
  font-size: 13.5px;
  font-weight: 600;
  cursor: pointer;
}

.btn-cancel:hover:not(:disabled) {
  background: #f1f5f9;
}

.btn-save {
  padding: 9px 22px;
  background: var(--blue, #1a56db);
  color: #ffffff;
  border: none;
  border-radius: 8px;
  font-size: 13.5px;
  font-weight: 600;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.btn-save:hover:not(:disabled) {
  background: var(--blue-dark, #12345b);
}

.btn-save:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

/* Confirm Delete Modal */
.confirm-modal-box {
  background: #ffffff;
  border-radius: 16px;
  width: 100%;
  max-width: 440px;
  padding: 28px 24px;
  text-align: center;
  box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25);
  animation: modalEnter 0.2s ease-out;
}

.confirm-modal-icon {
  width: 56px;
  height: 56px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 16px;
}

.icon-danger {
  background: #fef2f2;
  color: #dc2626;
}

.confirm-modal-box h3 {
  font-size: 18px;
  font-weight: 700;
  color: var(--blue-dark, #12345b);
  margin: 0 0 8px;
}

.confirm-modal-desc {
  font-size: 13.5px;
  color: var(--muted, #64748b);
  line-height: 1.5;
  margin-bottom: 22px;
}

.confirm-modal-actions {
  display: flex;
  gap: 12px;
  justify-content: center;
}

.modal-btn {
  padding: 9px 20px;
  border-radius: 8px;
  font-size: 13.5px;
  font-weight: 600;
  cursor: pointer;
  border: none;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.btn-secondary {
  background: #f1f5f9;
  border: 1px solid #cbd5e1;
  color: #0f172a;
}

.btn-secondary:hover:not(:disabled) {
  background: #e2e8f0;
}

.btn-danger {
  background: #dc2626;
  color: #ffffff;
}

.btn-danger:hover:not(:disabled) {
  background: #b91c1c;
}

.btn-danger:disabled,
.btn-secondary:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-spinner {
  width: 14px;
  height: 14px;
  border: 2px solid rgba(255, 255, 255, 0.35);
  border-top-color: #ffffff;
  border-radius: 50%;
  animation: btnSpin 0.7s linear infinite;
}

@keyframes btnSpin {
  to {
    transform: rotate(360deg);
  }
}

/* Skeleton Loader */
.skel-cell {
  height: 16px;
  border-radius: 6px;
  background: linear-gradient(90deg, #f1f5f9 25%, #e2e8f0 50%, #f1f5f9 75%);
  background-size: 200% 100%;
  animation: skeletonPulse 1.5s infinite;
}

.skel-w-70 { width: 70%; }
.skel-w-50 { width: 55%; }
.skel-w-30 { width: 45%; }
.skel-w-20 { width: 75px; }
.inline-right { display: inline-block; }

@keyframes skeletonPulse {
  0% { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}

/* ==================== Dark Theme Overrides ==================== */
[data-theme='dark'] .admin-tab-heading h2 {
  color: var(--text);
}

[data-theme='dark'] .refresh-btn {
  background: var(--surface);
  border-color: var(--border);
  color: var(--text);
}

[data-theme='dark'] .refresh-btn:hover:not(:disabled) {
  background: var(--surface-hover);
  border-color: var(--blue);
  color: var(--blue);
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

[data-theme='dark'] .req-type-row:hover td {
  background: var(--surface-hover);
}

[data-theme='dark'] .row-inactive td {
  background: rgba(14, 23, 38, 0.7);
}

[data-theme='dark'] .item-title {
  color: var(--text);
}

[data-theme='dark'] .category-pill {
  background: rgba(22, 163, 74, 0.15);
  border-color: rgba(22, 163, 74, 0.3);
  color: #86efac;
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

[data-theme='dark'] .btn-table-edit {
  background: var(--surface-hover);
  border-color: var(--border);
  color: var(--text);
}

[data-theme='dark'] .btn-table-edit:hover {
  background: var(--input-bg);
  border-color: var(--blue);
  color: var(--blue);
}

[data-theme='dark'] .btn-table-delete {
  background: var(--surface);
  border-color: rgba(239, 68, 68, 0.3);
  color: #f87171;
}

[data-theme='dark'] .btn-table-delete:hover {
  background: rgba(239, 68, 68, 0.15);
  border-color: #ef4444;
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

[data-theme='dark'] .empty-state-large,
[data-theme='dark'] .empty-state-filtered {
  background: var(--surface);
  border-color: var(--border);
}

[data-theme='dark'] .empty-state-large h4 {
  color: var(--text);
}

[data-theme='dark'] .empty-icon-shield {
  background: var(--surface-hover);
  border: 1px solid var(--border);
  color: var(--muted);
}

[data-theme='dark'] .reset-filter-btn {
  border-color: var(--border);
  color: var(--blue);
}

[data-theme='dark'] .reset-filter-btn:hover {
  background: var(--surface-hover);
}

[data-theme='dark'] .req-type-modal-box,
[data-theme='dark'] .confirm-modal-box {
  background: var(--surface-elevated);
  border: 1px solid var(--border-modal, var(--border));
  box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.5);
}

[data-theme='dark'] .modal-head {
  border-color: var(--border);
}

[data-theme='dark'] .modal-head h3,
[data-theme='dark'] .confirm-modal-box h3 {
  color: var(--text);
}

[data-theme='dark'] .modal-close-btn:hover {
  background: var(--surface-hover);
  color: var(--text);
}

[data-theme='dark'] .form-group label {
  color: var(--text);
}

[data-theme='dark'] .form-group input {
  background: var(--input-bg);
  border-color: var(--border);
  color: var(--text);
}

[data-theme='dark'] .modal-actions-bar {
  border-color: var(--border);
}

[data-theme='dark'] .btn-cancel,
[data-theme='dark'] .btn-secondary {
  background: var(--surface-hover);
  border-color: var(--border);
  color: var(--text);
}

[data-theme='dark'] .btn-cancel:hover:not(:disabled),
[data-theme='dark'] .btn-secondary:hover:not(:disabled) {
  background: var(--input-bg);
}

[data-theme='dark'] .icon-danger {
  background: rgba(220, 38, 38, 0.2);
  color: #f87171;
}

[data-theme='dark'] .skel-cell {
  background: linear-gradient(90deg, #1b2a45 25%, #233554 50%, #1b2a45 75%);
  background-size: 200% 100%;
}

@media (max-width: 768px) {
  .admin-search-box {
    width: 100%;
  }
  .form-row {
    grid-template-columns: 1fr;
  }
}
</style>
