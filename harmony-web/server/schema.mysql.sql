CREATE DATABASE IF NOT EXISTS harmony_chapter CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE harmony_chapter;

CREATE TABLE IF NOT EXISTS members (
  member_id INT AUTO_INCREMENT PRIMARY KEY,
  member_code VARCHAR(20) NOT NULL UNIQUE,
  first_name VARCHAR(100) NOT NULL,
  last_name VARCHAR(100) NOT NULL,
  `position` VARCHAR(60) NOT NULL DEFAULT 'Member',
  contact_number VARCHAR(30) NULL,
  date_joined DATE NULL,
  status ENUM('active','inactive') NOT NULL DEFAULT 'active',
  qr_code VARCHAR(100) NOT NULL UNIQUE,
  batch VARCHAR(100) NULL,
  nickname VARCHAR(60) NULL,
  transferred_from VARCHAR(100) NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS users (
  user_id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(50) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('admin','member') NOT NULL DEFAULT 'member',
  member_id INT NOT NULL UNIQUE,
  FOREIGN KEY (member_id) REFERENCES members(member_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS events (
  event_id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(200) NOT NULL,
  event_type ENUM('Meeting','Event','Community Service') NOT NULL DEFAULT 'Meeting',
  event_date DATE NOT NULL,
  venue VARCHAR(200) NULL,
  description TEXT NULL,
  contribution_amount DECIMAL(12,2) NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS files (
  file_id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255) NULL,
  data LONGTEXT NOT NULL,
  owner_user_id INT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS event_posts (
  post_id INT AUTO_INCREMENT PRIMARY KEY,
  event_id INT NULL,
  post_type ENUM('Meeting','Event','Community Service') NOT NULL DEFAULT 'Event',
  title VARCHAR(200) NULL,
  caption TEXT NOT NULL,
  post_date DATE NOT NULL,
  posted_by INT NULL,
  FOREIGN KEY (event_id) REFERENCES events(event_id) ON DELETE SET NULL,
  FOREIGN KEY (posted_by) REFERENCES users(user_id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS post_photos (
  photo_id INT AUTO_INCREMENT PRIMARY KEY,
  post_id INT NOT NULL,
  file_path VARCHAR(30) NOT NULL,
  upload_date DATETIME NOT NULL,
  FOREIGN KEY (post_id) REFERENCES event_posts(post_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS contributions (
  contribution_id INT AUTO_INCREMENT PRIMARY KEY,
  member_id INT NOT NULL,
  event_id INT NOT NULL,
  amount DECIMAL(12,2) NOT NULL,
  date_received DATE NOT NULL,
  payment_method ENUM('Cash','GCash') NOT NULL DEFAULT 'Cash',
  status ENUM('pending','received') NOT NULL DEFAULT 'pending',
  remarks VARCHAR(500) NULL,
  FOREIGN KEY (member_id) REFERENCES members(member_id) ON DELETE CASCADE,
  FOREIGN KEY (event_id) REFERENCES events(event_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS payment_proofs (
  proof_id INT AUTO_INCREMENT PRIMARY KEY,
  contribution_id INT NOT NULL,
  gcash_reference_no VARCHAR(30) NULL,
  file_path VARCHAR(30) NULL,
  upload_date DATETIME NOT NULL,
  FOREIGN KEY (contribution_id) REFERENCES contributions(contribution_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS expense_categories (
  category_id INT AUTO_INCREMENT PRIMARY KEY,
  category_name VARCHAR(100) NOT NULL UNIQUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS expenses (
  expense_id INT AUTO_INCREMENT PRIMARY KEY,
  event_id INT NOT NULL,
  category_id INT NULL,
  store_name VARCHAR(200) NULL,
  item_description TEXT NULL,
  amount DECIMAL(12,2) NOT NULL,
  expense_date DATE NOT NULL,
  purpose VARCHAR(300) NULL,
  FOREIGN KEY (event_id) REFERENCES events(event_id) ON DELETE CASCADE,
  FOREIGN KEY (category_id) REFERENCES expense_categories(category_id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS receipts (
  receipt_id INT AUTO_INCREMENT PRIMARY KEY,
  expense_id INT NOT NULL,
  file_name VARCHAR(255) NULL,
  file_path VARCHAR(30) NOT NULL,
  extracted_text MEDIUMTEXT NULL,
  upload_date DATETIME NOT NULL,
  FOREIGN KEY (expense_id) REFERENCES expenses(expense_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS attendance (
  attendance_id INT AUTO_INCREMENT PRIMARY KEY,
  member_id INT NOT NULL,
  event_id INT NOT NULL,
  status ENUM('present','absent','excused') NOT NULL,
  time_in DATETIME NULL,
  scanned_by INT NULL,
  UNIQUE KEY uq_member_event (member_id, event_id),
  FOREIGN KEY (member_id) REFERENCES members(member_id) ON DELETE CASCADE,
  FOREIGN KEY (event_id) REFERENCES events(event_id) ON DELETE CASCADE,
  FOREIGN KEY (scanned_by) REFERENCES users(user_id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS excuse_letters (
  excuse_id INT AUTO_INCREMENT PRIMARY KEY,
  member_id INT NOT NULL,
  event_id INT NOT NULL,
  reason TEXT NOT NULL,
  file_path VARCHAR(30) NULL,
  date_submitted DATETIME NOT NULL,
  status ENUM('pending','approved','declined') NOT NULL DEFAULT 'pending',
  reviewed_by INT NULL,
  FOREIGN KEY (member_id) REFERENCES members(member_id) ON DELETE CASCADE,
  FOREIGN KEY (event_id) REFERENCES events(event_id) ON DELETE CASCADE,
  FOREIGN KEY (reviewed_by) REFERENCES users(user_id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS settings (
  setting_key VARCHAR(50) PRIMARY KEY,
  setting_value VARCHAR(255) NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
