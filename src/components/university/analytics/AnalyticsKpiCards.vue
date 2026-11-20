<script setup>
import { computed } from 'vue'

const props = defineProps({
  metrics: {
    type: Object,
    required: true,
  },
  formatNumber: {
    type: Function,
    required: true,
  },
})

const kpiItems = computed(() => [
  {
    label: 'Total Student Views',
    value: props.metrics.total_views,
    caption: 'Profile clicks and impressions',
    icon: '👁️',
    iconClass: 'views-icon',
  },
  {
    label: 'Unique Student Visitors',
    value: props.metrics.unique_visitors,
    caption: 'Individual student sessions',
    icon: '👥',
    iconClass: 'visitors-icon',
  },
  {
    label: 'Saved to Bookmarks',
    value: props.metrics.saved_by_students,
    caption: 'Shortlisted by applicants',
    icon: '⭐',
    iconClass: 'bookmarks-icon',
  },
])
</script>

<template>
  <div class="kpi-grid">
    <article
      v-for="item in kpiItems"
      :key="item.label"
      class="kpi-card"
    >
      <div class="kpi-card-content">
        <div class="kpi-card-info">
          <span class="kpi-label">{{ item.label }}</span>
          <strong class="kpi-value">{{ formatNumber(item.value) }}</strong>
          <span class="kpi-caption">{{ item.caption }}</span>
        </div>
        <span class="kpi-icon-pill" :class="item.iconClass" aria-hidden="true">{{ item.icon }}</span>
      </div>
    </article>
  </div>
</template>

<style scoped>
.kpi-grid {
  display: grid;
  gap: 18px;
  grid-template-columns: repeat(3, 1fr);
}

.kpi-card {
  background: var(--white);
  border: 1px solid var(--border);
  border-radius: 14px;
  padding: 22px 24px;
  box-shadow: 0 4px 14px rgba(18, 52, 91, 0.04);
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}

.kpi-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 8px 22px rgba(18, 52, 91, 0.08);
}

.kpi-card-content {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
}

.kpi-card-info {
  display: flex;
  flex-direction: column;
}

.kpi-icon-pill {
  align-items: center;
  background: #eff6ff;
  border-radius: 12px;
  display: flex;
  font-size: 20px;
  height: 44px;
  justify-content: center;
  width: 44px;
  flex-shrink: 0;
}

.visitors-icon {
  background: #f0fdf4;
}

.bookmarks-icon {
  background: #fefce8;
}

.kpi-label {
  color: var(--muted);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.5px;
  margin-bottom: 6px;
  text-transform: uppercase;
}

.kpi-value {
  color: var(--blue-dark);
  font-family: 'Playfair Display', serif;
  font-size: 32px;
  line-height: 1.1;
  margin-bottom: 6px;
}

.kpi-caption {
  color: var(--muted);
  font-size: 12px;
}

@media (max-width: 900px) {
  .kpi-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 600px) {
  .kpi-grid {
    grid-template-columns: 1fr;
  }
}

[data-theme='dark'] .kpi-icon-pill {
  background: rgba(76, 158, 235, 0.15);
}

[data-theme='dark'] .visitors-icon {
  background: rgba(34, 197, 94, 0.15);
}

[data-theme='dark'] .bookmarks-icon {
  background: rgba(245, 158, 11, 0.15);
}
</style>

