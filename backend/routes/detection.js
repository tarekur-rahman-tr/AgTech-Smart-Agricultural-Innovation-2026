
import { Router } from 'express';
import multer from 'multer';
import { requireAuth, requireRole } from '../middleware/auth.js';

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

router.post(
  '/',
  requireAuth,
  requireRole('farmer', 'agronomist'),
  upload.single('image'),
  async (req, res) => {
    if (!req.file) {
      return res.status(400).json({
        message: 'Upload a leaf image.'
      });
    }

    const crop = req.body.crop;

    if (!crop) {
      return res.status(400).json({
        message: 'Please select a crop.'
      });
    }

    try {
      const formData = new FormData();

      const imageBlob = new Blob(
        [req.file.buffer],
        { type: req.file.mimetype }
      );

      formData.append('image', imageBlob, req.file.originalname);
      formData.append('crop', crop);

      const aiResponse = await fetch(
        'http://127.0.0.1:8000/predict',
        {
          method: 'POST',
          body: formData
        }
      );

      const result = await aiResponse.json();

      if (!aiResponse.ok) {
        return res.status(aiResponse.status).json({
          message: result.detail || 'AI detection failed.'
        });
      }

      return res.status(200).json(result);

    } catch (error) {
      console.error('AI detection error:', error);

      return res.status(503).json({
        message: 'AI service is unavailable.'
      });
    }
  }
);

export default router;
