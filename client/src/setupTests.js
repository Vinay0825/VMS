// Setup tests for Jest
// Note: Use jest-dom to add custom matchers

// Polyfill TextEncoder for jsdom
const { TextEncoder, TextDecoder } = require('util')
global.TextEncoder = TextEncoder
global.TextDecoder = TextDecoder

// Polyfill import.meta for Jest
// In Jest's JSDOM environment, import.meta doesn't exist
// We need to provide it as a global for the code to use
if (typeof globalThis.import === 'undefined') {
  Object.defineProperty(globalThis, 'import', {
    value: {
      meta: {
        env: {
          VITE_API_BASE_URL: 'http://localhost:5000',
          VITE_WS_URL: 'ws://localhost:5000',
          DEV: true,
          PROD: false,
          MODE: 'test',
          BASE_URL: 'http://localhost:5173/'
        }
      },
      resolve: '',
      url: 'data:text/javascript,'
    },
    writable: true,
    configurable: true
  })
}

// Load jest-dom matchers
require('@testing-library/jest-dom')