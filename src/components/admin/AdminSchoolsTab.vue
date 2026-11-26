<script setup>
import { computed, onMounted, ref } from 'vue'
import { useAdmin } from '../../composables/useAdmin'
import { useToast } from '../../composables/useToast'
import AppSelect from '../AppSelect.vue'

defineEmits(['edit-school', 'add-university', 'remove-university'])

const {
  schools,
  isLoadingSchools,
  hasFetchedSchools,
  fetchSchools,
  syncUniversityReviews: useAdminSyncReviews,
  syncAllReviews: useAdminSyncAllReviews,
} = useAdmin()
const { showToast } = useToast()

const syncingSchoolId = ref(null)
const isSyncingAllReviews = ref(false)
const isRefreshing = ref(false)

onMounted(() => {
  if (!hasFetchedSchools.value || !schools.value || schools.value.length === 0) {
    fetchSchools()
  }
})

async function handleRefresh() {
  if (isRefreshing.value || isLoadingSchools.value) return
  isRefreshing.value = true
  try {
    await fetchSchools(true)
  } finally {
    isRefreshing.value = false
  }
}

async function handleSyncSchoolReviews(school) {
  const id = school.id || school.university_id
  if (!id || syncingSchoolId.value) return
  syncingSchoolId.value = id
  const result = await useAdminSyncReviews(id)
  syncingSchoolId.value = null
  showToast(result.message, result.success ? 'Success' : 'Error')
}

async function handleSyncAllReviews() {
  if (isSyncingAllReviews.value) return
  isSyncingAllReviews.value = true
  const result = await useAdminSyncAllReviews()
  isSyncingAllReviews.value = false
  showToast(result.message, result.success ? 'Success' : 'Error')
}

const schoolSearch = ref('')
const schoolTypeFilter = ref('')

const TYPE_FILTER_OPTIONS = [
  { value: '', label: 'Public & Private' },
  { value: 'public', label: 'Public' },
  { value: 'private', label: 'Private' },
]

function getOptimizedCoverUrl(url) {
  if (!url) return null
  if (url.includes('cloudinary.com') && url.includes('/upload/')) {
    if (url.includes('c_crop,g_custom')) {
      return url.replace('/upload/c_crop,g_custom/', '/upload/c_crop,g_custom/f_auto,q_auto,w_600,c_scale/')
    }
    return url.replace('/upload/', '/upload/f_auto,q_auto,w_600,h_240,c_fill/')
  }
  return url
}

const filteredSchools = computed(() => {
  const query = schoolSearch.value.trim().toLowerCase()
  const filterType = schoolTypeFilter.value.toLowerCase()

  return schools.value.filter((school) => {
    const matchesSearch =
      !query ||
      (school.name && school.name.toLowerCase().includes(query)) ||
      (school.abbreviation && school.abbreviation.toLowerCase().includes(query)) ||
      (school.address && school.address.toLowerCase().includes(query))

    const matchesType =
      !filterType ||
      (school.institution_type && school.institution_type.toLowerCase().includes(filterType))

    return matchesSearch && matchesType
  })
})
</script>

