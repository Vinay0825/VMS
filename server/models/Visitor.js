const mongoose = require('mongoose');
const crypto = require('crypto');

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
    qrCode: { type: String },
    passCode: { type: String, unique: true, default: () => crypto.randomBytes(4).toString('hex').toUpperCase() },
    // Human-readable reference code for non-QR check-in flow
    referenceCode: { type: String, unique: true, default: () => crypto.randomBytes(4).toString('hex').toUpperCase() },
    entryTime: { type: Date },
    exitTime: { type: Date },
    // Recovery flags for QR/email delivery failures
    passCodeGenerationFailed: { type: Boolean, default: false },
    passCodeEmailedFailed: { type: Boolean, default: false },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    // For scheduled visits: who authorized the visit
    authorizedById: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });

// Indexes for performance
visitorSchema.index({ name: 1, status: 1 });
visitorSchema.index({ scheduledArrival: 1, status: 1 });
visitorSchema.index({ visitType: 1, status: 1 });
// Note: passCode and referenceCode already have unique: true in field definitions

module.exports = mongoose.model('Visitor', visitorSchema);