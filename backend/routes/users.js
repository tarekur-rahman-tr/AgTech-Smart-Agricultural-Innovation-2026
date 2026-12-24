
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import multer from 'multer';
import pool from '../config/db.js';
import cloudinary from '../config/cloudinary.js';
import { requireAuth } from '../middleware/auth.js';
import { publicUser } from '../utils/auth.js';

const router = Router();
router.use(requireAuth);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.mimetype)) {
      return cb(new Error('Only JPG, PNG and WebP images are allowed.'));
    }
    cb(null, true);
  }
});

function uploadToCloudinary(file) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: 'agtech/profiles', resource_type: 'image' },
      (error, result) => {
        if (error) return reject(error);
        resolve(result);
      }
    );
    stream.end(file.buffer);
  });
}

router.get('/profile', (req, res) => {
  res.json({ user: publicUser(req.user) });
});

// Update profile information


router.put('/profile', async (req, res, next) => {
  try {
    const fields = [
      'name', 'phone', 'district',
      'division', 'upazila', 'union_name',
      'village', 'post_office', 'postal_code',
      'address_details', 'latitude', 'longitude',
      'farm_name', 'farm_division', 'farm_district',
      'farm_upazila', 'farm_union', 'farm_village',
      'farm_post_office', 'farm_postal_code',
      'farm_address_details', 'farm_latitude',
      'farm_longitude', 'farm_size', 'farm_size_unit',
      'main_crops', 'farming_experience'
    ];

    if (
      Object.hasOwn(req.body, 'name') &&
      !req.body.name?.trim()
    ) {
      return res.status(400).json({
        message: 'Name cannot be empty.'
      });
    }

    const updates = fields.filter((field) =>
      Object.hasOwn(req.body, field)
    );

    if (!updates.length) {
      return res.status(400).json({
        message: 'No profile information provided.'
      });
    }

    const numericFields = [
      'latitude', 'longitude',
      'farm_latitude', 'farm_longitude',
      'farm_size', 'farming_experience'
    ];

    const values = updates.map((field) => {
      const value = req.body[field];

      if (numericFields.includes(field)) {
        if (value === '' || value === null) return null;

        const number = Number(value);
        if (!Number.isFinite(number)) {
          throw new Error(`Invalid value for ${field}.`);
        }
        return number;
      }

      if (field === 'name') return value.trim();

      return value ?? '';
    });

    const setClause = updates
      .map((field) => `\`${field}\` = ?`)
      .join(', ');

    await pool.execute(
      `UPDATE users SET ${setClause} WHERE id = ?`,
      [...values, req.user.id]
    );

    const [rows] = await pool.execute(
      'SELECT * FROM users WHERE id = ?',
      [req.user.id]
    );

    res.json({
      user: publicUser(rows[0])
    });
  } catch (error) {
    next(error);
  }
});



// Upload or replace profile photo
router.put('/profile/photo', upload.single('image'), async (req, res, next) => {
  let uploadedPublicId = null;

  try {
    if (!req.file) {
      return res.status(400).json({ message: 'Please select a profile photo.' });
    }

    const result = await uploadToCloudinary(req.file);
    uploadedPublicId = result.public_id;

    await pool.execute(
      'UPDATE users SET image_url=?, image_public_id=? WHERE id=?',
      [result.secure_url, result.public_id, req.user.id]
    );

    // Delete previous photo after the new photo is saved
    if (req.user.image_public_id) {
      try {
        await cloudinary.uploader.destroy(req.user.image_public_id);
      } catch (deleteError) {
        console.error('Old profile photo cleanup failed:', deleteError.message);
      }
    }

    res.json({
      message: 'Profile photo updated successfully.',
      image_url: result.secure_url
    });
  } catch (error) {
    // Clean up newly uploaded photo if database update fails
    if (uploadedPublicId) {
      try {
        await cloudinary.uploader.destroy(uploadedPublicId);
      } catch (cleanupError) {
        console.error('New photo cleanup failed:', cleanupError.message);
      }
    }
    next(error);
  }
});

// Change password
router.put('/password', async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (
      !currentPassword ||
      !newPassword ||
      newPassword.length < 8 ||
      !/[A-Za-z]/.test(newPassword) ||
      !/[0-9]/.test(newPassword)
    ) {
      return res.status(400).json({
        message: 'Provide your current password and a new password of at least 8 characters with a letter and a number.'
      });
    }

    const [rows] = await pool.execute(
      'SELECT password_hash FROM users WHERE id=?',
      [req.user.id]
    );

    if (!(await bcrypt.compare(currentPassword, rows[0].password_hash))) {
      return res.status(400).json({ message: 'Current password is incorrect.' });
    }

    const hash = await bcrypt.hash(newPassword, 12);

    await pool.execute(
      'UPDATE users SET password_hash=? WHERE id=?',
      [hash, req.user.id]
    );

    res.json({ message: 'Password updated. Please log in again.' });
  } catch (error) {
    next(error);
  }
});

// Delete account
router.delete('/account', async (req, res, next) => {
  try {
    await pool.execute('DELETE FROM users WHERE id=?', [req.user.id]);
    res.json({ message: 'Account deleted.' });
  } catch (error) {
    next(error);
  }
});

export default router;
