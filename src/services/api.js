/**
 * Centralized API Client for KolehiYohoo
 * Provides standardized headers, token injection, and error handling.
 */

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api'

let unauthorizedHandler = null

export function setUnauthorizedHandler(fn) {
  unauthorizedHandler = fn
}

export function getAuthToken() {
  if (typeof localStorage === 'undefined') return null
  return localStorage.getItem('token')
}

export function setAuthToken(token) {
  if (typeof localStorage === 'undefined') return
  if (token) {
    localStorage.setItem('token', token)
  } else {
    localStorage.removeItem('token')
  }
}

export function removeAuthToken() {
  if (typeof localStorage === 'undefined') return
  localStorage.removeItem('token')
}

export function buildHeaders(customHeaders = {}, isFormData = false) {
  const headers = {
    Accept: 'application/json',
    ...customHeaders,
  }

  if (!isFormData && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json'
  }

  const token = getAuthToken()
  if (token && !headers.Authorization) {
    headers.Authorization = `Bearer ${token}`
  }

  return headers
}

export async function apiClient(endpoint, options = {}) {
  const url = endpoint.startsWith('http') ? endpoint : `${API_BASE}${endpoint}`
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData

  const config = {
    ...options,
    headers: buildHeaders(options.headers || {}, isFormData),
  }

  if (config.body && typeof config.body === 'object' && !isFormData) {
    config.body = JSON.stringify(config.body)
  }

  const timeoutMs = options.timeout ?? 15000
  const controller = new AbortController()
  let isTimedOut = false
  const timer = setTimeout(() => {
    isTimedOut = true
    controller.abort()
  }, timeoutMs)

  if (options.signal) {
    options.signal.addEventListener('abort', () => controller.abort())
  }
  config.signal = controller.signal

  try {
    const res = await fetch(url, config)
    const isJson = (res.headers.get('content-type') || '').includes('application/json')
    const data = isJson ? await res.json().catch(() => ({})) : await res.text()

    if (!res.ok) {
      if (res.status === 401 && unauthorizedHandler) {
        unauthorizedHandler(data)
      }

      const message = (typeof data === 'object' && data?.message) ? data.message : `Request failed with status ${res.status}`
      const error = new Error(message)
      error.status = res.status
      error.data = data
      throw error
    }

    return data
  } catch (err) {
    if (err.name === 'AbortError' && isTimedOut) {
      const timeoutError = new Error('Request timed out. Please try again.')
      timeoutError.status = 408
      throw timeoutError
    }
    if (err.name === 'AbortError') {
      throw err
    }
    if (err.status !== undefined) {
      throw err
    }
    const networkError = new Error('Network error. Please check your internet connection.')
    networkError.status = 0
    networkError.cause = err
    throw networkError
  } finally {
    clearTimeout(timer)
  }
}

export const api = {
  get: (endpoint, options = {}) => apiClient(endpoint, { ...options, method: 'GET' }),
  post: (endpoint, body, options = {}) => apiClient(endpoint, { ...options, method: 'POST', body }),
  put: (endpoint, body, options = {}) => apiClient(endpoint, { ...options, method: 'PUT', body }),
  delete: (endpoint, options = {}) => apiClient(endpoint, { ...options, method: 'DELETE' }),
}

export default api
