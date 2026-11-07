import { ref, shallowRef } from 'vue'
import { api, getAuthToken } from '../services/api.js'

const reviews = shallowRef([])
const meta = ref({ is_fallback: false, fallback_campus: null })
const isLoading = ref(false)
const errorMessage = ref('')
const isVoting = ref(false)
let loadedUniversityId = null
let cachedSessionKey = null
let activeReviewRequestId = 0
let voteRevision = 0
let loadController = null

export function useReviews() {
  function resetReviews() {
    activeReviewRequestId++
    voteRevision++
    loadController?.abort()
    reviews.value = []
    meta.value = { is_fallback: false, fallback_campus: null }
    loadedUniversityId = null
    cachedSessionKey = null
    isLoading.value = false
    isVoting.value = false
    errorMessage.value = ''
  }

  async function loadReviews(universityId, force = false) {
    if (!universityId) { resetReviews(); return }
    const id = String(universityId)
    const sessionKey = getAuthToken()
    if (!force && loadedUniversityId === id && cachedSessionKey === sessionKey && reviews.value.length) return
    resetReviews()
    const requestId = activeReviewRequestId
    const controller = new AbortController()
    loadController = controller
    isLoading.value = true
    try {
      const json = await api.get(`/universities/${encodeURIComponent(id)}/reviews`, { signal: controller.signal })
      if (requestId !== activeReviewRequestId || sessionKey !== getAuthToken()) return
      if (!Array.isArray(json?.data)) throw new Error('Unable to read reviews. Please try again.')
      reviews.value = json.data
      meta.value = json.meta || { is_fallback: false, fallback_campus: null }
      loadedUniversityId = id
      cachedSessionKey = sessionKey
    } catch (err) {
      if (requestId === activeReviewRequestId && sessionKey === getAuthToken() && err.name !== 'AbortError') {
        errorMessage.value = err.message || 'Error loading reviews'
      }
    } finally {
      if (requestId === activeReviewRequestId) {
        isLoading.value = false
        loadController = null
      }
    }
  }

  async function voteHelpful(reviewId) {
    if (!reviewId || isVoting.value || cachedSessionKey !== getAuthToken()) return
    const previous = reviews.value.find(r => r.id === reviewId)
    if (!previous) return
    const requestId = activeReviewRequestId
    const sessionKey = getAuthToken()
    const revision = ++voteRevision
    const isCurrent = () => revision === voteRevision && requestId === activeReviewRequestId && sessionKey === getAuthToken()
    const willVote = !previous.userHasVoted
    isVoting.value = true
    errorMessage.value = ''
    reviews.value = reviews.value.map(r => r.id === reviewId ? {
      ...r, helpfulCount: Math.max(0, (r.helpfulCount || 0) + (willVote ? 1 : -1)), userHasVoted: willVote,
    } : r)
    try {
      const data = await api.post(`/reviews/${reviewId}/helpful`)
      if (!isCurrent()) return
      if (typeof data?.helpful_count !== 'number') throw new Error('Unable to confirm your vote. Please reload reviews.')
      reviews.value = reviews.value.map(r => r.id === reviewId ? {
        ...r, helpfulCount: data.helpful_count,
        userHasVoted: typeof data.userHasVoted === 'boolean' ? data.userHasVoted : willVote,
      } : r)
    } catch (err) {
      if (!isCurrent()) return
      reviews.value = reviews.value.map(r => r.id === reviewId ? {
        ...r, helpfulCount: previous.helpfulCount, userHasVoted: previous.userHasVoted,
      } : r)
      errorMessage.value = err.message || 'Unable to submit vote. Please try again.'
    } finally {
      if (revision === voteRevision) isVoting.value = false
    }
  }
  return { reviews, meta, isLoading, errorMessage, isVoting, loadReviews, voteHelpful }
}
export default useReviews
