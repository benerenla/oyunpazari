ALTER TABLE seller_payouts
 MODIFY iban_payload TEXT NULL,
 MODIFY holder_name VARCHAR(120) NULL,
 MODIFY status ENUM('awaiting_bank','awaiting_buyer','queued','blocked','paid','cancelled') NOT NULL DEFAULT 'awaiting_buyer',
 MODIFY deadline_at DATETIME NULL;
