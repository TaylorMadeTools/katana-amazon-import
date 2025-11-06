// api/locations.js
// Centralized Katana Locations API functions

import {
  getApiKey,
  paginatedFetch,
  apiRequest,
  validateApiKey,
} from "../utils/apiHelpers.js";

/**
 * Fetch all locations
 * @param {string} apiKey - Katana API key
 * @param {Object} options - Options for the fetch (currently unused, kept for compatibility)
 * @returns {Promise<Object>} Response object with data array containing all locations
 */
export async function fetchAllLocations(apiKey = null, options = {}) {
  if (!apiKey) {
    apiKey = await getApiKey();
  }

  validateApiKey(apiKey);

  return await apiRequest(
    "https://api.katanamrp.com/v1/locations",
    "GET",
    apiKey
  );
}

/**
 * Get a specific location by ID
 * @param {string} locationId - Location ID
 * @param {string} apiKey - Katana API key
 * @returns {Promise<Object>} Location data
 */
export async function fetchLocationById(locationId, apiKey = null) {
  if (!apiKey) {
    apiKey = await getApiKey();
  }

  validateApiKey(apiKey);

  return await apiRequest(
    `https://api.katanamrp.com/v1/locations/${locationId}`,
    "GET",
    apiKey
  );
}

/**
 * Create a new location
 * @param {Object} locationData - Location data to create
 * @param {string} locationData.name - Name of the location
 * @param {string} locationData.legal_name - Legal name of the location
 * @param {boolean} locationData.is_primary - Whether this is the primary location
 * @param {boolean} locationData.sales_allowed - Whether sales are allowed at this location
 * @param {boolean} locationData.purchase_allowed - Whether purchases are allowed at this location
 * @param {boolean} locationData.manufacturing_allowed - Whether manufacturing is allowed at this location
 * @param {string} apiKey - Katana API key
 * @returns {Promise<Object>} Created location data
 */
export async function createLocation(locationData, apiKey = null) {
  if (!apiKey) {
    apiKey = await getApiKey();
  }

  validateApiKey(apiKey);

  return await apiRequest(
    "https://api.katanamrp.com/v1/locations",
    "POST",
    apiKey,
    locationData
  );
}

/**
 * Update a location
 * @param {string} locationId - Location ID to update
 * @param {Object} locationData - Location data to update
 * @param {string} apiKey - Katana API key
 * @returns {Promise<Object>} Updated location data
 */
export async function updateLocation(locationId, locationData, apiKey = null) {
  if (!apiKey) {
    apiKey = await getApiKey();
  }

  validateApiKey(apiKey);

  return await apiRequest(
    `https://api.katanamrp.com/v1/locations/${locationId}`,
    "PUT",
    apiKey,
    locationData
  );
}

/**
 * Delete a location
 * @param {string} locationId - Location ID to delete
 * @param {string} apiKey - Katana API key
 * @returns {Promise<void>}
 */
export async function deleteLocation(locationId, apiKey = null) {
  if (!apiKey) {
    apiKey = await getApiKey();
  }

  validateApiKey(apiKey);

  return await apiRequest(
    `https://api.katanamrp.com/v1/locations/${locationId}`,
    "DELETE",
    apiKey
  );
}

/**
 * Get the primary location
 * @param {string} apiKey - Katana API key
 * @returns {Promise<Object|null>} Primary location data or null if not found
 */
export async function fetchPrimaryLocation(apiKey = null) {
  const result = await fetchAllLocations(apiKey);
  const locations = result.data || [];
  return locations.find((location) => location.is_primary) || null;
}
