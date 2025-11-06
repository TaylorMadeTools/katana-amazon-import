import { apiRequest, getApiKey, validateApiKey } from "../utils/apiHelpers.js";

/**
 * Fetch all tax rates
 * @param {string} apiKey - Katana API key
 * @returns {Promise<Object>} Response object with data array containing all tax rates
 */
export async function listAllTaxRates(apiKey = null) {
  if (!apiKey) {
    apiKey = await getApiKey();
  }

  validateApiKey(apiKey);

  return await apiRequest(
    "https://api.katanamrp.com/v1/tax_rates",
    "GET",
    apiKey
  );
}

/**
 * Create a new tax rate
 * @param {string} taxName - Name of the tax rate
 * @param {number} taxRate - Tax rate as percentage (e.g., 8.25 for 8.25%)
 * @param {string} apiKey - Katana API key
 * @returns {Promise<Object>} Response object with created tax rate data
 */
export async function createTaxRate(taxName, taxRate, apiKey = null) {
  if (!apiKey) {
    apiKey = await getApiKey();
  }

  validateApiKey(apiKey);

  const taxData = {
    name: taxName,
    rate: taxRate, // Tax rate as percentage (8.25 for 8.25%)
  };

  return await apiRequest(
    "https://api.katanamrp.com/v1/tax_rates",
    "POST",
    apiKey,
    taxData
  );
}
