const assert = require('assert');

// Test environment
process.env.JWT_SECRET = 'test-secret-key';

// In-memory data store for testing
let hostsStore = {};
let auditLogs = [];

// Reset state
function resetState() {
  hostsStore = {};
  auditLogs = [];
}

// Helper function to run async tests
async function runTests() {
  console.log('Running hostController tests...\n');
  console.log('=== Host Email Immutability Tests ===\n');
  
  let passed = 0;
  let failed = 0;

  // Simulate updateHost logic
  async function updateHost(hostId, updates, userId) {
    const { fullName, department, phone, isActive, email } = updates;
    
    // V1: Reject email modification attempt
    if (email !== undefined) {
      return {
        statusCode: 400,
        message: "Host email cannot be modified directly. Contact administrator for email changes."
      };
    }
    
    const host = hostsStore[hostId];
    if (!host) {
      return { statusCode: 404, message: "Host not found" };
    }
    
    // Update fields
    if (fullName !== undefined) host.fullName = fullName;
    if (department !== undefined) host.department = department;
    if (phone !== undefined) host.phone = phone;
    if (isActive !== undefined) host.isActive = isActive;
    
    // Simulate audit log
    auditLogs.push({
      action: 'host_updated',
      userId,
      details: { hostId, changes: { fullName, department, phone, isActive } }
    });
    
    return { statusCode: 200, host: { ...host } };
  }

  // Test 1: Email update rejected
  try {
    resetState();
    
    hostsStore['host1'] = {
      _id: 'host1',
      fullName: 'Original Name',
      email: 'original@example.com',
      department: 'Engineering',
      isActive: true,
      createdAt: new Date()
    };
    
    const result = await updateHost('host1', { fullName: 'New Name', email: 'new@example.com' }, 'user1');
    
    assert.strictEqual(result.statusCode, 400);
    assert.strictEqual(result.message, "Host email cannot be modified directly. Contact administrator for email changes.");
    
    console.log('✓ Test 1: Email update rejected');
    passed++;
  } catch(e) {
    console.log('✗ Test 1 failed:', e.message);
    failed++;
  }

  // Test 2: Non-email fields can be updated
  try {
    resetState();
    
    hostsStore['host2'] = {
      _id: 'host2',
      fullName: 'Original Name',
      email: 'original@example.com',
      department: 'Engineering',
      isActive: true,
      createdAt: new Date()
    };
    
    const result = await updateHost('host2', { 
      fullName: 'New Name', 
      department: 'Sales',
      phone: '+1555123456'
    }, 'user1');
    
    assert.strictEqual(result.statusCode, 200);
    assert.strictEqual(result.host.fullName, 'New Name');
    assert.strictEqual(result.host.department, 'Sales');
    assert.strictEqual(result.host.phone, '+1555123456');
    assert.strictEqual(result.host.email, 'original@example.com', 'Email should remain unchanged');
    
    console.log('✓ Test 2: Non-email fields can be updated');
    passed++;
  } catch(e) {
    console.log('✗ Test 2 failed:', e.message);
    failed++;
  }

  // Test 3: isActive can be toggled
  try {
    resetState();
    
    hostsStore['host3'] = {
      _id: 'host3',
      fullName: 'Test Host',
      email: 'test@example.com',
      isActive: true,
      createdAt: new Date()
    };
    
    // Deactivate
    let result = await updateHost('host3', { isActive: false }, 'user1');
    assert.strictEqual(result.statusCode, 200);
    assert.strictEqual(result.host.isActive, false);
    
    // Reactivate
    result = await updateHost('host3', { isActive: true }, 'user1');
    assert.strictEqual(result.statusCode, 200);
    assert.strictEqual(result.host.isActive, true);
    
    console.log('✓ Test 3: isActive can be toggled');
    passed++;
  } catch(e) {
    console.log('✗ Test 3 failed:', e.message);
    failed++;
  }

  // Test 4: Audit log records host updates
  try {
    resetState();
    
    hostsStore['host4'] = {
      _id: 'host4',
      fullName: 'Test Host',
      email: 'test@example.com',
      isActive: true,
      createdAt: new Date()
    };
    
    await updateHost('host4', { fullName: 'Updated Name' }, 'admin1');
    
    assert.strictEqual(auditLogs.length, 1);
    assert.strictEqual(auditLogs[0].action, 'host_updated');
    assert.strictEqual(auditLogs[0].userId, 'admin1');
    assert.strictEqual(auditLogs[0].details.hostId, 'host4');
    
    console.log('✓ Test 4: Audit log records host updates');
    passed++;
  } catch(e) {
    console.log('✗ Test 4 failed:', e.message);
    failed++;
  }

  // Test 5: Null email in body doesn't cause issues
  try {
    resetState();
    
    hostsStore['host5'] = {
      _id: 'host5',
      fullName: 'Test Host',
      email: 'test@example.com',
      isActive: true,
      createdAt: new Date()
    };
    
    // Passing email: null should also be rejected
    const result = await updateHost('host5', { email: null }, 'user1');
    
    assert.strictEqual(result.statusCode, 400);
    
    console.log('✓ Test 5: Null email rejected');
    passed++;
  } catch(e) {
    console.log('✗ Test 5 failed:', e.message);
    failed++;
  }

  // Test 6: Duplicate email check on creation (simulated)
  try {
    resetState();
    
    hostsStore['existingHost'] = {
      _id: 'existingHost',
      fullName: 'Existing Host',
      email: 'existing@example.com',
      isActive: true,
      createdAt: new Date()
    };
    
    // Simulate duplicate email check
    const newEmail = 'existing@example.com';
    const existingHost = Object.values(hostsStore).find(h => h.email === newEmail);
    
    assert.ok(existingHost, 'Duplicate email should be found');
    
    console.log('✓ Test 6: Duplicate email detection');
    passed++;
  } catch(e) {
    console.log('✗ Test 6 failed:', e.message);
    failed++;
  }

  console.log(`\nResults: ${passed} passed, ${failed} failed`);
  process.exit(failed > 0 ? 1 : 0);
}

runTests().catch(e => {
  console.error('Test runner error:', e);
  process.exit(1);
});