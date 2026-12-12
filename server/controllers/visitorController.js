const Visitor = require("../models/Visitor");
const jwt = require("jsonwebtoken");
const sendMail = require("../utils/emailService");
const QRCode = require("qrcode");

const BASE_URL = process.env.BASE_URL || "http://localhost:5000";

// Validate helper
const validateVisitorInput = (data) => {
  const { name, phone, email, purpose, hostName, hostEmail } = data;
  if (!name || !phone || !email || !purpose || !hostName || !hostEmail) {
    return "All fields (name, phone, email, purpose, hostName, hostEmail) are required";
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return "Invalid visitor email format";
  }
  if (!emailRegex.test(hostEmail)) {
    return "Invalid host email format";
  }
  return null;
};

// Escape HTML to prevent injection
const escapeHtml = (str) =>
  String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");

// Generate secure random pass code (cryptographically secure)
const generatePassCode = () => {
  const crypto = require('crypto');
  return crypto.randomBytes(16).toString('hex');
};

// Generate QR payload (passCode + visitor ID, minimal info)
const generateQRPayload = (passCode, visitorId) => {
  return JSON.stringify({
    k: passCode,           // Pass code (secret key)
    v: visitorId,          // Visitor ID for lookup
    ts: Date.now()         // Timestamp for expiration check
  });
};

exports.createVisitor = async (req, res) => {
  try {
    const { name, phone, email, purpose, hostId } = req.body;
    
    // Validate input - hostId is required
    if (!name || !phone || !email || !purpose || !hostId) {
      return res.status(400).json({ message: "All fields (name, phone, email, purpose, hostId) are required" });
    }
    
    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ message: "Invalid visitor email format" });
    }
    
    // Validate host - MUST be active and registered
    const Host = require("../models/Host");
    const host = await Host.findOne({ _id: hostId, isActive: true });
    if (!host) {
      return res.status(400).json({ message: "Invalid or inactive host. Select a valid registered host from the directory." });
    }
    
    // Create visitor document with data from trusted host record
    const visitor = await Visitor.create({
      name,
      phone,
      email,
      purpose,
      hostName: host.fullName,    // Load from trusted record
      hostEmail: host.email,       // Load from trusted record
      hostId: host._id,
      status: "pending",
      createdBy: req.user.id,
    });

    // Generate approval token
    const approvalToken = jwt.sign(
      { id: visitor._id },
      process.env.JWT_SECRET,
      { expiresIn: "12h" }
    );

    // Build approval/deny URLs
    const approveUrl = `${BASE_URL}/api/visitors/approve/${approvalToken}`;
    const denyUrl = `${BASE_URL}/api/visitors/deny/${approvalToken}`;

    // Build HTML email (escaped to prevent XSS)
    const html = `
      <h2>Visitor Pending Approval</h2>
      <p><strong>Visitor:</strong> ${escapeHtml(name)}</p>
      <p><strong>Phone:</strong> ${escapeHtml(phone)}</p>
      <p><strong>Purpose:</strong> ${escapeHtml(purpose)}</p>
      <p><strong>Host:</strong> ${escapeHtml(host.fullName)}</p>
      <hr>
      <p>Approval actions expire in 12 hours.</p>
      <p><a href="${approveUrl}">Approve Visitor</a> | <a href="${denyUrl}">Deny Visitor</a></p>
    `;

    // Send email
    await sendMail({
      to: host.email,
      subject: "VMS Visitor Approval Required",
      html,
    });

    // Return success response (exclude sensitive token)
    return res.status(201).json({
      message: "Visitor created successfully. Host notified.",
      visitor: {
        id: visitor._id,
        name: visitor.name,
        email: visitor.email,
        status: visitor.status,
        createdAt: visitor.createdAt,
      },
    });
  } catch (err) {
    console.error("Visitor creation error:", err.message);
    return res.status(500).json({ message: "Server error during visitor creation" });
  }
};

