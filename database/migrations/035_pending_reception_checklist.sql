ALTER TABLE receptions
  ADD COLUMN checklist_pending TINYINT(1) NOT NULL DEFAULT 0,
  ADD COLUMN checklist_pending_consent_at DATETIME(6) NULL,
  ADD CONSTRAINT chk_receptions_checklist_pending CHECK (checklist_pending IN (0, 1));
