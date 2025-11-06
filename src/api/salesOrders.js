// api/salesOrders.js
// Centralized Katana Sales Orders API functions

import {
  getApiKey,
  paginatedFetch,
  apiRequest,
  validateApiKey,
} from "../utils/apiHelpers.js";

/**
 * Fetch all sales orders with pagination
 * @param {string} apiKey - Katana API key
 * @param {Object} options - Options for the fetch
 * @param {number} options.limit - Items per page (default: 250, max: 250)
 * @param {boolean} options.includeDeleted - Include deleted sales orders (default: false)
 * @param {Function} options.onProgress - Progress callback function
 * @returns {Promise<Array>} Array of all sales orders
 */
export async function fetchAllSalesOrders(apiKey = null, options = {}) {
  if (!apiKey) {
    apiKey = await getApiKey();
  }

  validateApiKey(apiKey);

  return await paginatedFetch(
    "https://api.katanamrp.com/v1/sales_orders",
    apiKey,
    options
  );
}

/**
 * Get a specific sales order by ID
 * @param {string} salesOrderId - Sales Order ID
 * @param {string} apiKey - Katana API key
 * @returns {Promise<Object>} Sales order data
 */
export async function fetchSalesOrderById(salesOrderId, apiKey = null) {
  if (!apiKey) {
    apiKey = await getApiKey();
  }

  validateApiKey(apiKey);

  return await apiRequest(
    `https://api.katanamrp.com/v1/sales_orders/${salesOrderId}`,
    "GET",
    apiKey
  );
}

/**
 * Fetch sales orders by IDs
 * @param {Array<string>} salesOrderIds - Array of sales order IDs
 * @param {string} apiKey - Katana API key
 * @returns {Promise<Object>} Sales orders data with data array
 */
export async function fetchSalesOrdersByIds(salesOrderIds, apiKey = null) {
  if (!apiKey) {
    apiKey = await getApiKey();
  }

  validateApiKey(apiKey);

  if (!Array.isArray(salesOrderIds) || salesOrderIds.length === 0) {
    return { data: [] };
  }

  const params = salesOrderIds.map((id) => `ids=${id}`).join("&");

  return await apiRequest(
    `https://api.katanamrp.com/v1/sales_orders?${params}`,
    "GET",
    apiKey
  );
}

/**
 * Create a new sales order
 * @param {Object} salesOrderData - Sales order data to create
 * @param {string} apiKey - Katana API key
 * @returns {Promise<Object>} Created sales order data
 */
export async function createSalesOrder(salesOrderData, apiKey = null) {
  if (!apiKey) {
    apiKey = await getApiKey();
  }

  validateApiKey(apiKey);

  return await apiRequest(
    "https://api.katanamrp.com/v1/sales_orders",
    "POST",
    apiKey,
    salesOrderData
  );
}

/**
 * Update a sales order
 * @param {string} salesOrderId - Sales Order ID to update
 * @param {Object} salesOrderData - Sales order data to update
 * @param {string} apiKey - Katana API key
 * @returns {Promise<Object>} Updated sales order data
 */
export async function updateSalesOrder(
  salesOrderId,
  salesOrderData,
  apiKey = null
) {
  if (!apiKey) {
    apiKey = await getApiKey();
  }

  validateApiKey(apiKey);

  return await apiRequest(
    `https://api.katanamrp.com/v1/sales_orders/${salesOrderId}`,
    "PUT",
    apiKey,
    salesOrderData
  );
}

/**
 * Delete a sales order
 * @param {string} salesOrderId - Sales Order ID to delete
 * @param {string} apiKey - Katana API key
 * @returns {Promise<void>}
 */
export async function deleteSalesOrder(salesOrderId, apiKey = null) {
  if (!apiKey) {
    apiKey = await getApiKey();
  }

  validateApiKey(apiKey);

  return await apiRequest(
    `https://api.katanamrp.com/v1/sales_orders/${salesOrderId}`,
    "DELETE",
    apiKey
  );
}

/**
 * Create a sales order fulfillment
 * @param {Object} fulfillmentData - Fulfillment data
 * @param {number} fulfillmentData.sales_order_id - Sales Order ID to fulfill
 * @param {string} fulfillmentData.picked_date - Date when the fulfillment occurred (ISO format)
 * @param {string} fulfillmentData.status - Fulfillment status (DELIVERED, PACKED)
 * @param {Array} fulfillmentData.sales_order_fulfillment_rows - Array of fulfillment rows
 * @param {string} apiKey - Katana API key
 * @returns {Promise<Object>} Created fulfillment data
 */
export async function createSalesOrderFulfillment(
  fulfillmentData,
  apiKey = null
) {
  if (!apiKey) {
    apiKey = await getApiKey();
  }

  validateApiKey(apiKey);

  return await apiRequest(
    `https://api.katanamrp.com/v1/sales_order_fulfillments`,
    "POST",
    apiKey,
    fulfillmentData,
    `Create fulfillment for SO ${fulfillmentData.sales_order_id}`
  );
}

