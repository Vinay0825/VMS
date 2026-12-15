// server/routes/visitors.js
const express = require("express");
const router = express.Router();
const Visitor = require("../models/Visitor");
const visitorController = require("../controllers/visitorController");
const { 
  createVisitor, 
  approveVisitor, 
  denyVisitor,
  confirmApprove,
  confirmDeny,
  checkIn,
  verifyByReferenceCode,
  checkOut,
  getAllVisitors,
  getVisitorById,
  getVisitReport,
  getEligibleVisitors,
  streamEvents,
  broadcastEvent
} = visitorController;
const auth = require("../middleware/auth");
const role = require("../middleware/role");

// Security guard + Admin operations
router.post("/", auth, role("security", "admin"), createVisitor);
// GET: show confirmation page (safe, read-only)
// POST: perform the actual approval/denial (modifies state)
router.get("/approve/:token", approveVisitor);
router.post("/approve/:token", confirmApprove);
router.get("/deny/:token", denyVisitor);
router.post("/deny/:token", confirmDeny);

// M12: Manual check-in (no QR - uses visitorId)
router.post("/checkin", auth, role("security", "admin"), checkIn);

// M13: Verify visitor by reference code (non-QR check-in flow)
router.get("/verify-by-reference/:refCode", auth, role("security", "admin"), verifyByReferenceCode);

// Legacy combined endpoint (for backward compatibility with tests)
router.post("/checkout", auth, role("security", "admin"), checkOut);

// ==========================================
// Guard Dashboard: Real-time stats (security + admin)
// ==========================================

// Get today's visitors count (by date)
router.get("/stats/today", auth, role("security", "admin"), async (req, res) => {
  try {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date();
    endOfDay.setHours(23, 59, 59, 999);
    
    const count = await Visitor.countDocuments({
      createdAt: { $gte: startOfDay, $lte: endOfDay }
    });
    
    return res.status(200).json({ count });
  } catch (err) {
    console.error("Today stats error:", err.message);
    return res.status(500).json({ message: "Server error" });
  }
});

// Get active passes count (approved visitors still valid)
router.get("/stats/active", auth, role("security", "admin"), async (req, res) => {
  try {
    const count = await Visitor.countDocuments({ status: "approved", referenceCode: { $exists: true, $ne: "" } });
    return res.status(200).json({ count });
  } catch (err) {
    console.error("Active stats error:", err.message);
    return res.status(500).json({ message: "Server error" });
  }
});

// Get pending approvals count
router.get("/stats/pending", auth, role("security", "admin"), async (req, res) => {
  try {
    const count = await Visitor.countDocuments({ status: "pending" });
    return res.status(200).json({ count });
  } catch (err) {
    console.error("Pending stats error:", err.message);
    return res.status(500).json({ message: "Server error" });
  }
});

// Get recent check-ins (last 10 visitors who entered)
router.get("/recent-checkins", auth, role("security", "admin"), async (req, res) => {
  try {
    const visitors = await Visitor.find({ 
      entryTime: { $exists: true },
      exitTime: { $exists: false }
    })
      .sort({ entryTime: -1 })
      .limit(10)
      .select("name email entryTime hostName purpose");
    
    return res.status(200).json({ visitors });
  } catch (err) {
    console.error("Recent checkins error:", err.message);
    return res.status(500).json({ message: "Server error" });
  }
});

// Get recent check-outs (last 10 visitors who exited)
router.get("/recent-checkouts", auth, role("security", "admin"), async (req, res) => {
  try {
    const visitors = await Visitor.find({ 
      entryTime: { $exists: true },
      exitTime: { $exists: true }
    })
      .sort({ exitTime: -1 })
      .limit(10)
      .select("name email entryTime exitTime hostName purpose");
    
    return res.status(200).json({ visitors });
  } catch (err) {
    console.error("Recent checkouts error:", err.message);
    return res.status(500).json({ message: "Server error" });
  }
});

// Search visitors by name/email (for guard lookup)
router.get("/search", auth, role("security", "admin"), async (req, res) => {
  try {
    const { q } = req.query;
    if (!q || q.length < 2) {
      return res.status(400).json({ message: "Search query must be at least 2 characters" });
    }
    
    const visitors = await Visitor.find({
      $or: [
        { name: { $regex: q, $options: "i" } },
        { email: { $regex: q, $options: "i" } },
        { hostName: { $regex: q, $options: "i" } },
        { referenceCode: { $regex: q, $options: "i" } }
      ]
    })
      .sort({ createdAt: -1 })
      .limit(20)
      .select("name email phone hostName hostEmail purpose status entryTime exitTime createdAt createdAt referenceCode visitType scheduledArrival");
    
    return res.status(200).json({ visitors });
  } catch (err) {
    console.error("Search error:", err.message);
    return res.status(500).json({ message: "Server error" });
  }
});

// Get visitor by reference code (for non-QR check-in flow)
router.get("/by-reference/:refCode", auth, role("security", "admin"), async (req, res) => {
  try {
    const visitor = await Visitor.findOne({ 
      referenceCode: req.params.refCode.toUpperCase() 
    }).select('-passCode -qrCode');
    
    if (!visitor) {
      return res.status(404).json({ message: "Visitor not found for this reference code" });
    }
    
    return res.status(200).json({ visitor });
  } catch (err) {
    console.error("Reference code lookup error:", err.message);
    return res.status(500).json({ message: "Server error" });
  }
});

// M16: Security Check-in - Get eligible visitors (approved, not checked in)
router.get("/eligible", auth, role("security", "admin"), visitorController.getEligibleVisitors);

// ==========================================
// SSE Real-time Events
// ==========================================
router.get("/events", auth, visitorController.streamEvents);

// ==========================================
// Admin: Visitor management endpoints
// ==========================================
// NOTE: /report MUST come before /:visitorId to avoid route collision
router.get("/report", auth, role("admin"), getVisitReport);
router.get("/", auth, role("admin"), getAllVisitors);
router.get("/:visitorId", auth, role("admin"), getVisitorById);

// ==========================================
// E2E Test endpoints (only available in test-e2e mode)
// ==========================================
if (process.env.NODE_ENV === 'test-e2e') {
  const emailCapture = require('../utils/emailCapture');
  
  // Reset captured emails
  router.post('/test-emails/reset', (req, res) => {
    emailCapture.resetCapture();
    res.json({ message: 'Email capture reset', count: 0 });
  });
  
  // Get approval URL for specific host email
  router.get('/test-emails/approval-for-host/:hostEmail', (req, res) => {
    const { hostEmail } = req.params;
    const approvalUrl = emailCapture.getApprovalUrlForHost(hostEmail);
    res.json({ approvalUrl, hostEmail, message: approvalUrl ? null : 'No approval email found for host' });
  });
  
  // Get all captured emails (for debugging)
  router.get('/test-emails/all', (req, res) => {
    const emails = emailCapture.getCapturedEmails();
    res.json({ count: emails.length, emails });
  });
}

module.exports = router;