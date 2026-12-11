<script setup>
import { ref, computed, watch } from 'vue'
import { useSchools } from '../composables/useSchools'
import { useReviews } from '../composables/useReviews'
import { useAuth } from '../composables/useAuth'
import { safeExternalUrl } from '../utils/links'

const { selectedSchool } = useSchools()
const { reviews, meta, isLoading, isVoting, errorMessage, loadReviews, voteHelpful } = useReviews()
const { currentUser } = useAuth()

const activeFilter = ref('all')

watch(
  () => [selectedSchool.value?.id, currentUser.value?.id],
  ([schoolId]) => {
    activeFilter.value = 'all'
    loadReviews(schoolId)
  },
  { immediate: true },
)

const filterOptions = [
  { key: 'all', label: 'All Reviews' },
  { key: 'positive', label: 'Positive' },
  { key: 'constructive', label: 'Constructive' },
  { key: 'academics', label: 'Academics' },
  { key: 'facilities', label: 'Facilities' },
  { key: 'campus-life', label: 'Campus Life' },
  { key: 'administration', label: 'Administration' },
]

const filteredReviews = computed(() => {
  const list = reviews.value || []
  if (activeFilter.value === 'positive') {
    return list.filter((r) => r.sentiment === 'positive')
  }
  if (activeFilter.value === 'constructive') {
    return list.filter((r) => r.sentiment === 'constructive')
  }
  if (activeFilter.value === 'academics') {
    return list.filter((r) => Array.isArray(r.tags) && r.tags.includes('Academics'))
  }
  if (activeFilter.value === 'facilities') {
    return list.filter((r) => Array.isArray(r.tags) && r.tags.includes('Facilities'))
  }
  if (activeFilter.value === 'campus-life') {
    return list.filter((r) => Array.isArray(r.tags) && r.tags.includes('Campus Life'))
  }
  if (activeFilter.value === 'administration') {
    return list.filter((r) => Array.isArray(r.tags) && r.tags.includes('Administration'))
  }
  return list
})

function isRedditReview(review) {
  const rawUrl = String(review?.source_url || '').trim()
  if (rawUrl) {
    try {
      const host = new URL(rawUrl).hostname.toLowerCase()
      return host === 'reddit.com' || host.endsWith('.reddit.com')
    } catch {
      return false
    }
  }
  return review?.source === 'reddit'
}

function getSourceLinkLabel(review) {
  return isRedditReview(review) ? 'View Reddit thread ↗' : 'View source ↗'
}
</script>

