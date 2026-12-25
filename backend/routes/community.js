import { Router } from 'express';
import pool from '../config/db.js';
import { requireAuth } from '../middleware/auth.js';
import { optionalImage, uploadImage, deleteImage } from '../utils/images.js';

const router = Router();

router.get('/', async (req, res, next) => {
  try {
    const [posts] = await pool.query(`
      SELECT p.id,p.user_id,p.title,p.body,p.image_url,u.name AS author,u.district,p.created_at
      FROM posts p JOIN users u ON u.id=p.user_id ORDER BY p.created_at DESC LIMIT 100`);
    const ids = posts.map(p => p.id);
    let comments = [];
    if (ids.length) {
      const placeholders = ids.map(() => '?').join(',');
      [comments] = await pool.execute(`
        SELECT c.id,c.post_id,c.user_id,c.text,u.name AS author
        FROM comments c JOIN users u ON u.id=c.user_id
        WHERE c.post_id IN (${placeholders}) ORDER BY c.created_at ASC`, ids);
    }
    res.json(posts.map(p => ({ ...p, comments: comments.filter(c => c.post_id === p.id).map(({id,user_id,author,text}) => ({id,user_id,author,text})) })));
  } catch (error) { next(error); }
});

router.post('/', requireAuth, optionalImage, async (req, res, next) => {
  let uploaded;
  try {
    const { title, body } = req.body;
    if (!title?.trim() || !body?.trim()) return res.status(400).json({ message: 'Title and body are required.' });

    if (req.file) uploaded = await uploadImage(req.file.buffer, 'posts');

    const [r] = await pool.execute(
      'INSERT INTO posts (user_id,title,body,image_url,image_public_id) VALUES (?,?,?,?,?)',
      [req.user.id, title.trim(), body.trim(), uploaded?.secure_url || null, uploaded?.public_id || null]
    );
    res.status(201).json({
      id: r.insertId, user_id: req.user.id, title: title.trim(), body: body.trim(),
      image_url: uploaded?.secure_url || null,
      author: req.user.name, district: req.user.district, comments: []
    });
  } catch (error) {
    await deleteImage(uploaded?.public_id);
    next(error);
  }
});

router.post('/:id/comments', requireAuth, async (req, res, next) => {
  try {
    const { text } = req.body;
    if (!text?.trim()) return res.status(400).json({ message: 'Comment cannot be empty.' });
    const [posts] = await pool.execute('SELECT id FROM posts WHERE id=?', [req.params.id]);
    if (!posts.length) return res.status(404).json({ message: 'Post not found.' });
    const [r] = await pool.execute('INSERT INTO comments (post_id,user_id,text) VALUES (?,?,?)',
      [req.params.id,req.user.id,text.trim()]);
    res.status(201).json({ id:r.insertId,user_id:req.user.id,author:req.user.name,text:text.trim() });
  } catch (error) { next(error); }
});

// Only the person who wrote a post can edit it
router.put('/:id', requireAuth, async (req, res, next) => {
  try {
    const { title, body } = req.body;
    if (!title?.trim() || !body?.trim()) return res.status(400).json({ message: 'Title and body are required.' });
    const [rows] = await pool.execute('SELECT user_id FROM posts WHERE id=?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ message: 'Post not found.' });
    if (rows[0].user_id !== req.user.id) {
      return res.status(403).json({ message: 'You can edit only your own posts.' });
    }
    await pool.execute('UPDATE posts SET title=?, body=? WHERE id=?', [title.trim(), body.trim(), req.params.id]);
    res.json({ id: Number(req.params.id), title: title.trim(), body: body.trim() });
  } catch (error) { next(error); }
});

// Only the person who wrote a comment can edit it
router.put('/:postId/comments/:commentId', requireAuth, async (req, res, next) => {
  try {
    const { text } = req.body;
    if (!text?.trim()) return res.status(400).json({ message: 'Comment cannot be empty.' });
    const [rows] = await pool.execute(
      'SELECT user_id FROM comments WHERE id=? AND post_id=?',
      [req.params.commentId, req.params.postId]
    );
    if (!rows.length) return res.status(404).json({ message: 'Comment not found.' });
    if (rows[0].user_id !== req.user.id) {
      return res.status(403).json({ message: 'You can edit only your own comments.' });
    }
    await pool.execute('UPDATE comments SET text=? WHERE id=?', [text.trim(), req.params.commentId]);
    res.json({ id: Number(req.params.commentId), text: text.trim() });
  } catch (error) { next(error); }
});

// Only the person who wrote a post can delete it
router.delete('/:id', requireAuth, async (req, res, next) => {
  try {
    const [rows] = await pool.execute('SELECT user_id, image_public_id FROM posts WHERE id=?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ message: 'Post not found.' });
    if (rows[0].user_id !== req.user.id) {
      return res.status(403).json({ message: 'You can delete only your own posts.' });
    }
    await pool.execute('DELETE FROM posts WHERE id=?', [req.params.id]);
    await deleteImage(rows[0].image_public_id);
    res.json({ message: 'Post deleted.' });
  } catch (error) { next(error); }
});

// Only the person who wrote a comment can delete it
router.delete('/:postId/comments/:commentId', requireAuth, async (req, res, next) => {
  try {
    const [rows] = await pool.execute(
      'SELECT user_id FROM comments WHERE id=? AND post_id=?',
      [req.params.commentId, req.params.postId]
    );
    if (!rows.length) return res.status(404).json({ message: 'Comment not found.' });
    if (rows[0].user_id !== req.user.id) {
      return res.status(403).json({ message: 'You can delete only your own comments.' });
    }
    await pool.execute('DELETE FROM comments WHERE id=?', [req.params.commentId]);
    res.json({ message: 'Comment deleted.' });
  } catch (error) { next(error); }
});

export default router;
