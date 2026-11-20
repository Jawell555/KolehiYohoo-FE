<script setup>
// Skeleton placeholder for institution dashboard views
</script>

<template>
  <div class="dashboard-skeleton-wrapper" aria-hidden="true">
    <!-- Top Header Skeleton -->
    <div class="header-skeleton">
      <div class="header-titles">
        <div class="skeleton" style="width: 240px; height: 32px; margin-bottom: 8px;"></div>
        <div class="skeleton" style="width: 380px; height: 16px;"></div>
      </div>
      <div class="header-actions">
        <div class="skeleton" style="width: 120px; height: 38px; border-radius: 8px;"></div>
      </div>
    </div>

    <!-- 3 Core Summary Cards Skeleton -->
    <div class="summary-cards-skeleton">
      <div v-for="i in 3" :key="i" class="summary-card-skeleton">
        <div class="skeleton" style="width: 110px; height: 12px; margin-bottom: 12px;"></div>
        <div class="skeleton" style="width: 70px; height: 34px; margin-bottom: 8px;"></div>
        <div class="skeleton" style="width: 150px; height: 12px;"></div>
      </div>
    </div>

    <!-- Main Card Skeleton -->
    <div class="main-card-skeleton">
      <!-- Card Title Bar -->
      <div class="card-title-bar">
        <div>
          <div class="skeleton" style="width: 180px; height: 22px; margin-bottom: 6px;"></div>
          <div class="skeleton" style="width: 280px; height: 14px;"></div>
        </div>
        <div class="skeleton" style="width: 90px; height: 26px; border-radius: 9999px;"></div>
      </div>

      <!-- Banner Cover Skeleton -->
      <div class="banner-box-skeleton">
        <div class="skeleton" style="width: 160px; height: 14px; margin-bottom: 10px;"></div>
        <div class="skeleton" style="width: 100%; height: 160px; border-radius: 12px; margin-bottom: 12px;"></div>
        <div class="banner-input-skeleton">
          <div class="skeleton" style="flex: 1; height: 42px; border-radius: 8px;"></div>
          <div class="skeleton" style="width: 140px; height: 42px; border-radius: 8px;"></div>
        </div>
      </div>

      <!-- 2-Column Split: Form Fields + Map Skeleton -->
      <div class="form-map-split-skeleton">
        <!-- Left Fields -->
        <div class="fields-skeleton">
          <div class="field-item-skeleton">
            <div class="skeleton" style="width: 130px; height: 12px; margin-bottom: 8px;"></div>
            <div class="skeleton" style="width: 100%; height: 42px; border-radius: 8px;"></div>
          </div>

          <div class="row-fields-skeleton">
            <div class="field-item-skeleton">
              <div class="skeleton" style="width: 140px; height: 12px; margin-bottom: 8px;"></div>
              <div class="skeleton" style="width: 100%; height: 42px; border-radius: 8px;"></div>
            </div>
            <div class="field-item-skeleton">
              <div class="skeleton" style="width: 120px; height: 12px; margin-bottom: 8px;"></div>
              <div class="skeleton" style="width: 100%; height: 42px; border-radius: 8px;"></div>
            </div>
          </div>

          <div class="field-item-skeleton">
            <div class="skeleton" style="width: 120px; height: 12px; margin-bottom: 8px;"></div>
            <div class="skeleton" style="width: 100%; height: 42px; border-radius: 8px;"></div>
          </div>

          <div class="field-item-skeleton">
            <div class="skeleton" style="width: 100px; height: 12px; margin-bottom: 8px;"></div>
            <div class="skeleton" style="width: 100%; height: 42px; border-radius: 8px;"></div>
          </div>
        </div>

        <!-- Right Map Placeholder Box Skeleton -->
        <div class="map-box-skeleton">
          <div class="skeleton" style="width: 100%; height: 270px; border-radius: 12px;"></div>
        </div>
      </div>

      <!-- Bottom Button Skeleton -->
      <div class="footer-actions-skeleton">
        <div class="skeleton" style="width: 160px; height: 44px; border-radius: 8px;"></div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.dashboard-skeleton-wrapper {
  max-width: 1200px;
  margin: 0 auto;
  padding: 32px 24px 60px;
  pointer-events: none;
  user-select: none;
}

.skeleton {
  background: linear-gradient(90deg, #f1f5f9 25%, #f8fafc 50%, #f1f5f9 75%);
  background-size: 200% 100%;
  animation: skeletonShimmer 1.5s infinite;
  border-radius: 6px;
}

@keyframes skeletonShimmer {
  0% {
    background-position: 200% 0;
  }
  100% {
    background-position: -200% 0;
  }
}

.header-skeleton {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 28px;
  gap: 16px;
  flex-wrap: wrap;
}

.summary-cards-skeleton {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
  margin-bottom: 24px;
}

.summary-card-skeleton {
  background: var(--white);
  border: 1px solid var(--border);
  border-radius: 14px;
  padding: 20px 22px;
}

.main-card-skeleton {
  background: var(--white);
  border: 1px solid var(--border);
  border-radius: 16px;
  padding: 32px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
}

.card-title-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 20px;
  border-bottom: 1px solid var(--border);
  margin-bottom: 24px;
}

.banner-box-skeleton {
  margin-bottom: 28px;
}

.banner-input-skeleton {
  display: flex;
  gap: 12px;
}

.form-map-split-skeleton {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(280px, 0.85fr);
  gap: 24px;
  margin-bottom: 32px;
}

.fields-skeleton {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.row-fields-skeleton {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}

.footer-actions-skeleton {
  display: flex;
  justify-content: flex-end;
  padding-top: 20px;
  border-top: 1px solid #f1f5f9;
}

@media (max-width: 900px) {
  .summary-cards-skeleton {
    grid-template-columns: 1fr;
  }
  .form-map-split-skeleton {
    grid-template-columns: 1fr;
  }
}
</style>

