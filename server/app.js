const express = require('express');
const path = require('path');
const pool = require('./db');
require('dotenv').config();

const app = express();

// Parse JSON request bodies
app.use(express.json());

// Serve everything in the root folder as static files (index.html, style.css, etc.)
app.use(express.static(path.join(__dirname, '..')));

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Server is running' });
});

// Get recipes from Postgres, with optional search on title + cuisine
app.get('/api/recipes', async (req, res) => {
  try {
    const q = req.query.q ? `%${req.query.q}%` : null;

    let sql, params;
    if (q) {
      sql = `SELECT * FROM recipes
             WHERE title ILIKE $1 OR cuisine ILIKE $1
             ORDER BY id`;
      params = [q];
    } else {
      sql = 'SELECT * FROM recipes ORDER BY id';
      params = [];
    }

    const result = await pool.query(sql, params);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, async () => {
  console.log(`Server running on http://localhost:${PORT}`);
  try {
    const r = await pool.query('SELECT current_database(), current_user');
    console.log('DB connected to:', r.rows[0]);
  } catch (e) {
    console.error('DB connection test failed:', e.message);
  }
});