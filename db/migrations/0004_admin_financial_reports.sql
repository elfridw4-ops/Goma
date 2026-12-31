-- ==============================================================================
-- Goma — Delano Collection | Migration 0004 : Rapports administratifs & financiers
-- Tables de traçabilité serveur : paiements, statuts commandes, remboursements,
-- validations, allocations de commissions et justifications de reversement.
-- ==============================================================================

-- 1. Nouvelles actions RBAC dans admin_action_permissions
INSERT INTO admin_action_permissions (action_key, label, description, required_level) VALUES
  (
    'GENERATE_ADMIN_REPORTS',
    'Générer les rapports administratifs & financiers',
    'Génération et export PDF/CSV en lecture seule des 6 rapports financiers et journaux.',
    2
  ),
  (
    'VIEW_REPORT_PII',
    'Données personnelles non masquées (rapports)',
    'Accès aux identifiants et coordonnées non masqués dans les rapports (strictement niveaux 0-1).',
    1
  )
ON CONFLICT (action_key) DO NOTHING;

-- 2. Colonnes de justification externe sur payout_requests
ALTER TABLE payout_requests
  ADD COLUMN IF NOT EXISTS external_ref TEXT,
  ADD COLUMN IF NOT EXISTS confirmed_at TIMESTAMPTZ;

-- 3. Transactions de paiement vérifiées côté serveur (rapprochement & rapport journalier)
CREATE TABLE IF NOT EXISTS payment_transactions (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL,
  order_number TEXT NOT NULL,
  provider TEXT NOT NULL DEFAULT 'fedapay' CHECK (provider IN ('fedapay', 'cod_declared')),
  provider_tx_id TEXT,
  payment_method TEXT NOT NULL CHECK (payment_method IN ('mtn_money', 'moov_money', 'cod', 'card')),
  expected_amount_fcfa INTEGER NOT NULL CHECK (expected_amount_fcfa >= 0),
  confirmed_amount_fcfa INTEGER,
  currency TEXT NOT NULL DEFAULT 'FCFA',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'cod_confirmed', 'failed', 'refunded')),
  verification_source TEXT NOT NULL DEFAULT 'order_init'
    CHECK (verification_source IN ('webhook', 'polling', 'checkout_sync', 'order_init', 'manual_admin')),
  dedup_key TEXT UNIQUE,
  confirmed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payment_tx_order ON payment_transactions (order_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payment_tx_confirmed ON payment_transactions (confirmed_at DESC);

-- 4. Historique chronologique des statuts de commandes (journal des annulations & décisions)
CREATE TABLE IF NOT EXISTS order_status_events (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL,
  order_number TEXT NOT NULL,
  shop_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  pickup_point_id TEXT,
  previous_status TEXT,
  new_status TEXT NOT NULL CHECK (new_status IN ('pending', 'preparing', 'shipped', 'delivered', 'cancelled', 'disputed')),
  origin TEXT NOT NULL DEFAULT 'system' CHECK (origin IN ('buyer', 'vendor', 'relay_operator', 'admin', 'system')),
  actor_uid TEXT,
  actor_role TEXT,
  reason TEXT,
  payment_status_at_event TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_order_status_events_order ON order_status_events (order_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_order_status_events_status ON order_status_events (new_status, created_at DESC);

-- 5. Registre des remboursements totaux / partiels et journal de validation
CREATE TABLE IF NOT EXISTS refund_records (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL,
  order_number TEXT NOT NULL,
  payment_tx_id TEXT,
  refund_type TEXT NOT NULL DEFAULT 'total' CHECK (refund_type IN ('total', 'partial')),
  reason TEXT,
  initial_paid_fcfa INTEGER NOT NULL DEFAULT 0 CHECK (initial_paid_fcfa >= 0),
  requested_fcfa INTEGER NOT NULL DEFAULT 0 CHECK (requested_fcfa >= 0),
  executed_fcfa INTEGER NOT NULL DEFAULT 0 CHECK (executed_fcfa >= 0),
  currency TEXT NOT NULL DEFAULT 'FCFA',
  status TEXT NOT NULL DEFAULT 'requested' CHECK (status IN ('requested', 'approved', 'rejected', 'executed')),
  requested_by_uid TEXT,
  requested_by_role TEXT,
  validated_by_uid TEXT,
  validated_at TIMESTAMPTZ,
  executed_at TIMESTAMPTZ,
  provider_refund_ref TEXT,
  pdf_notice_ref TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_refund_records_order ON refund_records (order_id, created_at DESC);

CREATE TABLE IF NOT EXISTS refund_validation_events (
  id TEXT PRIMARY KEY,
  refund_id TEXT NOT NULL REFERENCES refund_records(id) ON DELETE CASCADE,
  actor_uid TEXT,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('requested', 'approved', 'rejected', 'executed', 'status_updated')),
  previous_status TEXT,
  new_status TEXT NOT NULL,
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_refund_validation_events_refund ON refund_validation_events (refund_id, created_at ASC);

-- 6. Allocations de commissions marketplace par commande / boutique
CREATE TABLE IF NOT EXISTS commission_allocations (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL,
  order_number TEXT NOT NULL,
  shop_id TEXT NOT NULL,
  payment_tx_id TEXT,
  base_amount_fcfa INTEGER NOT NULL CHECK (base_amount_fcfa >= 0),
  rate_applied_label TEXT,
  commission_initial_fcfa INTEGER NOT NULL DEFAULT 0,
  adjustment_fcfa INTEGER NOT NULL DEFAULT 0,
  commission_net_fcfa INTEGER NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'FCFA',
  status TEXT NOT NULL DEFAULT 'calculated' CHECK (status IN ('calculated', 'attributed', 'collected', 'cancelled')),
  attributed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  collected_at TIMESTAMPTZ,
  note TEXT
);

CREATE INDEX IF NOT EXISTS idx_commission_alloc_shop ON commission_allocations (shop_id, attributed_at DESC);

-- 7. Sécurité RLS (aucune lecture publique directe, accès via backend sécurisé)
ALTER TABLE payment_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_status_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE refund_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE refund_validation_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE commission_allocations ENABLE ROW LEVEL SECURITY;
