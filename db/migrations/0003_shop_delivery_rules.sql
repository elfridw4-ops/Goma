-- ==============================================================================
-- Goma — Delano Collection | Migration 0003 : Seuils & frais de livraison par boutique
-- Chaque vendeur configure ses propres frais de livraison et son seuil gratuit
-- ==============================================================================

ALTER TABLE shops
  ADD COLUMN IF NOT EXISTS delivery_fee_fcfa INTEGER NOT NULL DEFAULT 1000
    CHECK (delivery_fee_fcfa >= 0 AND delivery_fee_fcfa <= 50000),
  ADD COLUMN IF NOT EXISTS free_shipping_threshold_fcfa INTEGER DEFAULT 25000
    CHECK (free_shipping_threshold_fcfa IS NULL OR free_shipping_threshold_fcfa >= 0);

UPDATE shops
SET delivery_fee_fcfa = 1000, free_shipping_threshold_fcfa = 20000
WHERE id = 'shop-chic-frip';

UPDATE shops
SET delivery_fee_fcfa = 1000, free_shipping_threshold_fcfa = 25000
WHERE id = 'shop-atelier-haie-vive';

UPDATE shops
SET delivery_fee_fcfa = 1500, free_shipping_threshold_fcfa = 30000
WHERE id = 'shop-atelier-calavi';
