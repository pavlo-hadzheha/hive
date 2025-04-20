/**
 * Creates a duplicate-free version of an array, using an iteratee function to determine uniqueness.
 * The iteratee is invoked with one argument: (value).
 * The first occurrence of each unique element is kept.
 * @param {Array} array - The array to inspect
 * @param {Function|string} iteratee - The iteratee invoked per element to generate the criterion by which uniqueness is computed
 * @returns {Array} Returns the new duplicate free array
 */
export function uniqBy(array, iteratee) {
  if (!Array.isArray(array)) {
    return []
  }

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

/**
 * Creates an object composed of keys generated from the results of running each element of collection through iteratee.
 * The corresponding value of each key is an array of elements responsible for generating the key.
 * The iteratee is invoked with one argument: (value).
 * @param {Array} collection - The collection to iterate over
 * @param {Function|string} iteratee - The iteratee to transform keys
 * @returns {Object} Returns the composed aggregate object
 */
export function groupBy(collection, iteratee) {
  if (!Array.isArray(collection)) {
    return {}
  }

  const iterateeFn = typeof iteratee === 'string' ? (val) => val[iteratee] : iteratee

  return collection.reduce((result, value) => {
    const key = iterateeFn(value)

    if (!result[key]) {
      result[key] = []
    }

    result[key].push(value)
    return result
  }, {})
}

/**
 * Gets the maximum value from an array using the iteratee function for comparison
 * @param {Array} array - The array to iterate over
 * @param {Function|string} iteratee - The iteratee to transform values
 * @returns {*} Returns the maximum value
 */
export function maxBy(array, iteratee) {
  if (!Array.isArray(array) || array.length === 0) {
    return undefined
  }

  const iterateeFn = typeof iteratee === 'string' ? (val) => val[iteratee] : iteratee

  return array.reduce((max, current) => {
    return iterateeFn(current) > iterateeFn(max) ? current : max
  }, array[0])
}
