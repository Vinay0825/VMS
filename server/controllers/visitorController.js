const Visitor = require("../models/Visitor");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");

// Use emailCapture in test-e2e mode, otherwise use emailService
const sendMail = process.env.NODE_ENV === 'test-e2e'
  ? require("../utils/emailCapture").sendMail
  : require("../utils/emailService");

const BASE_URL = process.env.BASE_URL || "http://localhost:5000";

// SSE client registry - shared via module
const SSEClients = new Map();
let broadcastEventFn = null;

// Set the broadcast function (from index.js or routes)
exports.__setBroadcastEvent = (fn) => {
  broadcastEventFn = fn;
};

// Broadcast event to all connected SSE clients
exports.broadcastEvent = (eventType, data) => {
  if (!broadcastEventFn) {
    console.warn('SSE broadcast called before broadcaster was set');
    return;
  }
  broadcastEventFn(eventType, data);
};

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

// Generate secure random reference code (hex, uppercase)
const generateReferenceCode = () => {
  return crypto.randomBytes(4).toString('hex').toUpperCase();
};

// Create new visitor (host creates visit request)
exports.createVisitor = async (req, res) => {
  try {
    const { name, phone, email, purpose, hostId } = req.body;
    
    if (!name || !phone || !email || !purpose || !hostId) {
      return res.status(400).json({ message: "All fields (name, phone, email, purpose, hostId) are required" });
    }
    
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
    
    const visitor = await Visitor.create({
      name,
      phone,
      email,
      purpose,
      hostName: host.fullName,
      hostEmail: host.email,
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

    const approveUrl = `${BASE_URL}/api/visitors/approve/${approvalToken}`;
    const denyUrl = `${BASE_URL}/api/visitors/deny/${approvalToken}`;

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

    await sendMail({
      to: host.email,
      subject: "VMS Visitor Approval Required",
      html,
    });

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

// Show approval confirmation page
exports.approveVisitor = async (req, res) => {
  const { token } = req.params;
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    const visitor = await Visitor.findOne({ _id: decoded.id, status: "pending" });
    if (!visitor) {
      return res.status(404).json({ message: "Visitor not found or already processed" });
    }
    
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

// Show denial confirmation page
exports.denyVisitor = async (req, res) => {
  const { token } = req.params;
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    const visitor = await Visitor.findOne({ _id: decoded.id, status: "pending" });
    if (!visitor) {
      return res.status(404).json({ message: "Visitor not found or already processed" });
    }
    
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

// Confirm approval - sends reference code email
exports.confirmApprove = async (req, res) => {
  const { token } = req.params;
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    const visitor = await Visitor.findOneAndUpdate(
      { _id: decoded.id, status: "pending" },
      { status: "approved", referenceCode: generateReferenceCode() },
      { returnDocument: 'after' }
    );
    
    if (!visitor) {
      return res.status(400).json({ message: "Visitor not found or already processed" });
    }
    
    // Email notification with reference code
    const visitHtml = `
      <h2>Visitor Approved - Your Reference Code</h2>
      <p>Thank you, ${escapeHtml(visitor.name)}!</p>
      <p>Your visit for "${escapeHtml(visitor.purpose)}" is approved.</p>
      <h3>Visitor Reference Code</h3>
      <p>Your reference code is: <code style="font-size: 1.5em; letter-spacing: 0.1em;">${escapeHtml(visitor.referenceCode)}</code></p>
      <p>Show this code at reception for check-in.</p>
      <hr>
      <p><small>This code is valid for single use during your visit.</small></p>
    `;
    
    try {
      await sendMail({
        to: visitor.email,
        subject: "VMS Visitor Approved - Reference Code",
        html: visitHtml
      });
    } catch (emailErr) {
      console.error("Approval email failed:", emailErr.message);
      return res.status(200).json({ 
        message: "Visitor approved successfully. Email delivery may require follow-up.",
        visitor: { id: visitor._id, name: visitor.name, status: visitor.status, referenceCode: visitor.referenceCode }
      });
    }
    
    // Emit SSE event for real-time updates
    if (typeof broadcastEvent === 'function') {
      broadcastEvent('visitor_approved', {
        visitorId: visitor._id,
        visitorName: visitor.name,
        referenceCode: visitor.referenceCode
      });
    }
    
    return res.status(200).json({ 
      message: "Visitor approved successfully. Reference code sent to visitor email.",
      visitor: { 
        id: visitor._id, 
        name: visitor.name, 
        status: visitor.status,
        referenceCode: visitor.referenceCode
      }
    });
  } catch (err) {
    if (err.name === "TokenExpiredError") {
      return res.status(400).json({ message: "Approval link has expired" });
    }
    return res.status(400).json({ message: "Invalid approval link" });
  }
};

// Deny visitor
exports.confirmDeny = async (req, res) => {
  const { token } = req.params;
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    const visitor = await Visitor.findOneAndUpdate(
      { _id: decoded.id, status: "pending" },
      { status: "denied" },
      { returnDocument: 'after' }
    );
    
    if (!visitor) {
      return res.status(400).json({ message: "Visitor not found or already processed" });
    }
    
    // Emit SSE event
    if (typeof broadcastEvent === 'function') {
      broadcastEvent('visitor_denied', {
        visitorId: visitor._id,
        visitorName: visitor.name
      });
    }
    
    return res.status(200).json({ 
      message: "Visitor denied successfully",
      visitor: { id: visitor._id, name: visitor.name, status: visitor.status }
    });
  } catch (err) {
    if (err.name === "TokenExpiredError") {
      return res.status(400).json({ message: "Denial link has expired" });
    }
    return res.status(400).json({ message: "Invalid denial link" });
  }
};

// Check-in visitor by visitorId
exports.checkIn = async (req, res) => {
  const { visitorId } = req.body;
  
  if (!visitorId) {
    return res.status(400).json({ message: "Visitor ID required" });
  }
  
  const visitor = await Visitor.findOne({ 
    _id: visitorId, 
    status: "approved"
  });
  
  if (!visitor) {
    return res.status(400).json({ message: "Visitor not found or not approved" });
  }
  
  if (visitor.entryTime) {
    return res.status(400).json({ message: "Visitor already checked in" });
  }
  
  if (visitor.visitType !== 'scheduled' && visitor.status === 'denied') {
    return res.status(400).json({ message: "Visitor cannot check in" });
  }
  
  if (visitor.visitType === 'scheduled' && visitor.status !== 'approved') {
    return res.status(400).json({ message: "Scheduled visit not approved for check-in" });
  }
  
  const updatedVisitor = await Visitor.findOneAndUpdate(
    { 
      _id: visitorId, 
      status: "approved",
      entryTime: { $exists: false }
    },
    { $set: { entryTime: new Date() } },
    { returnDocument: 'after' }
  ).lean();
  
  if (!updatedVisitor) {
    const existingVisitor = await Visitor.findById(visitorId).lean();
    if (existingVisitor?.entryTime) {
      return res.status(400).json({ message: "Visitor already checked in" });
    }
    return res.status(400).json({ message: "Check-in failed" });
  }
  
  // Emit SSE event
  if (typeof broadcastEvent === 'function') {
    broadcastEvent('visitor_checked_in', {
      visitorId: updatedVisitor._id,
      visitorName: updatedVisitor.name,
      entryTime: updatedVisitor.entryTime
    });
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

// Verify visitor by reference code (for non-QR check-in flow)
exports.verifyByReferenceCode = async (req, res) => {
  const { refCode } = req.params;
  
  if (!refCode) {
    return res.status(400).json({ message: "Reference code required" });
  }
  
  const visitor = await Visitor.findOne({ 
    referenceCode: refCode.toUpperCase() 
  }).select('-passCode -qrCode');
  
  if (!visitor) {
    return res.status(404).json({ message: "Visitor not found for this reference code" });
  }
  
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

// Check-out visitor
exports.checkOut = async (req, res) => {
  const { visitorId } = req.body;
  
  if (!visitorId) {
    return res.status(400).json({ message: "Visitor ID required" });
  }
  
  const updatedVisitor = await Visitor.findOneAndUpdate(
    { 
      _id: visitorId, 
      entryTime: { $exists: true },
      exitTime: { $exists: false }
    },
    { $set: { exitTime: new Date() } },
    { returnDocument: 'after' }
  ).lean();
  
  if (!updatedVisitor) {
    const existingVisitor = await Visitor.findById(visitorId).lean();
    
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
  
  // Emit SSE event
  if (typeof broadcastEvent === 'function') {
    broadcastEvent('visitor_checked_out', {
      visitorId: updatedVisitor._id,
      visitorName: updatedVisitor.name,
      exitTime: updatedVisitor.exitTime
    });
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

// Get eligible visitors for security check-in
exports.getEligibleVisitors = async (req, res) => {
  try {
    if (!['security', 'admin'].includes(req.user.role)) {
      return res.status(403).json({ message: "Access denied" });
    }
    
    const visitors = await Visitor.find({
      status: "approved",
      entryTime: { $exists: false },
      exitTime: { $exists: false }
    })
      .sort({ createdAt: -1, scheduledArrival: 1 })
      .select('name email phone hostName hostEmail purpose status referenceCode visitType scheduledArrival createdAt entryTime exitTime');
    
    return res.status(200).json({ visitors });
  } catch (err) {
    console.error("Get eligible visitors error:", err.message);
    return res.status(500).json({ message: "Server error" });
  }
};

// Admin: List all visitors with filtering
exports.getAllVisitors = async (req, res) => {
  try {
    const { status, startDate, endDate, hostName, page = 1, limit = 50 } = req.query;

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
      .select('-passCode -qrCode');
    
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

// SSE endpoint for real-time updates
exports.streamEvents = async (req, res) => {
  const authHeader = req.headers.authorization;
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: "Authentication required for SSE - use Bearer token" });
  }
  
  const token = authHeader.substring(7);
  
  try {
    jwt.verify(token, process.env.JWT_SECRET);
  } catch (err) {
    return res.status(401).json({ message: "Invalid or expired token" });
  }
  
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
    'Access-Control-Allow-Origin': '*',
    'X-Accel-Buffering': 'no'
  });
  
  const pingInterval = setInterval(() => {
    res.write(': ping\n\n');
  }, 25000);
  
  SSEClients.set(token, res);
  
  req.on('close', () => {
    clearInterval(pingInterval);
    SSEClients.delete(token);
  });
  
  // Update broadcast function to use our client registry
  broadcastEventFn = (eventType, data) => {
    const eventData = JSON.stringify(data);
    SSEClients.forEach((clientRes, clientToken) => {
      clientRes.write(`event: ${eventType}\ndata: ${eventData}\n\n`);
    });
  };
};

// ==========================================
// M15: Persistent Audit Logs (MongoDB collection)
// ==========================================
const AuditLog = require("../models/AuditLog");

exports.getAuditLogs = async (req, res) => {
  try {
    const { action, userId, page = 1, limit = 100 } = req.query;

    const filter = {};
    
    if (action) {
      filter.action = action;
    }
    
    if (userId) {
      filter.userId = userId;
    }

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
  const safeDetails = { ...details };
  delete safeDetails.passCode;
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
  }
};

// ==========================================
// Admin: Reports
// ==========================================
exports.getVisitReport = async (req, res) => {
  try {
    const { startDate, endDate, format = 'json' } = req.query;

    const createdAtFilter = {};
    if (startDate) createdAtFilter.$gte = new Date(startDate);
    if (endDate) createdAtFilter.$lte = new Date(endDate);
    
    const filter = Object.keys(createdAtFilter).length > 0 
      ? { createdAt: createdAtFilter }
      : {};

    const visitors = await Visitor.find(filter || {})
      .select('-passCode -qrCode')
      .lean();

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
      const escapeCsvField = (field) => {
        if (field === null || field === undefined) return '';
        const str = String(field);
        if (str.includes(',') || str.includes('"') || str.includes('\n')) {
          return '"' + str.replace(/"/g, '""') + '"';
        }
        return str;
      };

      const formatTimestamp = (date) => {
        if (!date) return '';
        return new Date(date).toISOString();
      };

      const csvHeader = 'ID,Name,Email,Phone,Host,Purpose,Status,CreatedAt,EntryTime,ExitTime,ReferenceCode';
      const csvRows = visitors.map(v => 
        [
          escapeCsvField(v._id?.toString() || ''),
          escapeCsvField(v.name || ''),
          escapeCsvField(v.email || ''),
          escapeCsvField(v.phone || ''),
          escapeCsvField(v.hostName || ''),
          escapeCsvField(v.purpose || ''),
          escapeCsvField(v.status || ''),
          escapeCsvField(formatTimestamp(v.createdAt)),
          escapeCsvField(formatTimestamp(v.entryTime)),
          escapeCsvField(formatTimestamp(v.exitTime)),
          escapeCsvField(v.referenceCode || '')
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