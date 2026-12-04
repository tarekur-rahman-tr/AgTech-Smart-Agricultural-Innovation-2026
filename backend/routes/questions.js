
import { Router } from 'express';
import pool from '../config/db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

// Logged-in users can view questions
router.get('/', requireAuth, async (_req, res, next) => {
  try {
    const [rows] = await pool.query(`
      SELECT q.id, q.question, q.answer, q.status,
      a.name AS agronomist
      FROM questions q
      LEFT JOIN users a ON a.id = q.answered_by
      ORDER BY q.created_at DESC
      LIMIT 100
    `);

    res.json(rows.map(q => ({
      ...q,
      agronomist: q.agronomist || ''
    })));

  } catch (error) {
    next(error);
  }
});

// Only farmers can submit questions
router.post(
  '/',
  requireAuth,
  requireRole('farmer'),
  async (req, res, next) => {
    try {
      const { question } = req.body;

      if (!question?.trim() || question.trim().length < 10) {
        return res.status(400).json({
          message: 'Question must contain at least 10 characters.'
        });
      }

      const [r] = await pool.execute(
        'INSERT INTO questions (user_id, question) VALUES (?, ?)',
        [req.user.id, question.trim()]
      );

      res.status(201).json({
        id: r.insertId,
        question: question.trim(),
        answer: '',
        status: 'pending',
        agronomist: ''
      });

    } catch (error) {
      next(error);
    }
  }
);

export default router;
