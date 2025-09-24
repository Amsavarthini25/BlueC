const express = require('express');
const multer = require('multer');
const FormData = require('form-data');
const axios = require('axios');
const jwt = require('jsonwebtoken');
const dotenv = require('dotenv');
const fs = require('fs').promises;

dotenv.config();
const app = express();
const upload = multer({ storage: multer.memoryStorage() });
const SECRET_KEY = process.env.JWT_SECRET || 'your-secret-key'; // Add to .env
const PINATA_JWT = process.env.PINATA_JWT; // Add to .env
const SESSION_FILE = 'sessions.json';

// Middleware
app.use(express.json());

// Initialize sessions file
async function initSessions() {
  try {
    await fs.access(SESSION_FILE);
  } catch {
    await fs.writeFile(SESSION_FILE, JSON.stringify({ otps: {}, sessions: {} }));
  }
}
initSessions();

// Generate OTP
function generateOTP() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

// Upload file to Pinata
app.post('/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }
    const form = new FormData();
    form.append('file', req.file.buffer, req.file.originalname);
    const response = await axios.post('https://api.pinata.cloud/pinning/pinFileToIPFS', form, {
      headers: { Authorization: `Bearer ${PINATA_JWT}`, ...form.getHeaders() }
    });
    res.json({ cid: response.data.IpfsHash });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Send OTP
app.post('/send-otp', async (req, res) => {
  const { email } = req.body;
  if (!email) {
    return res.status(400).json({ error: 'Email required' });
  }
  const otp = generateOTP();
  const sessions = JSON.parse(await fs.readFile(SESSION_FILE));
  sessions.otps[email] = { otp, expires: Date.now() + 5 * 60 * 1000 }; // 5-min expiry
  await fs.writeFile(SESSION_FILE, JSON.stringify(sessions));
  // Simulate sending OTP (replace with real email service in production)
  console.log(`OTP for ${email}: ${otp}`);
  res.json({ message: 'OTP sent' });
});

// Verify OTP and issue JWT
app.post('/verify-otp', async (req, res) => {
  const { email, otp } = req.body;
  if (!email || !otp) {
    return res.status(400).json({ error: 'Email and OTP required' });
  }
  const sessions = JSON.parse(await fs.readFile(SESSION_FILE));
  const stored = sessions.otps[email];
  if (!stored || stored.otp !== otp || stored.expires < Date.now()) {
    return res.status(400).json({ error: 'Invalid or expired OTP' });
  }
  const token = jwt.sign({ email }, SECRET_KEY, { expiresIn: '1h' });
  sessions.sessions[email] = token;
  delete sessions.otps[email];
  await fs.writeFile(SESSION_FILE, JSON.stringify(sessions));
  res.json({ token });
});

// Verify JWT middleware
function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) {
    return res.status(401).json({ error: 'Token required' });
  }
  jwt.verify(token, SECRET_KEY, (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid token' });
    }
    req.user = user;
    next();
  });
}

// Protected route example (e.g., for future contract interaction)
app.get('/user', authenticateToken, (req, res) => {
  res.json({ email: req.user.email });
});

// ... rest of your code remains the same

app.listen(process.env.PORT || 3000, () => console.log('Backend running on port', process.env.PORT || 3000));