// utils/apiHelpers.js
// Common API utilities following Katana API best practices

/**
 * Get API key from the available sources
 */
export async function getApiKey() {
  if (window.getApiKeyPlain) {
    return await window.getApiKeyPlain();
  } else if (typeof getApiKeyPlain === "function") {
    return await getApiKeyPlain();
  }
  throw new Error("API key not available");
}

/**
 * Get standard headers for API requests
 * @param {string} apiKey - Katana API key
 * @returns {Object} Headers object
 */
export function getAuthHeaders(apiKey) {
  return {
    accept: "application/json",
    Authorization: `Bearer ${apiKey}`,
  };
}

/**
 * Get headers for POST/PATCH requests
 * @param {string} apiKey - Katana API key
 * @returns {Object} Headers object with Content-Type
 */
export function getPostHeaders(apiKey) {
  return {
    accept: "application/json",
    "Content-Type": "application/json",
    Authorization: `Bearer ${apiKey}`,
  };
}

/**
 * Handle API response and extract error information
 * @param {Response} response - Fetch response object
 * @param {string} context - Context for error reporting
 * @returns {Promise<Object>} Parsed JSON response
 * @throws {Error} Detailed error with Katana API error structure
 */
export async function handleApiResponse(response, context = "API request") {
  // Check for rate limiting (429) first
  if (response.status === 429) {
    const retryAfter = response.headers.get("Retry-After");
    const retrySeconds = retryAfter ? parseInt(retryAfter) : 60;
    throw new Error(
      `Rate limit exceeded for ${context}. Retry after ${retrySeconds} seconds.`
    );
  }

  // For successful responses, return the JSON
  if (response.ok) {
    return await response.json();
  }

  // For error responses, extract Katana's error structure
  let errorDetails;
  try {
    errorDetails = await response.json();
  } catch {
    // If JSON parsing fails, create a generic error
    errorDetails = {
      error: {
        statusCode: response.status,
        name: "HttpError",
        message: response.statusText || "Unknown error",
        code: "HTTP_ERROR",
      },
    };
  }

  // Extract error information following Katana's error structure
  const error = errorDetails.error || errorDetails;
  const statusCode = error.statusCode || response.status;
  const name = error.name || "ApiError";
  const message = error.message || response.statusText || "Unknown error";
  const code = error.code || "UNKNOWN_ERROR";
  const details = error.details || null;

  // Create detailed error message
  let errorMessage = `${context} failed: ${message} (${statusCode})`;
  if (code) errorMessage += ` [Code: ${code}]`;
  if (details && Array.isArray(details)) {
    const validationErrors = details
      .map((d) => `${d.path}: ${d.message}`)
      .join(", ");
    errorMessage += ` Validation errors: ${validationErrors}`;
  }

  const apiError = new Error(errorMessage);
  apiError.statusCode = statusCode;
  apiError.code = code;
  apiError.name = name;
  apiError.details = details;
  throw apiError;
}

/**
 * Check rate limit headers and log information
 * @param {Response} response - Fetch response object
 * @param {string} context - Context for logging
 */
export function checkRateLimit(response, context = "API request") {
  const limit = response.headers.get("X-RateLimit-Limit");
  const remaining = response.headers.get("X-RateLimit-Remaining");
  const reset = response.headers.get("X-RateLimit-Reset");

  if (limit && remaining) {
    // Log warning if we're getting close to rate limit
    const remainingRequests = parseInt(remaining);
    const totalLimit = parseInt(limit);

    if (remainingRequests <= 5) {
      console.warn(
        `[${context}] Rate limit warning: ${remainingRequests}/${totalLimit} requests remaining`
      );
      if (reset) {
        const resetTime = new Date(parseInt(reset));
        console.warn(`Rate limit resets at: ${resetTime.toISOString()}`);
      }
    }
  }
}

/**
 * Extract pagination metadata from response headers
 * @param {Response} response - Fetch response object
 * @returns {Object|null} Pagination metadata with structure:
 *   {total_records, total_pages, offset, page, first_page, last_page} or null
 */
export function getPaginationMetadata(response) {
  const paginationHeader = response.headers.get("X-Pagination");
  if (paginationHeader) {
    try {
      return JSON.parse(paginationHeader);
    } catch (error) {
      console.warn("Failed to parse pagination metadata:", error);
    }
  }
  return null;
}

/**
 * Optimized pagination that respects rate limits and uses pagination metadata
 * @param {string} baseUrl - Base URL for the API endpoint
 * @param {string} apiKey - Katana API key
 * @param {Object} options - Options for pagination
 * @param {number} options.limit - Items per page (default: 250, max: 250)
 * @param {boolean} options.includeDeleted - Include deleted items
 * @param {Object} options.filters - Additional query parameters
 * @param {Function} options.onProgress - Progress callback (totalFetched, totalRecords)
 * @returns {Promise<Array>} Array of all items
 */
