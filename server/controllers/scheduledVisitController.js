const Visitor = require("../models/Visitor");
const Host = require("../models/Host");
const { logAudit } = require("./visitorController");

// Create a scheduled visit (host-only, for their own trusted identity)
exports.createScheduledVisit = async (req, res) => {
  try {
    const { name, phone, email, purpose, scheduledDate, scheduledTime, hostId } = req.body;
    
    // Validate required fields
    if (!name || !phone || !email || !purpose || !scheduledDate || !scheduledTime || !hostId) {
      return res.status(400).json({ message: "All fields (name, phone, email, purpose, scheduledDate, scheduledTime, hostId) are required" });
    }
    
    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ message: "Invalid email format" });
    }
    
    // Verify the host exists and is active
    const host = await Host.findOne({ _id: hostId, isActive: true });
    if (!host) {
      return res.status(400).json({ message: "Invalid or inactive host" });
    }
    
    // Verify the authenticated user is the host (host role) or admin
    if (!['host', 'admin'].includes(req.user.role)) {
      return res.status(403).json({ message: "Only hosts or admins can schedule visits" });
    }
    
    // If host role, verify they're scheduling for their own identity
    if (req.user.role === 'host') {
      // Find host record by email (host identity verification)
      const userHost = await Host.findOne({ 
        email: req.user.email,
        isActive: true 
      });
      
      if (!userHost) {
        return res.status(403).json({ message: "Host identity not found in trusted directory" });
      }
      
      // Host can only schedule for their own identity
      if (userHost._id.toString() !== hostId.toString()) {
        return res.status(403).json({ message: "Hosts can only schedule visits for their own identity" });
      }
    }
    
    // Create scheduled arrival datetime
    const [hours, minutes] = scheduledTime.split(':').map(Number);
    const scheduledArrival = new Date(scheduledDate);
    scheduledArrival.setHours(hours, minutes, 0, 0);
    
    // Validate scheduled arrival is in the future
    if (scheduledArrival <= new Date()) {
      return res.status(400).json({ message: "Scheduled arrival must be in the future" });
    }
    
    // Create visitor as scheduled (status = 'scheduled', not 'pending')
    const visitor = await Visitor.create({
      name,
      phone,
      email,
      purpose,
      hostName: host.fullName,    // Load from trusted record
      hostEmail: host.email,       // Load from trusted record
      hostId: host._id,
      status: "scheduled",
      visitType: "scheduled",
      scheduledArrival,
      createdBy: req.user.id,
      authorizedById: req.user.id
    });
    
    // Log audit
    await logAudit('visitor_created', req.user.id, { 
      visitorId: visitor._id, 
      name, 
      visitType: 'scheduled',
      scheduledArrival 
    });
    
    return res.status(201).json({
      message: "Scheduled visit created successfully",
      visitor: {
        id: visitor._id,
        name: visitor.name,
        referenceCode: visitor.referenceCode,
        scheduledArrival: visitor.scheduledArrival,
        status: visitor.status
      }
    });
  } catch (err) {
    console.error("Create scheduled visit error:", err.message);
    return res.status(500).json({ message: "Server error creating scheduled visit" });
  }
};

// Get upcoming scheduled visits for the authenticated host
exports.getMyScheduledVisits = async (req, res) => {
  try {
    // Admins can see all scheduled visits, hosts can only see their own
    if (req.user.role !== 'host' && req.user.role !== 'admin') {
      return res.status(403).json({ message: "Access denied" });
    }
    
    let hostIdFilter = {};
    
    if (req.user.role === 'host') {
      // Find host record by email (host identity verification)
      const host = await Host.findOne({ 
        email: req.user.email,
        isActive: true 
      });
      
      if (!host) {
        return res.status(400).json({ message: "Host identity not found" });
      }
      
      hostIdFilter = { hostId: host._id };
    }
    
    // Get scheduled visits
    const visits = await Visitor.find({
      ...hostIdFilter,
      visitType: "scheduled",
      scheduledArrival: { $gte: new Date() },
      status: { $in: ['scheduled', 'approved'] }
    })
      .sort({ scheduledArrival: 1 })
      .select('-passCode -qrCode');
    
    return res.status(200).json({ visits });
  } catch (err) {
    console.error("Get scheduled visits error:", err.message);
    return res.status(500).json({ message: "Server error fetching scheduled visits" });
  }
};

// Cancel a scheduled visit (host can cancel their own future visits)
exports.cancelScheduledVisit = async (req, res) => {
  try {
    const { visitorId } = req.body;
    
    if (!visitorId) {
      return res.status(400).json({ message: "Visitor ID required" });
    }
    
    // Only hosts can cancel
    if (req.user.role !== 'host') {
      return res.status(403).json({ message: "Access denied" });
    }
    
    // Find the visit
    const visit = await Visitor.findById(visitorId);
    if (!visit) {
      return res.status(404).json({ message: "Scheduled visit not found" });
    }
    
    // Verify it's a scheduled visit
    if (visit.visitType !== 'scheduled') {
      return res.status(400).json({ message: "This is not a scheduled visit" });
    }
    
    // Verify the host's identity matches the scheduled visit's host
    const host = await Host.findOne({ 
      email: req.user.email,
      isActive: true 
    });
    
    if (!host || host._id.toString() !== visit.hostId.toString()) {
      return res.status(403).json({ message: "Cannot cancel another host's scheduled visit" });
    }
    
    // Can only cancel future visits
    if (visit.scheduledArrival <= new Date()) {
      return res.status(400).json({ message: "Cannot cancel a visit that has already arrived" });
    }
    
    // Update status to 'cancelled' (add status to enum if needed)
    await visit.updateOne({ status: 'denied' });
    
    await logAudit('visitor_denied', req.user.id, { 
      visitorId, 
      reason: 'cancelled_by_host' 
    });
    
    return res.status(200).json({ message: "Scheduled visit cancelled successfully" });
  } catch (err) {
    console.error("Cancel scheduled visit error:", err.message);
    return res.status(500).json({ message: "Server error cancelling scheduled visit" });
  }
};

