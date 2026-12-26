const express = require('express');
const mongoose = require('mongoose');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Without a secret, login tokens could be forged, so refuse to start
if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET is missing. Set it in .env (local) or in the host settings (Render).');
  process.exit(1);
}

const User = require('./models/User');
const setupDemo = require('./utils/demo');

app.set('trust proxy', 1); // behind Render's proxy: rate limit each visitor, not the proxy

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

// MongoDB Connection
mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/studentDB_v2')
  .then(() => {
    console.log('Connected to MongoDB database successfully.');
    return ensureAdminExists().then(setupDemo);
  })
  .catch(err => console.error('MongoDB connection error:', err));

async function ensureAdminExists() {  
  const listed = (process.env.ADMIN_EMAILS || '').split(',').map(e => e.trim().toLowerCase()).filter(Boolean);  
  if (listed.length) {    
    const res = await User.updateMany({ email: { $in: listed }, role: {$ne: 'admin' } }, { role: 'admin' });    
    if (res.modifiedCount) console.log(`👑 Promoted ${res.modifiedCount} account(s) listed in ADMIN_EMAILS.`);  
  }
}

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