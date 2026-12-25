import { Router } from 'express';
import pool from '../config/db.js';
import cloudinary from '../config/cloudinary.js';
import { requireAuth } from '../middleware/auth.js';
import { optionalImage, uploadImage, deleteImage, deleteImages } from '../utils/images.js';

const router = Router();

// Every route here is for admin only
router.use(requireAuth, (req, res, next) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Admin access only.' });
  }
  next();
});

// Summary numbers for the dashboard
router.get('/stats', async (_req, res, next) => {
  try {
    const [[u]] = await pool.query('SELECT COUNT(*) AS n FROM users');
    const [[p]] = await pool.query('SELECT COUNT(*) AS n FROM products');
    const [[c]] = await pool.query('SELECT COUNT(*) AS n FROM posts');
    const [[q]] = await pool.query("SELECT COUNT(*) AS n FROM questions WHERE status = 'pending'");
    const [[r]] = await pool.query('SELECT COUNT(*) AS n FROM reports');
    res.json({ users: u.n, products: p.n, posts: c.n, pendingQuestions: q.n, reports: r.n });
  } catch (error) { next(error); }
});

// ---- Users ----
router.get('/users', async (_req, res, next) => {
  try {
    const [rows] = await pool.query(
      'SELECT id, name, email, role, district, created_at FROM users ORDER BY created_at DESC LIMIT 500'
    );
    res.json(rows);
  } catch (error) { next(error); }
});

router.delete('/users/:id', async (req, res, next) => {
  try {
    if (Number(req.params.id) === req.user.id) {
      return res.status(400).json({ message: 'You cannot delete your own admin account here.' });
    }
    // Remember the user's stored photos first, because deleting the user removes the rows
    const photos = [];
    for (const table of ['posts', 'questions', 'products']) {
      const [rows] = await pool.execute(`SELECT image_public_id FROM ${table} WHERE user_id = ?`, [req.params.id]);
      photos.push(...rows.map((r) => r.image_public_id));
    }
    const [owner] = await pool.execute('SELECT image_public_id FROM users WHERE id = ?', [req.params.id]);
    photos.push(...owner.map((r) => r.image_public_id));

    const [result] = await pool.execute('DELETE FROM users WHERE id = ?', [req.params.id]);
    if (!result.affectedRows) return res.status(404).json({ message: 'User not found.' });
    await deleteImages(photos);
    res.json({ message: 'User deleted.' });
  } catch (error) { next(error); }
});

// ---- Products ----
router.get('/products', async (_req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT p.id, p.type, p.title, p.price, p.district, u.name AS seller
       FROM products p JOIN users u ON u.id = p.user_id
       ORDER BY p.created_at DESC LIMIT 500`
    );
    res.json(rows);
  } catch (error) { next(error); }
});

router.delete('/products/:id', async (req, res, next) => {
  try {
    const [rows] = await pool.execute('SELECT image_public_id FROM products WHERE id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ message: 'Product not found.' });
    await pool.execute('DELETE FROM products WHERE id = ?', [req.params.id]);
    if (rows[0].image_public_id) {
      try { await cloudinary.uploader.destroy(rows[0].image_public_id); }
      catch (e) { console.error('Cloudinary cleanup failed:', e.message); }
    }
    res.json({ message: 'Product deleted.' });
  } catch (error) { next(error); }
});

// ---- Community posts ----
router.get('/posts', async (_req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT p.id, p.title, u.name AS author, p.created_at
       FROM posts p JOIN users u ON u.id = p.user_id
       ORDER BY p.created_at DESC LIMIT 500`
    );
    res.json(rows);
  } catch (error) { next(error); }
});

router.delete('/posts/:id', async (req, res, next) => {
  try {
    const [rows] = await pool.execute('SELECT image_public_id FROM posts WHERE id = ?', [req.params.id]);
    const [result] = await pool.execute('DELETE FROM posts WHERE id = ?', [req.params.id]);
    if (!result.affectedRows) return res.status(404).json({ message: 'Post not found.' });
    await deleteImage(rows[0]?.image_public_id);
    res.json({ message: 'Post deleted.' });
  } catch (error) { next(error); }
});

