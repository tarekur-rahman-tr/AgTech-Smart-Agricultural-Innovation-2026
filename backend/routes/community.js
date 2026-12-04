import { Router } from 'express';
import pool from '../config/db.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.get('/', async (req, res, next) => {
  try {
    const [posts] = await pool.query(`
      SELECT p.id,p.title,p.body,u.name AS author,u.district,p.created_at
      FROM posts p JOIN users u ON u.id=p.user_id ORDER BY p.created_at DESC LIMIT 100`);
    const ids = posts.map(p => p.id);
    let comments = [];
    if (ids.length) {
      const placeholders = ids.map(() => '?').join(',');
      [comments] = await pool.execute(`
        SELECT c.id,c.post_id,c.text,u.name AS author
        FROM comments c JOIN users u ON u.id=c.user_id
        WHERE c.post_id IN (${placeholders}) ORDER BY c.created_at ASC`, ids);
    }
    res.json(posts.map(p => ({ ...p, comments: comments.filter(c => c.post_id === p.id).map(({id,author,text}) => ({id,author,text})) })));
  } catch (error) { next(error); }
});

router.post('/', requireAuth, async (req, res, next) => {
  try {
    const { title, body } = req.body;
    if (!title?.trim() || !body?.trim()) return res.status(400).json({ message: 'Title and body are required.' });
    const [r] = await pool.execute('INSERT INTO posts (user_id,title,body) VALUES (?,?,?)',
      [req.user.id,title.trim(),body.trim()]);
    res.status(201).json({ id:r.insertId,title:title.trim(),body:body.trim(),author:req.user.name,district:req.user.district,comments:[] });
  } catch (error) { next(error); }
});

router.post('/:id/comments', requireAuth, async (req, res, next) => {
  try {
    const { text } = req.body;
    if (!text?.trim()) return res.status(400).json({ message: 'Comment cannot be empty.' });
    const [posts] = await pool.execute('SELECT id FROM posts WHERE id=?', [req.params.id]);
    if (!posts.length) return res.status(404).json({ message: 'Post not found.' });
    const [r] = await pool.execute('INSERT INTO comments (post_id,user_id,text) VALUES (?,?,?)',
      [req.params.id,req.user.id,text.trim()]);
    res.status(201).json({ id:r.insertId,author:req.user.name,text:text.trim() });
  } catch (error) { next(error); }
});

export default router;
