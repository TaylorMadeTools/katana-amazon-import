// api/customers.js
// Centralized Katana Customer API functions

import {
  getApiKey,
  paginatedFetch,
  apiRequest,
  validateApiKey,
} from "../utils/apiHelpers.js";

/**
 * Fetch all customers with pagination
 * @param {string} apiKey - Katana API key
 * @param {Object} options - Options for the fetch
 * @param {number} options.limit - Items per page (default: 250, max: 250)
 * @param {boolean} options.includeDeleted - Include deleted customers (default: false)
 * @param {Function} options.onProgress - Progress callback function
 * @returns {Promise<Array>} Array of all customers
 */
export async function fetchAllCustomers(apiKey = null, options = {}) {
  if (!apiKey) {
    apiKey = await getApiKey();
  }

  validateApiKey(apiKey);

  return await paginatedFetch(
    "https://api.katanamrp.com/v1/customers",
    apiKey,
    options
  );
}

/**
 * Get a specific customer by ID
 * @param {string} customerId - Customer ID
 * @param {string} apiKey - Katana API key
 * @returns {Promise<Object>} Customer data
 */
export async function fetchCustomerById(customerId, apiKey = null) {
  if (!apiKey) {
    apiKey = await getApiKey();
  }

  validateApiKey(apiKey);

  return await apiRequest(
    `https://api.katanamrp.com/v1/customers/${customerId}`,
    "GET",
    apiKey
  );
}

/**
 * Create a new customer
 * @param {Object} customerData - Customer data to create
 * @param {string} apiKey - Katana API key
 * @returns {Promise<Object>} Created customer object
 */
export async function createCustomer(customerData, apiKey = null) {
  if (!apiKey) {
    apiKey = await getApiKey();
  }

  validateApiKey(apiKey);

  return await apiRequest(
    "https://api.katanamrp.com/v1/customers",
    "POST",
    apiKey,
    customerData
  );
}

/**
 * Update an existing customer
 * @param {string} customerId - Customer ID to update
 * @param {Object} customerData - Customer data to update
 * @param {string} apiKey - Katana API key
 * @returns {Promise<Object>} Updated customer object
 */
export async function updateCustomer(customerId, customerData, apiKey = null) {
  if (!apiKey) {
    apiKey = await getApiKey();
  }

  validateApiKey(apiKey);

  return await apiRequest(
    `https://api.katanamrp.com/v1/customers/${customerId}`,
    "PATCH",
    apiKey,
    customerData
  );
}