// ---- Reports from users ----
router.get('/reports', async (_req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT r.id, r.target_type, r.target_id, r.reason, r.created_at, u.name AS reporter,
        CASE r.target_type
          WHEN 'post' THEN (SELECT title FROM posts WHERE id = r.target_id)
          WHEN 'product' THEN (SELECT title FROM products WHERE id = r.target_id)
          WHEN 'question' THEN (SELECT LEFT(question, 80) FROM questions WHERE id = r.target_id)
          WHEN 'comment' THEN (SELECT LEFT(text, 80) FROM comments WHERE id = r.target_id)
        END AS summary
       FROM reports r JOIN users u ON u.id = r.reporter_id
       ORDER BY r.created_at DESC LIMIT 500`
    );
    res.json(rows);
  } catch (error) { next(error); }
});

// Dismiss a report (the reported item stays)
router.delete('/reports/:id', async (req, res, next) => {
  try {
    const [result] = await pool.execute('DELETE FROM reports WHERE id = ?', [req.params.id]);
    if (!result.affectedRows) return res.status(404).json({ message: 'Report not found.' });
    res.json({ message: 'Report dismissed.' });
  } catch (error) { next(error); }
});

// Delete a reported question or comment (posts and products already have routes above)
router.delete('/questions/:id', async (req, res, next) => {
  try {
    const [rows] = await pool.execute('SELECT image_public_id FROM questions WHERE id = ?', [req.params.id]);
    const [result] = await pool.execute('DELETE FROM questions WHERE id = ?', [req.params.id]);
    if (!result.affectedRows) return res.status(404).json({ message: 'Question not found.' });
    await deleteImage(rows[0]?.image_public_id);
    res.json({ message: 'Question deleted.' });
  } catch (error) { next(error); }
});

router.delete('/comments/:id', async (req, res, next) => {
  try {
    const [result] = await pool.execute('DELETE FROM comments WHERE id = ?', [req.params.id]);
    if (!result.affectedRows) return res.status(404).json({ message: 'Comment not found.' });
    res.json({ message: 'Comment deleted.' });
  } catch (error) { next(error); }
});

// ---- Disease records ----
router.post('/diseases', optionalImage, async (req, res, next) => {
  let uploaded;
  try {
    const { name, crop, symptoms, treatment } = req.body;
    if (![name, crop, symptoms, treatment].every((v) => v?.trim())) {
      return res.status(400).json({ message: 'Name, crop, symptoms and treatment are required.' });
    }

    if (req.file) uploaded = await uploadImage(req.file.buffer, 'diseases');

    const [r] = await pool.execute(
      'INSERT INTO diseases (name, crop, symptoms, treatment, image_url, image_public_id) VALUES (?, ?, ?, ?, ?, ?)',
      [name.trim(), crop.trim(), symptoms.trim(), treatment.trim(), uploaded?.secure_url || null, uploaded?.public_id || null]
    );
    res.status(201).json({
      id: r.insertId, name: name.trim(), crop: crop.trim(), symptoms: symptoms.trim(),
      treatment: treatment.trim(), image_url: uploaded?.secure_url || null
    });
  } catch (error) {
    await deleteImage(uploaded?.public_id);
    next(error);
  }
});

router.delete('/diseases/:id', async (req, res, next) => {
  try {
    const [rows] = await pool.execute('SELECT image_public_id FROM diseases WHERE id = ?', [req.params.id]);
    const [result] = await pool.execute('DELETE FROM diseases WHERE id = ?', [req.params.id]);
    if (!result.affectedRows) return res.status(404).json({ message: 'Disease record not found.' });
    await deleteImage(rows[0]?.image_public_id);
    res.json({ message: 'Disease record deleted.' });
  } catch (error) { next(error); }
});

export default router;
