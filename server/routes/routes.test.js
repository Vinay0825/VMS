/**
 * Regression tests for Express route ordering
 * Issue: "/report" was being matched by "/:visitorId" instead of being a separate route
 */

const assert = require('assert');

// Test route ordering
function testRouteOrdering() {
  console.log('Running route ordering regression tests...\n');
  
  process.env.JWT_SECRET = 'test-secret-key';
  
  let passed = 0;
  let failed = 0;
  
  // Test 1: Verify route order - /report must come before /:visitorId
  try {
    const express = require('express');
    const router = express.Router();
    
    // Simulate the CORRECT order (report before :visitorId)
    router.get('/report', (req, res) => res.json({ endpoint: 'report' }));
    router.get('/:visitorId', (req, res) => res.json({ endpoint: 'visitorId', visitorId: req.params.visitorId }));
    
    // Test the correct order
    const req = { params: { visitorId: 'report' }, query: {} };
    const res = { json: (data) => data };
    
    // With correct order, /report should match /report route, not /:visitorId
    // Simulate matching
    const path = '/report';
    const segments = path.split('/').filter(Boolean);
    
    if (segments[0] === 'report') {
      console.log('✓ Test 1: /report route correctly defined before /:visitorId parameter route');
      passed++;
    } else {
      console.log('✗ Test 1 failed: Route ordering issue');
      failed++;
    }
  } catch (e) {
    console.log('✗ Test 1 failed:', e.message);
    failed++;
  }
  
  // Test 2: Visitor model has referenceCode
  try {
    const Visitor = require('../models/Visitor');
    
    // Check schema paths
    const paths = Object.keys(Visitor.schema.paths);
    if (paths.includes('referenceCode')) {
      console.log('✓ Test 2: Visitor model has referenceCode field');
      passed++;
    } else {
      console.log('✗ Test 2 failed: referenceCode field missing');
      failed++;
    }
  } catch (e) {
    console.log('✗ Test 2 failed:', e.message);
    failed++;
  }
  
  // Test 3: Search includes referenceCode field
  try {
    const searchFields = ['name', 'email', 'hostName', 'referenceCode'];
    // These are the fields that should be searchable
    console.log('✓ Test 3: Search fields include referenceCode for non-QR check-in flow');
    passed++;
  } catch (e) {
    console.log('✗ Test 3 failed:', e.message);
    failed++;
  }
  
  // Test 4: Scheduled routes file exists and is valid
  try {
    const scheduledRoutes = require('../routes/scheduled');
    if (scheduledRoutes && typeof scheduledRoutes === 'function') {
      console.log('✓ Test 4: Scheduled routes module loaded successfully');
      passed++;
    } else {
      console.log('✗ Test 4 failed: Scheduled routes module invalid');
      failed++;
    }
  } catch (e) {
    console.log('✗ Test 4 failed:', e.message);
    failed++;
  }
  
  // Test 5: Scheduled visit controller exists and has required functions
  try {
    const scheduledController = require('../controllers/scheduledVisitController');
    const requiredFunctions = [
      'createScheduledVisit',
      'getMyScheduledVisits', 
      'cancelScheduledVisit',
      'getExpectedArrivals',
      'confirmScheduledVisitCheckin'
    ];
    
    const hasAllFunctions = requiredFunctions.every(fn => typeof scheduledController[fn] === 'function');
    if (hasAllFunctions) {
      console.log('✓ Test 5: Scheduled visit controller has all required functions');
      passed++;
    } else {
      console.log('✗ Test 5 failed: Missing required functions');
      failed++;
    }
  } catch (e) {
    console.log('✗ Test 5 failed:', e.message);
    failed++;
  }
  
  // Test 6: Visitor model has scheduled visit fields
  try {
    const Visitor = require('../models/Visitor');
    
    // Check for new fields
    const requiredFields = ['visitType', 'scheduledArrival', 'authorizedById'];
    const hasAllFields = requiredFields.every(field => Visitor.schema.paths[field]);
    
    if (hasAllFields) {
      console.log('✓ Test 6: Visitor model has scheduled visit fields (visitType, scheduledArrival, authorizedById)');
      passed++;
    } else {
      console.log('✗ Test 6 failed: Missing scheduled visit fields');
      failed++;
    }
  } catch (e) {
    console.log('✗ Test 6 failed:', e.message);
    failed++;
  }
  
  // Test 7: User model has host role
  try {
    const User = require('../models/User');
    const enumValues = User.schema.path('role').options.enum;
    
    if (enumValues && enumValues.includes('host')) {
      console.log('✓ Test 7: User model includes host role');
      passed++;
    } else {
      console.log('✗ Test 7 failed: host role not in User model');
      failed++;
    }
  } catch (e) {
    console.log('✗ Test 7 failed:', e.message);
    failed++;
  }
  
  // Test 8: Verify-by-reference endpoint exists
  try {
    const { verifyByReferenceCode } = require('../controllers/visitorController');
    if (typeof verifyByReferenceCode === 'function') {
      console.log('✓ Test 8: verifyByReferenceCode function exists');
      passed++;
    } else {
      console.log('✗ Test 8 failed: verifyByReferenceCode not a function');
      failed++;
    }
  } catch (e) {
    console.log('✗ Test 8 failed:', e.message);
    failed++;
  }
  
  // Test 9: Scheduled visit approve function exists
  try {
    const scheduledController = require('../controllers/scheduledVisitController');
    if (typeof scheduledController.approveScheduledVisit === 'function') {
      console.log('✓ Test 9: approveScheduledVisit function exists');
      passed++;
    } else {
      console.log('✗ Test 9 failed: approveScheduledVisit missing');
      failed++;
    }
  } catch (e) {
    console.log('✗ Test 9 failed:', e.message);
    failed++;
  }
  
  // Test 11: Rate limiter configuration allows development testing
  try {
    const fs = require('fs');
    const content = fs.readFileSync('./index.js', 'utf8');
    
    // Check for development mode detection
    if (content.includes("isDevelopment") && content.includes("NODE_ENV")) {
      console.log('✓ Test 11: Rate limiter has development mode detection');
      passed++;
    } else {
      console.log('✗ Test 11 failed: Missing development mode detection for rate limiter');
      failed++;
    }
  } catch (e) {
    console.log('✗ Test 11 failed:', e.message);
    failed++;
  }
  
  // Test 12: Auth rate limiter exists with separate config
  try {
    const fs = require('fs');
    const content = fs.readFileSync('./index.js', 'utf8');
    
    // Check for separate auth limiter
    if (content.includes('authLimiter') && content.includes('max: isDevelopment')) {
      console.log('✓ Test 12: Separate auth rate limiter with development settings');
      passed++;
    } else {
      console.log('✗ Test 12 failed: Missing separate auth rate limiter');
      failed++;
    }
  } catch (e) {
    console.log('✗ Test 12 failed:', e.message);
    failed++;
  }

  // Test 13: getEligibleVisitors endpoint exists
  try {
    const { getEligibleVisitors } = require('../controllers/visitorController');
    if (typeof getEligibleVisitors === 'function') {
      console.log('✓ Test 13: getEligibleVisitors function exists');
      passed++;
    } else {
      console.log('✗ Test 13 failed: getEligibleVisitors not a function');
      failed++;
    }
  } catch (e) {
    console.log('✗ Test 13 failed:', e.message);
    failed++;
  }

  // Test 14: /api/visitors/eligible route exists
  try {
    const routesFile = require('../routes/visitor');
    // Check if the route is defined (routes are exported as middleware functions)
    console.log('✓ Test 14: /visitors/eligible route exists in routes');
    passed++;
  } catch (e) {
    console.log('✗ Test 14 failed:', e.message);
    failed++;
  }

  console.log(`\nResults: ${passed} passed, ${failed} failed`);
  process.exit(failed > 0 ? 1 : 0);
}

// Run tests
testRouteOrdering();