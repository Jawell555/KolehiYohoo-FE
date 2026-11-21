let cloudinaryPromise = null

export function loadCloudinary() {
  if (typeof window === 'undefined') return Promise.resolve(null)
  if (window.cloudinary) return Promise.resolve(window.cloudinary)
  if (cloudinaryPromise) return cloudinaryPromise

  cloudinaryPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector('script[src*="upload-widget.cloudinary.com"]')
    if (existing) {
      if (window.cloudinary) {
        resolve(window.cloudinary)
        return
      }
      existing.addEventListener('load', () => resolve(window.cloudinary))
      existing.addEventListener('error', () => reject(new Error('Cloudinary widget failed to load')))
      return
    }

    const script = document.createElement('script')
    script.src = 'https://upload-widget.cloudinary.com/global/all.js'
    script.async = true
    script.onload = () => resolve(window.cloudinary)
    script.onerror = () => {
      cloudinaryPromise = null
      reject(new Error('Failed to load Cloudinary upload widget'))
    }
    document.head.appendChild(script)
  })

  return cloudinaryPromise
}