<template>
  <div class="school-reviews-panel">
    <!-- Header title -->
    <div class="reviews-header">
      <h2>Student Reviews and Experiences</h2>
      <p>
        Perspectives and feedback shared by students and alumni of
        <strong>{{ selectedSchool?.name || 'this institution' }}</strong>.
      </p>
    </div>

    <!-- System-wide / Main Campus Review Fallback Banner -->
    <div v-if="meta?.is_fallback" class="system-fallback-banner">
      <div class="system-fallback-icon" aria-hidden="true">🏛️</div>
      <div class="system-fallback-text">
        <span class="fallback-title">General System-wide Reviews</span>
        <p>
          This campus has not yet gathered enough branch-specific student reviews. In the meantime, general reviews from the main campus (<strong>{{ meta.fallback_campus }}</strong>) are shown to provide insight into the institution's academic culture and student experience.
        </p>
      </div>
    </div>

    <!-- Filter and Review Feed Controls -->
    <div class="reviews-feed-header">
      <div class="filter-pills" role="tablist" aria-label="Review filter">
        <button
          v-for="filter in filterOptions"
          :key="filter.key"
          type="button"
          class="filter-pill"
          :class="{ active: activeFilter === filter.key }"
          @click="activeFilter = filter.key"
        >
          {{ filter.label }}
        </button>
      </div>
      <span class="feed-count-tag">
        Showing {{ filteredReviews.length }} review{{ filteredReviews.length === 1 ? '' : 's' }}
      </span>
    </div>

    <!-- Error state -->
    <div v-if="errorMessage" class="error-banner">
      <p>{{ errorMessage }}</p>
    </div>

    <!-- Loading skeleton -->
    <div v-if="isLoading" class="reviews-skeleton-list" aria-hidden="true">
      <div v-for="n in 3" :key="n" class="review-card skeleton-review-card">
        <div class="review-card-top">
          <div class="author-info">
            <div class="skeleton skeleton-avatar"></div>
            <div>
              <div class="skeleton skeleton-title" style="width: 140px; height: 16px; margin-bottom: 6px;"></div>
              <div class="skeleton skeleton-text" style="width: 180px; height: 12px;"></div>
            </div>
          </div>
          <div class="skeleton skeleton-badge" style="width: 80px; height: 24px;"></div>
        </div>
        <div class="skeleton skeleton-title" style="width: 65%; height: 18px; margin: 12px 0 8px;"></div>
        <div class="skeleton skeleton-text" style="width: 100%; height: 14px; margin-bottom: 6px;"></div>
        <div class="skeleton skeleton-text" style="width: 90%; height: 14px;"></div>
      </div>
    </div>

    <!-- Reviews List -->
    <div v-else class="reviews-list">
      <article v-for="review in filteredReviews" :key="review.id" class="review-card">
        <div class="review-card-top">
          <div class="author-info">
            <div class="anonymous-avatar" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" />
                <circle cx="12" cy="7" r="4" />
              </svg>
            </div>
            <div>
              <div class="author-name-row">
                <span class="author-name">{{ review.role }}</span>
                <span
                  v-if="review.is_system_wide"
                  class="system-wide-badge"
                  :title="`General review from ${review.source_campus_name || 'Main Campus'}`"
                >
                  System-wide Review
                </span>
              </div>
              <p class="author-meta">{{ review.program }} • {{ review.date }}</p>
            </div>
          </div>

          <span
            class="sentiment-badge"
            :class="review.sentiment === 'positive' ? 'sentiment-positive' : 'sentiment-constructive'"
          >
            {{ review.sentiment === 'positive' ? 'Positive' : 'Constructive' }}
          </span>
        </div>

        <h3 class="review-title">{{ review.title }}</h3>
        <p class="review-content">{{ review.content }}</p>

        <div class="review-card-footer">
          <div class="review-tags">
            <span v-for="tag in review.tags" :key="tag" class="review-tag">#{{ tag }}</span>
            <a
              v-if="safeExternalUrl(review.source_url)"
              :href="safeExternalUrl(review.source_url)"
              target="_blank"
              rel="noopener noreferrer"
              class="reddit-source-link"
            >
              {{ getSourceLinkLabel(review) }}
            </a>
          </div>

          <button
            type="button"
            class="helpful-btn"
            :disabled="isVoting"
            :class="{ active: review.userHasVoted }"
            @click="voteHelpful(review.id)"
          >
            <svg class="helpful-icon" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path
                d="M2 10.5a1.5 1.5 0 113 0v6a1.5 1.5 0 01-3 0v-6zM6 10.333v5.43a2 2 0 001.106 1.79l.05.025A4 4 0 008.943 18h5.416a2 2 0 001.962-1.608l1.2-6A2 2 0 0015.56 8H12V4a2 2 0 00-2-2 1 1 0 00-1 1v.667a4 4 0 01-.8 2.4L6.8 7.933a2 2 0 00-.8 2.4z"
              />
            </svg>
            <span>Helpful ({{ review.helpfulCount }})</span>
          </button>
        </div>
      </article>

      <div v-if="!filteredReviews.length" class="empty-reviews">
        <p>No reviews found matching this filter category.</p>
      </div>
    </div>

    <!-- Anonymous Transparency Disclaimer -->
    <div class="reviews-disclaimer">
      <svg class="disclaimer-icon" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
        <path
          fill-rule="evenodd"
          d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z"
          clip-rule="evenodd"
        />
      </svg>
      <p>
        All reviews are compiled from student submissions and campus discussions.
      </p>
    </div>
  </div>
</template>

<style scoped>
.school-reviews-panel {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.reviews-header h2 {
  font-family: 'Playfair Display', serif;
  font-size: 26px;
  color: var(--blue-dark);
  margin-bottom: 6px;
}

.reviews-header p {
  color: var(--muted);
  font-size: 14px;
}

/* System-wide Fallback Notice */
.system-fallback-banner {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  background: #f0f7ff;
  border: 1px solid #bfdbfe;
  border-radius: 12px;
  padding: 16px 20px;
}

.system-fallback-icon {
  font-size: 24px;
  line-height: 1;
  flex-shrink: 0;
}

.fallback-title {
  display: block;
  font-size: 14px;
  font-weight: 700;
  color: var(--blue-dark);
  margin-bottom: 4px;
}

.system-fallback-text p {
  font-size: 13px;
  color: var(--muted);
  line-height: 1.5;
  margin: 0;
}

.system-fallback-text p strong {
  display: inline;
  color: var(--blue-dark);
  font-weight: 700;
}

.system-wide-badge {
  display: inline-block;
  background: #eff6ff;
  color: #1d4ed8;
  border: 1px solid #bfdbfe;
  font-size: 11px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 9999px;
  white-space: nowrap;
}

/* Filter Bar */
.reviews-feed-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  padding-bottom: 4px;
}

