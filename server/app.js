const express = require('express');
const path = require('path');
const session = require('express-session');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const pool = require('./db');
const { router: authRouter } = require('./auth');
require('dotenv').config();

const app = express();

// Security
app.use(helmet({ contentSecurityPolicy: false, hsts: false }));
const apiLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 500 });
app.use('/api', apiLimiter);

// Parsers & Static files
app.use(express.json());
app.use(express.static(path.join(__dirname, '..')));

// Sessions
app.use(session({
  secret: process.env.SESSION_SECRET || 'fallback_secret_for_dev',
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', secure: false, maxAge: 1000 * 60 * 60 * 24 * 7 }
}));

// Routes
const recipeRoutes = require('./routes/recipes');
const favouriteRoutes = require('./routes/favourites');
const reviewRoutes = require('./routes/reviews');

app.use('/api/auth', authRouter);
app.use('/api/recipes', recipeRoutes);
app.use('/api/favourites', favouriteRoutes);
app.use('/api', reviewRoutes); 

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Server is running' });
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