exports.approveVisitor = async (req, res) => {
  const { token } = req.params;
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    const visitor = await Visitor.findOne({ _id: decoded.id, status: "pending" });
    if (!visitor) {
      return res.status(404).json({ message: "Visitor not found or already processed" });
    }
    
    // Return confirmation page HTML for GET request
    const html = `
      <!DOCTYPE html>
      <html>
      <head><title>Approve Visitor</title></head>
      <body>
        <h2>Confirm Visitor Approval</h2>
        <p>Visitor: ${escapeHtml(visitor.name)}</p>
        <p>Reason: ${escapeHtml(visitor.purpose)}</p>
        <form method="POST" action="/api/visitors/approve/${token}">
          <button type="submit">Confirm Approval</button>
        </form>
        <a href="/">Cancel</a>
      </body>
      </html>
    `;
    res.set("Content-Type", "text/html");
    return res.status(200).send(html);
  } catch (err) {
    if (err.name === "TokenExpiredError") {
      return res.status(400).json({ message: "Approval link has expired" });
    }
    return res.status(400).json({ message: "Invalid approval link" });
  }
};

exports.denyVisitor = async (req, res) => {
  const { token } = req.params;
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    const visitor = await Visitor.findOne({ _id: decoded.id, status: "pending" });
    if (!visitor) {
      return res.status(404).json({ message: "Visitor not found or already processed" });
    }
    
    // Return confirmation page HTML for GET request
    const html = `
      <!DOCTYPE html>
      <html>
      <head><title>Deny Visitor</title></head>
      <body>
        <h2>Confirm Visitor Denial</h2>
        <p>Visitor: ${escapeHtml(visitor.name)}</p>
        <p>Reason: ${escapeHtml(visitor.purpose)}</p>
        <form method="POST" action="/api/visitors/deny/${token}">
          <button type="submit">Confirm Denial</button>
        </form>
        <a href="/">Cancel</a>
      </body>
      </html>
    `;
    res.set("Content-Type", "text/html");
    return res.status(200).send(html);
  } catch (err) {
    if (err.name === "TokenExpiredError") {
      return res.status(400).json({ message: "Denial link has expired" });
    }
    return res.status(400).json({ message: "Invalid denial link" });
  }
};

// POST handlers - require explicit confirmation
exports.confirmApprove = async (req, res) => {
  const { token } = req.params;
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    // Atomic check: only proceed if pending (prevents duplicate approval)
    const visitor = await Visitor.findOneAndUpdate(
      { _id: decoded.id, status: "pending" },
      { status: "approved" },
      { returnDocument: 'after' }
    );
    
    if (!visitor) {
      // Already processed - return safe message without any credentials
      return res.status(400).json({ message: "Visitor not found or already processed" });
    }
    
    // Generate passCode only AFTER successful status transition
    const passCode = generatePassCode();
    visitor.passCode = passCode;
    await visitor.save();
    
    // Generate QR payload and code
    const qrPayload = generateQRPayload(passCode, visitor._id);
    let qrCode;
    try {
      qrCode = await QRCode.toDataURL(qrPayload);
    } catch (qrErr) {
      console.error("QR generation failed:", qrErr.message);
      // Visitor is approved but passCode not emailed - mark for recovery
      await Visitor.findByIdAndUpdate(decoded.id, { $set: { passCodeGenerationFailed: true } });
      return res.status(500).json({ message: "Approved but QR generation failed. Contact administrator." });
    }
    
    // Email QR pass to visitor
    const visitHtml = `
      <h2>Visitor Approved - Your Pass</h2>
      <p>Thank you, ${escapeHtml(visitor.name)}!</p>
      <p>Your visit for "${escapeHtml(visitor.purpose)}" is approved.</p>
      <h3>Visitor Pass (QR Code)</h3>
      <p>Show this QR code at reception:</p>
      ${qrCode}
      <p>Pass Code: <code>${escapeHtml(visitor.passCode)}</code></p>
      <hr>
      <p><small>This pass is valid for single use.</small></p>
    `;
    
    try {
      await sendMail({
        to: visitor.email,
        subject: "VMS Visitor Pass - Show at Reception",
        html: visitHtml
      });
    } catch (emailErr) {
      console.error("Pass email failed:", emailErr.message);
      // Mark for recovery - passCode stored but not emailed
      await Visitor.findByIdAndUpdate(decoded.id, { $set: { passCodeEmailedFailed: true } });
      return res.status(500).json({ message: "Approved but email delivery failed. Contact administrator." });
    }
    
    // Clear failure flags if successful
    await Visitor.findByIdAndUpdate(decoded.id, { 
      $unset: { passCodeGenerationFailed: "", passCodeEmailedFailed: "" } 
    });
    
    return res.status(200).json({ 
      message: "Visitor approved successfully. QR pass sent to visitor email.",
      visitor: { 
        id: visitor._id, 
        name: visitor.name, 
        status: visitor.status
      }
    });
  } catch (err) {
    if (err.name === "TokenExpiredError") {
      return res.status(400).json({ message: "Approval link has expired" });
    }
    return res.status(400).json({ message: "Invalid approval link" });
  }
};

