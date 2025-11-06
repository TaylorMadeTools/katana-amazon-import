// popup.js
// Main popup script for Amazon order import

let currentApiKey = null;
let selectedFile = null;
let locations = [];
let amazonCustomer = null;
let zeroTaxRateId = null;

// DOM elements
const keyGate = document.getElementById('key-gate');
const importInterface = document.getElementById('import-interface');
const apiKeyInput = document.getElementById('api-key-input');
const saveApiKeyBtn = document.getElementById('save-api-key');
const keyError = document.getElementById('key-error');
const locationSelect = document.getElementById('location-select');
const saveDefaultLocationCheckbox = document.getElementById('save-default-location');
const customerStatus = document.getElementById('customer-status');
const customerStatusText = document.getElementById('customer-status-text');
const createCustomerBtn = document.getElementById('create-customer-btn');
const fileUploadArea = document.getElementById('file-upload-area');
const fileInput = document.getElementById('file-input');
const fileInfo = document.getElementById('file-info');
const fileName = document.getElementById('file-name');
const fileSize = document.getElementById('file-size');
const fileType = document.getElementById('file-type');
const importBtn = document.getElementById('import-btn');
const importBtnText = document.getElementById('import-btn-text');
const importMessage = document.getElementById('import-message');
const importProgress = document.getElementById('import-progress');
const importProgressBar = document.getElementById('import-progress-bar');
const importProgressText = document.getElementById('import-progress-text');

// Initialize popup
async function init() {
  console.log('[Popup] Initializing Amazon Order Import popup...');
  
  // Setup event listeners first
  setupEventListeners();
  
  // Check if API key exists
  try {
    const hasKey = await checkApiKey();
    if (hasKey) {
      console.log('[Popup] API key found, showing import interface');
      await showImportInterface();
    } else {
      console.log('[Popup] No API key found, showing setup');
      showKeyGate();
    }
  } catch (error) {
    console.error('[Popup] Initialization error:', error);
    showError('Failed to initialize. Please try again.');
  }
}

// Get API key using same pattern as sidepanel.js
async function getApiKeyPlain() {
  try {
    const res = await chrome.runtime.sendMessage({ type: "key.get" });
    if (res?.ok) return res.value || null;
    if (res?.error === "SESSION_EXPIRED") return "__SESSION_EXPIRED__";
    throw new Error(res?.error || "Unknown error");
  } catch (error) {
    console.error('[Popup] Error getting API key:', error);
    throw error;
  }
}

// Test API key by making a simple request
async function testApiKey(apiKey) {
  try {
    const response = await fetch('https://api.katanamrp.com/v1/locations?limit=1', {
      method: 'GET',
      headers: {
        'accept': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      }
    });

    if (!response.ok) {
      if (response.status === 401) {
        throw new Error('Invalid API key');
      } else if (response.status === 403) {
        throw new Error('API key does not have required permissions');
      } else {
        throw new Error(`API request failed: ${response.status}`);
      }
    }

    return await response.json();
  } catch (error) {
    console.error('[Popup] API key test failed:', error);
    throw error;
  }
}

// Check if API key exists and is valid
async function checkApiKey() {
  try {
    const response = await chrome.runtime.sendMessage({ type: 'key.exists' });
    if (!response.ok) {
      throw new Error(response.error || 'Failed to check API key');
    }
    
    if (response.exists) {
      // Try to get the actual key to verify it works
      const apiKey = await getApiKeyPlain();
      if (apiKey && apiKey !== "__SESSION_EXPIRED__") {
        currentApiKey = apiKey;
        return true;
      }
    }
    return false;
  } catch (error) {
    console.error('[Popup] Error checking API key:', error);
    return false;
  }
}

// Show API key setup interface
function showKeyGate() {
  keyGate.classList.remove('hidden');
  importInterface.classList.add('hidden');
  hideError();
}

// Show main import interface
async function showImportInterface() {
  keyGate.classList.add('hidden');
  importInterface.classList.remove('hidden');
  
  // Load locations first, then try to find Amazon customer
  await loadLocations();
  
  try {
    await findAmazonCustomer();
  } catch (error) {
    // Customer lookup failed, but that's okay - user can create one
    console.log('[Popup] Amazon customer lookup failed, user can create one manually');
  }
  
  // Load saved preferences
  await loadPreferences();
}

