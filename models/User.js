const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String },          // absent for Google-only accounts
  googleId: { type: String },
  // admin: full access, demo: view sample records only, everyone else: no access
  role: { type: String, enum: ['admin', 'teacher', 'student', 'user', 'demo'], default: 'student' },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.models.User || mongoose.model('User', userSchema);
