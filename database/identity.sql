CREATE TABLE IF NOT EXISTS identity_checks (
 user_id BIGINT UNSIGNED PRIMARY KEY,
 payload TEXT NOT NULL,
 tckn_last_four CHAR(4) NOT NULL,
 status ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
 version INT UNSIGNED NOT NULL DEFAULT 1,
 submitted_at DATETIME NOT NULL,
 consent_at DATETIME NOT NULL,
 reviewed_at DATETIME NULL,
 reviewed_by BIGINT UNSIGNED NULL,
 review_note VARCHAR(300) NULL,
 FOREIGN KEY(user_id) REFERENCES users(id),
 FOREIGN KEY(reviewed_by) REFERENCES users(id),
 INDEX(status,submitted_at)
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS identity_audit (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 user_id BIGINT UNSIGNED NOT NULL,
 actor_id BIGINT UNSIGNED NOT NULL,
 event VARCHAR(40) NOT NULL,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(user_id) REFERENCES users(id),
 FOREIGN KEY(actor_id) REFERENCES users(id),
 INDEX(user_id,created_at)
) ENGINE=InnoDB;
