-- Typed notification center. Operational alerts are derived from current state
-- at read time; parts events are persisted as an auditable trail. Dismissals
-- are per user and never remove the underlying operational record.
CREATE TABLE notifications (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  notification_key VARCHAR(191) NOT NULL,
  category ENUM('ORDENES','DIAGNOSTICO','COTIZACIONES','REPUESTOS','CONTROL') NOT NULL,
  event_type VARCHAR(60) NOT NULL,
  severity ENUM('INFO','WARNING','CRITICAL','SUCCESS') NOT NULL DEFAULT 'INFO',
  title VARCHAR(180) NOT NULL,
  message VARCHAR(500) NULL,
  entity_type VARCHAR(40) NULL,
  entity_id BIGINT UNSIGNED NULL,
  order_id BIGINT UNSIGNED NULL,
  parts_request_id BIGINT UNSIGNED NULL,
  parts_request_line_id BIGINT UNSIGNED NULL,
  assignee_user_id BIGINT UNSIGNED NULL,
  metadata JSON NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  UNIQUE KEY uq_notifications_key (notification_key),
  KEY idx_notifications_category (category, created_at),
  KEY idx_notifications_assignee (assignee_user_id, created_at),
  KEY idx_notifications_order (order_id),
  KEY idx_notifications_parts_request (parts_request_id),
  CONSTRAINT fk_notifications_assignee FOREIGN KEY (assignee_user_id) REFERENCES users(id),
  CONSTRAINT fk_notifications_order FOREIGN KEY (order_id) REFERENCES service_orders(id) ON DELETE SET NULL,
  CONSTRAINT fk_notifications_parts_request FOREIGN KEY (parts_request_id) REFERENCES parts_requests(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE notification_dismissals (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  notification_key VARCHAR(191) NOT NULL,
  dismissed_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  UNIQUE KEY uq_notification_dismissals_user_key (user_id, notification_key),
  KEY idx_notification_dismissals_key (notification_key),
  CONSTRAINT fk_notification_dismissals_user FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
