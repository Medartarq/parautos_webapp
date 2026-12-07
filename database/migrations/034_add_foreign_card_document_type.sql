ALTER TABLE clients
  MODIFY COLUMN document_type ENUM('DNI', 'RUC', 'CE') NOT NULL;
