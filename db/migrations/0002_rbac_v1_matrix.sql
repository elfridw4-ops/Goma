-- ==============================================================================
-- Goma — Delano Collection | Migration 0002 : Matrice RBAC V1 complète
-- Niveaux admin 0-5, Premium & Early Access, Fidélité, Signalements, Bannières
-- ==============================================================================

-- 1. Extension table users (niveaux admin 0-5, rôle opérateur relais, premium, fidélité, RGPD)
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
ALTER TABLE users
  ADD CONSTRAINT users_role_check
  CHECK (role IN ('buyer', 'vendor', 'relay_operator', 'admin', 'super_admin'));

ALTER TABLE users DROP CONSTRAINT IF EXISTS users_status_check;
ALTER TABLE users
  ADD CONSTRAINT users_status_check
  CHECK (status IN ('active', 'suspended', 'anonymized'));

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS permission_level SMALLINT NOT NULL DEFAULT 5
    CHECK (permission_level BETWEEN 0 AND 5),
  ADD COLUMN IF NOT EXISTS is_premium BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS loyalty_points INTEGER NOT NULL DEFAULT 0
    CHECK (loyalty_points >= 0),
  ADD COLUMN IF NOT EXISTS relay_point_id TEXT;

UPDATE users
SET permission_level = CASE
  WHEN role = 'super_admin' THEN 0
  WHEN role = 'admin' THEN LEAST(permission_level, 2)
  ELSE 5
END;

-- 2. Extension table products (Early Access & remises exclusives Premium)
ALTER TABLE products
  ADD COLUMN IF NOT EXISTS is_early_access BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS premium_discount_pct SMALLINT NOT NULL DEFAULT 0
    CHECK (premium_discount_pct BETWEEN 0 AND 80);

-- 3. Extension table product_reviews (badge achat vérifié + unicité 1 avis/acheteur/produit)
ALTER TABLE product_reviews
  ADD COLUMN IF NOT EXISTS verified_purchase BOOLEAN NOT NULL DEFAULT FALSE;

CREATE UNIQUE INDEX IF NOT EXISTS idx_reviews_unique_buyer_product
  ON product_reviews (product_id, buyer_uid)
  WHERE buyer_uid IS NOT NULL;

-- 4. Extension table orders (point relais, usage unique QR code, remise premium, points fidélité)
ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS pickup_point_id TEXT,
  ADD COLUMN IF NOT EXISTS qr_used_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS premium_discount_fcfa INTEGER NOT NULL DEFAULT 0 CHECK (premium_discount_fcfa >= 0),
  ADD COLUMN IF NOT EXISTS loyalty_points_earned INTEGER NOT NULL DEFAULT 0 CHECK (loyalty_points_earned >= 0);

-- 5. Extension table audit_logs (WORM hash chain + traçabilité IP)
ALTER TABLE audit_logs
  ADD COLUMN IF NOT EXISTS actor_ip TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS prev_hash TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS entry_hash TEXT NOT NULL DEFAULT '';