/**
 * Create multiple sales order fulfillments with proper rate limiting
 * This function handles batch creation with appropriate delays between requests
 * @param {Array<Object>} fulfillmentDataArray - Array of fulfillment data objects
 * @param {string} apiKey - Katana API key
 * @param {Function} progressCallback - Optional callback for progress updates (current, total)
 * @returns {Promise<Array>} Array of created fulfillment data
 */
export async function createSalesOrderFulfillmentsBatch(
  fulfillmentDataArray,
  apiKey = null,
  progressCallback = null
) {
  if (!apiKey) {
    apiKey = await getApiKey();
  }

  validateApiKey(apiKey);

  if (
    !Array.isArray(fulfillmentDataArray) ||
    fulfillmentDataArray.length === 0
  ) {
    return [];
  }

  const results = [];
  const total = fulfillmentDataArray.length;

  for (let i = 0; i < fulfillmentDataArray.length; i++) {
    const fulfillmentData = fulfillmentDataArray[i];

    try {
      const result = await createSalesOrderFulfillment(fulfillmentData, apiKey);
      results.push(result);

      // Call progress callback if provided
      if (progressCallback && typeof progressCallback === "function") {
        progressCallback(i + 1, total);
      }
    } catch (error) {
      console.error(
        `Failed to create fulfillment for SO ${fulfillmentData.sales_order_id}:`,
        error
      );
      // Add error result to maintain array indexing
      results.push({
        error: true,
        sales_order_id: fulfillmentData.sales_order_id,
        message: error.message,
      });
    }
  }

  return results;
}

/**
 * Fetch sales order rows for a specific variant
 * @param {string} variantId - Variant ID
 * @param {string} apiKey - Katana API key
 * @returns {Promise<Object>} Sales order rows data with data array
 */
export async function fetchSalesOrderRowsByVariant(variantId, apiKey = null) {
  if (!apiKey) {
    apiKey = await getApiKey();
  }

  validateApiKey(apiKey);

  return await apiRequest(
    `https://api.katanamrp.com/v1/sales_order_rows?variant_id=${variantId}`,
    "GET",
    apiKey
  );
}

/**
 * Fetch sales order rows for a specific sales order ID
 * @param {string|number} salesOrderId - Sales Order ID
 * @param {string} apiKey - Katana API key
 * @returns {Promise<Array>} Array of sales order rows for the specific sales order
 */
export async function fetchSalesOrderRowsBySalesOrderId(
  salesOrderId,
  apiKey = null
) {
  if (!apiKey) {
    apiKey = await getApiKey();
  }

  validateApiKey(apiKey);

  // Ensure sales order ID is a clean integer (no URL pollution)
  const cleanSalesOrderId = parseInt(String(salesOrderId).split("?")[0], 10);

  if (!Number.isInteger(cleanSalesOrderId) || cleanSalesOrderId <= 0) {
    throw new Error(`Invalid sales order ID: ${salesOrderId}`);
  }

  // Use apiRequest instead of paginatedFetch to avoid pagination URL pollution
  // Use the correct parameter name: sales_order_ids (plural)
  const apiUrl = `https://api.katanamrp.com/v1/sales_order_rows?sales_order_ids=${cleanSalesOrderId}`;

  console.log(`[DEBUG] Calling API: ${apiUrl}`);

  const response = await apiRequest(apiUrl, "GET", apiKey);

  // Return the data array directly to match the expected format
  return response.data || [];
}

/**
 * Fetch all sales order rows with pagination (general function)
 * @param {string} apiKey - Katana API key
 * @param {Object} options - Options for the fetch
 * @param {number} options.limit - Items per page (default: 250, max: 250)
 * @param {string} options.variantId - Filter by variant ID
 * @param {string} options.salesOrderId - Filter by sales order ID (use fetchSalesOrderRowsBySalesOrderId instead)
 * @param {Function} options.onProgress - Progress callback function
 * @returns {Promise<Array>} Array of all sales order rows
 */
export async function fetchAllSalesOrderRows(apiKey = null, options = {}) {
  if (!apiKey) {
    apiKey = await getApiKey();
  }

  validateApiKey(apiKey);

  const { variantId, salesOrderId, ...restOptions } = options;
  let baseUrl = "https://api.katanamrp.com/v1/sales_order_rows";

  const queryParams = [];
  if (variantId) queryParams.push(`variant_id=${variantId}`);
  // Fix: Use correct parameter name for sales order filtering
  if (salesOrderId) queryParams.push(`sales_order_ids=${salesOrderId}`);

  if (queryParams.length > 0) {
    baseUrl += `?${queryParams.join("&")}`;
  }

  return await paginatedFetch(baseUrl, apiKey, restOptions);
}
