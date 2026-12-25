
import { Router } from 'express';
import pool from '../config/db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

router.get(
  '/',
  requireAuth,
  requireRole('farmer', 'agronomist', 'business'),
  async (req, res, next) => {
    try {
      const q = `%${String(req.query.q || '').trim()}%`;

      const [rows] = await pool.execute(
        'SELECT id,name,crop,symptoms,treatment,image_url FROM diseases WHERE name LIKE ? OR crop LIKE ? ORDER BY name',
        [q, q]
      );

      res.json(rows);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
