const LEAFLET_BASE = 'https://unpkg.com/leaflet@1.9.4/dist'
const LEAFLET_CSS_HASH = 'sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY='
const LEAFLET_JS_HASH = 'sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo='

export function loadLeaflet() {
  if (window.L) return Promise.resolve(window.L)
  if (window.__leafletPromise) return window.__leafletPromise

  window.__leafletPromise = new Promise((resolve, reject) => {
    let cssDone = false
    let jsDone = false

    function checkReady() {
      if (cssDone && jsDone) {
        resolve(window.L)
      }
    }

    const existingCss = document.querySelector('link[href*="leaflet.css"]')
    if (existingCss) {
      cssDone = true
    } else {
      const css = document.createElement('link')
      css.rel = 'stylesheet'
      css.href = `${LEAFLET_BASE}/leaflet.css`
      css.integrity = LEAFLET_CSS_HASH
      css.crossOrigin = ''
      css.onload = () => {
        cssDone = true
        checkReady()
      }
      css.onerror = () => {
        cssDone = true
        checkReady()
      }
      document.head.appendChild(css)
    }

    const script = document.createElement('script')
    script.src = `${LEAFLET_BASE}/leaflet.js`
    script.integrity = LEAFLET_JS_HASH
    script.crossOrigin = ''
    script.onload = () => {
      jsDone = true
      checkReady()
    }
    script.onerror = () => {
      window.__leafletPromise = null
      reject(new Error('Leaflet failed to load'))
    }
    document.head.appendChild(script)
  })
  return window.__leafletPromise
}
