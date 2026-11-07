import { ref, shallowRef } from 'vue'

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api'

const reviews = shallowRef([])
const meta = ref({ is_fallback: false, fallback_campus: null })
const loadedUniversityId = ref(null)
const isLoading = ref(false)
const errorMessage = ref('')
const isVoting = ref(false)

let cachedSessionKey = null
let activeReviewRequestId = 0

function authHeaders() {
  const headers = { Accept: 'application/json' }
  const token = typeof localStorage !== 'undefined' ? localStorage.getItem('token') : null
  if (token) headers.Authorization = `Bearer ${token}`
  return headers
}

function currentSessionKey() {
  const token = typeof localStorage !== 'undefined' ? localStorage.getItem('token') : ''
  return token ? token.slice(-16) : 'guest'
}

export function useReviews() {
  function resetReviews() {
    reviews.value = []
    meta.value = { is_fallback: false, fallback_campus: null }
    loadedUniversityId.value = null
    cachedSessionKey = null
    errorMessage.value = ''
  }

  async function loadReviews(universityId, force = false) {
    if (!universityId) {
      resetReviews()
      return
    }

    const sessionKey = currentSessionKey()

    // Invalidate cache if account changed (REVIEW-01)
    if (cachedSessionKey !== sessionKey) {
      reviews.value = []
      loadedUniversityId.value = null
    }

    // Cache check: Reuse only if same university AND same user session
    if (loadedUniversityId.value === universityId && cachedSessionKey === sessionKey && reviews.value.length > 0 && !force) {
      return
    }

    const requestId = ++activeReviewRequestId
    isLoading.value = true
    errorMessage.value = ''

    try {
      const res = await fetch(`${API_BASE}/universities/${universityId}/reviews`, {
        headers: authHeaders(),
      })
      const json = await res.json().catch(() => ({}))

      if (!res.ok) {
        throw new Error(json.message || 'Failed to load reviews')
      }

      // Assert request and session identity before committing data
      if (requestId !== activeReviewRequestId || sessionKey !== currentSessionKey()) {
        return
      }

      reviews.value = Array.isArray(json.data) ? json.data : []
      meta.value = json.meta || { is_fallback: false, fallback_campus: null }
      loadedUniversityId.value = universityId
      cachedSessionKey = sessionKey
    } catch (err) {
      if (requestId === activeReviewRequestId) {
        errorMessage.value = err.message || 'Error loading reviews'
        reviews.value = []
        meta.value = { is_fallback: false, fallback_campus: null }
      }
    } finally {
      if (requestId === activeReviewRequestId) {
        isLoading.value = false
      }
    }
  }

  async function voteHelpful(reviewId) {
    if (!reviewId || isVoting.value) {
      return
    }

    const currentReview = reviews.value.find((r) => r.id === reviewId)
    if (!currentReview) return

    isVoting.value = true
    const prevReviews = reviews.value
    const willVote = !currentReview.userHasVoted

    // Optimistic toggle
    reviews.value = prevReviews.map((r) => {
      if (r.id === reviewId) {
        const currentCount = r.helpfulCount || 0
        return {
          ...r,
          helpfulCount: willVote ? currentCount + 1 : Math.max(0, currentCount - 1),
          userHasVoted: willVote,
        }
      }
      return r
    })

    try {
      const res = await fetch(`${API_BASE}/reviews/${reviewId}/helpful`, {
        method: 'POST',
        headers: {
          ...authHeaders(),
          'Content-Type': 'application/json',
        },
      })

      if (!res.ok) {
        throw new Error('Vote failed')
      }

      const data = await res.json()
      if (typeof data.helpful_count === 'number') {
        reviews.value = reviews.value.map((r) =>
          r.id === reviewId
            ? {
                ...r,
                helpfulCount: data.helpful_count,
                userHasVoted: typeof data.userHasVoted === 'boolean' ? data.userHasVoted : willVote,
              }
            : r,
        )
      }
    } catch (err) {
      // Revert optimistic update on error and report reason
      reviews.value = prevReviews
      errorMessage.value = err.message || 'Unable to submit vote. Please try again.'
    } finally {
      isVoting.value = false
    }
  }

  return {
    reviews,
    meta,
    isLoading,
    errorMessage,
    loadReviews,
    voteHelpful,
  }
}

export default useReviews
