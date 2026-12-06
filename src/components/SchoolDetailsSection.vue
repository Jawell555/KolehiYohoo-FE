<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useSchools } from '../composables/useSchools'
import { useNavigation } from '../composables/useNavigation'
import SchoolDetailsSkeleton from './school-details/SchoolDetailsSkeleton.vue'
import SchoolOverviewTab from './school-details/SchoolOverviewTab.vue'
import SchoolProgramsTab from './school-details/SchoolProgramsTab.vue'
import SchoolRoutesPanel from './SchoolRoutesPanel.vue'
import SchoolReviewsPanel from './SchoolReviewsPanel.vue'

const route = useRoute()
const { selectedSchool, isLoadingDetails, loadSchoolById } = useSchools()
const { showSection } = useNavigation()

// Watch route parameter ID to ensure direct entry, Back/Forward, and reloads work
watch(
  () => route?.params?.id,
  (id) => {
    if (id && String(selectedSchool.value?.id) !== String(id)) {
      loadSchoolById(id)
    }
  },
  { immediate: true },
)

const tabs = [
  { key: 'overview', label: 'Overview' },
  { key: 'programs', label: 'Available Programs' },
  { key: 'routes', label: 'Possible Routes' },
  { key: 'reviews', label: 'Reviews' },
]
const activeTab = ref('overview')

watch(
  () => selectedSchool.value?.id,
  (newId, oldId) => {
    if (newId !== oldId) {
      activeTab.value = 'overview'
    }
  },
)

const courses = computed(() => selectedSchool.value?.courses || [])

const categoriesCount = computed(() => {
  const set = new Set()
  for (const course of courses.value) {
    set.add(course.category ? String(course.category.id) : 'none')
  }
  return set.size
})

function selectTab(key) {
  activeTab.value = key
}
</script>

<template>
  <section id="schoolDetailsSection" class="section">
    <button type="button" class="header-back-btn" @click="showSection('schoolsSection')">
      ← Back
    </button>

    <!-- Loading skeleton -->
    <SchoolDetailsSkeleton v-if="isLoadingDetails" />

    <div v-else-if="selectedSchool" class="school-profile">
      <div class="profile-header">
        <p class="eyebrow">SCHOOL OVERVIEW</p>
        <h1>{{ selectedSchool.name }}</h1>
        <p>{{ selectedSchool.address || selectedSchool.institution_type }}</p>
      </div>

      <nav class="school-tabs" role="tablist">
        <button
          v-for="tab in tabs"
          :key="tab.key"
          type="button"
          role="tab"
          class="school-tab"
          :class="{ active: activeTab === tab.key }"
          :aria-selected="activeTab === tab.key"
          @click="selectTab(tab.key)"
        >
          {{ tab.label }}
        </button>
      </nav>

      <!-- Overview tab -->
      <SchoolOverviewTab
        v-show="activeTab === 'overview'"
        :school="selectedSchool"
        :courses-count="courses.length"
        :categories-count="categoriesCount"
        @view-programs="selectTab('programs')"
        @view-routes="selectTab('routes')"
      />

      <!-- Programs tab -->
      <SchoolProgramsTab
        v-show="activeTab === 'programs'"
        :courses="courses"
        :school-id="selectedSchool?.id"
      />

      <!-- Routes tab -->
      <div v-if="activeTab === 'routes'" class="profile-body">
        <SchoolRoutesPanel :is-active="activeTab === 'routes'" />
      </div>

      <!-- Reviews tab -->
      <div v-if="activeTab === 'reviews'" class="profile-body">
        <SchoolReviewsPanel />
      </div>
    </div>

    <div v-else class="empty-state">
      <h3>No school selected</h3>
      <p>Search for a school and click “View School” to see its profile.</p>
    </div>
  </section>
</template>

<style scoped>
/* Full-width layout */
#schoolDetailsSection.section {
  position: relative;
  padding: 0;
}

.school-profile {
  overflow: clip;
  border-radius: 0;
  border-left: none;
  border-right: none;
  border-top: none;
  min-height: calc(100vh - 75px);
}

.profile-header {
  padding: 45px 60px;
  padding-right: 160px;
}

#schoolDetailsSection > .empty-state {
  margin: 100px 60px 60px;
}

.header-back-btn {
  position: absolute;
  top: 24px;
  right: 40px;
  z-index: 2;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: rgba(11, 27, 51, 0.55);
  border: 1px solid rgba(147, 197, 253, 0.35);
  border-radius: 8px;
  padding: 7px 14px;
  color: #dbeafe;
  text-decoration: none;
  font-family: inherit;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition:
    background-color 0.16s ease,
    border-color 0.16s ease,
    color 0.16s ease,
    transform 0.16s ease;
}

.header-back-btn:hover {
  background: #12345b;
  border-color: #93c5fd;
  color: #ffffff;
}

.header-back-btn:active {
  transform: scale(0.97);
}

.school-tabs {
  display: flex;
  justify-content: center;
  gap: 36px;
  border-bottom: 1px solid var(--border);
  background: var(--white);
  padding: 0 40px;
}

.school-tab {
  background: none;
  border: none;
  padding: 16px 4px 14px;
  font-family: inherit;
  font-size: 14px;
  font-weight: 700;
  color: var(--muted);
  cursor: pointer;
  position: relative;
  transition: color 0.2s ease;
}

.school-tab:hover {
  color: var(--blue-dark);
}

.school-tab.active {
  color: var(--blue);
}

.school-tab.active::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: -1px;
  height: 3px;
  border-radius: 3px 3px 0 0;
  background: var(--blue);
}

.profile-body {
  padding: 35px;
}

@media (max-width: 900px) {
  .school-tabs {
    gap: 20px;
    overflow-x: auto;
    justify-content: flex-start;
    padding: 0 16px;
    -webkit-overflow-scrolling: touch;
    scrollbar-width: none;
  }

  .school-tabs::-webkit-scrollbar {
    display: none;
  }

  .school-tab {
    white-space: nowrap;
    font-size: 13.5px;
  }
}

@media (max-width: 600px) {
  .profile-header {
    padding: 70px 22px 32px;
  }

  .header-back-btn {
    top: 18px;
    right: 18px;
  }

  #schoolDetailsSection > .empty-state {
    margin: 80px 20px 40px;
  }
}
</style>
