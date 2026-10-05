require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');

// Fail fast with a clear message instead of silently using a guessable secret
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  console.error('❌ JWT_SECRET is missing or too short (need 32+ characters).');
  console.error('   Generate one with:');
  console.error('   node -e "console.log(require(\'crypto\').randomBytes(48).toString(\'hex\'))"');
  console.error('   then add  JWT_SECRET=<that value>  to your .env file.');
  process.exit(1);
}

const User = require('./models/User');
const studentRoutes = require('./routes/studentRoutes');
const authRoutes = require('./routes/authRoutes');

const app = express();
const PORT = process.env.PORT || 5000;
const PUBLIC_DIR = path.join(__dirname, 'public');

app.disable('x-powered-by');
app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'same-origin'
  });
  next();
});

// The frontend is served by this same server, so cross-origin access is off
// unless you explicitly set CORS_ORIGIN in .env.
app.use(cors({ origin: process.env.CORS_ORIGIN || false }));
app.use(express.json({ limit: '100kb' }));

// `index: false` stops Express auto-serving index.html at "/" so users land on login first
app.use(express.static(PUBLIC_DIR, { index: false }));
app.get('/', (req, res) => res.sendFile(path.join(PUBLIC_DIR, 'login.html')));

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/students', studentRoutes);

// Unknown API paths get JSON, not an HTML page
app.use('/api', (req, res) => res.status(404).json({ message: 'API route not found' }));

// Anything else -> login page
app.use((req, res) => res.sendFile(path.join(PUBLIC_DIR, 'login.html')));

// Central error handler (e.g. malformed JSON bodies)
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ message: 'Invalid JSON body.' });
  console.error(err);
  res.status(500).json({ message: 'Server error' });
});

// Accounts created before roles existed have no admin - promote the oldest one
async function ensureAdminExists() {
  if (await User.exists({ role: 'admin' })) return;
  const oldest = await User.findOne().sort({ createdAt: 1 });
  if (oldest) {
    await User.updateOne({ _id: oldest._id }, { role: 'admin' });
    console.log(`👑 No admin found - promoted ${oldest.email} to admin.`);
  }
}

mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/studentDB_v2', {
  serverSelectionTimeoutMS: 8000
})
  .then(async () => {
    console.log('✅ Connected to MongoDB Database');
    await ensureAdminExists();
    app.listen(PORT, () => console.log(`🚀 EduPulse running on http://localhost:${PORT}`));
  })
  .catch(err => {
    console.error('❌ Database connection error:', err.message);
    console.error('   Check MONGO_URI in .env, that MongoDB is running, and (for Atlas) your IP allow-list.');
    process.exit(1);
  });
