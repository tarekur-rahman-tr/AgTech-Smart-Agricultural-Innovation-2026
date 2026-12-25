
import { Router } from 'express';
import multer from 'multer';
import cloudinary from '../config/cloudinary.js';
import pool from '../config/db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { readPlace } from '../utils/place.js';

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only JPG, PNG or WebP images are allowed.'));
    }
  }
});

function uploadToCloudinary(buffer) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: 'agtech/products',
        resource_type: 'image'
      },
      (error, result) => {
        if (error) return reject(error);
        resolve(result);
      }
    );

    stream.end(buffer);
  });
}

// View marketplace products
router.get('/', requireAuth, async (req, res, next) => {
  try {
    const where = [];
    const values = [];

    if (req.query.type) {
      where.push('p.type=?');
      values.push(req.query.type);
    }

    for (const part of ['division', 'district', 'upazila']) {
      if (req.query[part]) {
        where.push(`p.${part}=?`);
        values.push(String(req.query[part]));
      }
    }

    if (req.query.maxPrice) {
      where.push('p.price<=?');
      values.push(Number(req.query.maxPrice));
    }

    const sql = `SELECT
      p.id,p.user_id,p.type,p.title,p.quantity,p.division,p.district,p.upazila,p.union_name,p.village,p.price,
      p.image_url,p.image_public_id,u.name AS seller,u.phone AS seller_phone
      FROM products p
      JOIN users u ON u.id=p.user_id
      ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
      ORDER BY p.created_at DESC LIMIT 200`;

    const [rows] = await pool.execute(sql, values);
    res.json(rows);
  } catch (error) {
    next(error);
  }
});

// Add product with Cloudinary image
router.post(
  '/',
  requireAuth,
  requireRole('farmer', 'business'),
  upload.single('image'),
  async (req, res, next) => {
    let uploadedImage;

    try {
      const { type, title, quantity = '', price } = req.body;
      const { place, error: placeError } = readPlace(req.body);

      if (placeError) {
        return res.status(400).json({ message: placeError });
      }

      if (
        !['crop', 'equipment'].includes(type) ||
        !title?.trim() ||
        !place.district ||
        !Number.isFinite(Number(price)) ||
        Number(price) <= 0
      ) {
        return res.status(400).json({
          message: 'Valid type, title, district and positive price are required.'
        });
      }

      if (!req.file) {
        return res.status(400).json({
          message: 'Please upload a product image.'
        });
      }

      // Upload image to Cloudinary first
      uploadedImage = await uploadToCloudinary(req.file.buffer);

      // Save product details and Cloudinary image information in MySQL
      const [result] = await pool.execute(
        `INSERT INTO products
        (user_id,type,title,quantity,division,district,upazila,union_name,village,price,image_url,image_public_id)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
        [
          req.user.id,
          type,
          title.trim(),
          String(quantity),
          place.division,
          place.district,
          place.upazila,
          place.union_name,
          place.village,
          Number(price),
          uploadedImage.secure_url,
          uploadedImage.public_id
        ]
      );

      res.status(201).json({
        id: result.insertId,
        user_id: req.user.id,
        type,
        title: title.trim(),
        quantity: String(quantity),
        ...place,
        price: Number(price),
        image_url: uploadedImage.secure_url,
        image_public_id: uploadedImage.public_id,
        seller: req.user.name
      });
    } catch (error) {
      // Remove uploaded image if saving to MySQL fails
      if (uploadedImage?.public_id) {
        try {
          await cloudinary.uploader.destroy(uploadedImage.public_id);
        } catch (cleanupError) {
          console.error('Cloudinary cleanup error:', cleanupError);
        }
      }

      next(error);
    }
  }
);

// Only the seller can edit their own product (text details; the photo stays the same)
router.put('/:id', requireAuth, async (req, res, next) => {
  try {
    const { type, title, quantity = '', price } = req.body;
    const { place, error: placeError } = readPlace(req.body);

    if (placeError) {
      return res.status(400).json({ message: placeError });
    }

    if (
      !['crop', 'equipment'].includes(type) ||
      !title?.trim() ||
      !place.district ||
      !Number.isFinite(Number(price)) ||
      Number(price) <= 0
    ) {
      return res.status(400).json({
        message: 'Valid type, title, district and positive price are required.'
      });
    }

    const [rows] = await pool.execute('SELECT user_id FROM products WHERE id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ message: 'Product not found.' });
    if (rows[0].user_id !== req.user.id) {
      return res.status(403).json({ message: 'You can edit only your own products.' });
    }

    await pool.execute(
      `UPDATE products SET type = ?, title = ?, quantity = ?, division = ?, district = ?,
        upazila = ?, union_name = ?, village = ?, price = ? WHERE id = ?`,
      [type, title.trim(), String(quantity).trim(), place.division, place.district,
        place.upazila, place.union_name, place.village, Number(price), req.params.id]
    );
    res.json({
      id: Number(req.params.id),
      type,
      title: title.trim(),
      quantity: String(quantity).trim(),
      ...place,
      price: Number(price)
    });
  } catch (error) { next(error); }
});

// Only the seller can change their product's photo
router.put('/:id/image', requireAuth, upload.single('image'), async (req, res, next) => {
  let uploaded;
  try {
    if (!req.file) return res.status(400).json({ message: 'Please upload a product image.' });

    const [rows] = await pool.execute(
      'SELECT user_id, image_public_id FROM products WHERE id = ?',
      [req.params.id]
    );
    if (!rows.length) return res.status(404).json({ message: 'Product not found.' });
    if (rows[0].user_id !== req.user.id) {
      return res.status(403).json({ message: 'You can change only your own product photos.' });
    }

    uploaded = await uploadToCloudinary(req.file.buffer);
    await pool.execute(
      'UPDATE products SET image_url = ?, image_public_id = ? WHERE id = ?',
      [uploaded.secure_url, uploaded.public_id, req.params.id]
    );

    // Remove the old photo only after the new one is saved
    if (rows[0].image_public_id) {
      try { await cloudinary.uploader.destroy(rows[0].image_public_id); }
      catch (e) { console.error('Cloudinary cleanup failed:', e.message); }
    }
    res.json({ id: Number(req.params.id), image_url: uploaded.secure_url });
  } catch (error) {
    if (uploaded?.public_id) {
      try { await cloudinary.uploader.destroy(uploaded.public_id); } catch { /* ignore */ }
    }
    next(error);
  }
});

// Only the seller can delete their own product
router.delete('/:id', requireAuth, async (req, res, next) => {
  try {
    const [rows] = await pool.execute(
      'SELECT user_id, image_public_id FROM products WHERE id = ?',
      [req.params.id]
    );
    if (!rows.length) return res.status(404).json({ message: 'Product not found.' });
    if (rows[0].user_id !== req.user.id) {
      return res.status(403).json({ message: 'You can delete only your own products.' });
    }
    await pool.execute('DELETE FROM products WHERE id = ?', [req.params.id]);
    if (rows[0].image_public_id) {
      try { await cloudinary.uploader.destroy(rows[0].image_public_id); }
      catch (e) { console.error('Cloudinary cleanup failed:', e.message); }
    }
    res.json({ message: 'Product deleted.' });
  } catch (error) { next(error); }
});

export default router;
