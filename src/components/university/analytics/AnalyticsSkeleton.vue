<script setup>
// Skeleton placeholder for analytics tab
</script>

<template>
  <div class="analytics-skeleton-wrapper" aria-hidden="true">
    <!-- 3 Core KPI Card Skeletons -->
    <div class="kpi-skeleton-grid">
      <div v-for="i in 3" :key="i" class="kpi-skeleton-card">
        <div class="kpi-skeleton-info">
          <div class="skeleton skeleton-label"></div>
          <div class="skeleton skeleton-val"></div>
          <div class="skeleton skeleton-sub"></div>
        </div>
        <div class="skeleton skeleton-icon"></div>
      </div>
    </div>

    <!-- Main Visual Sections Grid Skeleton -->
    <div class="grid-skeleton">
      <!-- Left Column -->
      <div class="left-col-skeleton">
        <!-- Chart Card Skeleton -->
        <div class="card-skeleton">
          <div class="card-skeleton-header">
            <div>
              <div class="skeleton" style="width: 220px; height: 18px; margin-bottom: 8px;"></div>
              <div class="skeleton" style="width: 140px; height: 12px;"></div>
            </div>
            <div class="skeleton" style="width: 90px; height: 14px;"></div>
          </div>
          <div class="chart-bars-skeleton">
            <div
              v-for="h in [55, 80, 45, 95, 70, 85]"
              :key="h"
              class="bar-column-skeleton"
            >
              <div class="skeleton bar-fill-skeleton" :style="{ height: `${h}%` }"></div>
              <div class="skeleton" style="width: 32px; height: 10px; margin-top: 8px;"></div>
            </div>
          </div>
          <div class="skeleton" style="width: 100%; height: 42px; border-radius: 10px; margin-top: 14px;"></div>
        </div>

        <!-- Discovery Channels Skeleton -->
        <div class="card-skeleton">
          <div class="card-skeleton-header">
            <div>
              <div class="skeleton" style="width: 160px; height: 18px; margin-bottom: 8px;"></div>
              <div class="skeleton" style="width: 200px; height: 12px;"></div>
            </div>
          </div>
          <div class="progress-list-skeleton">
            <div v-for="w in [60, 30, 20]" :key="w" class="progress-row-skeleton">
              <div class="progress-info-skeleton">
                <div class="skeleton" style="width: 130px; height: 13px;"></div>
                <div class="skeleton" style="width: 45px; height: 13px;"></div>
              </div>
              <div class="skeleton" style="width: 100%; height: 8px; border-radius: 999px;"></div>
            </div>
          </div>
        </div>

        <!-- Commute Origins Skeleton -->
        <div class="card-skeleton commute-card-skeleton">
          <div class="card-skeleton-header">
            <div>
              <div class="skeleton" style="width: 180px; height: 18px; margin-bottom: 8px;"></div>
              <div class="skeleton" style="width: 220px; height: 12px;"></div>
            </div>
          </div>
          <div class="progress-list-skeleton">
            <div v-for="w in [45, 30, 18, 12, 8]" :key="w" class="progress-row-skeleton">
              <div class="progress-info-skeleton">
                <div class="skeleton" style="width: 140px; height: 13px;"></div>
                <div class="skeleton" style="width: 35px; height: 13px;"></div>
              </div>
              <div class="skeleton" style="width: 100%; height: 6px; border-radius: 999px;"></div>
            </div>
          </div>
        </div>
      </div>

      <!-- Right Column -->
      <div class="right-col-skeleton">
        <div class="card-skeleton programs-card-skeleton">
          <div class="card-skeleton-header">
            <div>
              <div class="skeleton" style="width: 180px; height: 18px; margin-bottom: 8px;"></div>
              <div class="skeleton" style="width: 190px; height: 12px;"></div>
            </div>
            <div class="skeleton" style="width: 70px; height: 22px; border-radius: 999px;"></div>
          </div>
          <div class="programs-list-skeleton">
            <div v-for="i in 5" :key="i" class="program-item-skeleton">
              <div class="item-head-skeleton">
                <div class="skeleton" style="width: 55%; height: 15px;"></div>
                <div class="skeleton" style="width: 65px; height: 18px; border-radius: 999px;"></div>
              </div>
              <div class="skeleton" style="width: 30%; height: 12px; margin: 8px 0;"></div>
              <div class="skeleton" style="width: 100%; height: 6px; border-radius: 999px;"></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.analytics-skeleton-wrapper {
  display: flex;
  flex-direction: column;
  gap: 24px;
  pointer-events: none;
  user-select: none;
}

.kpi-skeleton-grid {
  display: grid;
  gap: 18px;
  grid-template-columns: repeat(3, 1fr);
}

.kpi-skeleton-card {
  background: var(--white);
  border: 1px solid var(--border);
  border-radius: 14px;
  padding: 22px 24px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.kpi-skeleton-info {
  display: flex;
  flex-direction: column;
  flex: 1;
}

.skeleton-label {
  width: 110px;
  height: 12px;
  margin-bottom: 8px;
}

.skeleton-val {
  width: 80px;
  height: 32px;
  margin-bottom: 8px;
}

.skeleton-sub {
  width: 130px;
  height: 11px;
}

.skeleton-icon {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  flex-shrink: 0;
  margin-left: 12px;
}

.grid-skeleton {
  display: grid;
  gap: 24px;
  grid-template-columns: 1.25fr 1fr;
  align-items: stretch;
}

.left-col-skeleton {
  display: flex;
  flex-direction: column;
  gap: 24px;
  height: 100%;
}

.right-col-skeleton {
  display: flex;
  flex-direction: column;
  height: 100%;
}

.card-skeleton {
  background: var(--white);
  border: 1px solid var(--border);
  border-radius: 16px;
  padding: 24px 26px;
}

.commute-card-skeleton {
  flex: 1;
}

.programs-card-skeleton {
  flex: 1;
  height: 100%;
}

.card-skeleton-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  padding-bottom: 14px;
  border-bottom: 1px solid #f1f5f9;
  margin-bottom: 20px;
}

.chart-bars-skeleton {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  height: 180px;
  padding: 10px;
  border-bottom: 1px solid #e2e8f0;
}

.bar-column-skeleton {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  height: 100%;
  flex: 1;
}

.bar-fill-skeleton {
  width: 22px;
  border-radius: 4px 4px 0 0;
}

.progress-list-skeleton {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.progress-row-skeleton {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.progress-info-skeleton {
  display: flex;
  justify-content: space-between;
}

.programs-list-skeleton {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.program-item-skeleton {
  background: #f8fafc;
  border: 1px solid #eef2f6;
  border-radius: 12px;
  padding: 14px 16px;
}

.item-head-skeleton {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

@media (max-width: 900px) {
  .kpi-skeleton-grid {
    grid-template-columns: repeat(2, 1fr);
  }

  .grid-skeleton {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 600px) {
  .kpi-skeleton-grid {
    grid-template-columns: 1fr;
  }
}
</style>

