<script setup>
import { ref, computed } from 'vue'

const props = defineProps({
  courses: {
    type: Array,
    default: () => [],
  },
})

const UNCATEGORIZED = 'none'
const activeCategory = ref('all')

function categoryKey(course) {
  return course.category ? String(course.category.id) : UNCATEGORIZED
}

// Available course categories
const categories = computed(() => {
  const map = new Map()
  for (const course of props.courses) {
    const key = categoryKey(course)
    if (!map.has(key)) {
      map.set(key, {
        key,
        name: course.category?.name || 'Other Programs',
        description: course.category?.description || '',
        count: 0,
      })
    }
    map.get(key).count++
  }
  return [...map.values()].sort((a, b) => {
    if (a.key === UNCATEGORIZED) return 1
    if (b.key === UNCATEGORIZED) return -1
    return a.name.localeCompare(b.name)
  })
})

const activeCategoryInfo = computed(() =>
  categories.value.find((c) => c.key === activeCategory.value),
)

const visibleCourses = computed(() => {
  const list =
    activeCategory.value === 'all'
      ? [...props.courses]
      : props.courses.filter((c) => categoryKey(c) === activeCategory.value)

  return list.sort((a, b) => {
    const catA = a.category?.name || '\uffff'
    const catB = b.category?.name || '\uffff'
    return catA.localeCompare(catB) || a.name.localeCompare(b.name)
  })
})

function categoryLabel(course) {
  return course.category?.description || course.category?.name || 'Other Programs'
}

function yearsLabel(years) {
  if (!years) return null
  return `${years} Year${years === 1 ? '' : 's'}`
}
</script>

<template>
  <div class="programs-layout">
    <aside class="category-sidebar">
      <p class="category-sidebar-title">CHOOSE A CATEGORY</p>
      <button
        type="button"
        class="category-item"
        :class="{ active: activeCategory === 'all' }"
        @click="activeCategory = 'all'"
      >
        <span class="category-item-text">
          <strong>All Programs</strong>
          <small>View all programs offered</small>
        </span>
        <span class="category-count">{{ courses.length }}</span>
      </button>
      <button
        v-for="cat in categories"
        :key="cat.key"
        type="button"
        class="category-item"
        :class="{ active: activeCategory === cat.key }"
        @click="activeCategory = cat.key"
      >
        <span class="category-item-text">
          <strong>{{ cat.name }}</strong>
          <small v-if="cat.description">{{ cat.description }}</small>
        </span>
        <span class="category-count">{{ cat.count }}</span>
      </button>
    </aside>

    <div class="programs-main">
      <h2 class="programs-heading">
        {{ activeCategory === 'all' ? 'ALL PROGRAMS' : activeCategoryInfo?.name?.toUpperCase() }}
      </h2>

      <div v-if="visibleCourses.length" class="program-grid">
        <article v-for="course in visibleCourses" :key="course.id" class="program-card">
          <p class="program-card-category">{{ categoryLabel(course) }}</p>
          <h3 class="program-card-name">{{ course.name }}</h3>
          <p v-if="yearsLabel(course.completion_year)" class="program-card-meta">
            <svg
              class="program-card-icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <rect x="3" y="4" width="18" height="18" rx="2" />
              <path d="M16 2v4M8 2v4M3 10h18" />
            </svg>
            {{ yearsLabel(course.completion_year) }}
          </p>
        </article>
      </div>
      <p v-else class="programs-empty">No programs listed yet.</p>
    </div>
  </div>
</template>

<style scoped>
.programs-layout {
  display: grid;
  grid-template-columns: 270px 1fr;
  min-height: 480px;
}

.category-sidebar {
  border-right: 1px solid var(--border);
  padding: 28px 16px 28px 20px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  align-self: start;
  position: sticky;
  top: 80px;
  max-height: calc(100vh - 100px);
  overflow-y: auto;
}

.category-sidebar-title {
  font-size: 13px;
  font-weight: 800;
  letter-spacing: 1.5px;
  color: var(--blue-dark);
  margin: 0 0 12px 8px;
}

.category-item {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  width: 100%;
  text-align: left;
  background: none;
  border: 1px solid transparent;
  border-radius: 10px;
  padding: 11px 12px;
  cursor: pointer;
  font-family: inherit;
  transition: background 0.2s ease, border-color 0.2s ease;
}

.category-item:hover {
  background: var(--pale);
}

.category-item.active {
  background: #e5f1ff;
  border-color: #cfe3fa;
}

.category-item-text strong {
  display: block;
  font-size: 14px;
  color: var(--blue-dark);
  margin-bottom: 2px;
}

.category-item-text small {
  display: block;
  font-size: 12px;
  line-height: 1.4;
  color: var(--muted);
}

.category-count {
  flex-shrink: 0;
  min-width: 26px;
  text-align: center;
  font-size: 11px;
  font-weight: 700;
  color: var(--blue);
  background: #fff;
  border: 1px solid #cfe3fa;
  border-radius: 20px;
  padding: 2px 7px;
}

.programs-main {
  padding: 28px 32px 36px;
  min-width: 0;
}

.programs-heading {
  font-family: inherit;
  font-size: 22px;
  font-weight: 800;
  letter-spacing: 0.5px;
  color: var(--blue-dark);
  margin-bottom: 22px;
}

.program-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 18px;
}

.program-card {
  display: flex;
  flex-direction: column;
  min-height: 150px;
  padding: 20px;
  background: #fff;
  border: 1px solid var(--border);
  border-radius: 12px;
}

.program-card-category {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.4px;
  text-transform: uppercase;
  color: var(--muted);
  margin-bottom: 8px;
}

.program-card-name {
  font-size: 16px;
  line-height: 1.4;
  color: var(--text);
  margin-bottom: 16px;
}

.program-card-meta {
  margin-top: auto;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--muted);
}

.program-card-icon {
  width: 15px;
  height: 15px;
}

.programs-empty {
  color: var(--muted);
  font-size: 14px;
}

@media (max-width: 1100px) {
  .program-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 900px) {
  .programs-layout {
    grid-template-columns: 1fr;
  }

  .category-sidebar {
    position: static;
    max-height: none;
    border-right: none;
    border-bottom: 1px solid var(--border);
    flex-direction: row;
    overflow-x: auto;
    padding: 16px;
  }

  .category-sidebar-title {
    display: none;
  }

  .category-item {
    flex: 0 0 auto;
    width: auto;
    align-items: center;
  }

  .category-item-text small {
    display: none;
  }

  .programs-main {
    padding: 22px 18px 28px;
  }
}

@media (max-width: 600px) {
  .program-grid {
    grid-template-columns: 1fr;
  }
}
</style>
