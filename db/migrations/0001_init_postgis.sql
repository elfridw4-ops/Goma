-- ==============================================================================
-- Goma — Delano Collection | Migration 0001 : PostgreSQL 16 + PostGIS
-- Compatible Supabase PostgreSQL 16 & Docker postgis/postgis:16-3.4-alpine
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ------------------------------------------------------------------------------
-- 1. Utilisateurs & RBAC (Supabase Auth UID ou JWT autonome Express)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE,
  password_hash TEXT,
  full_name TEXT NOT NULL DEFAULT 'Membre Goma',
  phone TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT 'Cotonou',
  address TEXT NOT NULL DEFAULT '',
  provider TEXT NOT NULL DEFAULT 'email' CHECK (provider IN ('google', 'email', 'phone')),
  role TEXT NOT NULL DEFAULT 'buyer' CHECK (role IN ('buyer', 'vendor', 'admin', 'super_admin')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  shop_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users (LOWER(email));
CREATE INDEX IF NOT EXISTS idx_users_role ON users (role);

-- ------------------------------------------------------------------------------
-- 2. Boutiques / Maisons partenaires (avec localisation PostGIS GEOGRAPHY Point)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS shops (
  id TEXT PRIMARY KEY,
  owner_uid TEXT REFERENCES users(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  city TEXT NOT NULL DEFAULT 'Cotonou',
  rating NUMERIC(3, 2) NOT NULL DEFAULT 5.00 CHECK (rating >= 0 AND rating <= 5),
  review_count INTEGER NOT NULL DEFAULT 0 CHECK (review_count >= 0),
  specialty TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  verified BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'pending_verification' CHECK (
    status IN ('pending_verification', 'active', 'suspended', 'rejected')
  ),
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  location GEOGRAPHY(Point, 4326),
  pickup_address TEXT NOT NULL DEFAULT '',
  pickup_hours TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_shops_status ON shops (status);
CREATE INDEX IF NOT EXISTS idx_shops_owner ON shops (owner_uid);
CREATE INDEX IF NOT EXISTS idx_shops_location_gist ON shops USING GIST (location);

-- ------------------------------------------------------------------------------
-- 3. Points Relais Bénin (Géolocalisation PostGIS ST_DWithin / ST_Distance)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS relay_points (
  id TEXT PRIMARY KEY,
  shop_id TEXT REFERENCES shops(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  city TEXT NOT NULL,
  neighborhood TEXT NOT NULL,
  address TEXT NOT NULL,
  hours TEXT NOT NULL,
  phone TEXT NOT NULL,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  location GEOGRAPHY(Point, 4326) GENERATED ALWAYS AS (
    ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography
  ) STORED,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_relay_points_location_gist ON relay_points USING GIST (location);
CREATE INDEX IF NOT EXISTS idx_relay_points_shop ON relay_points (shop_id);

-- ------------------------------------------------------------------------------
-- 4. Catalogue Produits (23 teintes textiles, stock atomique >= 0, PostGIS)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  reference TEXT NOT NULL,
  name TEXT NOT NULL,
  brand TEXT NOT NULL DEFAULT 'Delano Collection',
  shop_id TEXT NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  shop_name TEXT NOT NULL,
  owner_uid TEXT REFERENCES users(id) ON DELETE SET NULL,
  condition TEXT NOT NULL CHECK (condition IN ('neuf', 'frip')),
  segment TEXT NOT NULL CHECK (
    segment IN ('Homme', 'Femme', 'Chaussure', 'Sacs', 'Bijoux', 'Enfant', 'Accessoires')
  ),
  color TEXT CHECK (
    color IS NULL OR color IN (
      'Noir', 'Blanc', 'Ivoire', 'Gris', 'Beige', 'Sable', 'Marron', 'Cognac',
      'Argile', 'Bleu', 'Indigo', 'Vert', 'Olive', 'Jaune', 'Moutarde',
      'Orange', 'Rouge', 'Bordeaux', 'Rose', 'Violet', 'Doré', 'Argenté', 'Multicolore'
    )
  ),
  price_fcfa INTEGER NOT NULL CHECK (price_fcfa >= 100),
  material TEXT NOT NULL DEFAULT '',
  origin TEXT NOT NULL DEFAULT 'Cotonou, Bénin',
  sizes JSONB NOT NULL DEFAULT '[]'::jsonb,
  stock_count INTEGER NOT NULL DEFAULT 1 CHECK (stock_count >= 0),
  is_unique_piece BOOLEAN NOT NULL DEFAULT FALSE,
  is_new_arrival BOOLEAN NOT NULL DEFAULT FALSE,
  is_best_seller BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
  images JSONB NOT NULL DEFAULT '[]'::jsonb,
  image_blur_map JSONB NOT NULL DEFAULT '{}'::jsonb,
  description TEXT NOT NULL DEFAULT '',
  geo_city TEXT NOT NULL DEFAULT 'Cotonou',
  pickup_point_id TEXT,
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  location GEOGRAPHY(Point, 4326),
  payment_methods JSONB NOT NULL DEFAULT '["mtn_money","moov_money","cod","card"]'::jsonb,
  featured_note TEXT,
  published_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_products_status_published ON products (status, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_products_segment_condition ON products (segment, condition);
CREATE INDEX IF NOT EXISTS idx_products_shop ON products (shop_id);
CREATE INDEX IF NOT EXISTS idx_products_location_gist ON products USING GIST (location);

-- ------------------------------------------------------------------------------
-- 5. Avis Clients Vérifiés
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS product_reviews (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  buyer_uid TEXT REFERENCES users(id) ON DELETE SET NULL,
  author TEXT NOT NULL,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT NOT NULL,
  date_label TEXT NOT NULL DEFAULT 'À l''instant',
  status TEXT NOT NULL DEFAULT 'visible' CHECK (status IN ('visible', 'hidden')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reviews_product_visible ON product_reviews (product_id, status, created_at DESC);

-- ------------------------------------------------------------------------------
-- 6. Favoris & Profil Mon Dressing (Alertes stock réservées aux connectés)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS wishlists (
  uid TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  product_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS dressing_profiles (
  uid TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  preferred_sizes JSONB NOT NULL DEFAULT '[]'::jsonb,
  preferred_neighborhood_id TEXT DEFAULT 'haie-vive',
  recently_viewed_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  restock_alert_product_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 7. Commandes & Lignes de Commande (Intégrité transactionnelle & FedaPay)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  order_number TEXT UNIQUE NOT NULL,
  buyer_uid TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  seller_uids JSONB NOT NULL DEFAULT '[]'::jsonb,
  shop_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  customer_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  city TEXT NOT NULL,
  address TEXT NOT NULL,
  delivery_mode TEXT NOT NULL DEFAULT 'delivery' CHECK (delivery_mode IN ('delivery', 'pickup')),
  payment_method TEXT NOT NULL CHECK (payment_method IN ('mtn_money', 'moov_money', 'cod', 'card')),
  payment_status TEXT NOT NULL DEFAULT 'pending' CHECK (
    payment_status IN ('pending', 'paid', 'cod_confirmed', 'failed', 'refunded')
  ),
  fulfillment_status TEXT NOT NULL DEFAULT 'pending' CHECK (
    fulfillment_status IN ('pending', 'preparing', 'shipped', 'delivered', 'cancelled', 'disputed')
  ),
  fedapay_transaction_id TEXT,
  qr_token TEXT NOT NULL,
  sms_preview TEXT,
  sms_sent BOOLEAN NOT NULL DEFAULT FALSE,
  subtotal_fcfa INTEGER NOT NULL CHECK (subtotal_fcfa >= 0),
  shipping_fcfa INTEGER NOT NULL CHECK (shipping_fcfa >= 0),
  total_fcfa INTEGER NOT NULL CHECK (total_fcfa >= 0),
  item_count INTEGER NOT NULL CHECK (item_count >= 1),
  estimated_delivery TEXT NOT NULL,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_orders_buyer ON orders (buyer_uid, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_number ON orders (order_number);
CREATE INDEX IF NOT EXISTS idx_orders_seller_uids_gin ON orders USING GIN (seller_uids);

CREATE TABLE IF NOT EXISTS order_items (
  id BIGSERIAL PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  shop_id TEXT REFERENCES shops(id) ON DELETE SET NULL,
  product_name TEXT NOT NULL,
  selected_size TEXT NOT NULL,
  unit_price_fcfa INTEGER NOT NULL CHECK (unit_price_fcfa >= 0),
  quantity INTEGER NOT NULL CHECK (quantity >= 1),
  is_unique_piece BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items (order_id);

-- ------------------------------------------------------------------------------
-- 8. Demandes de Décaissement Vendeurs (MTN Money / Moov Money)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS payout_requests (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  owner_uid TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  amount_fcfa INTEGER NOT NULL CHECK (amount_fcfa >= 1000),
  mobile_money_number TEXT NOT NULL,
  provider TEXT NOT NULL CHECK (provider IN ('mtn_money', 'moov_money')),
  status TEXT NOT NULL DEFAULT 'requested' CHECK (
    status IN ('requested', 'approved', 'paid', 'rejected')
  ),
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payouts_owner ON payout_requests (owner_uid, created_at DESC);

-- ------------------------------------------------------------------------------
-- 9. Journal d'Audit RBAC (Traçabilité Admin & Super Admin)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  actor_uid TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  target_collection TEXT NOT NULL DEFAULT '',
  target_id TEXT NOT NULL DEFAULT '',
  details TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs (created_at DESC);

-- ------------------------------------------------------------------------------
-- 10. Sécurité Supabase PostgREST : activation RLS par défaut (accès exclusif API)
-- ------------------------------------------------------------------------------
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE shops ENABLE ROW LEVEL SECURITY;
ALTER TABLE relay_points ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE wishlists ENABLE ROW LEVEL SECURITY;
ALTER TABLE dressing_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE payout_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- Lectures publiques sûres uniquement pour le catalogue publié et les boutiques actives
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'products' AND policyname = 'public_read_published_products'
  ) THEN
    CREATE POLICY public_read_published_products ON products
      FOR SELECT USING (status = 'published');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'shops' AND policyname = 'public_read_active_shops'
  ) THEN
    CREATE POLICY public_read_active_shops ON shops
      FOR SELECT USING (status = 'active');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'relay_points' AND policyname = 'public_read_relay_points'
  ) THEN
    CREATE POLICY public_read_relay_points ON relay_points
      FOR SELECT USING (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'product_reviews' AND policyname = 'public_read_visible_reviews'
  ) THEN
    CREATE POLICY public_read_visible_reviews ON product_reviews
      FOR SELECT USING (status = 'visible');
  END IF;
END $$;
