-- ==============================================================================
-- Goma (Delano Collection) — Migration 0005 : Catalogue Marketplace Multi-Univers
-- Permet la publication et l'amorçage de produits variés (Maison & Déco,
-- Beauté & Soin, Électronique, Sport & Loisirs, et catégories personnalisées)
-- sans bloquer sur l'ancienne liste fermée de 7 rayons mode.
-- ==============================================================================

DO $$
DECLARE
  c_name TEXT;
BEGIN
  FOR c_name IN
    SELECT con.conname
    FROM pg_constraint con
    JOIN pg_class rel ON rel.oid = con.conrelid
    WHERE rel.relname = 'products'
      AND con.contype = 'c'
      AND pg_get_constraintdef(con.oid) ILIKE '%segment%'
  LOOP
    EXECUTE format('ALTER TABLE products DROP CONSTRAINT IF EXISTS %I', c_name);
  END LOOP;
END $$;

ALTER TABLE products
  DROP CONSTRAINT IF EXISTS chk_products_segment_non_empty;

ALTER TABLE products
  ADD CONSTRAINT chk_products_segment_non_empty
  CHECK (char_length(btrim(segment)) BETWEEN 2 AND 48);
