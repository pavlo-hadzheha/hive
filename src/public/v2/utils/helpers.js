export function uniqBy(array, iteratee) {
  if (!Array.isArray(array)) return []

  const iterateeFn = typeof iteratee === 'string' ? (val) => val[iteratee] : iteratee
  const seen = new Map()
  const result = []

  for (const item of array) {
    const computed = iterateeFn(item)
    if (!seen.has(computed)) {
      seen.set(computed, true)
      result.push(item)
    }
  }

  return result
}

export function groupBy(collection, iteratee) {
  if (!Array.isArray(collection)) return {}

  const iterateeFn = typeof iteratee === 'string' ? (val) => val[iteratee] : iteratee

  return collection.reduce((result, value) => {
    const key = iterateeFn(value)
    if (!result[key]) result[key] = []
    result[key].push(value)
    return result
  }, {})
}

export function maxBy(array, iteratee) {
  if (!Array.isArray(array) || array.length === 0) return undefined

  const iterateeFn = typeof iteratee === 'string' ? (val) => val[iteratee] : iteratee

  return array.reduce((max, current) => {
    return iterateeFn(current) > iterateeFn(max) ? current : max
  }, array[0])
}
