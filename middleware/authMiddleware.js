const jwt = require('jsonwebtoken');
const User = require('../models/User');

// Verifies the Bearer token AND loads the user, so role changes and deleted
// accounts take effect immediately instead of waiting for the token to expire.
async function auth(req, res, next) {
  const header = req.header('Authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ message: 'Access denied. No token provided.' });

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ message: 'Invalid or expired token.' });
  }

  try {
    const user = await User.findById(decoded.userId).select('name email role');
    if (!user) return res.status(401).json({ message: 'Account no longer exists.' });
    req.user = { id: user._id.toString(), name: user.name, email: user.email, role: user.role };
    next();
  } catch (err) {
    console.error('Auth lookup failed:', err);
    res.status(500).json({ message: 'Server error' });
  }
}

auth.requireAdmin = (req, res, next) => {
  if (req.user?.role === 'admin') return next();
  res.status(403).json({ message: 'Your account is not authorised to manage student records.' });
};

module.exports = auth;
