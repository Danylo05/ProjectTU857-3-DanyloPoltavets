const express = require('express');
const router = express.Router();
const pool = require('../db');
const { requireLogin } = require('../auth');

// GET all recipes (with search, filter, sort)
router.get('/', async (req, res) => {
  try {
    const { q, cuisine, maxTime, sort } = req.query;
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
    
    let orderBy = 'ORDER BY id DESC';
    if (sort === 'time_asc')  orderBy = 'ORDER BY prep_time ASC';
    if (sort === 'time_desc') orderBy = 'ORDER BY prep_time DESC';
    if (sort === 'alpha')     orderBy = 'ORDER BY title ASC';

    const sql = `SELECT * FROM recipes ${where} ${orderBy}`;
    const result = await pool.query(sql, params);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

// GET unique cuisines
router.get('/cuisines', async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT DISTINCT cuisine FROM recipes WHERE cuisine IS NOT NULL AND cuisine != '' ORDER BY cuisine"
    );
    res.json(result.rows.map(row => row.cuisine));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch cuisines' });
  }
});

// GET one recipe with ingredients and reviews
router.get('/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid recipe id' });

    const recipeResult = await pool.query('SELECT * FROM recipes WHERE id = $1', [id]);
    if (recipeResult.rows.length === 0) return res.status(404).json({ error: 'Recipe not found' });

    const ingredientsResult = await pool.query('SELECT name, quantity FROM ingredients WHERE recipe_id = $1 ORDER BY id', [id]);
    const reviewsResult = await pool.query('SELECT id, user_id, author_name, rating, comment, created_at FROM reviews WHERE recipe_id = $1 ORDER BY created_at DESC', [id]);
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

// POST new recipe (protected)
router.post('/', requireLogin, async (req, res) => {
  try {
const { title, cuisine, prep_time, description, image_url, instructions, ingredients } = req.body;
    if (!title) return res.status(400).json({ error: 'Title is required' });

    const result = await pool.query(
      `INSERT INTO recipes (title, cuisine, prep_time, description, image_url, instructions, user_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [title, cuisine || null, prep_time || null, description || null, image_url || null, instructions || null, req.session.user.id]
    );
    const newRecipe = result.rows[0];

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

// PUT update recipe (protected)
router.put('/:id', requireLogin, async (req, res) => {
  try {
    const recipeId = Number(req.params.id);
    const { title, cuisine, prep_time, description, image_url, instructions, ingredients } = req.body;
    if (!title) return res.status(400).json({ error: 'Title is required' });

    const result = await pool.query(
      `UPDATE recipes 
       SET title = $1, cuisine = $2, prep_time = $3, description = $4, image_url = $5, instructions = $6
       WHERE id = $7 AND user_id = $8 RETURNING *`,
      [title, cuisine || null, prep_time || null, description || null, image_url || null, instructions || null, recipeId, req.session.user.id]
    );

    if (result.rows.length === 0) return res.status(403).json({ error: 'Recipe not found or you do not have permission' });

    await pool.query('DELETE FROM ingredients WHERE recipe_id = $1', [recipeId]);
    if (ingredients && ingredients.length > 0) {
      for (const ing of ingredients) {
        if (ing.name) {
          await pool.query('INSERT INTO ingredients (recipe_id, name, quantity) VALUES ($1, $2, $3)', [recipeId, ing.name, ing.quantity || null]);
        }
      }
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update recipe' });
  }
});

// DELETE recipe (protected)
router.delete('/:id', requireLogin, async (req, res) => {
  try {
    const recipeId = Number(req.params.id);
    const result = await pool.query('DELETE FROM recipes WHERE id = $1 AND user_id = $2 RETURNING id', [recipeId, req.session.user.id]);

    if (result.rows.length === 0) return res.status(403).json({ error: 'Recipe not found or you do not have permission' });

    res.json({ ok: true, message: 'Recipe deleted' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete recipe' });
  }
});

module.exports = router;