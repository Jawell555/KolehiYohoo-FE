import { ref, shallowRef } from 'vue'

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api'

function authHeaders() {
  const headers = { Accept: 'application/json' }
  const token = typeof localStorage !== 'undefined' ? localStorage.getItem('token') : null
  if (token) headers.Authorization = `Bearer ${token}`
  return headers
}

export function useReviews() {
  const reviews = shallowRef([])
  const isLoading = ref(false)
  const errorMessage = ref('')
  const isVoting = ref(false)

  async function loadReviews(universityId) {
    if (!universityId) {
      reviews.value = []
      return
    }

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

      reviews.value = Array.isArray(json.data) ? json.data : []
    } catch (err) {
      errorMessage.value = err.message || 'Error loading reviews'
      reviews.value = []
    } finally {
      isLoading.value = false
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
    } catch {
      // Revert optimistic update on error
      reviews.value = prevReviews
    } finally {
      isVoting.value = false
    }
  }

  return {
    reviews,
    isLoading,
    errorMessage,
    loadReviews,
    voteHelpful,
  }
}

export default useReviews
