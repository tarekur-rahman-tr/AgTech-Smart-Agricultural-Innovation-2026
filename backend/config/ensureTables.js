import pool from './db.js';

// Creates the tables added after the first version, if they are missing.
// This means nobody has to run SQL by hand when updating the project.
const statements = [
  `CREATE TABLE IF NOT EXISTS detections (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    crop VARCHAR(80) NOT NULL,
    disease VARCHAR(160) NULL,
    confidence DECIMAL(5,2) NOT NULL DEFAULT 0,
    status VARCHAR(30) NOT NULL DEFAULT 'not_sure',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_detections_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_detections_user (user_id, created_at)
  ) ENGINE=InnoDB`,
  `CREATE TABLE IF NOT EXISTS reports (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    reporter_id BIGINT UNSIGNED NOT NULL,
    target_type ENUM('post','comment','product','question') NOT NULL,
    target_id BIGINT UNSIGNED NOT NULL,
    reason VARCHAR(300) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_reports_user FOREIGN KEY (reporter_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE KEY uq_report_once (reporter_id, target_type, target_id)
  ) ENGINE=InnoDB`
];

// Columns added after the first version. Existing tables get them without losing any data.
const newColumns = [
  ['posts', 'image_url', 'VARCHAR(500) NULL'],
  ['posts', 'image_public_id', 'VARCHAR(255) NULL'],
  ['questions', 'image_url', 'VARCHAR(500) NULL'],
  ['questions', 'image_public_id', 'VARCHAR(255) NULL'],
  ['diseases', 'image_url', 'VARCHAR(500) NULL'],
  ['diseases', 'image_public_id', 'VARCHAR(255) NULL'],
  ['products', 'division', "VARCHAR(80) NOT NULL DEFAULT ''"],
  ['products', 'upazila', "VARCHAR(80) NOT NULL DEFAULT ''"],
  ['products', 'union_name', "VARCHAR(80) NOT NULL DEFAULT ''"],
  ['products', 'village', "VARCHAR(80) NOT NULL DEFAULT ''"]
];

export async function addMissingColumns(db, databaseName) {
  for (const [table, column, definition] of newColumns) {
    const [found] = await db.query(
      'SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ?',
      [databaseName, table, column]
    );
    if (!found.length) {
      await db.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definition}`);
    }
  }
}

export default async function ensureTables() {
  for (const sql of statements) {
    await pool.query(sql);
  }
  await addMissingColumns(pool, process.env.DB_NAME || 'agtech');
}
