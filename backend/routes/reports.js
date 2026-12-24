import { Router } from 'express';
import pool from '../config/db.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

// What each kind of item is stored in, and where its owner is
const targets = {
  post: { table: 'posts', owner: 'user_id' },
  comment: { table: 'comments', owner: 'user_id' },
  product: { table: 'products', owner: 'user_id' },
  question: { table: 'questions', owner: 'user_id' }
};

// Report a post, comment, product or question written by someone else
router.post('/', requireAuth, async (req, res, next) => {
  try {
    const { type, id, reason } = req.body;
    const target = targets[type];

    if (!target || !Number.isInteger(Number(id))) {
      return res.status(400).json({ message: 'Choose what you want to report.' });
    }
    if (!reason?.trim() || reason.trim().length < 3) {
      return res.status(400).json({ message: 'Write a short reason (at least 3 characters).' });
    }

    const [rows] = await pool.execute(
      `SELECT ${target.owner} AS owner FROM ${target.table} WHERE id = ?`,
      [id]
    );
    if (!rows.length) return res.status(404).json({ message: 'That item no longer exists.' });
    if (rows[0].owner === req.user.id) {
      return res.status(400).json({ message: 'You cannot report your own item.' });
    }

    // One report per person per item; reporting again updates the reason
    await pool.execute(
      `INSERT INTO reports (reporter_id, target_type, target_id, reason)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE reason = VALUES(reason)`,
      [req.user.id, type, Number(id), reason.trim().slice(0, 300)]
    );
    res.status(201).json({ message: 'Report sent.' });
  } catch (error) { next(error); }
});

export default router;
