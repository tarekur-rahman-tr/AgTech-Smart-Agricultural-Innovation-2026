import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';
import { dbOptions } from '../config/dbOptions.js';
import { addMissingColumns } from '../config/ensureTables.js';

// Usage: npm run migrate
// Creates the database and every table from schema.sql. Safe to run again:
// existing tables and data are left untouched.
const here = path.dirname(fileURLToPath(import.meta.url));
const sql = fs.readFileSync(path.join(here, 'schema.sql'), 'utf8');
const dbName = process.env.DB_NAME || 'agtech';

const connection = await mysql.createConnection({
  ...dbOptions(),
  multipleStatements: true
});

// Hosted databases often already exist and do not allow CREATE DATABASE, so a failure here is fine
try {
  await connection.query(`CREATE DATABASE IF NOT EXISTS \`${dbName}\` CHARACTER SET utf8mb4`);
} catch (e) {
  console.log(`Could not create the database (${e.code}); using the existing "${dbName}".`);
}
await connection.query(`USE \`${dbName}\``);
await connection.query(sql);
await addMissingColumns(connection, dbName);
const [tables] = await connection.query('SHOW TABLES');
console.log(`Database "${dbName}" is ready with ${tables.length} tables.`);
await connection.end();
