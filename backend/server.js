import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import pool from './config/db.js';
import authRoutes from './routes/auth.js';
import userRoutes from './routes/users.js';
import diseaseRoutes from './routes/diseases.js';
import communityRoutes from './routes/community.js';
import questionRoutes from './routes/questions.js';
import productRoutes from './routes/products.js';
import weatherRoutes from './routes/weather.js';
import detectionRoutes from './routes/detection.js';

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  console.error('JWT_SECRET must be set to a random string of at least 32 characters in .env');
  process.exit(1);
}

const app = express();
app.use(helmet());
app.use(cors({
  origin: (process.env.CLIENT_ORIGIN || 'http://localhost:5173').split(',').map(s => s.trim()),
  credentials: false
}));
app.use(express.json({ limit: '1mb' }));
app.use('/api/auth', rateLimit({ windowMs: 15*60*1000, limit: 30, standardHeaders: true, legacyHeaders: false }));
app.get('/api/health', async (_req,res,next) => {
  try { await pool.query('SELECT 1'); res.json({ status:'ok', database:'connected' }); }
  catch (error) { next(error); }
});
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/diseases', diseaseRoutes);
app.use('/api/posts', communityRoutes);
app.use('/api/questions', questionRoutes);
app.use('/api/products', productRoutes);
app.use('/api/weather', weatherRoutes);
app.use('/api/detect', detectionRoutes);

app.use((req,res) => res.status(404).json({ message:`Route not found: ${req.method} ${req.path}` }));
app.use((error,_req,res,_next) => {
  console.error(error);
  if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ message:'This value already exists.' });
  if (error.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ message:'Image must be 5 MB or smaller.' });
  res.status(error.status || 500).json({ message: error.message || 'Internal server error.' });
});

const port = Number(process.env.PORT || 5000);
try {
  await pool.query('SELECT 1');
  app.listen(port, () => console.log(`AgTech API running at http://localhost:${port}`));
} catch (error) {
  console.error('Could not connect to MySQL. Check XAMPP and backend .env.', error.message);
  process.exit(1);
}
