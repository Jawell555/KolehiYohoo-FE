<script setup>
defineProps({
  title: {
    type: String,
    required: true,
  },
  description: {
    type: String,
    default: '',
  },
  items: {
    type: Array,
    default: () => [],
  },
  barVariant: {
    type: String,
    default: 'blue', // 'blue' | 'purple'
  },
  formatNumber: {
    type: Function,
    default: (n) => String(n),
  },
  emptyMessage: {
    type: String,
    default: 'No information displayed yet.',
  },
  countLabel: {
    type: String,
    default: 'visits',
  },
})
</script>

<template>
  <div class="progress-card">
    <div class="card-header">
      <div>
        <h3>{{ title }}</h3>
        <p v-if="description">{{ description }}</p>
      </div>
    </div>

    <div v-if="items && items.length" class="items-list">
      <div
        v-for="item in items"
        :key="item.name || item.region"
        class="progress-item"
      >
        <div class="item-info">
          <span class="item-name">{{ item.name || item.region }}</span>
          <span class="item-percent">
            <strong>{{ item.percentage }}%</strong>
            <small v-if="item.count !== undefined">({{ formatNumber(item.count) }} {{ countLabel }})</small>
          </span>
        </div>
        <div class="progress-track" aria-hidden="true">
          <div
            class="progress-bar"
            :class="`variant-${barVariant}`"
            :style="{ width: `${item.percentage}%` }"
          ></div>
        </div>
      </div>
    </div>

    <div v-else class="empty-progress-state">
      <p>{{ emptyMessage }}</p>
    </div>
  </div>
</template>

<style scoped>
.progress-card {
  background: var(--white);
  border: 1px solid var(--border);
  border-radius: 16px;
  padding: 24px 26px;
  box-shadow: 0 4px 16px rgba(18, 52, 91, 0.04);
}

.card-header {
  align-items: flex-start;
  border-bottom: 1px solid #f1f5f9;
  display: flex;
  justify-content: space-between;
  margin-bottom: 20px;
  padding-bottom: 14px;
  gap: 16px;
}

.card-header h3 {
  color: var(--blue-dark);
  font-size: 17px;
  font-weight: 700;
  margin-bottom: 4px;
}

.card-header p {
  color: var(--muted);
  font-size: 13px;
  margin: 0;
}

.items-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.empty-progress-state {
  padding: 20px 12px;
  text-align: center;
  border: 1px dashed var(--border);
  border-radius: 10px;
  background: var(--pale);
}

.empty-progress-state p {
  margin: 0;
  font-size: 13px;
  color: var(--muted);
  line-height: 1.5;
}

.item-info {
  align-items: center;
  display: flex;
  justify-content: space-between;
  margin-bottom: 6px;
}

.item-name {
  color: var(--blue-dark);
  font-size: 13px;
  font-weight: 600;
}

.item-percent {
  color: var(--muted);
  font-size: 12px;
}

.item-percent strong {
  color: var(--blue-dark);
  font-size: 13px;
  margin-right: 4px;
}

.progress-track {
  background: #f1f5f9;
  border-radius: 999px;
  height: 8px;
  overflow: hidden;
  width: 100%;
}

.progress-bar {
  border-radius: 999px;
  height: 100%;
  transition: width 0.4s ease;
}

.variant-blue {
  background: linear-gradient(90deg, #3b82f6 0%, #2563eb 100%);
}

.variant-purple {
  background: linear-gradient(90deg, #8b5cf6 0%, #7c3aed 100%);
}

[data-theme='dark'] .progress-track {
  background: rgba(255, 255, 255, 0.08);
}
</style>

