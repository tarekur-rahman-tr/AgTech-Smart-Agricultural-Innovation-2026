
import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import pool from './config/db.js';
import ensureTables from './config/ensureTables.js';
import authRoutes from './routes/auth.js';
import userRoutes from './routes/users.js';
import diseaseRoutes from './routes/diseases.js';
import communityRoutes from './routes/community.js';
import questionRoutes from './routes/questions.js';
import productRoutes from './routes/products.js';
import weatherRoutes from './routes/weather.js';
import detectionRoutes from './routes/detection.js';
import adminRoutes from './routes/admin.js';
import reportRoutes from './routes/reports.js';

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET must be set to a random string of at least 32 characters.');
}

const app = express();

// Behind a host such as Vercel the real visitor address comes from a proxy header
app.set('trust proxy', 1);

app.use(helmet());

app.use(cors({
  origin: (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map(s => s.trim()),
  credentials: false
}));

app.use(express.json({ limit: '1mb' }));

// General limit for every API route
app.use('/api', rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 600,
  standardHeaders: true,
  legacyHeaders: false
}));

app.use('/api/auth', rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false
}));

app.get('/api/health', async (_req, res, next) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'connected' });
  } catch (error) {
    next(error);
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/diseases', diseaseRoutes);
app.use('/api/posts', communityRoutes);
app.use('/api/questions', questionRoutes);
app.use('/api/products', productRoutes);
app.use('/api/weather', weatherRoutes);
app.use('/api/detect', detectionRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/reports', reportRoutes);

app.use((req, res) => {
  res.status(404).json({
    message: `Route not found: ${req.method} ${req.path}`
  });
});

app.use((error, _req, res, _next) => {
  console.error(error);

  if (error.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({ message: 'This value already exists.' });
  }

  if (error.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({
      message: 'Image must be 5 MB or smaller.'
    });
  }

  res.status(error.status || 500).json({
    message: error.message || 'Internal server error.'
  });
});

// Local development only
if (process.env.VERCEL !== '1') {
  ensureTables().catch((e) => console.error('Could not prepare tables:', e.message));

  const port = Number(process.env.PORT || 5000);
  app.listen(port, () => {
    console.log(`AgTech API running at http://localhost:${port}`);
  });
}

// Vercel uses this Express app
export default app;