exports.confirmDeny = async (req, res) => {
  const { token } = req.params;
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    // Atomic update: only change pending -> denied
    const visitor = await Visitor.findOneAndUpdate(
      { _id: decoded.id, status: "pending" },
      { status: "denied" },
      { returnDocument: 'after' }
    );
    
    if (!visitor) {
      return res.status(400).json({ message: "Visitor not found or already processed" });
    }
    
    return res.status(200).json({ 
      message: "Visitor denied successfully",
      visitor: { 
        id: visitor._id, 
        name: visitor.name, 
        status: visitor.status 
      }
    });
  } catch (err) {
    if (err.name === "TokenExpiredError") {
      return res.status(400).json({ message: "Denial link has expired" });
    }
    return res.status(400).json({ message: "Invalid denial link" });
  }
};

// ==========================================
// M12: QR Verification with Preview → Confirm Check-in Flow
// ==========================================

// Verify QR pass - READ-ONLY, returns visitor preview without checking in
// This allows guards to preview before explicit confirmation
exports.verifyPass = async (req, res) => {
  const { qrData } = req.body;
  
  // Parse QR payload
  let payload;
  try {
    payload = JSON.parse(qrData);
  } catch (parseErr) {
    return res.status(400).json({ message: "Invalid QR payload format" });
  }
  
  // Validate payload structure
  if (!payload.k || !payload.v || !payload.ts) {
    return res.status(400).json({ message: "Invalid QR payload structure" });
  }
  
  const { k: passCode, v: visitorId, ts: timestamp } = payload;
  
  // Find visitor by passCode and visitorId (both must match)
  const visitor = await Visitor.findOne({ 
    _id: visitorId, 
    passCode: passCode,
    status: "approved"
  }).select('-passCode -qrCode'); // Exclude sensitive fields
  
  if (!visitor) {
    return res.status(400).json({ message: "Invalid or expired pass" });
  }
  
  // Check if already checked in
  if (visitor.entryTime) {
    return res.status(400).json({ 
      message: "Visitor already checked in",
      visitor: {
        id: visitor._id,
        name: visitor.name,
        hostName: visitor.hostName,
        purpose: visitor.purpose,
        status: visitor.status,
        entryTime: visitor.entryTime
      }
    });
  }
  
  // Return preview - NOT a check-in, just validation
  return res.status(200).json({ 
    message: "Valid pass - ready for check-in",
    valid: true,
    visitor: { 
      id: visitor._id,
      name: visitor.name,
      hostName: visitor.hostName,
      purpose: visitor.purpose,
      status: visitor.status
    }
  });
};

