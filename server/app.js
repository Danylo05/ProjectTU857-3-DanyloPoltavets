const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const express = require('express');
const path = require('path');
const session = require('express-session'); // For session management
const pool = require('./db');
const { router: authRouter, requireLogin } = require('./auth'); // Import auth routes and middleware
require('dotenv').config();

const app = express();

// Security: Set HTTP headers
app.use(helmet({
  contentSecurityPolicy: false, // Turned off so your images and Bootstrap load properly
  hsts: false, // Turned off for local development (not HTTPS)
}));

// Security: Rate limiting (Max 100 requests per 15 minutes per IP)
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, 
  max: 100, 
  message: { error: 'Too many requests, please try again later.' }
});
app.use('/api', limiter);

// General API limiter (Generous: 500 requests per 15 mins)
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, 
  max: 500, 
  message: { error: 'Too many requests, please try again later.' }
});
app.use('/api', apiLimiter);

// Strict Auth limiter (Max 10 login attempts per 15 mins to stop hackers)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { error: 'Too many login attempts. Please try again in 15 minutes.' }
});
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);

// Parse JSON request bodies
app.use(express.json());

// Serve everything in the root folder as static files (index.html, style.css, etc.)
app.use(express.static(path.join(__dirname, '..')));

// Session middleware
app.use(session({
  secret: process.env.SESSION_SECRET || 'fallback_secret_for_dev',
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: false,
    maxAge: 1000 * 60 * 60 * 24 * 7 // 1 week
  }
}));

// Mount auth routes
app.use('/api/auth', authRouter);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Server is running' });
});

// Get recipes from Postgres, with optional search on title + cuisine
app.get('/api/recipes', async (req, res) => {
  try {
    const { q, cuisine, maxTime, sort } = req.query; // Added sort

    const conditions = [];
    const params = [];

    if (q) {
      params.push(`%${q}%`);
      conditions.push(`(title ILIKE $${params.length} OR cuisine ILIKE $${params.length})`);
    }

    if (cuisine) {
      params.push(cuisine);
      conditions.push(`cuisine = $${params.length}`);
    }

    if (maxTime) {
      params.push(Number(maxTime));
      conditions.push(`prep_time <= $${params.length}`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    
    // --- NEW SORTING LOGIC ---
    let orderBy = 'ORDER BY id DESC'; // Default: newest first
    if (sort === 'time_asc')  orderBy = 'ORDER BY prep_time ASC';
    if (sort === 'time_desc') orderBy = 'ORDER BY prep_time DESC';
    if (sort === 'alpha')     orderBy = 'ORDER BY title ASC';
    if (sort === 'newest')    orderBy = 'ORDER BY id DESC';

    const sql = `SELECT * FROM recipes ${where} ${orderBy}`;

    const result = await pool.query(sql, params);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});


// Get one recipe with its ingredients and reviews
app.get('/api/recipes/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ error: 'Invalid recipe id' });
    }

    const recipeResult = await pool.query(
      'SELECT * FROM recipes WHERE id = $1',
      [id]
    );

    if (recipeResult.rows.length === 0) {
      return res.status(404).json({ error: 'Recipe not found' });
    }

    const ingredientsResult = await pool.query(
      'SELECT name, quantity FROM ingredients WHERE recipe_id = $1 ORDER BY id',
      [id]
    );

    const reviewsResult = await pool.query(
      'SELECT id, author_name, rating, comment, created_at FROM reviews WHERE recipe_id = $1 ORDER BY created_at DESC',
      [id]
    );

    res.json({
      ...recipeResult.rows[0],
      ingredients: ingredientsResult.rows,
      reviews: reviewsResult.rows
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

// GET /api/cuisines — get a unique list of all cuisines in the DB
app.get('/api/cuisines', async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT DISTINCT cuisine FROM recipes WHERE cuisine IS NOT NULL AND cuisine != '' ORDER BY cuisine"
    );
    // Return a simple array of strings, e.g., ["American", "Dessert", "French"]
    res.json(result.rows.map(row => row.cuisine));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch cuisines' });
  }
});


const PORT = process.env.PORT || 3000;

// GET /api/favourites — get all favourites for the logged-in user
app.get('/api/favourites', requireLogin, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT r.* FROM recipes r
      JOIN favourites f ON r.id = f.recipe_id
      WHERE f.user_id = $1
      ORDER BY f.created_at DESC
    `, [req.session.user.id]);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch favourites' });
  }
});

// POST /api/favourites/:recipeId — save a recipe
app.post('/api/favourites/:recipeId', requireLogin, async (req, res) => {
  try {
    const recipeId = Number(req.params.recipeId);
    
    // Check if recipe exists
    const recipe = await pool.query('SELECT id FROM recipes WHERE id = $1', [recipeId]);
    if (recipe.rows.length === 0) return res.status(404).json({ error: 'Recipe not found' });

    await pool.query(
      'INSERT INTO favourites (user_id, recipe_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [req.session.user.id, recipeId]
    );
    res.json({ ok: true, message: 'Added to favourites' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to save favourite' });
  }
});

// DELETE /api/favourites/:recipeId — remove a recipe
app.delete('/api/favourites/:recipeId', requireLogin, async (req, res) => {
  try {
    const recipeId = Number(req.params.recipeId);
    await pool.query(
      'DELETE FROM favourites WHERE user_id = $1 AND recipe_id = $2',
      [req.session.user.id, recipeId]
    );
    res.json({ ok: true, message: 'Removed from favourites' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to remove favourite' });
  }
});

// POST /api/recipes — create a new recipe (protected)
app.post('/api/recipes', requireLogin, async (req, res) => {
  try {
    const { title, cuisine, prep_time, description, image_url, ingredients } = req.body;
    if (!title) return res.status(400).json({ error: 'Title is required' });

    // 1. Insert the recipe
    const result = await pool.query(
      `INSERT INTO recipes (title, cuisine, prep_time, description, image_url, user_id)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [title, cuisine || null, prep_time || null, description || null, image_url || null, req.session.user.id]
    );
    const newRecipe = result.rows[0];

    // 2. Insert the ingredients if any were provided
    if (ingredients && ingredients.length > 0) {
      for (const ing of ingredients) {
        if (ing.name) {
          await pool.query(
            'INSERT INTO ingredients (recipe_id, name, quantity) VALUES ($1, $2, $3)',
            [newRecipe.id, ing.name, ing.quantity || null]
          );
        }
      }
    }

    res.status(201).json(newRecipe);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create recipe' });
  }
});

