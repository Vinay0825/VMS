const Host = require("../models/Host");
const { logAudit } = require("./visitorController");

// Get active hosts (read-only for security guards)
exports.getActiveHosts = async (req, res) => {
  try {
    const hosts = await Host.find({ isActive: true })
      .select('-createdAt -updatedAt -createdBy')
      .sort({ fullName: 1 });
    
    return res.status(200).json({ hosts });
  } catch (err) {
    console.error("Get active hosts error:", err.message);
    return res.status(500).json({ message: "Server error fetching hosts" });
  }
};

// Get all hosts (admin only, with full info)
exports.getAllHosts = async (req, res) => {
  try {
    const { isActive, department, search } = req.query;
    
    let filter = {};
    if (isActive !== undefined) {
      filter.isActive = isActive === 'true' || isActive === true;
    }
    if (department) {
      filter.department = { $regex: department, $options: 'i' };
    }
    if (search) {
      filter.$or = [
        { fullName: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } }
      ];
    }
    
    const hosts = await Host.find(filter)
      .sort({ createdAt: -1 });
    
    return res.status(200).json({ hosts });
  } catch (err) {
    console.error("Get hosts error:", err.message);
    return res.status(500).json({ message: "Server error fetching hosts" });
  }
};

// Get host by ID (admin only)
exports.getHostById = async (req, res) => {
  try {
    const host = await Host.findById(req.params.hostId);
    if (!host) {
      return res.status(404).json({ message: "Host not found" });
    }
    return res.status(200).json({ host });
  } catch (err) {
    console.error("Get host error:", err.message);
    return res.status(500).json({ message: "Server error fetching host" });
  }
};

// Create host (admin only)
exports.createHost = async (req, res) => {
  try {
    const { fullName, email, department, phone } = req.body;
    
    if (!fullName || !email) {
      return res.status(400).json({ message: "Full name and email are required" });
    }
    
    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ message: "Invalid email format" });
    }
    
    // Check for duplicate email
    const existingHost = await Host.findOne({ email: email.toLowerCase() });
    if (existingHost) {
      return res.status(400).json({ message: "A host with this email already exists" });
    }
    
    const host = await Host.create({
      fullName,
      email: email.toLowerCase(),
      department: department || '',
      phone: phone || '',
      createdBy: req.user.id
    });
    
    await logAudit('host_created', req.user.id, { hostId: host._id, email: host.email });
    
    return res.status(201).json({
      message: "Host created successfully",
      host: { id: host._id, fullName: host.fullName, email: host.email, isActive: host.isActive }
    });
  } catch (err) {
    console.error("Create host error:", err.message);
    return res.status(500).json({ message: "Server error creating host" });
  }
};

// Update host (admin only)
// V1: Email is immutable after creation - requires authorized workflow to change
exports.updateHost = async (req, res) => {
  try {
    const { fullName, department, phone, isActive, email } = req.body;
    
    // V1: Reject email modification attempt
    if (email !== undefined) {
      return res.status(400).json({ 
        message: "Host email cannot be modified directly. Contact administrator for email changes." 
      });
    }
    
    const host = await Host.findById(req.params.hostId);
    if (!host) {
      return res.status(404).json({ message: "Host not found" });
    }
    
    // Update fields
    if (fullName !== undefined) host.fullName = fullName;
    if (department !== undefined) host.department = department;
    if (phone !== undefined) host.phone = phone;
    if (isActive !== undefined) host.isActive = isActive;
    
    await host.save();
    
    await logAudit('host_updated', req.user.id, { 
      hostId: host._id,
      changes: { fullName, department, phone, isActive }
    });
    
    return res.status(200).json({
      message: "Host updated successfully",
      host: { id: host._id, ...host.toObject() }
    });
  } catch (err) {
    console.error("Update host error:", err.message);
    return res.status(500).json({ message: "Server error updating host" });
  }
};

// Deactivate host (admin only) - preferred over deletion for historical preservation
exports.deactivateHost = async (req, res) => {
  try {
    const host = await Host.findById(req.params.hostId);
    if (!host) {
      return res.status(404).json({ message: "Host not found" });
    }
    
    if (!host.isActive) {
      return res.status(400).json({ message: "Host is already inactive" });
    }
    
    host.isActive = false;
    await host.save();
    
    await logAudit('host_deactivated', req.user.id, { hostId: host._id, email: host.email });
    
    return res.status(200).json({
      message: "Host deactivated successfully",
      host: { id: host._id, fullName: host.fullName, isActive: host.isActive }
    });
  } catch (err) {
    console.error("Deactivate host error:", err.message);
    return res.status(500).json({ message: "Server error deactivating host" });
  }
};