// Check-in visitor - REQUIRES explicit confirmation after verification
// Atomically revalidates approval and check-in eligibility to prevent duplicate entry
// Handles both regular visitors and scheduled visits
exports.checkIn = async (req, res) => {
  const { visitorId } = req.body;
  
  if (!visitorId) {
    return res.status(400).json({ message: "Visitor ID required" });
  }
  
  // First verify the visitor exists and is approved
  const visitor = await Visitor.findOne({ 
    _id: visitorId, 
    status: "approved"
  });
  
  if (!visitor) {
    return res.status(400).json({ message: "Visitor not found or not approved" });
  }
  
  // Check if already checked in
  if (visitor.entryTime) {
    return res.status(400).json({ message: "Visitor already checked in" });
  }
  
  // For non-scheduled visits, check if denied
  if (visitor.visitType !== 'scheduled' && visitor.status === 'denied') {
    return res.status(400).json({ message: "Visitor cannot check in" });
  }
  
  // For scheduled visits, ensure they're in approved state (admin security guard approval needed)
  if (visitor.visitType === 'scheduled' && visitor.status !== 'approved') {
    return res.status(400).json({ message: "Scheduled visit not approved for check-in" });
  }
  
  // Atomic check-in: only update if status is approved AND entryTime is null
  const updatedVisitor = await Visitor.findOneAndUpdate(
    { 
      _id: visitorId, 
      status: "approved",
      entryTime: { $exists: false }  // entryTime must not exist
    },
    { 
      $set: { entryTime: new Date() }
    },
    { returnDocument: 'after' }
  ).select('-passCode -qrCode');  // Exclude sensitive fields
  
  if (!updatedVisitor) {
    // Race condition or already checked in by another request
    const existingVisitor = await Visitor.findById(visitorId).select('-passCode -qrCode');
    if (existingVisitor?.entryTime) {
      return res.status(400).json({ message: "Visitor already checked in" });
    }
    return res.status(400).json({ message: "Check-in failed" });
  }
  
  return res.status(200).json({ 
    message: "Check-in successful",
    visitor: { 
      id: updatedVisitor._id,
      name: updatedVisitor.name,
      hostName: updatedVisitor.hostName,
      purpose: updatedVisitor.purpose,
      status: updatedVisitor.status,
      entryTime: updatedVisitor.entryTime
    }
  });
};

// M13: Verify visitor by reference code (for non-QR check-in flow)
// READ-ONLY verification - returns visitor preview without checking in
exports.verifyByReferenceCode = async (req, res) => {
  const { refCode } = req.params;
  
  if (!refCode) {
    return res.status(400).json({ message: "Reference code required" });
  }
  
  // Find visitor by reference code
  const visitor = await Visitor.findOne({ 
    referenceCode: refCode.toUpperCase() 
  }).select('-passCode -qrCode'); // Exclude sensitive fields
  
  if (!visitor) {
    return res.status(404).json({ message: "Visitor not found for this reference code" });
  }
  
  // Check if already checked in
  if (visitor.entryTime) {
    return res.status(400).json({ 
      message: "Visitor already checked in",
      visitor: {
        id: visitor._id,
        name: visitor.name,
        hostName: visitor.hostName,
        purpose: visitor.purpose,
        status: visitor.status,
        entryTime: visitor.entryTime
      }
    });
  }
  
  // Return preview - NOT a check-in, just validation
  return res.status(200).json({ 
    message: "Valid visitor found - ready for check-in",
    valid: true,
    visitor: { 
      id: visitor._id,
      referenceCode: visitor.referenceCode,
      name: visitor.name,
      hostName: visitor.hostName,
      purpose: visitor.purpose,
      status: visitor.status
    }
  });
};

