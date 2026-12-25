CREATE DATABASE IF NOT EXISTS agtech
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE agtech;

CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(190) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  phone VARCHAR(30) DEFAULT '',
  district VARCHAR(80) DEFAULT '',
  role ENUM('farmer','agronomist','business','admin') NOT NULL DEFAULT 'farmer',

  -- Profile image (Cloudinary)
  image_url VARCHAR(500) NULL,
  image_public_id VARCHAR(255) NULL,

  -- Home address
  division VARCHAR(80) DEFAULT '',
  upazila VARCHAR(80) DEFAULT '',
  union_name VARCHAR(80) DEFAULT '',
  village VARCHAR(80) DEFAULT '',
  post_office VARCHAR(80) DEFAULT '',
  postal_code VARCHAR(20) DEFAULT '',
  address_details VARCHAR(255) DEFAULT '',
  latitude DECIMAL(10,7) NULL,
  longitude DECIMAL(10,7) NULL,

  -- Farm information
  farm_name VARCHAR(150) DEFAULT '',
  farm_division VARCHAR(80) DEFAULT '',
  farm_district VARCHAR(80) DEFAULT '',
  farm_upazila VARCHAR(80) DEFAULT '',
  farm_union VARCHAR(80) DEFAULT '',
  farm_village VARCHAR(80) DEFAULT '',
  farm_post_office VARCHAR(80) DEFAULT '',
  farm_postal_code VARCHAR(20) DEFAULT '',
  farm_address_details VARCHAR(255) DEFAULT '',
  farm_latitude DECIMAL(10,7) NULL,
  farm_longitude DECIMAL(10,7) NULL,
  farm_size DECIMAL(10,2) NULL,
  farm_size_unit VARCHAR(30) DEFAULT '',
  main_crops VARCHAR(255) DEFAULT '',
  farming_experience INT NULL,

  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS diseases (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(160) NOT NULL,
  crop VARCHAR(120) NOT NULL,
  symptoms TEXT NOT NULL,
  treatment TEXT NOT NULL,
  image_url VARCHAR(500) NULL,
  image_public_id VARCHAR(255) NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS posts (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  title VARCHAR(180) NOT NULL,
  body TEXT NOT NULL,
  image_url VARCHAR(500) NULL,
  image_public_id VARCHAR(255) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_posts_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_posts_created (created_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS comments (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  post_id BIGINT UNSIGNED NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  text TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_comments_post FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
  CONSTRAINT fk_comments_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_comments_post (post_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS questions (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  question TEXT NOT NULL,
  answer TEXT NULL,
  status ENUM('pending','answered') NOT NULL DEFAULT 'pending',
  answered_by BIGINT UNSIGNED NULL,
  image_url VARCHAR(500) NULL,
  image_public_id VARCHAR(255) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_questions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_questions_answerer FOREIGN KEY (answered_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_questions_created (created_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS products (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  type ENUM('crop','equipment') NOT NULL,
  title VARCHAR(180) NOT NULL,
  quantity VARCHAR(120) DEFAULT '',
  division VARCHAR(80) NOT NULL DEFAULT '',
  district VARCHAR(80) NOT NULL,
  upazila VARCHAR(80) NOT NULL DEFAULT '',
  union_name VARCHAR(80) NOT NULL DEFAULT '',
  village VARCHAR(80) NOT NULL DEFAULT '',
  price DECIMAL(12,2) NOT NULL,
  image_url VARCHAR(500) NOT NULL,
  image_public_id VARCHAR(255) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_products_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_products_filters (type,district,price)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS detections (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  crop VARCHAR(80) NOT NULL,
  disease VARCHAR(160) NULL,
  confidence DECIMAL(5,2) NOT NULL DEFAULT 0,
  status VARCHAR(30) NOT NULL DEFAULT 'not_sure',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_detections_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_detections_user (user_id, created_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS reports (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  reporter_id BIGINT UNSIGNED NOT NULL,
  target_type ENUM('post','comment','product','question') NOT NULL,
  target_id BIGINT UNSIGNED NOT NULL,
  reason VARCHAR(300) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_reports_user FOREIGN KEY (reporter_id) REFERENCES users(id) ON DELETE CASCADE,
  UNIQUE KEY uq_report_once (reporter_id, target_type, target_id)
) ENGINE=InnoDB;

INSERT INTO diseases (name,crop,symptoms,treatment)
SELECT * FROM (
  SELECT 'Rice Blast','Rice','Diamond-shaped spots with gray centers on leaves.','Use resistant varieties, avoid excess nitrogen fertilizer, and consult local agricultural guidance on fungicide use.'
  UNION ALL SELECT 'Tomato Late Blight','Tomato','Dark, water-soaked patches on leaves and fruit.','Remove infected plant material, avoid overhead watering, and seek local agricultural guidance.'
  UNION ALL SELECT 'Potato Early Blight','Potato','Ring-shaped brown spots on older leaves.','Rotate crops, remove infected leaves, and use locally recommended management.'
  UNION ALL SELECT 'Wheat Rust','Wheat','Orange-brown pustules on leaves and stems.','Plant resistant varieties and seek local guidance on timely disease management.'
  UNION ALL SELECT 'Powdery Mildew','Many crops','White powder-like coating on leaves.','Improve airflow and use crop-appropriate locally recommended management.'
  UNION ALL SELECT 'Leaf Curl','Chili','Curled, thickened and yellowing leaves.','Monitor whiteflies, remove severely affected plants, and use healthy seedlings.'
) AS seed
WHERE NOT EXISTS (SELECT 1 FROM diseases LIMIT 1);
