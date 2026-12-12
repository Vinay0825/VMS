const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema({
  action: { 
    type: String, 
    required: true,
    enum: [
      // Host actions
      'host_created', 
      'host_updated', 
      'host_deactivated',
      // Visitor actions
      'visitor_created',
      'visitor_approved',
      'visitor_denied',
      'visitor_checked_in',
      'visitor_checked_out',
      'pass_resend',
      // User actions
      'user_role_change',
      'user_deleted'
    ]
  },
  userId: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'User',
    required: true 
  },
  details: { 
    type: mongoose.Schema.Types.Mixed,
    required: true
  },
  timestamp: { 
    type: Date, 
    default: Date.now 
  },
  ip: { 
    type: String, 
    default: 'system' 
  }
}, { 
  timestamps: true 
});

// Indexes for performance
auditLogSchema.index({ action: 1 });
auditLogSchema.index({ userId: 1 });
auditLogSchema.index({ timestamp: -1 });
auditLogSchema.index({ createdAt: -1 });

// Ensure no secrets are stored in details
auditLogSchema.pre('save', function() {
  // Remove any potential secrets from details
  if (this.details && typeof this.details === 'object') {
    delete this.details.passCode;
    delete this.details.qrCode;
    delete this.details.token;
    delete this.details.password;
    delete this.details.secret;
    delete this.details.email;
    delete this.details.hostEmail;
  }
  // Mongoose 9.x returns a promise from pre hooks when returning nothing
});

module.exports = mongoose.model('AuditLog', auditLogSchema);