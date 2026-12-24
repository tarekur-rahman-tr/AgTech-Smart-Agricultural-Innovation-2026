
import { Router } from 'express';
import multer from 'multer';
import { requireAuth, requireRole } from '../middleware/auth.js';
import pool from '../config/db.js';

const router = Router();

const aiBase = () => process.env.AI_SERVICE_URL || 'http://127.0.0.1:8000';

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
  requireRole('farmer', 'agronomist', 'business'),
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

      // 90 seconds: the very first photo can be slow while the model warms up
      const aiResponse = await fetch(`${aiBase()}/predict`, {
        method: 'POST',
        body: formData,
        signal: AbortSignal.timeout(90_000)
      });

      const result = await aiResponse.json().catch(() => ({}));

      if (!aiResponse.ok) {
        return res.status(aiResponse.status).json({
          message: result.detail || 'AI detection failed.'
        });
      }

      // Save the result so the user can see it later (never block the answer if saving fails)
      try {
        await pool.execute(
          'INSERT INTO detections (user_id, crop, disease, confidence, status) VALUES (?, ?, ?, ?, ?)',
          [
            req.user.id,
            crop,
            result.disease || null,
            Number(result.confidence) || 0,
            result.status || 'not_sure'
          ]
        );
      } catch (saveError) {
        console.error('Could not save detection history:', saveError.message);
      }

      return res.status(200).json(result);

    } catch (error) {
      console.error('AI detection error:', error);

      if (error.name === 'TimeoutError' || error.name === 'AbortError') {
        return res.status(504).json({
          message: 'The AI service took too long to answer. Please try again.'
        });
      }

      return res.status(503).json({
        message: 'The AI service is not running or cannot be reached. Start it, or check AI_SERVICE_URL.'
      });
    }
  }
);

// Is the AI service up, and which models did it load?
router.get(
  '/status',
  requireAuth,
  requireRole('farmer', 'agronomist', 'business'),
  async (_req, res) => {
    try {
      const response = await fetch(`${aiBase()}/health`, { signal: AbortSignal.timeout(5000) });
      const health = await response.json();
      res.json({
        online: response.ok,
        modelsReady: Boolean(health.model_loaded),
        availableCrops: health.available_crops || [],
        models: health.models || {}
      });
    } catch {
      res.json({ online: false, modelsReady: false, availableCrops: [], models: {} });
    }
  }
);

// The logged-in user's own past detections
router.get(
  '/history',
  requireAuth,
  requireRole('farmer', 'agronomist', 'business'),
  async (req, res, next) => {
    try {
      const [rows] = await pool.query(
        `SELECT id, crop, disease, confidence, status, created_at
         FROM detections WHERE user_id = ?
         ORDER BY created_at DESC LIMIT 50`,
        [req.user.id]
      );
      res.json(rows);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
