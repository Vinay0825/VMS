// Admin API routes
const express = require("express");
const router = express.Router();
const User = require("../models/User");
const Host = require("../models/Host");
const { logAudit } = require("../controllers/visitorController");
const hostController = require("../controllers/hostController");
const auth = require("../middleware/auth");
const role = require("../middleware/role");

// ==========================================
// User Management
// ==========================================

// Get all users (admin only)
router.get("/users", auth, role("admin"), async (req, res) => {
  try {
    const users = await User.find().select("-password");
    return res.status(200).json({ users });
  } catch (err) {
    console.error("Get users error:", err.message);
    return res.status(500).json({ message: "Server error fetching users" });
  }
});

// Get user by ID (admin only)
router.get("/users/:userId", auth, role("admin"), async (req, res) => {
  try {
    const user = await User.findById(req.params.userId).select("-password");
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    return res.status(200).json({ user });
  } catch (err) {
    console.error("Get user error:", err.message);
    return res.status(500).json({ message: "Server error fetching user" });
  }
});

// Update user role (admin only)
router.patch("/users/:userId/role", auth, role("admin"), async (req, res) => {
  try {
    const { role: newRole } = req.body;
    
    if (!newRole || !['admin', 'security', 'host'].includes(newRole)) {
      return res.status(400).json({ message: "Invalid role" });
    }

    const user = await User.findByIdAndUpdate(
      req.params.userId,
      { role: newRole },
      { returnDocument: 'after' }
    ).select("-password");

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    await logAudit('user_role_change', req.user.id, { targetUserId: req.params.userId, newRole });

    return res.status(200).json({ 
      message: "User role updated", 
      user: { id: user._id, email: user.email, role: user.role }
    });
  } catch (err) {
    console.error("Update user error:", err.message);
    return res.status(500).json({ message: "Server error updating user" });
  }
});

// Delete user (admin only)
router.delete("/users/:userId", auth, role("admin"), async (req, res) => {
  try {
    const user = await User.findByIdAndDelete(req.params.userId);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    await logAudit('user_deleted', req.user.id, { targetUserId: req.params.userId });

    return res.status(200).json({ message: "User deleted" });
  } catch (err) {
    console.error("Delete user error:", err.message);
    return res.status(500).json({ message: "Server error deleting user" });
  }
});

// ==========================================
// Host Management
// ==========================================

// Get active hosts (security + admin - read-only for registration)
router.get("/hosts/active", auth, role("security", "admin"), async (req, res) => {
  try {
    const hosts = await Host.find({ isActive: true })
      .select('-createdAt -updatedAt -createdBy')
      .sort({ fullName: 1 });
    
    return res.status(200).json({ hosts });
  } catch (err) {
    console.error("Get active hosts error:", err.message);
    return res.status(500).json({ message: "Server error fetching hosts" });
  }
});

// Get all hosts (admin only, with full info)
router.get("/hosts", auth, role("admin"), hostController.getAllHosts);

// Get host by ID (admin only)
router.get("/hosts/:hostId", auth, role("admin"), hostController.getHostById);

// Create host (admin only)
router.post("/hosts", auth, role("admin"), hostController.createHost);

// Update host (admin only)
router.patch("/hosts/:hostId", auth, role("admin"), hostController.updateHost);

// Deactivate host (admin only)
router.patch("/hosts/:hostId/deactivate", auth, role("admin"), hostController.deactivateHost);

// ==========================================
// Audit Logs (Mongo persistence)
// ==========================================
router.get("/audit-logs", auth, role("admin"), async (req, res) => {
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

    const AuditLog = require("../models/AuditLog");
    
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
});

// ==========================================
// Host User Provisioning
// ==========================================

// Create host user account for login access
// This links an existing host record to a user account that can authenticate
router.post("/hosts/:hostId/user", auth, role("admin"), async (req, res) => {
  try {
    const Host = require("../models/Host");
    const User = require("../models/User");
    const bcrypt = require("bcryptjs");
    
    const host = await Host.findById(req.params.hostId);
    if (!host) {
      return res.status(404).json({ message: "Host not found" });
    }
    
    if (!host.isActive) {
      return res.status(400).json({ message: "Cannot create user for inactive host" });
    }
    
    // Check if user already exists for this host
    const existingUser = await User.findOne({ email: host.email });
    if (existingUser) {
      if (existingUser.role === 'host') {
        // Link the user to the host if not already linked
        if (!host.userId || host.userId.toString() !== existingUser._id.toString()) {
          host.userId = existingUser._id;
          await host.save();
        }
        return res.status(200).json({ 
          message: "Host user already exists", 
          user: { id: existingUser._id, email: existingUser.email, role: existingUser.role }
        });
      }
      return res.status(400).json({ 
        message: "A user with this email already exists with a different role. Please update the existing user role." 
      });
    }
    
    // Create new user with host role
    const { password } = req.body;
    if (!password || password.length < 6) {
      return res.status(400).json({ message: "Password must be at least 6 characters" });
    }
    
    const hashedPassword = await bcrypt.hash(password, 10);
    
    const newUser = await User.create({
      email: host.email,
      password: hashedPassword,
      role: "host",
      fullName: host.fullName
    });
    
    // Link the user to the host
    host.userId = newUser._id;
    await host.save();
    
    await logAudit('host_user_created', req.user.id, { 
      hostId: host._id, 
      userId: newUser._id 
    });
    
    return res.status(201).json({
      message: "Host user created successfully",
      user: { id: newUser._id, email: newUser.email, role: newUser.role, fullName: newUser.fullName }
    });
  } catch (err) {
    console.error("Create host user error:", err.message);
    return res.status(500).json({ message: "Server error creating host user" });
  }
});

module.exports = router;