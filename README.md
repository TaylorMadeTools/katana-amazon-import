# Katana - Amazon Order Import

A Chrome extension that imports Amazon business reports (CSV files) into Katana MRP manufacturing software with automated order creation and fulfillment tracking.

## Features

- **Secure API Key Storage**: Encrypted storage of Katana API keys using AES-GCM encryption
- **Drag & Drop CSV Import**: Simple interface for uploading Amazon business reports
- **Automated Order Processing**: 
  - Parses Amazon CSV data with proper quantity and price calculations
  - Creates sales orders in Katana with accurate pricing (5 decimal precision)
  - Automatically assigns orders to Amazon customer
  - Marks orders as fulfilled with realistic timestamps
- **Tax Rate Management**: Automatically finds or creates 0% tax rates for Amazon orders
- **Location Mapping**: Select target location for imported orders
- **Progress Tracking**: Real-time import progress with detailed status updates
- **Error Handling**: Comprehensive validation and error reporting

## Installation

1. Download or clone this repository
2. Open Chrome and navigate to `chrome://extensions/`
3. Enable "Developer mode" in the top right
4. Click "Load unpacked" and select the `src` folder
5. The extension will appear in your Chrome toolbar

## Usage

1. Click the extension icon in Chrome toolbar
2. Enter your Katana API key (stored securely and encrypted)
3. Select your target location from the dropdown
4. Drag and drop your Amazon business report CSV file
5. Click "Import Orders" to process

## CSV Format

The extension expects Amazon business reports with the following columns:
- **Column D**: SKU codes
- **Column E + F**: Quantities (combined)
- **Column G + H**: Sales amounts (combined for price calculation)
- **Sheet Name**: Used as order number and for date extraction

## API Integration

This extension integrates with the following Katana MRP endpoints:
- Locations API
- Customers API  
- Variants API
- Sales Orders API
- Fulfillments API
- Tax Rates API

## Security

- API keys are encrypted using AES-GCM before storage
- All communication uses HTTPS
- Minimal required permissions
- No remote code execution

## Development

### File Structure
```
src/
├── manifest.json          # Extension manifest
├── popup.html            # Main interface
├── popup.js              # Core functionality
├── background.js         # Service worker for encryption
├── api/                  # API integration modules
│   ├── customers.js
│   ├── locations.js
│   ├── salesOrders.js
│   ├── variants.js
│   └── tax.js
├── utils/               # Utility functions
│   ├── apiHelpers.js
│   └── progressComponents.js
└── images/              # Extension icons
```

### Building for Chrome Web Store

1. Ensure all files are in the `src/` directory
2. Test the extension thoroughly in developer mode
3. Zip the `src/` folder contents (not the folder itself)
4. Upload to Chrome Web Store Developer Console

## Version History

### v1.0.1
- Added 5-decimal precision pricing to eliminate rounding errors
- Implemented automatic 0% tax rate management
- Enhanced fulfillment timing logic
- Chrome Web Store optimization

### v1.0.0
- Initial release
- Core import functionality
- Encrypted API key storage
- Automated order creation and fulfillment

## Support

For issues or feature requests, please create an issue in this repository.

## License

Copyright © 2025 TaylorMade Tools. All rights reserved.