// Legacy endpoint - keeps backward compatibility with existing tests
// Verify QR pass and check-in visitor (combined flow)
exports.verifyAndCheckin = async (req, res) => {
  const { qrData } = req.body;
  
  // Parse QR payload
  let payload;
  try {
    payload = JSON.parse(qrData);
  } catch (parseErr) {
    return res.status(400).json({ message: "Invalid QR payload format" });
  }
  
  // Validate payload structure
  if (!payload.k || !payload.v || !payload.ts) {
    return res.status(400).json({ message: "Invalid QR payload structure" });
  }
  
  const { k: passCode, v: visitorId, ts: timestamp } = payload;
  
  // Find visitor by passCode and visitorId (both must match)
  const visitor = await Visitor.findOne({ 
    _id: visitorId, 
    passCode: passCode,
    status: "approved"
  }).select('-passCode -qrCode');
  
  if (!visitor) {
    return res.status(400).json({ message: "Invalid or expired pass" });
  }
  
  // Check if already checked in
  if (visitor.entryTime) {
    return res.status(400).json({ 
      message: "Visitor already checked in",
      visitor: {
        id: visitor._id,
        name: visitor.name,
        status: visitor.status,
        entryTime: visitor.entryTime
      }
    });
  }
  
  // Atomic check-in: only update if status is approved AND entryTime is null
  const updatedVisitor = await Visitor.findOneAndUpdate(
    { 
      _id: visitorId, 
      passCode: passCode,
      status: "approved",
      entryTime: { $exists: false }  // entryTime must not exist
    },
    { 
      $set: { entryTime: new Date() }
    },
    { returnDocument: 'after' }
  ).select('-passCode -qrCode');
  
  if (!updatedVisitor) {
    // Race condition or already checked in by another request
    const existingVisitor = await Visitor.findById(visitorId).select('-passCode -qrCode');
    if (existingVisitor?.entryTime) {
      return res.status(400).json({ message: "Visitor already checked in" });
    }
    return res.status(400).json({ message: "Check-in failed" });
  }
  
  return res.status(200).json({ 
    message: "Check-in successful",
    visitor: { 
      id: updatedVisitor._id,
      name: updatedVisitor.name,
      hostName: updatedVisitor.hostName,
      purpose: updatedVisitor.purpose,
      status: updatedVisitor.status,
      entryTime: updatedVisitor.entryTime
    }
  });
};

// Check-out visitor
exports.checkOut = async (req, res) => {
  const { visitorId } = req.body;
  
  if (!visitorId) {
    return res.status(400).json({ message: "Visitor ID required" });
  }
  
  // Atomic check-out: only update if entryTime exists AND exitTime is null
  const updatedVisitor = await Visitor.findOneAndUpdate(
    { 
      _id: visitorId, 
      entryTime: { $exists: true },
      exitTime: { $exists: false }
    },
    { 
      $set: { exitTime: new Date() }
    },
    { returnDocument: 'after' }
  );
  
  if (!updatedVisitor) {
    // Check why it failed
    const existingVisitor = await Visitor.findById(visitorId);
    
    if (!existingVisitor) {
      return res.status(400).json({ message: "Visitor not found" });
    }
    
    if (!existingVisitor.entryTime) {
      return res.status(400).json({ message: "Cannot check out: visitor not checked in" });
    }
    
    if (existingVisitor.exitTime) {
      return res.status(400).json({ message: "Visitor already checked out" });
    }
    
    return res.status(400).json({ message: "Check-out failed" });
  }
  
  return res.status(200).json({ 
    message: "Check-out successful",
    visitor: { 
      id: updatedVisitor._id,
      name: updatedVisitor.name,
      status: updatedVisitor.status,
      entryTime: updatedVisitor.entryTime,
      exitTime: updatedVisitor.exitTime
    }
  });
};

