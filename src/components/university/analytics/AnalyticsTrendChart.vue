<script setup>
import { computed } from 'vue'

const props = defineProps({
  weeklyTrend: {
    type: Array,
    default: () => [],
  },
  timeframeLabel: {
    type: String,
    default: 'Selected Period',
  },
  maxTrendViews: {
    type: Number,
    default: 100,
  },
})

// Calculate the maximum view value in the current dataset
const maxDataValue = computed(() => {
  const points = props.weeklyTrend || []
  if (points.length === 0) return 0
  return points.reduce((m, p) => Math.max(m, p.views || 0), 0)
})

// Compute a clean, human-friendly ceiling for the Y-axis
const chartCeiling = computed(() => {
  const max = maxDataValue.value
  if (max <= 0) return 10
  if (max <= 5) return 5
  if (max <= 10) return 10
  if (max <= 20) return 20
  if (max <= 50) return Math.ceil(max / 10) * 10
  if (max <= 100) return Math.ceil(max / 20) * 20
  return Math.ceil(max / 50) * 50
})

// Compute 5 horizontal grid ticks (100%, 75%, 50%, 25%, 0%)
const gridTicks = computed(() => {
  const max = chartCeiling.value
  const steps = 4
  const ticks = []
  for (let i = steps; i >= 0; i--) {
    ticks.push({
      value: Math.round((max / steps) * i),
      percent: (i / steps) * 100,
    })
  }
  return ticks
})

// Dynamic factual peak engagement calculation
const peakInsight = computed(() => {
  const points = props.weeklyTrend || []
  if (points.length === 0) return 'No student traffic recorded yet for this period.'

  const total = points.reduce((sum, p) => sum + (p.views || 0), 0)
  if (total === 0) {
    return 'No campus profile views recorded during this selected period.'
  }

  const peak = points.reduce((max, p) => ((p.views || 0) > (max.views || 0) ? p : max), points[0])
  const share = Math.round(((peak.views || 0) / total) * 100)

  return `Highest student traffic occurred on ${peak.label} with ${peak.views} profile views (${share}% of period traffic).`
})
</script>

<template>
  <div class="chart-card">
    <div class="card-header">
      <div>
        <h3>Student Interest &amp; Activity Over Time</h3>
        <p>Profile views recorded across {{ timeframeLabel.toLowerCase() }}</p>
      </div>
      <div class="chart-legend">
        <span class="legend-item"><span class="legend-color views-bar-color"></span> Student Views</span>
      </div>
    </div>

    <!-- Main Chart Plot Area with Responsive Grid Lines and Numbers -->
    <div class="chart-plot-area">
      <!-- Background Horizontal Grid Lines & Y-Axis Value Labels -->
      <div class="chart-grid-layer" aria-hidden="true">
        <div
          v-for="tick in gridTicks"
          :key="tick.percent"
          class="chart-grid-row"
          :style="{ bottom: `calc(${tick.percent}% * 0.82 + 26px)` }"
        >
          <span class="grid-value-label">{{ tick.value }}</span>
          <div class="grid-horizontal-line"></div>
        </div>
      </div>

      <!-- Foreground Interactive Bars with Exact Numbers on Top -->
      <div class="trend-bars-container">
        <div
          v-for="(point, idx) in weeklyTrend"
          :key="idx"
          class="trend-bar-column"
        >
          <div class="bar-pair">
            <span
              class="bar-top-value"
              :class="{ 'is-zero': point.views === 0 }"
              :title="`${point.views} views`"
            >
              {{ point.views }}
            </span>
            <div
              class="bar-fill views-fill"
              :style="{ height: point.views > 0 ? `${Math.max(6, Math.round(((point.views || 0) / chartCeiling) * 100))}%` : '2px' }"
              :title="`${point.views} profile views on ${point.label}`"
            >
            </div>
          </div>
          <span class="trend-label" :title="point.label">{{ point.label }}</span>
        </div>
      </div>
    </div>

    <div class="chart-footer-insight">
      <p>
        <strong>Peak Engagement:</strong> {{ peakInsight }}
      </p>
    </div>
  </div>
</template>

<style scoped>
.chart-card {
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

.chart-legend {
  display: flex;
  gap: 14px;
  align-items: center;
}

.legend-item {
  align-items: center;
  color: var(--muted);
  display: flex;
  font-size: 12px;
  font-weight: 600;
  gap: 6px;
}

.legend-color {
  border-radius: 3px;
  height: 10px;
  width: 10px;
}

.views-bar-color {
  background: var(--blue);
}

/* Plot Area with Y-Axis and Responsive Grid Lines */
.chart-plot-area {
  position: relative;
  height: 230px;
  margin-bottom: 18px;
}

.chart-grid-layer {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  pointer-events: none;
}

.chart-grid-row {
  position: absolute;
  left: 0;
  right: 0;
  display: flex;
  align-items: center;
  transform: translateY(50%);
}

.grid-value-label {
  width: 32px;
  text-align: right;
  font-size: 11px;
  font-weight: 600;
  color: #94a3b8;
  padding-right: 8px;
  user-select: none;
}

.grid-horizontal-line {
  flex: 1;
  border-top: 1px dashed #e2e8f0;
}

.trend-bars-container {
  position: relative;
  display: flex;
  align-items: flex-end;
  justify-content: space-around;
  gap: 10px;
  height: 100%;
  padding-left: 38px; /* space for Y-axis numbers */
  z-index: 1;
}

.trend-bar-column {
  align-items: center;
  display: flex;
  flex: 1;
  flex-direction: column;
  height: 100%;
  justify-content: flex-end;
  min-width: 32px;
}

.bar-pair {
  align-items: center;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  height: calc(100% - 28px); /* reserved height for the X-axis label */
  width: 100%;
  position: relative;
}

.bar-top-value {
  font-size: 11px;
  font-weight: 700;
  color: #1d4ed8;
  margin-bottom: 4px;
  user-select: none;
  transition: transform 0.2s ease, color 0.2s ease;
  line-height: 1;
}

.bar-top-value.is-zero {
  color: #94a3b8;
  font-weight: 500;
}

.bar-fill {
  border-radius: 4px 4px 0 0;
  position: relative;
  transition: height 0.3s cubic-bezier(0.4, 0, 0.2, 1), transform 0.2s ease, filter 0.2s ease;
  width: 20px;
  max-width: 28px;
  cursor: pointer;
}

.views-fill {
  background: linear-gradient(180deg, #3b82f6 0%, #1d4ed8 100%);
}

.bar-fill:hover {
  filter: brightness(1.15);
  transform: scaleY(1.03);
}

.bar-pair:hover .bar-top-value {
  transform: translateY(-2px);
  color: #1e40af;
}

.trend-label {
  color: var(--muted);
  font-size: 11px;
  font-weight: 600;
  text-align: center;
  white-space: nowrap;
  margin-top: 8px;
  line-height: 1;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
}

.chart-footer-insight {
  align-items: flex-start;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  display: flex;
  gap: 10px;
  padding: 12px 14px;
}

.chart-footer-insight p {
  color: var(--muted);
  font-size: 12px;
  line-height: 1.5;
  margin: 0;
}

.chart-footer-insight strong {
  color: var(--blue-dark);
}
</style>
