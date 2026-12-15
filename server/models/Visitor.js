const mongoose = require('mongoose');
const crypto = require('crypto');

// Generate unique reference code (human-readable)
const generateReferenceCode = () => {
  return crypto.randomBytes(4).toString('hex').toUpperCase();
};

// Generate legacy pass code (for backward compatibility with QR flow)
const generatePassCode = () => {
  return crypto.randomBytes(4).toString('hex').toUpperCase();
};

const visitorSchema = new mongoose.Schema({
    name: { type: String, required: true },
    phone: { type: String, required: true },
    email: { type: String, required: true },
    purpose: { type: String, required: true },
    // Historical snapshots - never modified after creation
    hostName: { type: String, required: true },
    hostEmail: { type: String, required: true },
    // Reference to trusted host (nullable for historical records)
    hostId: { type: mongoose.Schema.Types.ObjectId, ref: 'Host', default: null },
    status: { type: String, default: 'pending', enum: ['pending', 'approved', 'denied', 'scheduled'] },
    visitType: { type: String, default: 'walk_in', enum: ['walk_in', 'scheduled'] },
    scheduledArrival: { type: Date }, // For scheduled visits
    // Legacy passCode for backward compatibility (deprecated)
    passCode: { type: String, unique: true, default: generatePassCode },
    // Human-readable reference code for check-in (replaces QR passCode)
    referenceCode: { type: String, unique: true, default: generateReferenceCode },
    entryTime: { type: Date },
    exitTime: { type: Date },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    // For scheduled visits: who authorized the visit
    authorizedById: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });

// Indexes for performance
visitorSchema.index({ name: 1, status: 1 });
visitorSchema.index({ scheduledArrival: 1, status: 1 });
visitorSchema.index({ visitType: 1, status: 1 });
visitorSchema.index({ referenceCode: 1 });

// Note: passCode index retained for backward compatibility with existing records
// QR flow deprecated, referenceCode is now the primary check-in method
visitorSchema.index({ passCode: 1 });

module.exports = mongoose.model('Visitor', visitorSchema);