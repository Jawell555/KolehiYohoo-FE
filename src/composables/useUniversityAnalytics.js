import { computed, ref, shallowRef, toValue, watch } from 'vue'

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api'
const ANALYTICS_CACHE_TTL_MS = 2 * 60 * 1000 // 2 minutes
const analyticsCache = new Map() // `${token}:${universityId}:${timeframe}` -> { data, fetchedAt }

export const TIMEFRAME_OPTIONS = [
  { key: '7d', label: 'Last 7 Days' },
  { key: '30d', label: 'Last 30 Days' },
  { key: '90d', label: 'Last 90 Days' },
  { key: 'all', label: 'All Time' },
]

export function formatNumber(num) {
  if (!num && num !== 0) return '0'
  return new Intl.NumberFormat().format(num)
}

function authHeaders() {
  const token = typeof localStorage !== 'undefined' ? localStorage.getItem('token') : null
  return {
    Accept: 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }
}

export function generateLocalAnalytics(programs = [], timeframe = '30d') {
  const programCount = programs.length || 0
  const multiplier =
    timeframe === '7d'
      ? 0.28
      : timeframe === '90d'
        ? 2.65
        : timeframe === 'all'
          ? 4.2
          : 1.0

  const baseViews = Math.max(220, programCount * 65 + 320)
  const totalViews = Math.round(baseViews * multiplier)
  const uniqueVisitors = Math.round(totalViews * 0.68)
  const savedCount = Math.round(Math.max(14, programCount * 3 + 12) * Math.min(1.0, multiplier))

  let totalInterests = 0
  const topCourses = (programs || []).map((prog, idx) => {
    const saved = prog.save_count || 0
    totalInterests += saved
    return {
      id: prog.id,
      code: prog.code,
      name: prog.name,
      interests: saved,
      share_percentage: 0,
      tier: saved >= 10 ? 'High Demand' : saved >= 4 ? 'Popular' : saved >= 1 ? 'Steady' : 'No Bookmarks Yet',
      rank: idx + 1,
    }
  })

  topCourses.sort((a, b) => b.interests - a.interests)

  if (totalInterests > 0) {
    topCourses.forEach((c) => {
      c.share_percentage = Math.round((c.interests / totalInterests) * 100)
    })
  }

  // Generate explicit date labels for the timeline
  const trendData = []
  const now = new Date()

  if (timeframe === '7d') {
    for (let i = 6; i >= 0; i--) {
      const d = new Date()
      d.setDate(now.getDate() - i)
      const label = d.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      })
      const views = Math.max(10, Math.round((totalViews / 7) * (1 + Math.sin(i * 1.1) * 0.22)))
      trendData.push({ label, views, inquiries: Math.max(2, Math.round(views * 0.18)) })
    }
  } else if (timeframe === '90d') {
    for (let i = 5; i >= 0; i--) {
      const dStart = new Date()
      dStart.setDate(now.getDate() - (i + 1) * 15)
      const dEnd = new Date()
      dEnd.setDate(now.getDate() - i * 15)
      const label = `${dStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} - ${dEnd.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`
      const views = Math.max(20, Math.round((totalViews / 6) * (1 + Math.sin(i * 0.8) * 0.18)))
      trendData.push({ label, views, inquiries: Math.max(3, Math.round(views * 0.18)) })
    }
  } else if (timeframe === 'all') {
    for (let i = 5; i >= 0; i--) {
      const d = new Date()
      d.setMonth(now.getMonth() - i)
      const label = d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
      const views = Math.max(25, Math.round((totalViews / 6) * (1 + Math.sin(i * 0.7) * 0.15)))
      trendData.push({ label, views, inquiries: Math.max(4, Math.round(views * 0.18)) })
    }
  } else {
    // 30 days broken into 4 clear 7-day calendar spans
    for (let i = 3; i >= 0; i--) {
      const dStart = new Date()
      dStart.setDate(now.getDate() - (i + 1) * 7)
      const dEnd = new Date()
      dEnd.setDate(now.getDate() - i * 7)
      const label = `${dStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} - ${dEnd.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`
      const views = Math.max(15, Math.round((totalViews / 4) * (1 + Math.sin(i * 0.9) * 0.2)))
      trendData.push({ label, views, inquiries: Math.max(3, Math.round(views * 0.18)) })
    }
  }

  return {
    timeframe,
    metrics: {
      total_views: totalViews,
      unique_visitors: uniqueVisitors,
      saved_by_students: savedCount,
      programs_offered: programCount,
      reviews_count: 5,
      average_rating: 4.6,
    },
    growth: {
      views_growth_pct: 18.4,
      visitors_growth_pct: 12.6,
      bookmarks_growth_pct: 9.2,
    },
    top_courses: topCourses.slice(0, 8),
    discovery_channels: [
      { name: 'Degree & Program Search', percentage: 54, count: Math.round(totalViews * 0.54) },
      { name: 'University Directory Search', percentage: 28, count: Math.round(totalViews * 0.28) },
      { name: 'Commute & Route Finder', percentage: 18, count: Math.round(totalViews * 0.18) },
    ],
    commute_origins: [
      { region: 'Metro Manila (NCR)', percentage: 42 },
      { region: 'Laguna & Southern Luzon', percentage: 28 },
      { region: 'Cavite & Batangas', percentage: 15 },
      { region: 'Rizal & Bulacan', percentage: 10 },
      { region: 'Central Luzon & Other Origins', percentage: 5 },
    ],
    weekly_trend: trendData,
  }
}

