ALTER TABLE quote_versions ADD COLUMN apply_igv TINYINT(1) NOT NULL DEFAULT 1;
ALTER TABLE independent_quotes ADD COLUMN apply_igv TINYINT(1) NOT NULL DEFAULT 0;
ALTER TABLE quote_drafts ADD COLUMN apply_igv TINYINT(1) NOT NULL DEFAULT 1;
UPDATE quote_drafts d JOIN service_orders o ON o.id = d.order_id SET d.apply_igv = 0 WHERE o.modality = 'PARTICULAR';
