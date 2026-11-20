<script setup>
import { computed, ref } from 'vue'
import { useAdmin } from '../../composables/useAdmin'
import { useToast } from '../../composables/useToast'
import AppSelect from '../AppSelect.vue'

defineEmits(['edit-school'])

const {
  schools,
  isLoadingSchools,
  syncUniversityReviews: useAdminSyncReviews,
  syncAllReviews: useAdminSyncAllReviews,
} = useAdmin()
const { showToast } = useToast()

const syncingSchoolId = ref(null)
const isSyncingAllReviews = ref(false)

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
          <span class="school-tag">{{ school.institution_type || 'University' }}</span>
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
              <span>Edit School Information</span>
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
  .sync-all-btn {
    width: 100%;
  }
  .card-actions {
    flex-direction: column;
  }
  .edit-school-btn {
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
</style>
