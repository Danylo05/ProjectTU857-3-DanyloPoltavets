const express = require('express');
const path = require('path');
require('dotenv').config();

const app = express();

// Parse JSON request bodies
app.use(express.json());

// Serve everything in the root folder as static files (index.html, style.css, etc.)
app.use(express.static(path.join(__dirname, '..')));

// Test API route - just to prove the server responds
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Server is running' });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});