// Load locations from Katana API
async function loadLocations() {
  try {
    locationSelect.innerHTML = '<option value="">Loading locations...</option>';
    locationSelect.disabled = true;
    
    console.log('[Popup] Fetching locations...');
    
    const response = await fetch('https://api.katanamrp.com/v1/locations', {
      method: 'GET',
      headers: {
        'accept': 'application/json',
        'Authorization': `Bearer ${currentApiKey}`
      }
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch locations: ${response.status}`);
    }

    const data = await response.json();
    
    if (data && data.data) {
      locations = data.data;
      populateLocationSelect();
    } else {
      throw new Error('Invalid response from locations API');
    }
  } catch (error) {
    console.error('[Popup] Error loading locations:', error);
    locationSelect.innerHTML = '<option value="">Failed to load locations</option>';
    showError('Failed to load locations. Please check your API key and try again.');
  } finally {
    locationSelect.disabled = false;
  }
}

// Find or create Amazon customer
async function findAmazonCustomer() {
  try {
    console.log('[Popup] Looking for Amazon customer...');
    
    // Search for existing Amazon customer
    const response = await fetch('https://api.katanamrp.com/v1/customers?name=Amazon', {
      method: 'GET',
      headers: {
        'accept': 'application/json',
        'Authorization': `Bearer ${currentApiKey}`
      }
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch customers: ${response.status}`);
    }

    const data = await response.json();
    
    if (data && data.data && data.data.length > 0) {
      // Found existing Amazon customer
      amazonCustomer = data.data.find(customer => 
        customer.name.toLowerCase().includes('amazon')
      );
      
      if (amazonCustomer) {
        console.log('[Popup] Amazon customer found:', amazonCustomer);
        showCustomerStatus(true, `Found (ID: ${amazonCustomer.id})`);
        return amazonCustomer;
      }
    }
    
    // No Amazon customer found - show UI to create one
    console.log('[Popup] Amazon customer not found');
    showCustomerStatus(false, 'No Amazon customer found.');
    showCreateCustomerButton();
    return null;


    
  } catch (error) {
    console.error('[Popup] Error with Amazon customer:', error);
    showCustomerStatus(false, `Error: ${error.message}`);
    throw error;
  }
}

// Show customer status in UI
function showCustomerStatus(found, message) {
  customerStatus.classList.remove('hidden');
  customerStatusText.textContent = message;
  
  if (found) {
    customerStatus.style.backgroundColor = '#f0fdf4';
    customerStatus.style.borderColor = '#bbf7d0';
    customerStatus.style.color = '#15803d';
    createCustomerBtn.classList.add('hidden');
  } else {
    customerStatus.style.backgroundColor = '#fee2e2';
    customerStatus.style.borderColor = '#fecaca';
    customerStatus.style.color = '#dc2626';
  }
}

// Show create customer button
function showCreateCustomerButton() {
  createCustomerBtn.classList.remove('hidden');
}

