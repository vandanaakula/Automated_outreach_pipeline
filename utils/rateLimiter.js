const logger = require('./logger');

/**
 * Wraps an async function with retry logic and exponential backoff.
 * Retries only on HTTP 429 (Too Many Requests) responses.
 *
 * @param {Function} fn - Async function to execute (should return a promise)
 * @param {number} maxRetries - Maximum number of retry attempts (default: 3)
 * @returns {Promise<*>} - The resolved value from the async function
 */
async function withRetry(fn, maxRetries = 3) {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      const status = err.response ? err.response.status : null;

      // Only retry on 429 Too Many Requests
      if (status === 429 && attempt < maxRetries) {
        const delay = attempt * 10000; // 10s, 20s, 30s, 40s...
        logger.warning(`Rate limited (429). Retry ${attempt}/${maxRetries} in ${delay / 1000}s...`);
        await new Promise(resolve => setTimeout(resolve, delay));
      } else {
        // Not a 429 or final attempt — rethrow
        throw err;
      }
    }
  }
}

module.exports = { withRetry };