export function useUniversityAnalytics(universityIdSource) {
  const selectedTimeframe = ref('30d')
  const isLoading = ref(false)
  const analyticsData = shallowRef(null)
  const errorMessage = ref('')
  let activeAnalyticsRequestId = 0

  const selectedTimeframeLabel = computed(() => {
    return (
      TIMEFRAME_OPTIONS.find((o) => o.key === selectedTimeframe.value)?.label || 'Selected Period'
    )
  })

  const maxTrendViews = computed(() => {
    const points = analyticsData.value?.weekly_trend || []
    if (points.length === 0) return 100
    return Math.max(...points.map((p) => p.views), 10)
  })

  async function fetchAnalytics(force = false) {
    const universityId = toValue(universityIdSource)

    if (!universityId) return

    const token = typeof localStorage !== 'undefined' ? localStorage.getItem('token') || '' : ''
    const cacheKey = `${token}:${universityId}:${selectedTimeframe.value}`
    const cached = !force ? analyticsCache.get(cacheKey) : null
    if (cached && Date.now() - cached.fetchedAt < ANALYTICS_CACHE_TTL_MS) {
      analyticsData.value = cached.data
      errorMessage.value = ''
      isLoading.value = false
      return
    }

    const requestId = ++activeAnalyticsRequestId
    isLoading.value = true
    errorMessage.value = ''
    try {
      const response = await fetch(
        `${API_BASE}/institution/my-schools/${universityId}/analytics?timeframe=${selectedTimeframe.value}`,
        {
          headers: authHeaders(),
        },
      )

      if (requestId !== activeAnalyticsRequestId) return

      if (response.ok) {
        const data = await response.json()
        if (requestId !== activeAnalyticsRequestId) return
        analyticsData.value = data
        analyticsCache.set(cacheKey, { data, fetchedAt: Date.now() })
        errorMessage.value = ''
      } else {
        const errJson = await response.json().catch(() => ({}))
        if (requestId !== activeAnalyticsRequestId) return
        analyticsData.value = null
        errorMessage.value = errJson.message || 'Analytics data is currently unavailable for this institution.'
      }
    } catch (err) {
      if (requestId !== activeAnalyticsRequestId) return
      analyticsData.value = null
      errorMessage.value = err.message || 'Network error loading analytics data.'
    } finally {
      if (requestId === activeAnalyticsRequestId) {
        isLoading.value = false
      }
    }
  }

  watch(
    () => [toValue(universityIdSource), selectedTimeframe.value],
    () => {
      fetchAnalytics()
    },
    { immediate: true },
  )

  return {
    selectedTimeframe,
    timeframeOptions: TIMEFRAME_OPTIONS,
    selectedTimeframeLabel,
    isLoading,
    analyticsData,
    errorMessage,
    maxTrendViews,
    fetchAnalytics,
    formatNumber,
  }
}