// Resend QR pass to registered email (recovery mechanism)
exports.resendPass = async (req, res) => {
  const { visitorId } = req.body;
  
  if (!visitorId) {
    return res.status(400).json({ message: "Visitor ID required" });
  }
  
  const visitor = await Visitor.findById(visitorId);
  
  if (!visitor) {
    return res.status(400).json({ message: "Visitor not found" });
  }
  
  if (visitor.status !== "approved" || !visitor.passCode) {
    return res.status(400).json({ message: "Visitor not approved or missing pass" });
  }
  
  // Generate new QR payload and code
  const qrPayload = generateQRPayload(visitor.passCode, visitor._id);
  let qrCode;
   try {
    qrCode = await QRCode.toDataURL(qrPayload);
  } catch (qrErr) {
    console.error("QR regeneration failed:", qrErr.message);
    return res.status(500).json({ message: "Failed to generate QR pass" });
  }
  
  // Send email
  const visitHtml = `
    <h2>Visitor Approved - Your Pass</h2>
    <p>Thank you, ${escapeHtml(visitor.name)}!</p>
    <p>Your pass is shown below:</p>
    <h3>Visitor Pass (QR Code)</h3>
    ${qrCode}
    <p>Pass Code: <code>${escapeHtml(visitor.passCode)}</code></p>
    <hr>
    <p><small>This pass is valid for single use.</small></p>
  `;
  
  try {
    await sendMail({
      to: visitor.email,
      subject: "VMS Visitor Pass - Resent",
      html: visitHtml
    });
  } catch (emailErr) {
    console.error("Pass resend failed:", emailErr.message);
    return res.status(500).json({ message: "Failed to send email" });
  }
  
  return res.status(200).json({ message: "QR pass resent to visitor email" });
};

// ==========================================
// M16: Security Check-in - Get eligible visitors
// ==========================================
exports.getEligibleVisitors = async (req, res) => {
  try {
    // Only security and admin roles
    if (!['security', 'admin'].includes(req.user.role)) {
      return res.status(403).json({ message: "Access denied" });
    }
    
    // Get approved visitors who haven't checked in yet
    // Includes both walk-ins (visitType != 'scheduled') and scheduled visits
    const visitors = await Visitor.find({
      status: "approved",
      entryTime: { $exists: false },
      exitTime: { $exists: false }  // Not checked out
    })
      .sort({ createdAt: -1, scheduledArrival: 1 })
      .select('name email phone hostName hostEmail purpose status referenceCode visitType scheduledArrival createdAt entryTime exitTime');
    
    return res.status(200).json({ visitors });
  } catch (err) {
    console.error("Get eligible visitors error:", err.message);
    return res.status(500).json({ message: "Server error" });
  }
};



// ==========================================
// Admin: List all visitors with filtering
// ==========================================
exports.getAllVisitors = async (req, res) => {
  try {
    const { status, startDate, endDate, hostName, page = 1, limit = 50 } = req.query;

    // Build filter query
    const filter = {};
    
    if (status) {
      filter.status = status;
    }
    
    if (hostName) {
      filter.hostName = { $regex: hostName, $options: 'i' };
    }
    
    if (startDate || endDate) {
      filter.createdAt = {};
      if (startDate) filter.createdAt.$gte = new Date(startDate);
      if (endDate) filter.createdAt.$lte = new Date(endDate);
    }

    const visitors = await Visitor.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit))
      .select('-passCode -qrCode'); // Exclude sensitive fields
    
    const total = await Visitor.countDocuments(filter);

    return res.status(200).json({
      visitors,
      total,
      page: parseInt(page),
      pages: Math.ceil(total / limit),
      hasMore: total > page * limit
    });
  } catch (err) {
    console.error("Get visitors error:", err.message);
    return res.status(500).json({ message: "Server error fetching visitors" });
  }
};

// Get single visitor details
exports.getVisitorById = async (req, res) => {
  try {
    const { visitorId } = req.params;

    const visitor = await Visitor.findById(visitorId).select('-passCode -qrCode');
    
    if (!visitor) {
      return res.status(404).json({ message: "Visitor not found" });
    }

    return res.status(200).json({ visitor });
  } catch (err) {
    console.error("Get visitor error:", err.message);
    return res.status(500).json({ message: "Server error fetching visitor" });
  }
};

