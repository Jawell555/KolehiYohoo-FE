<script setup>
import { computed, ref } from 'vue'
import { useAdmin } from '../../composables/useAdmin'
import AppSelect from '../AppSelect.vue'

defineEmits(['edit-school'])

const { schools, isLoadingSchools } = useAdmin()

const schoolSearch = ref('')
const schoolTypeFilter = ref('')

const TYPE_FILTER_OPTIONS = [
  { value: '', label: 'Public & Private' },
  { value: 'public', label: 'Public' },
  { value: 'private', label: 'Private' },
]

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
            :src="school.cover_image_url.includes('cloudinary.com') ? school.cover_image_url.replace('/upload/', '/upload/f_auto,q_auto,w_600,h_240,c_fill/') : school.cover_image_url"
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

.filters-row {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.admin-search-box {
  display: flex;
  align-items: center;
  gap: 10px;
  background: #ffffff;
  border: 1px solid #cbd5e1;
  border-radius: 10px;
  padding: 8px 14px;
  width: 240px;
  transition: all 0.2s;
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
  width: 100%;
  color: var(--text);
}

.admin-type-filter {
  min-width: 170px;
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

.school-cover {
  position: relative;
  overflow: hidden;
  height: 90px;
  background: linear-gradient(135deg, var(--blue-dark) 0%, var(--blue) 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #ffffff;
  font-weight: 800;
  font-size: 24px;
  letter-spacing: 1px;
}

.school-cover-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.school-body {
  padding: 20px;
  display: flex;
  flex-direction: column;
  flex: 1;
}

.school-tag {
  align-self: flex-start;
  background: #eff6ff;
  color: var(--blue);
  font-size: 11px;
  font-weight: 700;
  padding: 3px 8px;
  border-radius: 6px;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  margin-bottom: 8px;
}

.school-body h3 {
  font-size: 17px;
  font-weight: 700;
  color: var(--text);
  margin: 0 0 6px 0;
  line-height: 1.3;
}

.school-address {
  font-size: 13px;
  color: var(--muted);
  margin-bottom: 8px;
  line-height: 1.4;
}

.school-meta {
  font-size: 12px;
  color: var(--blue-dark);
  font-weight: 600;
  margin-bottom: 12px;
}

.school-website {
  margin-bottom: 16px;
}

.school-website a {
  font-size: 12px;
  color: var(--blue);
  text-decoration: none;
  word-break: break-all;
}

.school-website a:hover {
  text-decoration: underline;
}

.card-actions {
  margin-top: auto;
}

.edit-school-btn {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  background: #ffffff;
  border: 1px solid #cbd5e1;
  color: var(--text);
  font-size: 13px;
  font-weight: 600;
  padding: 9px 14px;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s;
}

.edit-school-btn:hover {
  background: var(--pale);
  border-color: var(--blue);
  color: var(--blue);
}

.empty-state-large {
  padding: 60px 20px;
  text-align: center;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 16px;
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
</style>