// Security: Get expected arrivals (scheduled visits with status 'scheduled' or 'approved')
exports.getExpectedArrivals = async (req, res) => {
  try {
    // Only security and admin roles
    if (!['security', 'admin'].includes(req.user.role)) {
      return res.status(403).json({ message: "Access denied" });
    }
    
    // Get scheduled visits that are expected to arrive
    // Include entryTime and exitTime for completed visits visibility
    // EXCLUDE visitors who have already checked in (entryTime exists)
    const visits = await Visitor.find({
      visitType: "scheduled",
      scheduledArrival: { $gte: new Date() },
      status: { $in: ['scheduled', 'approved'] },
      entryTime: { $exists: false }  // Only visitors who haven't checked in yet
    })
      .sort({ scheduledArrival: 1 })
      .select('name email phone hostName purpose scheduledArrival referenceCode status entryTime exitTime createdAt');
    
    return res.status(200).json({ visits });
  } catch (err) {
    console.error("Get expected arrivals error:", err.message);
    return res.status(500).json({ message: "Server error" });
  }
};

// Security: Confirm check-in for scheduled visitor (converts to checked in)
exports.confirmScheduledVisitCheckin = async (req, res) => {
  const { visitorId } = req.body;
  
  if (!visitorId) {
    return res.status(400).json({ message: "Visitor ID required" });
  }
  
  // Verify visitor exists and is a scheduled visit
  const visitor = await Visitor.findOne({ 
    _id: visitorId, 
    visitType: "scheduled"
  });
  
  if (!visitor) {
    return res.status(400).json({ message: "Scheduled visit not found" });
  }
  
  // Check if already checked in
  if (visitor.entryTime) {
    return res.status(400).json({ message: "Visitor already checked in" });
  }
  
  // Check if visit was cancelled/denied
  if (visitor.status === 'denied') {
    return res.status(400).json({ message: "Check-in failed" });
  }
  
  // Only allow check-in from 'approved' status 
  // (scheduled visits must be approved first by security or admin)
  if (visitor.status !== 'approved') {
    return res.status(400).json({ message: "Check-in failed" });
  }
  
  // Atomic operation: update entry time
  const updatedVisitor = await Visitor.findOneAndUpdate(
    { 
      _id: visitorId, 
      visitType: "scheduled",
      status: "approved",
      entryTime: { $exists: false }  // entryTime must not exist
    },
    { 
      $set: { 
        entryTime: new Date()
      }
    },
    { returnDocument: 'after' }
  ).select('-passCode -qrCode');
  
  if (!updatedVisitor) {
    return res.status(400).json({ message: "Check-in failed" });
  }
  
  // Log audit
  await logAudit('visitor_checked_in', req.user.id, { 
    visitorId, 
    referenceCode: updatedVisitor.referenceCode,
    method: 'scheduled_visit'
  });
  
  return res.status(200).json({
    message: "Check-in successful",
    visitor: {
      id: updatedVisitor._id,
      name: updatedVisitor.name,
      hostName: updatedVisitor.hostName,
      purpose: updatedVisitor.purpose,
      status: updatedVisitor.status,
      entryTime: updatedVisitor.entryTime,
      referenceCode: updatedVisitor.referenceCode
    }
  });
};

// Security/Admin: Approve a scheduled visit (sets status to approved, allows check-in)
exports.approveScheduledVisit = async (req, res) => {
  const { visitorId } = req.body;
  
  if (!visitorId) {
    return res.status(400).json({ message: "Visitor ID required" });
  }
  
  // Verify visitor exists and is a scheduled visit
  const visitor = await Visitor.findOne({ 
    _id: visitorId, 
    visitType: "scheduled"
  });
  
  if (!visitor) {
    return res.status(400).json({ message: "Scheduled visit not found" });
  }
  
  // Check if already approved
  if (visitor.status === 'approved') {
    return res.status(400).json({ message: "Visitor already approved" });
  }
  
  // Check if already checked in
  if (visitor.entryTime) {
    return res.status(400).json({ message: "Visitor already checked in" });
  }
  
  // Only allow approval from 'scheduled' status
  if (visitor.status === 'denied') {
    return res.status(400).json({ message: "Cannot approve a cancelled/denied visit" });
  }
  
  if (visitor.status !== 'scheduled') {
    return res.status(400).json({ message: "Invalid visit status for approval" });
  }
  
  // Atomic operation: update status to 'approved'
  const updatedVisitor = await Visitor.findOneAndUpdate(
    { 
      _id: visitorId, 
      visitType: "scheduled",
      status: "scheduled"
    },
    { 
      $set: { 
        status: "approved"
      }
    },
    { returnDocument: 'after' }
  ).select('-passCode -qrCode');
  
  if (!updatedVisitor) {
    return res.status(400).json({ message: "Approval failed" });
  }
  
  // Log audit
  await logAudit('visitor_approved', req.user.id, { 
    visitorId, 
    referenceCode: updatedVisitor.referenceCode
  });
  
  return res.status(200).json({
    message: "Visit approved successfully",
    visitor: {
      id: updatedVisitor._id,
      name: updatedVisitor.name,
      hostName: updatedVisitor.hostName,
      purpose: updatedVisitor.purpose,
      status: updatedVisitor.status,
      scheduledArrival: updatedVisitor.scheduledArrival,
      referenceCode: updatedVisitor.referenceCode
    }
  });
};