// PUT /api/recipes/:id — update a recipe (owner only)
app.put('/api/recipes/:id', requireLogin, async (req, res) => {
  try {
    const recipeId = Number(req.params.id);
    const { title, cuisine, prep_time, description, image_url, ingredients } = req.body;
    if (!title) return res.status(400).json({ error: 'Title is required' });

    // 1. Update the recipe
    const result = await pool.query(
      `UPDATE recipes 
       SET title = $1, cuisine = $2, prep_time = $3, description = $4, image_url = $5
       WHERE id = $6 AND user_id = $7 RETURNING *`,
      [title, cuisine || null, prep_time || null, description || null, image_url || null, recipeId, req.session.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(403).json({ error: 'Recipe not found or you do not have permission to edit it' });
    }

    // 2. Replace ingredients (easiest way to handle updates: delete all, re-insert)
    await pool.query('DELETE FROM ingredients WHERE recipe_id = $1', [recipeId]);
    
    if (ingredients && ingredients.length > 0) {
      for (const ing of ingredients) {
        if (ing.name) {
          await pool.query(
            'INSERT INTO ingredients (recipe_id, name, quantity) VALUES ($1, $2, $3)',
            [recipeId, ing.name, ing.quantity || null]
          );
        }
      }
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update recipe' });
  }
});

// DELETE /api/recipes/:id — delete a recipe (owner only)
app.delete('/api/recipes/:id', requireLogin, async (req, res) => {
  try {
    const recipeId = Number(req.params.id);

    const result = await pool.query(
      'DELETE FROM recipes WHERE id = $1 AND user_id = $2 RETURNING id',
      [recipeId, req.session.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(403).json({ error: 'Recipe not found or you do not have permission to delete it' });
    }

    res.json({ ok: true, message: 'Recipe deleted' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete recipe' });
  }
});

app.listen(PORT, async () => {
  console.log(`Server running on http://localhost:${PORT}`);
  try {
    const r = await pool.query('SELECT current_database(), current_user');
    console.log('DB connected to:', r.rows[0]);
  } catch (e) {
    console.error('DB connection test failed:', e.message);
  }
});