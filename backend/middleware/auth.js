import jwt from 'jsonwebtoken';
import pool from '../config/db.js';

export async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return res.status(401).json({ message: 'Authentication required.' });

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const [rows] = await pool.execute(
      `SELECT
  id, name, email, phone, district, role,
  image_url, image_public_id,
  division, upazila, union_name, village,
  post_office, postal_code, address_details,
  latitude, longitude,
  farm_name, farm_division, farm_district,
  farm_upazila, farm_union, farm_village,
  farm_post_office, farm_postal_code,
  farm_address_details, farm_latitude, farm_longitude,
  farm_size, farm_size_unit, main_crops, farming_experience
FROM users WHERE id = ?`,
      [decoded.id]
    );
    if (!rows.length) return res.status(401).json({ message: 'User account no longer exists.' });
    req.user = rows[0];
    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      return res.status(401).json({ message: 'Invalid or expired token.' });
    }
    next(error);
  }
}

export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        message: 'Authentication required.'
      });
    }

    // Admin can access every role-protected feature
    if (req.user.role === 'admin') {
      return next();
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        message: 'You do not have permission to access this feature.'
      });
    }

    next();
  };
}