export async function paginatedFetch(baseUrl, apiKey, options = {}) {
  const {
    limit = 250,
    includeDeleted = false,
    filters = {},
    onProgress = null,
    extend = null,
  } = options;

  // Ensure limit doesn't exceed Katana's maximum
  const actualLimit = Math.min(limit, 250);

  if (!apiKey) {
    apiKey = await getApiKey();
  }

  if (!apiKey || apiKey === "__SESSION_EXPIRED__") {
    throw new Error("Missing or expired API key");
  }

  const allItems = [];
  let page = 1;
  let totalRecords = null;

  while (true) {
    // Build query parameters
    const queryParams = new URLSearchParams({
      page: page.toString(),
      limit: actualLimit.toString(),
      include_deleted: includeDeleted.toString(),
      ...filters,
    });

    // Add extend parameter if provided
    if (extend) {
      queryParams.set("extend", extend);
    }

    const url = `${baseUrl}?${queryParams}`;

    const response = await fetch(url, {
      method: "GET",
      headers: getAuthHeaders(apiKey),
    });

    // Check rate limit headers
    checkRateLimit(response, `Paginated fetch page ${page}`);

    // Handle the response
    const data = await handleApiResponse(response, `Fetch page ${page}`);
    const items = data.data || [];

    // Get pagination metadata from headers
    const paginationMeta = getPaginationMetadata(response);
    if (paginationMeta && totalRecords === null) {
      totalRecords = paginationMeta.total_records;
    }

    allItems.push(...items);

    // Call progress callback if provided
    if (onProgress && typeof onProgress === "function") {
      onProgress(allItems.length, totalRecords || allItems.length);
    }

    // Primary check: if we got fewer items than requested, we're done
    // This is the most reliable method for pagination
    if (items.length < actualLimit) {
      break;
    }

    // Secondary check using Katana's X-Pagination header (last_page boolean)
    // This provides additional validation when headers are available
    if (paginationMeta && paginationMeta.last_page === true) {
      break;
    }

    // Rate limiting - wait 1 second between requests to stay under 60 req/min
    await new Promise((resolve) => setTimeout(resolve, 1000));
    page++;
  }

  return allItems;
}

// Rate limiting state - tracks last request time per method
let lastRequestTimes = {
  GET: 0,
  POST: 0,
  PATCH: 0,
  DELETE: 0,
};

/**
 * Apply rate limiting delay based on method and Katana's limits
 * POST/PATCH requests are more expensive, so we add extra delays
 * @param {string} method - HTTP method
 */
async function applyRateLimit(method) {
  const now = Date.now();
  const lastTime = lastRequestTimes[method] || 0;

  // Katana allows 60 requests per minute = 1 request per second
  // Using 1 second for all operations with retry logic as safety net
  const minInterval = 1000;

  const timeSinceLastRequest = now - lastTime;

  if (timeSinceLastRequest < minInterval) {
    const delayNeeded = minInterval - timeSinceLastRequest;
    console.log(
      `[Rate Limit] Waiting ${delayNeeded}ms before ${method} request`
    );
    await new Promise((resolve) => setTimeout(resolve, delayNeeded));
  }

  lastRequestTimes[method] = Date.now();
}

/**
 * Make a single API request with proper error handling and rate limiting
 * @param {string} url - Full URL for the request
 * @param {string} method - HTTP method (GET, POST, PATCH, DELETE)
 * @param {string} apiKey - Katana API key
 * @param {Object} body - Request body for POST/PATCH requests
 * @param {string} context - Context for error reporting
 * @param {boolean} skipRateLimit - Skip automatic rate limiting (default: false)
 * @returns {Promise<Object>} Response data
 */
export async function apiRequest(
  url,
  method,
  apiKey,
  body = null,
  context = "API request",
  skipRateLimit = false
) {
  if (!apiKey) {
    apiKey = await getApiKey();
  }

  if (!apiKey || apiKey === "__SESSION_EXPIRED__") {
    throw new Error("Missing or expired API key");
  }

  // Apply rate limiting unless explicitly skipped
  if (!skipRateLimit) {
    await applyRateLimit(method);
  }

  const options = {
    method,
    headers:
      method === "GET" || method === "DELETE"
        ? getAuthHeaders(apiKey)
        : getPostHeaders(apiKey),
  };

  if (body && (method === "POST" || method === "PATCH")) {
    options.body = JSON.stringify(body);
  }

  let retryCount = 0;
  const maxRetries = 3;

  while (retryCount <= maxRetries) {
    try {
      const response = await fetch(url, options);

      // Check rate limit headers
      checkRateLimit(response, context);

      // Handle 429 (Rate Limited) with exponential backoff
      if (response.status === 429) {
        const retryAfter = response.headers.get("Retry-After");
        const retrySeconds = retryAfter
          ? parseInt(retryAfter)
          : Math.pow(2, retryCount) * 2;

        if (retryCount < maxRetries) {
          console.log(
            `[Rate Limited] ${context} - Retry ${
              retryCount + 1
            }/${maxRetries} after ${retrySeconds}s`
          );
          await new Promise((resolve) =>
            setTimeout(resolve, retrySeconds * 1000)
          );
          retryCount++;
          continue;
        }
      }

      // Handle the response (will throw on errors)
      return await handleApiResponse(response, context);
    } catch (error) {
      // If it's a rate limit error and we have retries left, continue the loop
      if (error.statusCode === 429 && retryCount < maxRetries) {
        const retrySeconds = Math.pow(2, retryCount) * 2;
        console.log(
          `[Rate Limited] ${context} - Retry ${
            retryCount + 1
          }/${maxRetries} after ${retrySeconds}s`
        );
        await new Promise((resolve) =>
          setTimeout(resolve, retrySeconds * 1000)
        );
        retryCount++;
        continue;
      }

      // For other errors or if we've exhausted retries, throw the error
      throw error;
    }
  }
}

/**
 * Utility to validate API key before making requests
 * @param {string} apiKey - API key to validate
 * @throws {Error} If API key is invalid
 */
export function validateApiKey(apiKey) {
  if (!apiKey || apiKey === "__SESSION_EXPIRED__") {
    throw new Error("Missing or expired API key");
  }
  if (typeof apiKey !== "string" || apiKey.trim().length === 0) {
    throw new Error("Invalid API key format");
  }
}