// Create Amazon customer
async function createAmazonCustomer() {
  try {
    createCustomerBtn.disabled = true;
    createCustomerBtn.textContent = 'Creating...';
    
    console.log('[Popup] Creating Amazon customer...');
    const response = await fetch('https://api.katanamrp.com/v1/customers', {
      method: 'POST',
      headers: {
        'accept': 'application/json',
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${currentApiKey}`
      },
      body: JSON.stringify({
        name: 'Amazon'
      })
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(`Failed to create Amazon customer: ${response.status} - ${JSON.stringify(errorData)}`);
    }

    amazonCustomer = await response.json();
    console.log('[Popup] Amazon customer created:', amazonCustomer);
    showCustomerStatus(true, `Created (ID: ${amazonCustomer.id})`);
    
    return amazonCustomer;
    
  } catch (error) {
    console.error('[Popup] Error creating Amazon customer:', error);
    showCustomerStatus(false, `Error creating customer: ${error.message}`);
    throw error;
  } finally {
    createCustomerBtn.disabled = false;
    createCustomerBtn.textContent = 'Create Customer';
  }
}

// Populate location dropdown
function populateLocationSelect() {
  locationSelect.innerHTML = '<option value="">Select a location...</option>';
  
  if (locations.length === 0) {
    locationSelect.innerHTML = '<option value="">No locations available</option>';
    locationSelect.disabled = true;
    showError('No locations found in your Katana account. Please create at least one location in Katana first.');
    return;
  }
  
  locations.forEach(location => {
    const option = document.createElement('option');
    option.value = location.id;
    option.textContent = location.name;
    locationSelect.appendChild(option);
  });
  
  console.log(`[Popup] Loaded ${locations.length} locations`);
}

// Load saved preferences
async function loadPreferences() {
  try {
    const result = await chrome.storage.local.get(['defaultLocationId', 'saveLocationAsDefault']);
    
    if (result.defaultLocationId && result.saveLocationAsDefault) {
      locationSelect.value = result.defaultLocationId;
      saveDefaultLocationCheckbox.checked = true;
    }
  } catch (error) {
    console.error('[Popup] Error loading preferences:', error);
  }
}

// Save preferences
async function savePreferences() {
  try {
    if (saveDefaultLocationCheckbox.checked) {
      await chrome.storage.local.set({
        defaultLocationId: locationSelect.value,
        saveLocationAsDefault: true
      });
    } else {
      await chrome.storage.local.remove(['defaultLocationId', 'saveLocationAsDefault']);
    }
  } catch (error) {
    console.error('[Popup] Error saving preferences:', error);
  }
}

// Setup event listeners
function setupEventListeners() {
  // API key save button
  saveApiKeyBtn.addEventListener('click', handleSaveApiKey);
  
  // Enter key in API key input
  apiKeyInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
      handleSaveApiKey();
    }
  });

  // File upload area click
  fileUploadArea.addEventListener('click', () => {
    fileInput.click();
  });

  // File input change
  fileInput.addEventListener('change', handleFileSelect);

  // Drag and drop events
  fileUploadArea.addEventListener('dragover', handleDragOver);
  fileUploadArea.addEventListener('dragleave', handleDragLeave);
  fileUploadArea.addEventListener('drop', handleDrop);

  // Location select change
  locationSelect.addEventListener('change', updateImportButton);

  // Import button
  importBtn.addEventListener('click', handleImport);

  // Create customer button
  createCustomerBtn.addEventListener('click', createAmazonCustomer);

  // Prevent default drag behaviors on document
  document.addEventListener('dragover', (e) => e.preventDefault());
  document.addEventListener('drop', (e) => e.preventDefault());
}

// Handle API key saving
async function handleSaveApiKey() {
  const apiKey = apiKeyInput.value.trim();
  
  if (!apiKey) {
    showError('Please enter your API key.');
    return;
  }

  try {
    saveApiKeyBtn.disabled = true;
    saveApiKeyBtn.innerHTML = '<span class="spinner"></span>Validating...';

    // Save the API key
    const response = await chrome.runtime.sendMessage({
      type: 'key.set',
      plaintext: apiKey
    });

    if (!response.ok) {
      throw new Error(response.error || 'Failed to save API key');
    }

    // Test the API key by making a simple API request
    currentApiKey = apiKey;
    await testApiKey(currentApiKey);

    // If successful, show import interface
    await showImportInterface();
    
  } catch (error) {
    console.error('[Popup] Error saving API key:', error);
    showError(error.message || 'Invalid API key. Please check and try again.');
  } finally {
    saveApiKeyBtn.disabled = false;
    saveApiKeyBtn.innerHTML = 'Save & Continue';
  }
}

// Handle file selection
function handleFileSelect(event) {
  const file = event.target.files[0];
  if (file) {
    processSelectedFile(file);
  }
}

// Handle drag over
function handleDragOver(event) {
  event.preventDefault();
  fileUploadArea.classList.add('dragover');
}

// Handle drag leave
function handleDragLeave(event) {
  event.preventDefault();
  fileUploadArea.classList.remove('dragover');
}

// Handle file drop
function handleDrop(event) {
  event.preventDefault();
  fileUploadArea.classList.remove('dragover');
  
  const files = event.dataTransfer.files;
  if (files.length > 0) {
    const file = files[0];
    if (file.type === 'text/csv' || file.name.toLowerCase().endsWith('.csv')) {
      processSelectedFile(file);
    } else {
      showError('Please select a CSV file.');
    }
  }
}

// Process selected file
async function processSelectedFile(file) {
  selectedFile = file;
  
  // Update UI
  fileUploadArea.classList.add('file-selected');
  fileInfo.classList.remove('hidden');
  
  fileName.textContent = file.name;
  fileSize.textContent = formatFileSize(file.size);
  fileType.textContent = file.type || 'text/csv';
  
  // Update file upload area text
  const uploadText = fileUploadArea.querySelector('.upload-text');
  const uploadIcon = fileUploadArea.querySelector('.upload-icon');
  uploadIcon.textContent = '✅';
  uploadText.textContent = 'File selected successfully';
  
  // Quick validation of CSV format
  try {
    const csvContent = await readFileAsText(file);
    const lines = csvContent.split('\n');
    
    if (lines.length < 2) {
      throw new Error('CSV file appears to be empty');
    }
    
    const headers = lines[0].toLowerCase();
    const requiredColumns = ['sku', 'units ordered', 'ordered product sales'];
    const missingColumns = requiredColumns.filter(col => !headers.includes(col.toLowerCase()));
    
    if (missingColumns.length > 0) {
      throw new Error(`CSV missing required columns: ${missingColumns.join(', ')}`);
    }
    
    // Show success validation
    const uploadHint = fileUploadArea.querySelector('.upload-hint');
    uploadHint.textContent = '✓ CSV format validated';
    uploadHint.style.color = '#15803d';
    
  } catch (error) {
    console.error('[Popup] CSV validation error:', error);
    // Show warning but don't prevent selection
    const uploadHint = fileUploadArea.querySelector('.upload-hint');
    uploadHint.textContent = `⚠ ${error.message}`;
    uploadHint.style.color = '#dc2626';
  }
  
  updateImportButton();
  console.log('[Popup] File selected:', file.name, formatFileSize(file.size));
}

// Format file size
function formatFileSize(bytes) {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// Update import button state
function updateImportButton() {
  const hasFile = selectedFile !== null;
  const hasLocation = locationSelect.value !== '';
  
  if (hasFile && hasLocation) {
    importBtn.disabled = false;
    importBtnText.textContent = 'Import Orders';
  } else if (!hasFile && !hasLocation) {
    importBtn.disabled = true;
    importBtnText.textContent = 'Select location and file to import';
  } else if (!hasFile) {
    importBtn.disabled = true;
    importBtnText.textContent = 'Select a CSV file to import';
  } else if (!hasLocation) {
    importBtn.disabled = true;
    importBtnText.textContent = 'Select a location to import';
  }
}

// Handle import
async function handleImport() {
  if (!selectedFile || !locationSelect.value) {
    showError('Please select both a location and a CSV file.');
    return;
  }

  try {
    importBtn.disabled = true;
    importProgress.classList.remove('hidden');
    hideMessages();
    
    // Step 0: Save preferences
    updateProgress(10, 'Saving preferences...');
    if (saveDefaultLocationCheckbox.checked) {
      await savePreferences();
    }

    // Step 1: Parse CSV
    updateProgress(20, 'Parsing CSV file...');
    const csvContent = await readFileAsText(selectedFile);
    const orderData = parseAmazonCSV(csvContent);
    
    if (!orderData || orderData.items.length === 0) {
      throw new Error('No valid order items found in the CSV file.');
    }

    console.log('[Popup] Parsed order data:', orderData);

    // Step 2: Get variant IDs for all SKUs
    updateProgress(40, `Looking up ${orderData.items.length} product variants...`);
    const variantMap = await getVariantIds(orderData.items.map(item => item.sku));
    
    // Step 3: Create sales order
    updateProgress(70, 'Setting up tax rates and creating sales order...');
    const salesOrder = await createAmazonSalesOrder(orderData, variantMap, locationSelect.value);
    
    // Step 4: Create fulfillment to close the order
    updateProgress(90, 'Creating fulfillment...');
    await fulfillAmazonSalesOrder(salesOrder, orderData.items, variantMap, orderData.orderDate);

    updateProgress(100, 'Import completed successfully!');

    const missingSkus = orderData.items.filter(item => !variantMap.has(item.sku));
    const importedCount = orderData.items.length - missingSkus.length;
    
    let successMessage = `Successfully imported Amazon order ${orderData.orderNumber}`;
    
    if (missingSkus.length === 0) {
      successMessage += ` with all ${orderData.items.length} items. Order created and marked as shipped.`;
    } else {
      successMessage += ` with ${importedCount} of ${orderData.items.length} items. ${missingSkus.length} SKUs were not found in Katana: ${missingSkus.map(item => item.sku).join(', ')}`;
    }
    
    showSuccess(successMessage);
    console.log('[Popup] Import completed successfully');
    
  } catch (error) {
    console.error('[Popup] Import error:', error);
    showError(error.message || 'Failed to import orders. Please try again.');
  } finally {
    importBtn.disabled = false;
    importBtnText.textContent = 'Import Orders';
    
    // Hide progress after a delay
    setTimeout(() => {
      importProgress.classList.add('hidden');
    }, 3000);
  }
}

// Update progress indicator
function updateProgress(percent, text) {
  importProgressBar.style.width = `${percent}%`;
  importProgressText.textContent = text;
}

// Read file as text
function readFileAsText(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve(e.target.result);
    reader.onerror = (e) => reject(new Error('Failed to read file'));
    reader.readAsText(file);
  });
}

// Parse Amazon CSV export format
function parseAmazonCSV(csvText) {
  const lines = csvText.split('\n').filter(line => line.trim());
  
  if (lines.length < 2) {
    throw new Error('CSV file appears to be empty or invalid.');
  }
  
  // Extract sheet name from filename or first line (assuming format like "BusinessReport-10-30-25")
  const sheetName = selectedFile.name.replace('.csv', '') || 'BusinessReport';
  
  // Parse headers
  const headers = parseCSVLine(lines[0]);
  
  // Validate expected columns
  const expectedHeaders = ['(Parent) ASIN', '(Child) ASIN', 'Title', 'SKU', 'Units Ordered', 'Units Ordered - B2B', 'Ordered Product Sales', 'Ordered Product Sales - B2B'];
  const headerMapping = {};
  
  expectedHeaders.forEach(expected => {
    const index = headers.findIndex(h => h.trim() === expected);
    if (index === -1) {
      throw new Error(`Missing required column: ${expected}`);
    }
    headerMapping[expected] = index;
  });
  
  // Parse order date from sheet name (format: BusinessReport-MM-DD-YY)
  const orderDate = extractDateFromSheetName(sheetName);
  
  // Parse data rows
  const items = [];
  for (let i = 1; i < lines.length; i++) {
    const values = parseCSVLine(lines[i]);
    if (values.length < expectedHeaders.length) continue;
    
    const sku = values[headerMapping['SKU']].trim();
    if (!sku) continue;
    
    const unitsOrdered = parseFloat(values[headerMapping['Units Ordered']].replace(/[,$]/g, '') || '0');
    const unitsOrderedB2B = parseFloat(values[headerMapping['Units Ordered - B2B']].replace(/[,$]/g, '') || '0');
    const totalQuantity = unitsOrdered + unitsOrderedB2B;
    
    // Debug logging for first few rows
    if (items.length < 3) {
      console.log(`[CSV Debug] Row ${items.length + 1}:`, {
        sku,
        rawUnitsOrdered: values[headerMapping['Units Ordered']],
        rawUnitsOrderedB2B: values[headerMapping['Units Ordered - B2B']],
        parsedUnitsOrdered: unitsOrdered,
        parsedUnitsOrderedB2B: unitsOrderedB2B,
        totalQuantity
      });
    }
    
    if (totalQuantity <= 0) continue;
    
    const orderedSales = parseFloat(values[headerMapping['Ordered Product Sales']].replace(/[$,]/g, '') || '0');
    const orderedSalesB2B = parseFloat(values[headerMapping['Ordered Product Sales - B2B']].replace(/[$,]/g, '') || '0');
    const totalSales = orderedSales + orderedSalesB2B;
    
    const unitPrice = totalSales / totalQuantity;
    
    items.push({
      sku: sku,
      title: values[headerMapping['Title']].trim(),
      quantity: totalQuantity,
      unitPrice: unitPrice,
      totalPrice: totalSales,
      parentAsin: values[headerMapping['(Parent) ASIN']].trim(),
      childAsin: values[headerMapping['(Child) ASIN']].trim()
    });
  }
  
  return {
    orderNumber: sheetName,
    orderDate: orderDate,
    items: items
  };
}

// Parse CSV line handling quoted values
function parseCSVLine(line) {
  const result = [];
  let current = '';
  let inQuotes = false;
  
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        // Escaped quote
        current += '"';
        i++; // Skip next quote
      } else {
        // Toggle quote state
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      // End of field
      result.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  
  // Add final field
  result.push(current);
  
  return result;
}

// Extract date from sheet name (format: BusinessReport-MM-DD-YY)
function extractDateFromSheetName(sheetName) {
  const dateMatch = sheetName.match(/(\d{1,2})-(\d{1,2})-(\d{2,4})$/);
  
  if (dateMatch) {
    let [, month, day, year] = dateMatch;
    
    // Convert 2-digit year to 4-digit
    if (year.length === 2) {
      year = parseInt(year) >= 50 ? `19${year}` : `20${year}`;
    }
    
    // Create date in full ISO 8601 format with time and timezone
    const date = new Date(parseInt(year), parseInt(month) - 1, parseInt(day), 12, 0, 0);
    return date.toISOString(); // Return full ISO 8601 format
  }
  
  // Fallback to today's date
  return new Date().toISOString();
}

// Show error message
function showError(message) {
  hideMessages();
  keyError.textContent = message;
  keyError.classList.remove('hidden');
}

// Show success message
function showSuccess(message) {
  hideMessages();
  importMessage.textContent = message;
  importMessage.className = 'success-message';
  importMessage.classList.remove('hidden');
  
  // Auto-hide success message after 5 seconds
  setTimeout(() => {
    importMessage.classList.add('hidden');
  }, 5000);
}

// Hide all messages
function hideMessages() {
  keyError.classList.add('hidden');
  importMessage.classList.add('hidden');
}

// Hide error
function hideError() {
  keyError.classList.add('hidden');
}

// Get variant IDs for SKUs
async function getVariantIds(skus) {
  const variantMap = new Map();
  
  for (const sku of skus) {
    try {
      const response = await fetch(`https://api.katanamrp.com/v1/variants?sku=${encodeURIComponent(sku)}`, {
        method: 'GET',
        headers: {
          'accept': 'application/json',
          'Authorization': `Bearer ${currentApiKey}`
        }
      });

      if (!response.ok) {
        console.warn(`Failed to find variant for SKU ${sku}: ${response.status}`);
        continue;
      }

      const data = await response.json();
      
      if (data.data && data.data.length > 0) {
        variantMap.set(sku, data.data[0].id);
      } else {
        console.warn(`No variant found for SKU: ${sku}`);
      }
    } catch (error) {
      console.error(`Error fetching variant for SKU ${sku}:`, error);
    }
    
    // Small delay to respect rate limits
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  
  return variantMap;
}

// Create Amazon sales order
async function createAmazonSalesOrder(orderData, variantMap, locationId) {
  const salesOrderRows = [];
  const missingSkus = [];
  
  // Get 0% tax rate ID
  const taxRateId = await findOrCreateZeroTaxRate();
  
  // Build sales order rows - keep each CSV line as separate row (do NOT consolidate)
  for (const item of orderData.items) {
    const variantId = variantMap.get(item.sku);
    
    if (!variantId) {
      missingSkus.push(item.sku);
      console.warn(`Skipping SKU ${item.sku} - variant not found in Katana`);
      continue;
    }
    
    salesOrderRows.push({
      variant_id: parseInt(variantId),
      quantity: Math.round(item.quantity),
      price_per_unit: parseFloat(item.unitPrice.toFixed(5)), // Use 5 decimal places to avoid rounding errors
      tax_rate_id: parseInt(taxRateId)
    });
  }
  
  if (salesOrderRows.length === 0) {
    throw new Error(`No valid products found. Missing SKUs: ${missingSkus.join(', ')}. Please ensure products exist in Katana.`);
  }
  
  const salesOrderData = {
    order_no: orderData.orderNumber,
    order_created_date: orderData.orderDate,
    location_id: parseInt(locationId),
    customer_id: amazonCustomer ? parseInt(amazonCustomer.id) : null,
    sales_order_rows: salesOrderRows,
    status: 'NOT_SHIPPED',
    additional_info: `Imported from Amazon CSV on ${new Date().toLocaleDateString()}`
  };

  console.log('[Popup] Creating sales order with data:', JSON.stringify(salesOrderData, null, 2));
  
  const response = await fetch('https://api.katanamrp.com/v1/sales_orders', {
    method: 'POST',
    headers: {
      'accept': 'application/json',
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${currentApiKey}`
    },
    body: JSON.stringify(salesOrderData)
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    console.error('[Popup] Sales order creation failed:', response.status, errorData);
    
    let errorMessage = `Failed to create sales order: ${response.status}`;
    if (errorData.message) {
      errorMessage += ` - ${errorData.message}`;
    } else if (errorData.errors) {
      errorMessage += ` - ${JSON.stringify(errorData.errors)}`;
    } else if (errorData.detail) {
      errorMessage += ` - ${errorData.detail}`;
    }
    
    throw new Error(errorMessage);
  }

  return await response.json();
}

// Tax rate management functions
async function findOrCreateZeroTaxRate() {
  if (zeroTaxRateId) {
    return zeroTaxRateId;
  }

  console.log('[Popup] Looking for 0% tax rate...');
  
  // First, try to find an existing 0% tax rate
  const response = await fetch('https://api.katanamrp.com/v1/tax_rates', {
    method: 'GET',
    headers: {
      'accept': 'application/json',
      'Authorization': `Bearer ${currentApiKey}`
    }
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch tax rates: ${response.status}`);
  }

  const data = await response.json();
  const taxRates = data.data || [];
  
  // Look for existing 0% tax rate
  const zeroTaxRate = taxRates.find(rate => rate.rate === 0);
  
  if (zeroTaxRate) {
    console.log('[Popup] Found existing 0% tax rate:', zeroTaxRate.id);
    zeroTaxRateId = zeroTaxRate.id;
    return zeroTaxRateId;
  }

  // If no 0% tax rate exists, create one
  console.log('[Popup] Creating new 0% tax rate...');
  const createResponse = await fetch('https://api.katanamrp.com/v1/tax_rates', {
    method: 'POST',
    headers: {
      'accept': 'application/json',
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${currentApiKey}`
    },
    body: JSON.stringify({
      name: 'No Tax (0%)',
      rate: 0
    })
  });

  if (!createResponse.ok) {
    const errorData = await createResponse.json().catch(() => ({}));
    throw new Error(`Failed to create 0% tax rate: ${createResponse.status} - ${errorData.message || 'Unknown error'}`);
  }

  const newTaxRate = await createResponse.json();
  console.log('[Popup] Created new 0% tax rate:', newTaxRate.id);
  zeroTaxRateId = newTaxRate.id;
  return zeroTaxRateId;
}

// Create fulfillment for Amazon sales order
async function fulfillAmazonSalesOrder(salesOrder, orderItems, variantMap, orderDate) {
  const fulfillmentRows = [];
  
  console.log('[Popup] Sales order for fulfillment:', salesOrder);
  
  // Build fulfillment rows using sales_order_row_id from the created sales order
  if (!salesOrder.sales_order_rows || salesOrder.sales_order_rows.length === 0) {
    throw new Error('Sales order has no rows to fulfill');
  }
  
  salesOrder.sales_order_rows.forEach(row => {
    fulfillmentRows.push({
      sales_order_row_id: row.id,
      quantity: row.quantity
    });
  });
  
  if (fulfillmentRows.length === 0) {
    throw new Error('No items to fulfill - all SKUs were missing from Katana');
  }
  
  // Create picked_date on same day as order creation but later in the day
  const orderCreationDate = new Date(orderDate);
  const pickedDate = new Date(orderCreationDate);
  
  // Set picked time to 3 PM (15:00) on the same day as order creation
  pickedDate.setHours(15, 0, 0, 0);
  
  // If order was created after 3 PM, set picked time to 6 PM instead
  if (orderCreationDate.getHours() >= 15) {
    pickedDate.setHours(18, 0, 0, 0);
  }
  
  const fulfillmentData = {
    sales_order_id: salesOrder.id,
    status: 'DELIVERED', // Mark as delivered since it's Amazon import
    picked_date: pickedDate.toISOString(),
    sales_order_fulfillment_rows: fulfillmentRows
  };

  console.log('[Popup] Creating fulfillment with data:', JSON.stringify(fulfillmentData, null, 2));
  
  const response = await fetch('https://api.katanamrp.com/v1/sales_order_fulfillments', {
    method: 'POST',
    headers: {
      'accept': 'application/json',
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${currentApiKey}`
    },
    body: JSON.stringify(fulfillmentData)
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(`Failed to create fulfillment: ${response.status} - ${errorData.message || 'Unknown error'}`);
  }

  return await response.json();
}

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', init);

console.log('[Popup] Script loaded');