<template>
  <section class="tab-content schools-content">
    <div class="admin-tab-topbar">
      <div class="admin-tab-heading">
        <h2>Universities</h2>
        <p>View and edit the information of every university listed in the system.</p>
      </div>

      <div class="filters-row">
        <button
          type="button"
          class="add-university-btn"
          @click="$emit('add-university')"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true">
            <path d="M12 5v14M5 12h14" />
          </svg>
          <span>Add University</span>
        </button>

        <button
          type="button"
          class="refresh-btn"
          :disabled="isRefreshing || isLoadingSchools"
          title="Refresh universities list"
          @click="handleRefresh"
        >
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            :class="{ 'spin-icon': isRefreshing || isLoadingSchools }"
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
            v-model="schoolSearch"
            type="text"
            placeholder="Search schools..."
            maxlength="100"
          />
        </div>

        <div class="admin-type-filter">
          <AppSelect v-model="schoolTypeFilter" :options="TYPE_FILTER_OPTIONS" />
        </div>

        <button
          type="button"
          class="sync-all-btn"
          :disabled="isSyncingAllReviews"
          @click="handleSyncAllReviews"
        >
          <span v-if="isSyncingAllReviews" class="btn-spinner"></span>
          <svg v-else width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M21.5 2v6h-6M2.5 22v-6h6M2 11.5a10 10 0 0 1 18.8-4.3M22 12.5a10 10 0 0 1-18.8 4.2" />
          </svg>
          <span>{{ isSyncingAllReviews ? 'Syncing...' : 'Sync All Reviews' }}</span>
        </button>
      </div>
    </div>

    <!-- Loading skeleton -->
    <div v-if="isLoadingSchools" class="schools-grid" aria-hidden="true">
      <div v-for="i in 6" :key="i" class="school-card skeleton-card-wrapper admin-skeleton-card">
        <div class="skeleton skeleton-cover"></div>
        <div class="school-body">
          <div class="skeleton skeleton-badge" style="width: 70px;"></div>
          <div class="skeleton skeleton-title" style="width: 80%;"></div>
          <div class="skeleton skeleton-text" style="width: 95%;"></div>
          <div class="skeleton skeleton-text" style="width: 45%; margin-bottom: 16px;"></div>
          <div class="card-actions" style="margin-top: auto;">
            <div class="skeleton skeleton-btn" style="width: 100%;"></div>
          </div>
        </div>
      </div>
    </div>

    <!-- Schools grid -->
    <div v-else-if="filteredSchools.length > 0" class="schools-grid">
      <div
        v-for="school in filteredSchools"
        :key="school.id"
        class="school-card admin-school-card"
      >
        <div class="school-cover">
          <img
            v-if="school.cover_image_url"
            :src="getOptimizedCoverUrl(school.cover_image_url)"
            :alt="school.name + ' cover'"
            class="school-cover-img"
            loading="lazy"
            decoding="async"
          />
          <span v-else>{{ school.abbreviation }}</span>
        </div>
        <div class="school-body">
          <div class="admin-school-badges">
            <span class="school-tag">{{ school.institution_type || 'University' }}</span>
            <span
              class="creator-badge"
              :class="school.institution_id ? 'badge-institution' : 'badge-admin'"
              :title="school.institution_id && school.institution_name ? `Institution: ${school.institution_name}` : (school.institution_id ? 'Created by institution account' : 'Created by platform administrator')"
            >
              <svg
                v-if="school.institution_id"
                class="creator-icon"
                viewBox="0 0 20 20"
                fill="currentColor"
                aria-hidden="true"
              >
                <path
                  fill-rule="evenodd"
                  d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                  clip-rule="evenodd"
                />
              </svg>
              <svg
                v-else
                class="creator-icon"
                viewBox="0 0 20 20"
                fill="currentColor"
                aria-hidden="true"
              >
                <path
                  fill-rule="evenodd"
                  d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-6-3a2 2 0 11-4 0 2 2 0 014 0zm-2 4a5 5 0 00-4.546 2.916A5.986 5.986 0 0010 16a5.986 5.986 0 004.546-2.084A5 5 0 0010 11z"
                  clip-rule="evenodd"
                />
              </svg>
              <span>{{ school.institution_id ? 'Institution Created' : 'Admin Created' }}</span>
            </span>
          </div>
          <h3>{{ school.name }}</h3>
          <p class="school-address">{{ school.address || 'Address not yet specified' }}</p>
          <p class="school-meta">
            {{ school.courses_count ?? school.courses?.length ?? 0 }} programs offered
          </p>
          <div v-if="school.website" class="school-website">
            <a :href="school.website" target="_blank" rel="noopener noreferrer">
              {{ school.website }}
            </a>
          </div>
          <div class="card-actions">
            <button
              type="button"
              class="edit-school-btn"
              @click="$emit('edit-school', school)"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M12 20h9" />
                <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
              </svg>
              <span>Edit</span>
            </button>
            <button
              type="button"
              class="edit-school-btn sync-single-btn"
              :disabled="syncingSchoolId === (school.id || school.university_id)"
              @click="handleSyncSchoolReviews(school)"
            >
              <span v-if="syncingSchoolId === (school.id || school.university_id)" class="btn-spinner"></span>
              <svg v-else width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M21.5 2v6h-6M2.5 22v-6h6M2 11.5a10 10 0 0 1 18.8-4.3M22 12.5a10 10 0 0 1-18.8 4.2" />
              </svg>
              <span>{{ syncingSchoolId === (school.id || school.university_id) ? 'Syncing...' : 'Sync Reviews' }}</span>
            </button>
            <button
              type="button"
              class="remove-school-btn"
              @click="$emit('remove-university', school)"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v5M14 11v5" />
              </svg>
              <span>Remove</span>
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Empty search results -->
    <div v-else class="empty-state-large">
      <h4>No universities found</h4>
      <p>No universities match your search criteria.</p>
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

