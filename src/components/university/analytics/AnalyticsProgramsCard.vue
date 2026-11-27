<script setup>
import { computed } from 'vue'

const props = defineProps({
  courses: {
    type: Array,
    default: () => [],
  },
  formatNumber: {
    type: Function,
    default: (n) => String(n),
  },
})

const MAX_VISIBLE_COURSES = 6
const visibleCourses = computed(() => props.courses.slice(0, MAX_VISIBLE_COURSES))
</script>

<template>
  <div class="programs-demand-card">
    <div class="card-header">
      <div>
        <h3>Most Interested Programs</h3>
        <p>Courses shortlisted and bookmarked by prospective students</p>
      </div>
      <span class="programs-count-badge">
        {{ courses.length > MAX_VISIBLE_COURSES ? `Top ${MAX_VISIBLE_COURSES} of ${courses.length}` : `${courses.length} tracked` }}
      </span>
    </div>

    <div v-if="courses.length === 0" class="no-programs-callout">
      <span class="callout-icon" aria-hidden="true">🎓</span>
      <h4>No Programs Linked Yet</h4>
      <p>Link your academic degree offerings in the <strong>Profile &amp; Programs</strong> tab to start tracking which courses attract student bookmarks.</p>
    </div>

    <div v-else class="courses-ranked-list">
      <article
        v-for="(course, index) in visibleCourses"
        :key="course.id || index"
        class="course-rank-item"
      >
        <div class="course-rank-header">
          <div class="rank-badge-box">
            <span class="rank-number">#{{ index + 1 }}</span>
            <div class="course-titles">
              <strong class="course-name">{{ course.name }}</strong>
              <span v-if="course.code" class="course-code-tag">{{ course.code }}</span>
            </div>
          </div>
          <span
            class="course-tier-pill"
            :class="{
              'tier-high': course.tier === 'High Demand',
              'tier-popular': course.tier === 'Popular',
              'tier-steady': course.tier === 'Steady',
              'tier-none': !course.interests || course.tier === 'No Bookmarks Yet',
            }"
          >
            {{ course.tier }}
          </span>
        </div>

        <div class="course-stats-row">
          <span class="course-stat">
            <strong>{{ formatNumber(course.interests ?? course.views) }}</strong> interests
          </span>
          <span class="course-share-tag">{{ course.share_percentage }}% of program interest</span>
        </div>

        <div class="progress-track small" aria-hidden="true">
          <div
            class="progress-bar course-bar"
            :style="{ width: `${course.share_percentage}%` }"
          ></div>
        </div>
      </article>
    </div>
  </div>
</template>

<style scoped>
.programs-demand-card {
  background: var(--white);
  border: 1px solid var(--border);
  border-radius: 16px;
  padding: 24px 26px;
  box-shadow: 0 4px 16px rgba(18, 52, 91, 0.04);
  display: flex;
  flex-direction: column;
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

.programs-count-badge {
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  border-radius: 999px;
  color: #1d4ed8;
  font-size: 11px;
  font-weight: 700;
  padding: 3px 9px;
  white-space: nowrap;
}

.no-programs-callout {
  background: #f8fafc;
  border: 1px dashed var(--border);
  border-radius: 12px;
  padding: 24px;
  text-align: center;
}

.callout-icon {
  display: inline-block;
  font-size: 28px;
  margin-bottom: 8px;
}

.no-programs-callout h4 {
  color: var(--blue-dark);
  font-size: 14px;
  margin-bottom: 6px;
}

.no-programs-callout p {
  color: var(--muted);
  font-size: 13px;
  line-height: 1.5;
  margin: 0;
}

.courses-ranked-list {
  display: flex;
  flex-direction: column;
  gap: 14px;
  flex: 1;
}

.course-rank-item {
  background: var(--pale);
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 14px 16px;
  transition: all 0.2s ease;
}

.course-rank-item:hover {
  background: var(--white);
  border-color: var(--blue-light);
  box-shadow: 0 4px 12px rgba(18, 52, 91, 0.05);
}

.course-rank-header {
  align-items: flex-start;
  display: flex;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 8px;
}

.rank-badge-box {
  align-items: flex-start;
  display: flex;
  gap: 10px;
}

.rank-number {
  color: var(--blue);
  font-size: 12px;
  font-weight: 800;
  margin-top: 2px;
}

.course-titles {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.course-name {
  color: var(--blue-dark);
  font-size: 13px;
  line-height: 1.4;
}

.course-code-tag {
  color: var(--muted);
  font-size: 11px;
  font-weight: 600;
}

.course-tier-pill {
  border-radius: 999px;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.3px;
  padding: 3px 8px;
  text-transform: uppercase;
  white-space: nowrap;
}

.tier-high {
  background: #dcfce7;
  color: #15803d;
}

.tier-popular {
  background: #dbeafe;
  color: #1d4ed8;
}

.tier-steady {
  background: #f1f5f9;
  color: #475569;
}

.tier-none {
  background: #f8fafc;
  color: #94a3b8;
  border: 1px solid #e2e8f0;
}

.course-stats-row {
  align-items: center;
  color: var(--muted);
  display: flex;
  font-size: 12px;
  gap: 8px;
  margin-bottom: 8px;
}

.course-stats-row strong {
  color: var(--blue-dark);
}

.course-share-tag {
  background: var(--white);
  border: 1px solid var(--border);
  color: var(--text);
  border-radius: 4px;
  font-size: 10px;
  font-weight: 600;
  margin-left: auto;
  padding: 1px 6px;
}

.progress-track {
  background: var(--pale);
  border-radius: 999px;
  height: 8px;
  overflow: hidden;
  width: 100%;
}

.progress-track.small {
  height: 6px;
}

.progress-bar {
  border-radius: 999px;
  height: 100%;
  transition: width 0.4s ease;
}

.course-bar {
  background: linear-gradient(90deg, #10b981 0%, #059669 100%);
}

[data-theme='dark'] .programs-count-badge {
  background: rgba(76, 158, 235, 0.15);
  border-color: rgba(76, 158, 235, 0.3);
  color: #60a5fa;
}

[data-theme='dark'] .no-programs-callout {
  background: var(--pale);
}

[data-theme='dark'] .tier-top {
  background: rgba(34, 197, 94, 0.15);
  color: #4ade80;
}

[data-theme='dark'] .tier-popular {
  background: rgba(59, 130, 246, 0.15);
  color: #60a5fa;
}

[data-theme='dark'] .tier-steady {
  background: var(--surface-hover);
  color: var(--muted);
}

[data-theme='dark'] .tier-none {
  background: var(--pale);
  color: var(--muted);
  border-color: var(--border);
}
</style>

