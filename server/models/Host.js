const mongoose = require('mongoose');

const hostSchema = new mongoose.Schema({
  fullName: { type: String, required: true, trim: true },
  email: { 
    type: String, 
    required: true, 
    unique: true, 
    lowercase: true,
    trim: true
  },
  department: { type: String, default: '', trim: true },
  phone: { type: String, default: '', trim: true },
  isActive: { type: Boolean, default: false },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }, // Link to host login account
}, { timestamps: true });

// Indexes for performance
hostSchema.index({ isActive: 1 });
hostSchema.index({ department: 1 });
hostSchema.index({ userId: 1 });

// Prevent modifications to immutable fields
hostSchema.pre('save', function() {
  if (this.isModified('email') && this.isModified('isActive') === false) {
    console.warn(`Warning: Email modification detected. Consider creating new host record.`);
  }
  // Mongoose 9.x returns a promise from pre hooks when returning nothing
});

module.exports = mongoose.model('Host', hostSchema);