.sync-all-btn {
  background: #15803d;
  color: #ffffff;
  border: none;
  font-size: 13px;
  font-weight: 700;
  padding: 0 16px;
  height: 38px;
  border-radius: 8px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
  transition: background 0.15s ease;
}

.sync-all-btn:hover:not(:disabled) {
  background: #166534;
}

.sync-single-btn {
  background: #f0fdf4;
  color: #15803d;
  border-color: #bbf7d0;
}

.sync-single-btn:hover:not(:disabled) {
  background: #dcfce7;
  border-color: #86efac;
}

.sync-all-btn:disabled,
.sync-single-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-spinner {
  width: 14px;
  height: 14px;
  border: 2px solid rgba(255, 255, 255, 0.4);
  border-top-color: #ffffff;
  border-radius: 50%;
  animation: spin 0.6s linear infinite;
  display: inline-block;
}

.sync-single-btn .btn-spinner {
  border-color: rgba(21, 128, 61, 0.3);
  border-top-color: #15803d;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

/* Schools Grid */
.schools-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 20px;
}

.admin-school-card {
  background: var(--white);
  border: 1px solid var(--border);
  border-radius: 12px;
  overflow: hidden;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
  display: flex;
  flex-direction: column;
}

.school-cover {
  height: 90px;
  background: linear-gradient(135deg, #2563a6, #79b5e8);
  position: relative;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #ffffff;
  font-family: 'Playfair Display', serif;
  font-weight: 700;
  font-size: 26px;
  letter-spacing: 1px;
}

.school-cover-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.school-body {
  padding: 16px;
  display: flex;
  flex-direction: column;
  flex: 1;
}

.admin-school-badges {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  margin-bottom: 8px;
}

.admin-school-badges .school-tag {
  margin-bottom: 0;
}

.creator-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  font-weight: 700;
  padding: 3px 8px;
  border-radius: 4px;
  letter-spacing: 0.2px;
  cursor: help;
  user-select: none;
  white-space: nowrap;
}

.creator-icon {
  width: 12px;
  height: 12px;
  flex-shrink: 0;
}

.badge-institution {
  background: #eef6ff;
  color: #1d4ed8;
  border: 1px solid #bfdbfe;
}

.badge-admin {
  background: #f1f5f9;
  color: #475569;
  border: 1px solid #cbd5e1;
}

.school-tag {
  align-self: flex-start;
  font-size: 11px;
  font-weight: 700;
  padding: 3px 8px;
  border-radius: 4px;
  background: #eff6ff;
  color: var(--blue);
  margin-bottom: 8px;
}

.admin-school-card h3 {
  font-size: 15px;
  font-weight: 700;
  color: var(--text);
  margin-bottom: 6px;
  line-height: 1.3;
}

.school-address {
  font-size: 12px;
  color: var(--muted);
  margin-bottom: 6px;
  line-height: 1.4;
}

.school-meta {
  font-size: 12px;
  font-weight: 600;
  color: var(--text);
  margin-bottom: 8px;
}

.school-website {
  margin-bottom: 12px;
  font-size: 12px;
}

.school-website a {
  color: var(--blue);
  text-decoration: none;
  word-break: break-all;
}

