const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { OAuth2Client } = require('google-auth-library');
const User = require('../models/User');
const auth = require('../middleware/authMiddleware');
const rateLimit = require('../middleware/rateLimit');

const router = express.Router();
const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 20 });

const adminEmails = () =>
  (process.env.ADMIN_EMAILS || '').split(',').map(e => e.trim().toLowerCase()).filter(Boolean);

// Listed in ADMIN_EMAILS, or the very first account ever created, becomes admin.
async function roleFor(email) {
  if (adminEmails().includes(email)) return 'admin';
  return (await User.countDocuments()) === 0 ? 'admin' : 'user';
}

const signToken = user =>
  jwt.sign({ userId: user._id, email: user.email }, process.env.JWT_SECRET, { expiresIn: '1h' });

const publicUser = user => ({ id: user._id, name: user.name, email: user.email, role: user.role });

// Public: lets login.html know whether Google sign-in is configured
router.get('/config', (req, res) => {
  res.json({ googleClientId: process.env.GOOGLE_CLIENT_ID || null });
});

// Who am I? (also lets the dashboard check its token is still valid)
router.get('/me', auth, (req, res) => res.json(req.user));

// 1. REGISTER
router.post('/register', limiter, async (req, res) => {
  try {
    const { name, email, password } = req.body || {};
    // typeof checks also block NoSQL-injection payloads like {"email": {"$ne": null}}
    if (typeof name !== 'string' || typeof email !== 'string' || typeof password !== 'string') {
      return res.status(400).json({ message: 'Name, email and password are required.' });
    }
    const cleanEmail = email.trim().toLowerCase();
    if (!name.trim()) return res.status(400).json({ message: 'Name is required.' });
    if (!EMAIL_RE.test(cleanEmail)) return res.status(400).json({ message: 'Please enter a valid email address.' });
    if (password.length < 8) return res.status(400).json({ message: 'Password must be at least 8 characters.' });

    if (await User.findOne({ email: cleanEmail })) {
      return res.status(409).json({ message: 'User already exists' });
    }

    const user = await User.create({
      name: name.trim(),
      email: cleanEmail,
      password: await bcrypt.hash(password, 10),
      role: await roleFor(cleanEmail)
    });

    res.status(201).json({ token: signToken(user), user: publicUser(user) });
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ message: 'User already exists' });
    console.error('Register error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// 2. LOGIN
router.post('/login', limiter, async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (typeof email !== 'string' || typeof password !== 'string') {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    const user = await User.findOne({ email: email.trim().toLowerCase() });
    const ok = user && user.password && (await bcrypt.compare(password, user.password));
    if (!ok) return res.status(401).json({ message: 'Invalid credentials' });

    res.json({ token: signToken(user), user: publicUser(user) });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// 3. GOOGLE SIGN-IN
router.post('/google', limiter, async (req, res) => {
  try {
    if (!process.env.GOOGLE_CLIENT_ID) {
      return res.status(503).json({ message: 'Google sign-in is not configured on this server.' });
    }
    const { idToken } = req.body || {};
    if (typeof idToken !== 'string') return res.status(400).json({ message: 'Missing Google token.' });

    const ticket = await googleClient.verifyIdToken({ idToken, audience: process.env.GOOGLE_CLIENT_ID });
    const { name, email, sub: googleId, email_verified } = ticket.getPayload();

    // Never link/create an account from an unverified email address
    if (!email || !email_verified) {
      return res.status(401).json({ message: 'Your Google email address is not verified.' });
    }
    const cleanEmail = email.toLowerCase();

    let user = await User.findOne({ email: cleanEmail });
    if (!user) {
      user = await User.create({
        name: name || cleanEmail,
        email: cleanEmail,
        googleId,
        role: await roleFor(cleanEmail)
      });
    } else if (!user.googleId) {
      user.googleId = googleId;
      await user.save();
    }

    res.json({ token: signToken(user), user: publicUser(user) });
  } catch (err) {
    console.error('Google auth error:', err.message);
    res.status(401).json({ message: 'Google authentication failed' });
  }
});

module.exports = router;
