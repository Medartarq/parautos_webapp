UPDATE insurer_rates r
JOIN insurers i ON i.id = r.insurer_id
SET
  r.hh_planchado = CASE i.code
    WHEN 'PACIFICO' THEN 17
    WHEN 'MAPFRE' THEN 15
    WHEN 'RIMAC' THEN 12
    WHEN 'QUALITAS' THEN 12
    WHEN 'LA_POSITIVA' THEN 14
    ELSE r.hh_planchado
  END,
  r.hh_mecanica = CASE i.code
    WHEN 'PACIFICO' THEN 17
    WHEN 'MAPFRE' THEN 15
    WHEN 'RIMAC' THEN 12
    WHEN 'QUALITAS' THEN 12
    WHEN 'LA_POSITIVA' THEN 14
    ELSE r.hh_mecanica
  END,
  r.pano_pintura = CASE i.code
    WHEN 'PACIFICO' THEN 0.60
    WHEN 'MAPFRE' THEN 0.60
    WHEN 'RIMAC' THEN 0.50
    WHEN 'QUALITAS' THEN 0.50
    WHEN 'LA_POSITIVA' THEN 0.60
    ELSE r.pano_pintura
  END
WHERE r.currency = 'USD';
