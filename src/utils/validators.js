/**
 * Form Validation Utilities for KolehiYohoo
 * Provides consistent validation logic and user-friendly error messages.
 */

export function isValidEmail(email) {
  if (!email || typeof email !== 'string') return false
  // Standard email validation pattern
  const re = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/
  return re.test(email.trim())
}

export function validateEmailField(value, label = 'email address') {
  const trimmed = (value || '').trim()
  if (!trimmed) {
    return `Please enter your ${label}.`
  }
  if (!isValidEmail(trimmed)) {
    return 'Please enter a valid email address (e.g. name@example.com).'
  }
  return ''
}

export function validatePasswordField(value, { isNew = false, minLength = 8 } = {}) {
  if (!value) {
    return 'Please enter your password.'
  }
  if (isNew && value.length < minLength) {
    return `Password must be at least ${minLength} characters.`
  }
  return ''
}

export function validateConfirmPasswordField(confirmPassword, password) {
  if (!confirmPassword) {
    return 'Please confirm your password.'
  }
  if (confirmPassword !== password) {
    return 'Passwords do not match.'
  }
  return ''
}

export function validateNameField(value, fieldLabel = 'first name', minLength = 2) {
  const trimmed = (value || '').trim()
  if (!trimmed) {
    return `Please enter your ${fieldLabel.toLowerCase()}.`
  }
  if (trimmed.length < minLength) {
    return `${fieldLabel} must be at least ${minLength} characters.`
  }
  return ''
}

export function validateRequiredField(value, fieldLabel = 'this field') {
  const trimmed = (value || '').trim()
  if (!trimmed) {
    return `Please enter your ${fieldLabel.toLowerCase()}.`
  }
  return ''
}

export function validatePhoneField(value) {
  const digits = (value || '').replace(/\D/g, '')
  if (!digits) {
    return 'Please enter your contact phone number.'
  }
  if (digits.length < 10 || digits.length > 11) {
    return 'Please enter a valid 11-digit phone number (e.g. 09123456789).'
  }
  return ''
}
