// Scheduled visits routes (host + admin)
const express = require("express");
const router = express.Router();
const scheduledVisitController = require("../controllers/scheduledVisitController");
const auth = require("../middleware/auth");
const role = require("../middleware/role");

// Host can create scheduled visits
router.post("/", auth, role("host", "admin"), scheduledVisitController.createScheduledVisit);

// Host can view their own scheduled visits
router.get("/my", auth, role("host"), scheduledVisitController.getMyScheduledVisits);

// Cancel a scheduled visit (host owns it)
router.post("/cancel", auth, role("host", "admin"), scheduledVisitController.cancelScheduledVisit);

// Security/Admin: Get expected arrivals
router.get("/expected", auth, role("security", "admin"), scheduledVisitController.getExpectedArrivals);

// Admin only: Approve a scheduled visit (security cannot approve per security requirements)
// This is intentional: admin must approve host-created scheduled visits before check-in
router.post("/approve", auth, role("admin"), scheduledVisitController.approveScheduledVisit);

// Security: Confirm check-in for scheduled visitor
router.post("/checkin", auth, role("security", "admin"), scheduledVisitController.confirmScheduledVisitCheckin);

module.exports = router;