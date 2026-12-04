import { Router } from 'express';
import bcrypt from 'bcryptjs';
import pool from '../config/db.js';
import { makeToken, publicUser } from '../utils/auth.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.post('/register', async (req, res, next) => {
  try {
    const {
      name,
      email,
      password,
      phone = '',
      district = '',
      role = 'farmer'
    } = req.body;

    if (!name?.trim() || !email?.trim() || !password) {
      return res.status(400).json({
        message: 'Name, email and password are required.'
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        message: 'Password must be at least 6 characters.'
      });
    }

    const allowedRoles = ['farmer', 'agronomist', 'business'];

    if (!allowedRoles.includes(role)) {
      return res.status(400).json({
        message: 'Invalid account role.'
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const [existing] = await pool.execute(
      'SELECT id FROM users WHERE email = ?',
      [normalizedEmail]
    );

    if (existing.length) {
      return res.status(409).json({
        message: 'An account with this email already exists.'
      });
    }

    const hash = await bcrypt.hash(password, 12);

    const [result] = await pool.execute(
      `INSERT INTO users
       (name, email, password_hash, phone, district, role)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        name.trim(),
        normalizedEmail,
        hash,
        phone.trim(),
        district.trim(),
        role
      ]
    );

    const user = {
      id: result.insertId,
      name: name.trim(),
      email: normalizedEmail,
      phone,
      district,
      role
    };

    res.status(201).json({
      token: makeToken(user),
      user: publicUser(user)
    });

  } catch (error) {
    next(error);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ message: 'Email and password are required.' });
    const [rows] = await pool.execute('SELECT * FROM users WHERE email = ?', [email.trim().toLowerCase()]);
    if (!rows.length || !(await bcrypt.compare(password, rows[0].password_hash))) {
      return res.status(401).json({ message: 'Incorrect email or password.' });
    }
    res.json({ token: makeToken(rows[0]), user: publicUser(rows[0]) });
  } catch (error) { next(error); }
});

router.get('/me', requireAuth, (req, res) => res.json({ user: publicUser(req.user) }));

export default router;
