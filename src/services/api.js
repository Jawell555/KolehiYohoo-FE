/**
 * Centralized API Client for KolehiYohoo
 * Provides standardized headers, token injection, and error handling.
 */

const API_BASE = import.meta.env?.VITE_API_BASE_URL || '/api'

let unauthorizedHandler = null
let authenticatedActivityHandler = null

export function setUnauthorizedHandler(fn) {
  unauthorizedHandler = fn
}

export function setAuthenticatedActivityHandler(fn) {
  authenticatedActivityHandler = fn
}

export function getAuthToken() {
  if (typeof localStorage === 'undefined') return null
  try {
    return localStorage.getItem('token')
  } catch {
    return null
  }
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
  try {
    localStorage.removeItem('token')
  } catch {
    // Storage can be disabled by browser policy.
  }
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
  if (options.signal?.aborted) throw new DOMException('Request aborted', 'AbortError')
  const url = endpoint.startsWith('http') ? endpoint : `${API_BASE}${endpoint}`
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData

  const { timeout: timeoutOption, responseType = 'json', ...fetchOptions } = options
  const requestToken = getAuthToken()
  const config = {
    ...fetchOptions,
    headers: buildHeaders(options.headers || {}, isFormData),
  }
  // Never attach this application's bearer token to another service's origin.
  if (typeof window !== 'undefined' && /^https?:/i.test(endpoint)) {
    const apiOrigin = new URL(API_BASE, window.location.href).origin
    if (new URL(endpoint).origin !== apiOrigin) {
      delete config.headers.Authorization
      delete config.headers.authorization
    }
  }

  if (config.body && typeof config.body === 'object' && !isFormData) {
    config.body = JSON.stringify(config.body)
  }

  const timeoutMs = timeoutOption ?? 15000
  const controller = new AbortController()
  let isTimedOut = false
  const timer = setTimeout(() => {
    isTimedOut = true
    controller.abort()
  }, timeoutMs)

  const forwardAbort = () => controller.abort()
  options.signal?.addEventListener('abort', forwardAbort, { once: true })
  config.signal = controller.signal

  try {
    const res = await fetch(url, config)
    const contentType = res.headers.get('content-type') || ''
    const isJson = contentType.includes('application/json') || contentType.includes('+json')
    // Keep HTTP failures meaningful even when a proxy returns HTML or invalid JSON.
    let data = null
    if (res.status !== 204 && res.status !== 205) {
      if (res.ok && responseType === 'blob') {
        data = await res.blob()
      } else if (isJson) {
        try {
          data = await res.json()
        } catch (cause) {
          if (cause.name === 'AbortError') throw cause
          if (res.ok) {
            const error = new Error('The server returned an invalid response. Please try again.')
            error.status = res.status
            error.code = 'INVALID_RESPONSE'
            throw error
          }
        }
      } else if (res.ok && responseType === 'json') {
        const error = new Error('The server returned an invalid response. Please try again.')
        error.status = res.status
        error.code = 'INVALID_RESPONSE'
        throw error
      } else {
        data = await res.text()
      }
    }

    if (!res.ok) {
      if (res.status === 401 && requestToken && config.headers.Authorization === `Bearer ${requestToken}` && requestToken === getAuthToken() && unauthorizedHandler) {
        unauthorizedHandler(data)
      }

      const message = (typeof data === 'object' && data?.message) ? data.message : `Request failed with status ${res.status}`
      const error = new Error(message)
      error.status = res.status
      error.data = data
      error.retryAfter = res.headers.get('retry-after')
      throw error
    }

    if (requestToken && config.headers.Authorization === `Bearer ${requestToken}` && requestToken === getAuthToken() && authenticatedActivityHandler) {
      authenticatedActivityHandler()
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
    options.signal?.removeEventListener('abort', forwardAbort)
  }
}

export const api = {
  get: (endpoint, options = {}) => apiClient(endpoint, { ...options, method: 'GET' }),
  post: (endpoint, body, options = {}) => apiClient(endpoint, { ...options, method: 'POST', body }),
  put: (endpoint, body, options = {}) => apiClient(endpoint, { ...options, method: 'PUT', body }),
  delete: (endpoint, options = {}) => apiClient(endpoint, { ...options, method: 'DELETE' }),
}

export default api