.filter-pills {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.filter-pill {
  background: var(--input-bg);
  border: 1px solid var(--border);
  color: var(--muted);
  font-family: inherit;
  font-size: 13px;
  font-weight: 600;
  padding: 8px 16px;
  border-radius: 20px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.filter-pill:hover {
  border-color: var(--blue);
  color: var(--blue-dark);
}

.filter-pill.active {
  background: var(--surface-hover);
  border-color: var(--blue);
  color: var(--blue);
  font-weight: 700;
}

.feed-count-tag {
  font-size: 13px;
  color: var(--muted);
  font-weight: 500;
}

/* Reviews List & Skeleton */
.reviews-list,
.reviews-skeleton-list {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.skeleton-review-card {
  pointer-events: none;
  user-select: none;
}

.skeleton-avatar {
  width: 44px;
  height: 44px;
  border-radius: 50%;
}

.review-card {
  background: var(--white);
  border: 1px solid var(--border);
  border-radius: 14px;
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  transition: box-shadow 0.2s ease;
}

.review-card:hover {
  box-shadow: 0 4px 18px rgba(18, 52, 91, 0.06);
}

.review-card-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.author-info {
  display: flex;
  align-items: center;
  gap: 14px;
}

.anonymous-avatar {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: #eef6ff;
  border: 1px solid #d9e6f2;
  color: var(--blue);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.anonymous-avatar svg {
  width: 22px;
  height: 22px;
}

.author-name-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.author-name {
  font-size: 15px;
  font-weight: 700;
  color: var(--blue-dark);
}

.author-meta {
  font-size: 12px;
  color: var(--muted);
  margin-top: 2px;
}

/* Sentiment Badge (Replaces Star Ratings) */
.sentiment-badge {
  display: inline-flex;
  align-items: center;
  font-size: 12px;
  font-weight: 700;
  padding: 4px 10px;
  border-radius: 20px;
  letter-spacing: 0.2px;
}

.sentiment-positive {
  background: #e6f9ed;
  color: #0d8a43;
  border: 1px solid #b7ebd0;
}

.sentiment-constructive {
  background: #fff8e6;
  color: #b45309;
  border: 1px solid #fce2a6;
}

.review-title {
  font-size: 16px;
  font-weight: 700;
  color: var(--blue-dark);
  margin: 0;
}

.review-content {
  font-size: 14px;
  line-height: 1.65;
  color: var(--text);
  margin: 0;
}

.review-card-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding-top: 8px;
  border-top: 1px solid #f1f5fa;
}

.review-tags {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.review-tag {
  font-size: 11px;
  font-weight: 600;
  color: var(--blue);
  background: #eef6ff;
  padding: 3px 8px;
  border-radius: 4px;
}

.reddit-source-link {
  font-size: 11px;
  font-weight: 600;
  color: #ea580c;
  background: #fff7ed;
  border: 1px solid #ffedd5;
  padding: 3px 8px;
  border-radius: 4px;
  text-decoration: none;
  transition: all 0.2s ease;
}

.reddit-source-link:hover {
  background: #ea580c;
  color: #fff;
  border-color: #ea580c;
}

.helpful-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: var(--input-bg);
  border: 1px solid var(--border);
  color: var(--muted);
  font-family: inherit;
  font-size: 12px;
  font-weight: 600;
  padding: 6px 12px;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.helpful-btn:hover {
  border-color: var(--blue);
  color: var(--blue-dark);
}

.helpful-btn.active {
  background: var(--surface-hover);
  border-color: var(--blue);
  color: var(--blue);
}

.helpful-icon {
  width: 14px;
  height: 14px;
}

.empty-reviews {
  padding: 36px;
  text-align: center;
  background: var(--white);
  border: 1px dashed var(--border);
  border-radius: 12px;
  color: var(--muted);
  font-size: 14px;
}

.error-banner {
  padding: 14px 18px;
  background: #fff5f5;
  border: 1px solid #fed7d7;
  border-radius: 10px;
  color: #c53030;
  font-size: 13px;
}

/* Disclaimer */
.reviews-disclaimer {
  display: flex;
  align-items: center;
  gap: 12px;
  background: #f7fafc;
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 14px 18px;
}

.disclaimer-icon {
  width: 20px;
  height: 20px;
  color: var(--blue);
  flex-shrink: 0;
}

.reviews-disclaimer p {
  font-size: 12px;
  line-height: 1.5;
  color: var(--muted);
  margin: 0;
}

[data-theme='dark'] .system-wide-badge,
[data-theme='dark'] .review-tag {
  background: rgba(76, 158, 235, 0.16);
  color: #93c5fd;
  border-color: rgba(76, 158, 235, 0.3);
}

[data-theme='dark'] .anonymous-avatar {
  background: rgba(76, 158, 235, 0.14);
  border-color: var(--border);
}

[data-theme='dark'] .sentiment-positive {
  background: rgba(34, 197, 94, 0.16);
  color: #86efac;
  border-color: rgba(34, 197, 94, 0.3);
}

[data-theme='dark'] .sentiment-constructive {
  background: rgba(245, 158, 11, 0.16);
  color: #fcd34d;
  border-color: rgba(245, 158, 11, 0.3);
}

[data-theme='dark'] .review-card-footer {
  border-top-color: var(--border);
}

[data-theme='dark'] .reddit-source-link {
  background: rgba(234, 88, 12, 0.16);
  color: #fdba74;
  border-color: rgba(234, 88, 12, 0.3);
}

[data-theme='dark'] .error-banner {
  background: rgba(239, 68, 68, 0.15);
  border-color: rgba(239, 68, 68, 0.3);
  color: #fca5a5;
}

[data-theme='dark'] .reviews-disclaimer {
  background: var(--surface-elevated);
}

/* Responsive adjustments */
@media (max-width: 600px) {
  .review-card-top {
    flex-direction: column;
    align-items: flex-start;
  }

  .reviews-feed-header {
    flex-direction: column;
    align-items: flex-start;
  }
}
</style>
