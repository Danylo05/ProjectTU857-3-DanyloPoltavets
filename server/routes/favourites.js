const express = require('express');
const router = express.Router();
const pool = require('../db');
const { requireLogin } = require('../auth');

// GET all favourites for user
router.get('/', requireLogin, async (req, res) => {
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

// POST save favourite
router.post('/:recipeId', requireLogin, async (req, res) => {
  try {
    const recipeId = Number(req.params.recipeId);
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

// DELETE remove favourite
router.delete('/:recipeId', requireLogin, async (req, res) => {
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

module.exports = router;