const express = require('express');
const router = express.Router();
const pool = require('../db');
const { requireLogin } = require('../auth');

// POST a new review
router.post('/recipes/:recipeId/reviews', requireLogin, async (req, res) => {
  try {
    const recipeId = Number(req.params.recipeId);
    const { rating, comment } = req.body;
    const userId = req.session.user.id;
    const authorName = req.session.user.username;

    if (!rating || rating < 1 || rating > 5) {
      return res.status(400).json({ error: 'Rating must be between 1 and 5' });
    }

    // Check if user already reviewed this recipe to prevent spam
    const existing = await pool.query(
      'SELECT id FROM reviews WHERE recipe_id = $1 AND user_id = $2',
      [recipeId, userId]
    );
    if (existing.rows.length > 0) {
      return res.status(400).json({ error: 'You have already reviewed this recipe' });
    }

    const result = await pool.query(
      `INSERT INTO reviews (recipe_id, user_id, author_name, rating, comment) 
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [recipeId, userId, authorName, rating, comment]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to add review' });
  }
});

// PUT (edit) a review
router.put('/reviews/:id', requireLogin, async (req, res) => {
  try {
    const reviewId = Number(req.params.id);
    const { rating, comment } = req.body;
    const userId = req.session.user.id;

    const result = await pool.query(
      `UPDATE reviews 
       SET rating = $1, comment = $2 
       WHERE id = $3 AND user_id = $4 RETURNING *`,
      [rating, comment, reviewId, userId]
    );

    if (result.rows.length === 0) {
      return res.status(403).json({ error: 'Review not found or you do not have permission' });
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update review' });
  }
});

// DELETE a review
router.delete('/reviews/:id', requireLogin, async (req, res) => {
  try {
    const reviewId = Number(req.params.id);
    const userId = req.session.user.id;

    const result = await pool.query(
      'DELETE FROM reviews WHERE id = $1 AND user_id = $2 RETURNING id',
      [reviewId, userId]
    );

    if (result.rows.length === 0) {
      return res.status(403).json({ error: 'Review not found or you do not have permission' });
    }

    res.json({ ok: true, message: 'Review deleted' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete review' });
  }
});

module.exports = router;