<script setup>
// Skeleton placeholder for loading school profile
</script>

<template>
  <div class="school-profile skeleton-profile-wrapper" aria-hidden="true">
    <div class="profile-header">
      <div class="skeleton skeleton-badge" style="width: 140px; margin-bottom: 12px;"></div>
      <div class="skeleton skeleton-title" style="width: 55%; height: 36px; margin-bottom: 12px;"></div>
      <div class="skeleton skeleton-text" style="width: 25%; height: 18px;"></div>
    </div>
    <div class="school-tabs">
      <div v-for="n in 3" :key="n" class="skeleton skeleton-text" style="width: 120px; height: 16px;"></div>
    </div>
    <div class="profile-body">
      <div class="profile-columns">
        <div>
          <div class="skeleton skeleton-title" style="width: 160px; margin-bottom: 16px;"></div>
          <div class="skeleton skeleton-text" style="width: 100%;"></div>
          <div class="skeleton skeleton-text" style="width: 95%;"></div>
          <div class="skeleton skeleton-text" style="width: 90%;"></div>
          <div class="skeleton skeleton-text" style="width: 60%; margin-bottom: 24px;"></div>
        </div>
        <div>
          <div class="skeleton skeleton-title" style="width: 170px; margin-bottom: 16px;"></div>
          <div v-for="n in 3" :key="n" class="detail-item" style="margin-bottom: 16px;">
            <div class="skeleton skeleton-text" style="width: 100px; height: 14px; margin-bottom: 6px;"></div>
            <div class="skeleton skeleton-text" style="width: 80%; height: 16px;"></div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.skeleton-profile-wrapper {
  pointer-events: none;
  user-select: none;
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

.school-tabs {
  display: flex;
  justify-content: center;
  gap: 56px;
  padding: 0 24px;
  border-bottom: 1px solid var(--border);
  background: var(--white);
  min-height: 58px;
  align-items: center;
}

.profile-body {
  padding: 36px 60px 48px;
}

.profile-columns {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 48px;
}

@media (max-width: 900px) {
  .school-tabs {
    gap: 24px;
    overflow-x: auto;
    justify-content: flex-start;
  }

  .profile-columns {
    grid-template-columns: 1fr;
    gap: 24px;
  }
}

@media (max-width: 600px) {
  .profile-header {
    padding: 70px 22px 32px;
  }

  .profile-body {
    padding: 24px 20px 36px;
  }
}
</style>
