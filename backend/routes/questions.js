
import { Router } from 'express';
import pool from '../config/db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { optionalImage, uploadImage, deleteImage } from '../utils/images.js';

const router = Router();

// Logged-in users can view questions
router.get('/', requireAuth, async (_req, res, next) => {
  try {
    const [rows] = await pool.query(`
      SELECT q.id, q.user_id, q.question, q.image_url, q.answer, q.status,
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
  optionalImage,
  async (req, res, next) => {
    let uploaded;
    try {
      const { question } = req.body;

      if (!question?.trim() || question.trim().length < 10) {
        return res.status(400).json({
          message: 'Question must contain at least 10 characters.'
        });
      }

      if (req.file) uploaded = await uploadImage(req.file.buffer, 'questions');

      const [r] = await pool.execute(
        'INSERT INTO questions (user_id, question, image_url, image_public_id) VALUES (?, ?, ?, ?)',
        [req.user.id, question.trim(), uploaded?.secure_url || null, uploaded?.public_id || null]
      );

      res.status(201).json({
        id: r.insertId,
        user_id: req.user.id,
        question: question.trim(),
        image_url: uploaded?.secure_url || null,
        answer: '',
        status: 'pending',
        agronomist: ''
      });

    } catch (error) {
      await deleteImage(uploaded?.public_id);
      next(error);
    }
  }
);

// Only the person who asked can edit their question, and only before it is answered
router.put('/:id', requireAuth, async (req, res, next) => {
  try {
    const { question } = req.body;
    if (!question?.trim() || question.trim().length < 10) {
      return res.status(400).json({ message: 'Question must contain at least 10 characters.' });
    }
    const [rows] = await pool.execute('SELECT user_id, status FROM questions WHERE id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ message: 'Question not found.' });
    if (rows[0].user_id !== req.user.id) {
      return res.status(403).json({ message: 'You can edit only your own questions.' });
    }
    if (rows[0].status === 'answered') {
      return res.status(409).json({ message: 'An answered question cannot be edited.' });
    }
    await pool.execute('UPDATE questions SET question = ? WHERE id = ?', [question.trim(), req.params.id]);
    res.json({ id: Number(req.params.id), question: question.trim() });
  } catch (error) { next(error); }
});

// Only the person who asked can delete their question
router.delete('/:id', requireAuth, async (req, res, next) => {
  try {
    const [rows] = await pool.execute('SELECT user_id, image_public_id FROM questions WHERE id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ message: 'Question not found.' });
    if (rows[0].user_id !== req.user.id) {
      return res.status(403).json({ message: 'You can delete only your own questions.' });
    }
    await pool.execute('DELETE FROM questions WHERE id = ?', [req.params.id]);
    await deleteImage(rows[0].image_public_id);
    res.json({ message: 'Question deleted.' });
  } catch (error) { next(error); }
});

// Agronomists (and admin) answer a question
router.put(
  '/:id/answer',
  requireAuth,
  requireRole('agronomist'),
  async (req, res, next) => {
    try {
      const { answer } = req.body;

      if (!answer?.trim() || answer.trim().length < 5) {
        return res.status(400).json({
          message: 'Answer must contain at least 5 characters.'
        });
      }

      const [result] = await pool.execute(
        `UPDATE questions
         SET answer = ?, status = 'answered', answered_by = ?
         WHERE id = ?`,
        [answer.trim(), req.user.id, req.params.id]
      );

      if (!result.affectedRows) {
        return res.status(404).json({ message: 'Question not found.' });
      }

      res.json({
        id: Number(req.params.id),
        answer: answer.trim(),
        status: 'answered',
        agronomist: req.user.name
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