.school-website a:hover {
  text-decoration: underline;
}

.card-actions {
  margin-top: auto;
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.edit-school-btn {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 8px 12px;
  background: var(--input-bg);
  border: 1px solid var(--border);
  border-radius: 8px;
  font-size: 12px;
  font-weight: 600;
  color: var(--text);
  cursor: pointer;
  transition: all 0.15s ease;
  white-space: nowrap;
}

.edit-school-btn:hover {
  background: var(--surface-hover);
  border-color: var(--blue);
}

.remove-school-btn {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 36px;
  padding: 8px 10px;
  border: 1px solid #fecaca;
  border-radius: 7px;
  background: #fff;
  color: #b91c1c;
  font-size: 12.5px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s ease;
  white-space: nowrap;
}

.remove-school-btn:hover {
  background: #fef2f2;
  border-color: #ef4444;
}

.empty-state-large {
  text-align: center;
  padding: 60px 20px;
  background: var(--white);
  border: 1px dashed var(--border);
  border-radius: 12px;
}

.empty-state-large h4 {
  font-size: 16px;
  font-weight: 700;
  color: var(--text);
  margin-bottom: 6px;
}

.empty-state-large p {
  font-size: 13px;
  color: var(--muted);
}

/* Skeletons */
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
  border-radius: 0;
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

.add-university-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 38px;
  padding: 0 14px;
  border: none;
  border-radius: 8px;
  background: var(--blue);
  color: #fff;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  transition: background 0.15s ease;
}

.add-university-btn:hover {
  background: var(--blue-dark);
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

@keyframes skeletonPulse {
  0% {
    background-position: 200% 0;
  }
  100% {
    background-position: -200% 0;
  }
}

@media (max-width: 640px) {
  .filters-row {
    width: 100%;
    flex-wrap: wrap;
  }
  .admin-search-box,
  .admin-type-filter,
  .add-university-btn,
  .sync-all-btn {
    width: 100%;
  }
  .card-actions {
    flex-direction: column;
  }
  .edit-school-btn,
  .remove-school-btn {
    width: 100%;
  }
}

[data-theme='dark'] .sync-single-btn {
  background: rgba(34, 197, 94, 0.12);
  color: #4ade80;
  border-color: rgba(34, 197, 94, 0.28);
}

[data-theme='dark'] .sync-single-btn:hover:not(:disabled) {
  background: rgba(34, 197, 94, 0.22);
  border-color: #4ade80;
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
  color: var(--text);
}

[data-theme='dark'] .sync-all-btn {
  background: var(--surface);
  border-color: var(--border);
  color: var(--text);
}

[data-theme='dark'] .sync-all-btn:hover:not(:disabled) {
  background: var(--surface-hover);
  border-color: var(--blue);
  color: var(--blue);
}

[data-theme='dark'] .edit-school-btn {
  background: var(--surface-hover);
  border-color: var(--border);
  color: var(--text);
}

[data-theme='dark'] .edit-school-btn:hover {
  background: var(--input-bg);
  border-color: var(--blue);
  color: var(--blue);
}

[data-theme='dark'] .remove-school-btn {
  background: var(--surface);
  border-color: rgba(248, 113, 113, 0.45);
  color: #fca5a5;
}

[data-theme='dark'] .remove-school-btn:hover {
  background: rgba(239, 68, 68, 0.12);
  border-color: #ef4444;
}

[data-theme='dark'] .badge-institution {
  background: rgba(37, 99, 166, 0.15);
  color: #60a5fa;
  border-color: rgba(96, 165, 250, 0.3);
}

[data-theme='dark'] .badge-admin {
  background: var(--surface-hover);
  color: var(--muted);
  border-color: var(--border);
}

[data-theme='dark'] .empty-state-large {
  background: var(--surface);
  border-color: var(--border);
}

[data-theme='dark'] .school-tag {
  background: rgba(37, 99, 166, 0.2);
  color: var(--blue-light);
}

[data-theme='dark'] .skeleton {
  background: linear-gradient(90deg, #1b2a45 25%, #233554 50%, #1b2a45 75%);
}
</style>
