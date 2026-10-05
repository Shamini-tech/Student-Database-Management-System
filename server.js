const express = require('express');
const mongoose = require('mongoose');
const dotenv = require('dotenv');
const path = require('path');
const jwt = require('jsonwebtoken');
const { OAuth2Client } = require('google-auth-library');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'fallback_secret_key';
const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

// Middleware to parse JSON and URL-encoded bodies
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static files from the public folder
app.use(express.static(path.join(__dirname, 'public')));

// Security / Header Policy Adjustments
app.use((req, res, next) => {
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// MongoDB Connection & User Schema Setup
mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/studentDB_v2')
  .then(() => {
    console.log('Connected to MongoDB database successfully.');
    ensureAdminExists();
  })
  .catch(err => console.error('MongoDB connection error:', err));

const userSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String },
  role: { type: String, enum: ['admin', 'teacher', 'student'], default: 'student' },
  name: { type: String }
});

const User = mongoose.model('User', userSchema);

async function ensureAdminExists() {  
  const listed = (process.env.ADMIN_EMAILS || '').split(',').map(e => e.trim().toLowerCase()).filter(Boolean);  
  if (listed.length) {    
    const res = await User.updateMany({ email: { $in: listed }, role: {$ne: 'admin' } }, { role: 'admin' });    
    if (res.modifiedCount) console.log(`👑 Promoted ${res.modifiedCount} account(s) listed in ADMIN_EMAILS.`);  
  }  
  if (await User.exists({ role: 'admin' })) return;
}

// Provide Google Client ID to frontend config
app.get('/api/auth/config', (req, res) => {
  res.json({ googleClientId: process.env.GOOGLE_CLIENT_ID || '' });
});

// Google OAuth Authentication Route
app.post('/api/auth/google', async (req, res) => {
  const { idToken } = req.body;
  if (!idToken) {
    return res.status(400).json({ success: false, message: 'Missing Google credential token.' });
  }

  try {
    const ticket = await googleClient.verifyIdToken({
      idToken: idToken,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    
    const payload = ticket.getPayload();
    const email = payload.email.toLowerCase();
    const name = payload.name || 'Google User';

    let user = await User.findOne({ email });
    
    const listedAdmins = (process.env.ADMIN_EMAILS || '').split(',').map(e => e.trim().toLowerCase()).filter(Boolean);
    const shouldBeAdmin = listedAdmins.includes(email);

    if (!user) {
      user = new User({
        email,
        name,
        role: shouldBeAdmin ? 'admin' : 'student'
      });
      await user.save();
    } else if (shouldBeAdmin && user.role !== 'admin') {
      user.role = 'admin';
      await user.save();
    }

    const token = jwt.sign(
      { userId: user._id, email: user.email, role: user.role },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({
      success: true,
      token,
      user: { email: user.email, name: user.name, role: user.role }
    });
  } catch (error) {
    console.error('Google Auth Error:', error);
    res.status(401).json({ success: false, message: 'Google token verification failed.' });
  }
});

// Mount Modular API Routes
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/students', require('./routes/studentRoutes'));

// Fallback route to frontend login page in public folder
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'login.html'));
});

// Start Server
app.listen(PORT, () => {
  console.log(`🚀 EduPulse server is running live at http://localhost:${PORT}`);
});