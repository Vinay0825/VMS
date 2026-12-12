// Setup tests for Jest
// Note: Use jest-dom to add custom matchers

// Polyfill TextEncoder for jsdom
const { TextEncoder, TextDecoder } = require('util')
global.TextEncoder = TextEncoder
global.TextDecoder = TextDecoder

// Load jest-dom matchers
require('@testing-library/jest-dom')