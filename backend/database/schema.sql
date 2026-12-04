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
  role ENUM('farmer','agronomist','admin') NOT NULL DEFAULT 'farmer',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS diseases (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(160) NOT NULL,
  crop VARCHAR(120) NOT NULL,
  symptoms TEXT NOT NULL,
  treatment TEXT NOT NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS posts (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  title VARCHAR(180) NOT NULL,
  body TEXT NOT NULL,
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
  district VARCHAR(80) NOT NULL,
  price DECIMAL(12,2) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_products_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_products_filters (type,district,price)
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
