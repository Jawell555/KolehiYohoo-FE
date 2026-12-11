const PROGRAM_START = /^(?:bachelor|bacherlor|bs\b|b\.s\.\b|ba\b|ab\b|bit\b|beed\b|bece\b|bsned\b|bsne\b|bpe\b|blis\b|bsed\b|emap\b)/i

function splitOutsideParentheses(text) {
  const parts = []
  let start = 0
  let depth = 0

  for (let index = 0; index < text.length; index++) {
    if (text[index] === '(') depth++
    if (text[index] === ')') depth = Math.max(0, depth - 1)
    if (text[index] === ',' && depth === 0) {
      parts.push(text.slice(start, index).trim())
      start = index + 1
    }
  }

  if (start < text.length) parts.push(text.slice(start).trim())
  return parts.filter(Boolean)
}

export function parseBulkCourses(text) {
  const cleaned = text.replace(/[“”"]/g, '\n')
  const lines = cleaned
    .split(/\n+/)
    .map((line) => line.trim().replace(/^(?:[-*•]|\d+[.)])\s*/, ''))
    .filter(Boolean)
  const items = []
  let currentCategory = 'General'

  for (const line of lines) {
    let categoryName = currentCategory
    let courseText = line
    const colonIndex = line.indexOf(':')

    if (colonIndex > 0 && !PROGRAM_START.test(line)) {
      currentCategory = line.slice(0, colonIndex).trim()
      categoryName = currentCategory
      courseText = line.slice(colonIndex + 1).trim()
    } else if (!PROGRAM_START.test(line)) {
      currentCategory = line
      continue
    }

    for (const courseName of splitOutsideParentheses(courseText)) {
      const name = courseName.replace(/^['\s]+|[;"'\s]+$/g, '').trim()
      if (name.length >= 2) {
        items.push({
          course_name: name,
          category_name: categoryName || 'General',
          completion_year: 4,
        })
      }
    }
  }

  return items
}

export function normalizeCourseName(name) {
  return String(name || '').trim().replace(/\s+/g, ' ').toLowerCase()
}
