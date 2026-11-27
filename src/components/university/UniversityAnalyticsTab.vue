<script setup>
import { computed } from 'vue'
import { useUniversityAnalytics } from '../../composables/useUniversityAnalytics'
import AnalyticsKpiCards from './analytics/AnalyticsKpiCards.vue'
import AnalyticsTrendChart from './analytics/AnalyticsTrendChart.vue'
import AnalyticsProgressCard from './analytics/AnalyticsProgressCard.vue'
import AnalyticsProgramsCard from './analytics/AnalyticsProgramsCard.vue'
import AnalyticsSkeleton from './analytics/AnalyticsSkeleton.vue'

const props = defineProps({
  university: {
    type: Object,
    default: null,
  },
  programs: {
    type: Array,
    default: () => [],
  },
})

const {
  selectedTimeframe,
  timeframeOptions,
  selectedTimeframeLabel,
  isLoading,
  errorMessage,
  fetchAnalytics,
  analyticsData,
  maxTrendViews,
  formatNumber,
} = useUniversityAnalytics(
  computed(() => props.university?.id),
)
</script>

<template>
  <div class="university-analytics-tab">
    <!-- Analytics Header & Timeframe Filter -->
    <div class="analytics-header">
      <div class="analytics-header-text">
        <h2>Student Engagement &amp; Discovery Analytics</h2>
        <p>
          Real-time prospective student views, course popularity, and campus discovery trends
        </p>
      </div>
      <br>
      <div class="timeframe-selector" role="group" aria-label="Select analytics timeframe">
        <button
          v-for="opt in timeframeOptions"
          :key="opt.key"
          type="button"
          class="timeframe-btn"
          :class="{ active: selectedTimeframe === opt.key }"
          :aria-pressed="selectedTimeframe === opt.key"
          @click="selectedTimeframe = opt.key"
        >
          {{ opt.label }}
        </button>
      </div>
    </div>

    <!-- Loading Skeleton (Pulse/Shimmer Shapes) -->
    <AnalyticsSkeleton v-if="isLoading" />

    <template v-else-if="analyticsData">
      <!-- 3 Core KPI Summary Cards -->
      <AnalyticsKpiCards
        :metrics="analyticsData.metrics"
        :format-number="formatNumber"
      />

      <!-- Main Visual Analytics Sections Grid -->
      <div class="analytics-details-grid">
        <!-- Left Column: Engagement Activity, Discovery Channels, and Student Commute Regions -->
        <div class="analytics-main-col">
          <AnalyticsTrendChart
            :weekly-trend="analyticsData.weekly_trend"
            :timeframe-label="selectedTimeframeLabel"
            :max-trend-views="maxTrendViews"
          />

          <AnalyticsProgressCard
            title="Discovery Channels"
            description="How prospective students navigate to your campus profile"
            :items="analyticsData.discovery_channels"
            bar-variant="blue"
            :format-number="formatNumber"
          />

          <AnalyticsProgressCard
            title="Student Saved Locations"
            description="Top regional locations of prospective students who bookmarked your campus"
            :items="analyticsData.commute_origins"
            bar-variant="purple"
            count-label="students"
            :format-number="formatNumber"
            class="commute-origins-card"
          />
        </div>

        <!-- Right Column: Most Interested Programs -->
        <div class="analytics-side-col">
          <AnalyticsProgramsCard
            :courses="analyticsData.top_courses"
            :format-number="formatNumber"
            class="programs-demand-card"
          />
        </div>
      </div>
    </template>

    <!-- Error / Retry State (ANALYTICS-01) -->
    <div v-else-if="errorMessage" class="analytics-error-card" style="padding: 32px; background: var(--white); border: 1px solid var(--border); border-radius: 12px; text-align: center;">
      <div style="font-size: 28px; margin-bottom: 8px;">⚠️</div>
      <h3 style="margin: 0 0 6px 0; color: #ef4444; font-size: 16px;">Analytics Temporarily Unavailable</h3>
      <p style="margin: 0 0 16px 0; color: var(--muted); font-size: 13px;">{{ errorMessage }}</p>
      <button
        type="button"
        style="padding: 8px 18px; background: var(--blue); color: #fff; border: none; border-radius: 8px; font-weight: 600; cursor: pointer; font-size: 13px;"
        @click="fetchAnalytics"
      >
        Retry Loading Analytics
      </button>
    </div>

    <!-- Empty State -->
    <div v-else class="analytics-empty-card" style="padding: 32px; background: var(--white); border: 1px solid var(--border); border-radius: 12px; text-align: center; color: var(--muted);">
      <p style="margin: 0;">No engagement data recorded yet for this university during this timeframe.</p>
    </div>
  </div>
</template>

<style scoped>
.university-analytics-tab {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

/* Header & Timeframe Filter */
.analytics-header {
  align-items: flex-start;
  background: var(--white);
  border: 1px solid var(--border);
  border-radius: 16px;
  display: flex;
  flex-wrap: wrap;
  gap: 20px;
  justify-content: space-between;
  padding: 24px 28px;
  box-shadow: 0 4px 16px rgba(18, 52, 91, 0.04);
}

.analytics-header-text h2 {
  color: var(--blue-dark);
  font-family: 'Playfair Display', serif;
  font-size: 22px;
  margin-bottom: 6px;
}

.analytics-header-text p {
  color: var(--muted);
  font-size: 14px;
  line-height: 1.5;
  margin: 0;
}

.analytics-header-text strong {
  color: var(--blue-dark);
}

.timeframe-selector {
  background: var(--pale);
  border: 1px solid var(--border);
  border-radius: 10px;
  display: inline-flex;
  padding: 4px;
  gap: 4px;
}

.timeframe-btn {
  background: transparent;
  border: none;
  border-radius: 7px;
  color: var(--muted);
  cursor: pointer;
  font-family: 'DM Sans', sans-serif;
  font-size: 12px;
  font-weight: 600;
  padding: 7px 14px;
  transition: all 0.2s ease;
  white-space: nowrap;
}

.timeframe-btn:hover {
  color: var(--blue-dark);
}

.timeframe-btn.active {
  background: var(--white);
  color: var(--blue-dark);
  font-weight: 700;
  box-shadow: 0 2px 6px rgba(18, 52, 91, 0.08);
}

/* Grid Layout & Alignment */
.analytics-details-grid {
  display: grid;
  gap: 24px;
  grid-template-columns: 1.25fr 1fr;
  align-items: stretch;
}

.analytics-main-col {
  display: flex;
  flex-direction: column;
  gap: 24px;
  height: 100%;
}

.analytics-side-col {
  display: flex;
  flex-direction: column;
  height: 100%;
}

/* Equal bottom alignment */
.commute-origins-card {
  display: flex;
  flex-direction: column;
  flex: 1;
}

.programs-demand-card {
  display: flex;
  flex-direction: column;
  flex: 1;
  height: 100%;
}

/* Responsive adjustments */
@media (max-width: 900px) {
  .analytics-details-grid {
    grid-template-columns: 1fr;
    align-items: start;
  }

  .analytics-main-col,
  .analytics-side-col {
    height: auto;
  }

  .commute-origins-card,
  .programs-demand-card {
    height: auto;
    flex: none;
  }
}

@media (max-width: 600px) {
  .analytics-header {
    flex-direction: column;
  }

  .timeframe-selector {
    width: 100%;
    justify-content: space-between;
  }

  .timeframe-btn {
    padding: 6px 8px;
    font-size: 11px;
  }
}
</style>
