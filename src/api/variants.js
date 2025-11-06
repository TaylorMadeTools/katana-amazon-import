// api/variants.js
// Centralized Katana Variant API functions

import {
  getApiKey,
  paginatedFetch,
  apiRequest,
  validateApiKey,
} from "../utils/apiHelpers.js";

/**
 * Fetch all variants with pagination
 * @param {string} apiKey - Katana API key
 * @param {Object} options - Options for the fetch
 * @param {number} options.limit - Items per page (default: 250, max: 250)
 * @param {boolean} options.includeDeleted - Include deleted variants (default: false)
 * @param {Function} options.onProgress - Progress callback function
 * @returns {Promise<Array>} Array of all variants
 */
export async function fetchAllVariants(apiKey = null, options = {}) {
  if (!apiKey) {
    apiKey = await getApiKey();
  }

  validateApiKey(apiKey);

  return await paginatedFetch(
    "https://api.katanamrp.com/v1/variants",
    apiKey,
    options
  );
}

/**
 * Get a specific variant by ID
 * @param {string} variantId - Variant ID
 * @param {string} apiKey - Katana API key
 * @returns {Promise<Object>} Variant data
 */
export async function fetchVariantById(variantId, apiKey = null) {
  if (!apiKey) {
    apiKey = await getApiKey();
  }

  validateApiKey(apiKey);

  return await apiRequest(
    `https://api.katanamrp.com/v1/variants/${variantId}`,
    "GET",
    apiKey
  );
}

/**
 * Create a new variant
 * @param {Object} variantData - Variant data to create
 * @param {string} apiKey - Katana API key
 * @returns {Promise<Object>} Created variant object
 */
export async function createVariant(variantData, apiKey = null) {
  if (!apiKey) {
    apiKey = await getApiKey();
  }

  validateApiKey(apiKey);

  return await apiRequest(
    "https://api.katanamrp.com/v1/variants",
    "POST",
    apiKey,
    variantData
  );
}

/**
 * Update an existing variant
 * @param {string} variantId - Variant ID to update
 * @param {Object} variantData - Variant data to update
 * @param {string} apiKey - Katana API key
 * @returns {Promise<Object>} Updated variant object
 */
export async function updateVariant(variantId, variantData, apiKey = null) {
  if (!apiKey) {
    apiKey = await getApiKey();
  }

  validateApiKey(apiKey);

  return await apiRequest(
    `https://api.katanamrp.com/v1/variants/${variantId}`,
    "PATCH",
    apiKey,
    variantData
  );
}

/**
 * Delete a variant
 * @param {string} variantId - Variant ID to delete
 * @param {string} apiKey - Katana API key
 * @returns {Promise<Object>} Deletion result
 */
export async function deleteVariant(variantId, apiKey = null) {
  if (!apiKey) {
    apiKey = await getApiKey();
  }

  validateApiKey(apiKey);

  return await apiRequest(
    `https://api.katanamrp.com/v1/variants/${variantId}`,
    "DELETE",
    apiKey
  );
}