// ==========================================
// M15: Persistent Audit Logs (MongoDB collection)
// ==========================================
const AuditLog = require("../models/AuditLog");

exports.getAuditLogs = async (req, res) => {
  try {
    const { action, userId, page = 1, limit = 100 } = req.query;

    // Build filter query
    const filter = {};
    
    if (action) {
      filter.action = action;
    }
    
    if (userId) {
      filter.userId = userId;
    }

    // Fetch from MongoDB with pagination
    const logs = await AuditLog.find(filter)
      .sort({ timestamp: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit))
      .lean();

    const total = await AuditLog.countDocuments(filter);

    return res.status(200).json({
      logs,
      total,
      page: parseInt(page),
      pages: Math.ceil(total / limit)
    });
  } catch (err) {
    console.error("Get audit logs error:", err.message);
    return res.status(500).json({ message: "Server error fetching audit logs" });
  }
};

// Log audit entry - persistent MongoDB storage
exports.logAudit = async (action, userId, details = {}, ip = 'admin-action') => {
  // Remove any potential secrets from details before storing
  const safeDetails = { ...details };
  delete safeDetails.passCode;
  delete safeDetails.qrCode;
  delete safeDetails.token;
  delete safeDetails.password;
  delete safeDetails.secret;
  delete safeDetails.email;

  try {
    await AuditLog.create({
      action,
      userId,
      details: safeDetails,
      ip
    });
  } catch (err) {
    console.error("Audit log creation error:", err.message);
    // Don't throw - don't break main operation
  }
};

// ==========================================
// Admin: Reports
// ==========================================
exports.getVisitReport = async (req, res) => {
  try {
    const { startDate, endDate, format = 'json' } = req.query;

    // Build date filter
    const createdAtFilter = {};
    if (startDate) createdAtFilter.$gte = new Date(startDate);
    if (endDate) createdAtFilter.$lte = new Date(endDate);
    
    const filter = Object.keys(createdAtFilter).length > 0 
      ? { createdAt: createdAtFilter }
      : {};

    const visitors = await Visitor.find(filter || {})
      .select('-passCode -qrCode')
      .lean();

    // Generate summary statistics
    const stats = {
      total: visitors.length,
      byStatus: {},
      byDate: {}
    };

    visitors.forEach(v => {
      stats.byStatus[v.status] = (stats.byStatus[v.status] || 0) + 1;
      const date = new Date(v.createdAt).toISOString().split('T')[0];
      stats.byDate[date] = (stats.byDate[date] || 0) + 1;
    });

    if (format === 'csv') {
      // Escape CSV fields properly
      const escapeCsvField = (field) => {
        if (field === null || field === undefined) return '';
        const str = String(field);
        // If contains comma, quote, or newline, wrap in quotes and escape quotes
        if (str.includes(',') || str.includes('"') || str.includes('\n')) {
          return '"' + str.replace(/"/g, '""') + '"';
        }
        return str;
      };

      // Generate CSV with proper escaping
      const csvHeader = 'ID,Name,Email,Phone,Host,Purpose,Status,CreatedAt,EntryTime,ExitTime';
      const csvRows = visitors.map(v => 
        [
          escapeCsvField(v._id),
          escapeCsvField(v.name),
          escapeCsvField(v.email),
          escapeCsvField(v.phone),
          escapeCsvField(v.hostName),
          escapeCsvField(v.purpose),
          escapeCsvField(v.status),
          escapeCsvField(v.createdAt),
          escapeCsvField(v.entryTime),
          escapeCsvField(v.exitTime)
        ].join(',')
      );
      const csv = [csvHeader, ...csvRows].join('\n');
    
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="visit-report.csv"');
      res.send(csv);
      return;
    }

    return res.status(200).json({ total: visitors.length, visitors, stats });
  } catch (err) {
    console.error("Report generation error:", err.message);
    return res.status(500).json({ message: "Server error generating report" });
  }
};