-- 6. Matrice granulaire des permissions administrateur (niveaux 0 à 5)
CREATE TABLE IF NOT EXISTS admin_action_permissions (
  action_key TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  required_level SMALLINT NOT NULL CHECK (required_level BETWEEN 0 AND 5),
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO admin_action_permissions (action_key, label, description, required_level) VALUES
  ('VIEW_ADMIN_OVERVIEW', 'Consulter la console admin', 'Accès en lecture aux indicateurs globaux, commandes et boutiques.', 5),
  ('MODERATE_REVIEWS', 'Modérer les avis clients', 'Masquer ou réafficher des avis non conformes.', 4),
  ('MODERATE_PRODUCTS', 'Modérer les fiches produits', 'Archiver ou suspendre une fiche produit non conforme.', 3),
  ('APPROVE_VENDOR', 'Valider / Refuser les vendeurs', 'Approuver ou suspendre les demandes d’ouverture de boutique.', 2),
  ('RESOLVE_DISPUTES', 'Résoudre les litiges commandes', 'Mettre à jour le statut ou rembourser une commande en litige.', 2),
  ('MANAGE_RELAY_POINTS', 'Gérer les points relais', 'Créer, modifier ou désactiver un point relais partenaire.', 2),
  ('MANAGE_BANNERS', 'Gérer les bannières d’accueil', 'Publier ou retirer les bannières promotionnelles publiques.', 2),
  ('SUSPEND_USER', 'Suspendre / Réactiver un compte', 'Suspension logique temporaire d’un compte utilisateur.', 2),
  ('MODERATE_PAYOUTS', 'Valider les décaissements', 'Approuver, marquer versé ou rejeter les retraits Mobile Money.', 1),
  ('EXPORT_AUDIT_LOGS', 'Exporter le journal d’audit', 'Téléchargement du journal immuable WORM pour audit.', 1),
  ('ANONYMIZE_USER', 'Anonymiser un compte (APDP)', 'Effacement des données personnelles avec conservation comptable légale.', 1),
  ('CHANGE_USER_ROLE', 'Attribuer les rôles et niveaux', 'Promotion ou rétrogradation des rôles et niveaux 0-5.', 0),
  ('UPDATE_PERMISSION_MATRIX', 'Modifier la matrice de permissions', 'Réattribution du niveau requis (réservé exclusivement au niveau 0).', 0)
ON CONFLICT (action_key) DO NOTHING;

CREATE TABLE IF NOT EXISTS permission_matrix_changes (
  id TEXT PRIMARY KEY,
  action_key TEXT NOT NULL,
  previous_level SMALLINT NOT NULL,
  new_level SMALLINT NOT NULL,
  changed_by TEXT NOT NULL,
  reason TEXT NOT NULL DEFAULT '',
  changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Signalements de confusion article (commande livrée/retirée)
CREATE TABLE IF NOT EXISTS confusion_reports (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  order_number TEXT NOT NULL,
  product_id TEXT NOT NULL,
  product_name TEXT NOT NULL,
  buyer_uid TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  shop_id TEXT,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'acknowledged', 'resolved')),
  vendor_reply TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (order_id, product_id, buyer_uid)
);

CREATE INDEX IF NOT EXISTS idx_confusion_reports_shop ON confusion_reports (shop_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_confusion_reports_buyer ON confusion_reports (buyer_uid, created_at DESC);

-- 8. Abonnements Premium
CREATE TABLE IF NOT EXISTS subscriptions (
  uid TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  plan_name TEXT NOT NULL DEFAULT 'Goma Privilège Mensuel',
  price_fcfa INTEGER NOT NULL DEFAULT 3500 CHECK (price_fcfa >= 0),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'cancelled')),
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '30 days'),
  cancelled_at TIMESTAMPTZ
);

-- 9. Points de fidélité digitale (historique)
CREATE TABLE IF NOT EXISTS loyalty_ledger (
  id TEXT PRIMARY KEY,
  uid TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  order_id TEXT,
  points_delta INTEGER NOT NULL,
  reason TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_loyalty_ledger_uid ON loyalty_ledger (uid, created_at DESC);

-- 10. Bannières d'accueil publiques
CREATE TABLE IF NOT EXISTS banners (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL DEFAULT '',
  cta_label TEXT NOT NULL DEFAULT 'Découvrir',
  target_url TEXT NOT NULL DEFAULT '/market/catalogue',
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO banners (id, title, subtitle, cta_label, target_url, active)
VALUES
  ('bnr-argile-cotonou', 'Sélection Argile & Lin — Cotonou', 'Nouveautés atelier & friperie triée à la main, retrait 0 F en point relais.', 'Explorer le catalogue', '/market/catalogue', TRUE)
ON CONFLICT (id) DO NOTHING;

-- 11. Sécurité Supabase PostgREST : RLS sur les nouvelles tables
ALTER TABLE admin_action_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE permission_matrix_changes ENABLE ROW LEVEL SECURITY;
ALTER TABLE confusion_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE loyalty_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE banners ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'banners' AND policyname = 'public_read_active_banners'
  ) THEN
    CREATE POLICY public_read_active_banners ON banners
      FOR SELECT USING (active = TRUE);
  END IF;
END $$;
