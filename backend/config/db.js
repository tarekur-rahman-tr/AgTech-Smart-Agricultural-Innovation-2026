import mysql from 'mysql2/promise';
import { dbOptions } from './dbOptions.js';

// Tests can put a fake pool on globalThis.__TEST_POOL__ instead of a real database
const pool = globalThis.__TEST_POOL__ || mysql.createPool({
  ...dbOptions(),
  database: process.env.DB_NAME || 'agtech',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  decimalNumbers: true,
  dateStrings: true
});

export default pool;
