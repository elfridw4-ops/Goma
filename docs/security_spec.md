# Security Specification — Goma Marketplace (Firestore & API)

## Phase 0: Architectural Invariants

1. **Authentication Gate**: All private user profiles (`users/{uid}/private/info`), orders, payouts, wishlists, vendor writes, and admin writes require `request.auth != null` (Firebase Auth).
2. **RBAC Role Assignment & Escalation Prevention**:
   - Client self-registration on `users/{uid}` is strictly constrained to `role == 'buyer'` and `status == 'active'`.
   - `admin` and `super_admin` privileges live exclusively in `admins/{uid}` (plus bootstrap Super Admin email `gil412615@gmail.com` with `email_verified == true`) and can only be mutated by a `super_admin`.
   - `vendor` promotion requires an `admin` or `super_admin` approving a `shops/{shopId}` request (changing `shop.status` to `'active'` and user `role` to `'vendor'`).
3. **PII Isolation**:
   - Email, phone number, city, and delivery street address live in `/users/{uid}/private/info` (strictly readable only by `uid == request.auth.uid` or `isAdmin()`).
   - `orders/{orderId}` is never publicly readable; only `buyerUid`, `isAdmin()`, or `sellerUids` listed on the order may read it.
4. **Atomic Stock Decrement Integrity**:
   - Buyers executing checkout in a Firestore `runTransaction` may update `products/{productId}` **exclusively** on `['stockCount', 'updatedAt']`, only when `resource.data.status == 'published'`, and only to decrement `stockCount` strictly (`0 <= request.resource.data.stockCount < resource.data.stockCount`).
   - Buyers cannot alter product price, name, owner, or status.
5. **Immutable Audit Trail**:
   - `/audit_logs/{logId}` denies `update` and `delete` unconditionally (`if false`).
6. **Secret & Webhook Boundaries**:
   - `GEMINI_API_KEY`, `FEDAPAY_SECRET_KEY`, `FEDAPAY_WEBHOOK_SECRET`, and `RESEND_API_KEY` remain strictly server-side (`process.env`).
   - `/api/webhooks/fedapay` verifies HMAC signature over the raw body before trusting payment confirmation.

## Dirty Dozen Threat Matrix

| Vector | Attack Scenario | Rule / Server Control | Expected Result |
|---|---|---|---|
| D1: Role Escalation | Buyer updates own `users/{uid}` with `{ role: 'admin' }` | `users/{uid}` update denies modifying `role` or `status` unless `isAdmin()` | DENY |
| D2: Unauthenticated Read PII | Anonymous reads `/users/{uid}/private/info` or `/orders/{id}` | `isSignedIn() && (isOwner(uid) || isAdmin())` | DENY |
| D3: Cross-Shop Product Tamper | Vendor A attempts to edit or archive Vendor B's product | `resource.data.ownerUid == request.auth.uid` check | DENY |
| D4: Negative Stock / Price Tamper | Buyer sends `stockCount: -5` or changes `priceFcfa: 1` during checkout | Transaction rule locks `affectedKeys().hasOnly(['stockCount', 'updatedAt'])` and `stockCount >= 0` | DENY |
| D5: Fake Order Payment Mark | Buyer creates order with `paymentStatus: 'paid'` directly for MTN/Moov/Card | Create rule enforces `paymentStatus == 'pending'` (for online) or `'cod_confirmed'` (strictly when `paymentMethod == 'cod'`) | DENY |
| D6: Draft Product Exposure | Anonymous queries unpublished/archived product | `read` allows `status == 'published'` or owner/admin only | DENY |
| D7: Self-Approving Shop | Applicant creates `shops/{id}` with `verified: true, status: 'active'` | Shop creation requires `verified == false && status == 'pending_verification'` | DENY |
| D8: Self-Approving Payout | Vendor updates `payouts/{id}` to `status: 'paid'` | Only `isAdmin()` may transition `payouts` status | DENY |
| D9: Audit Log Deletion | Compromised admin attempts `delete` on `/audit_logs/{id}` | `allow update, delete: if false;` | DENY |
| D10: Review Rating Injection | User submits rating `99` or impersonates another `buyerUid` | `rating is int && rating >= 1 && rating <= 5 && buyerUid == request.auth.uid` | DENY |
| D11: Mass Collection Dump | Anonymous lists `/users` or `/payouts` or `/audit_logs` | Explicit ownership / admin gating on read | DENY |
| D12: Admin Impersonation | User signs up with unverified email matching admin pattern | Bootstrap checks `request.auth.token.email == 'gil412615@gmail.com' && request.auth.token.email_verified == true` | DENY |

---

## Phase 1: Matrice RBAC V1 (PostgreSQL + Express + Redis)

1. **6 Rôles & Niveaux Admin `0..5`**:
   - Rôles : `visitor`, `buyer`, `vendor`, `relay_operator`, `admin`, `super_admin`.
   - Hiérarchie dynamique `admin_action_permissions` (`0` = pouvoir maximal `gil412615@gmail.com` / `super_admin`, `5` = accès admin le plus restreint).
   - Règle d'héritage `user_level <= required_level` vérifiée côté serveur via `requireAdminAction(actionKey)`. Les actions `UPDATE_PERMISSION_MATRIX` et `CHANGE_USER_ROLE` restent strictement verrouillées au niveau `0`.
2. **Contrôles Anti-IDOR Serveur Stricts**:
   - `PATCH /api/orders/:orderId/fulfillment` : transitions filtrées par `canTransitionOrderFulfillment` (acheteur uniquement `cancelled` avant paiement ou `disputed` après expédition ; vendeur bloqué sur `delivered` si `deliveryMode === 'pickup'` ; opérateur relais limité à `pickup` payé/cod_confirmed).
   - `POST /api/vendor/products` & `PATCH /api/vendor/products/:productId/archive` : vérification de propriété `shop.ownerUid === actor.uid`, `product.ownerUid === actor.uid` et `shop.status === 'active'`.
   - `POST /api/vendor/payouts` : propriété de boutique + contrôle du solde disponible réel (`availableBalanceFcfa`).
   - `POST /api/products/:productId/reviews` : exige au moins une commande livrée contenant le produit (`verifiedPurchase`) et 1 avis maximum par couple acheteur/produit.
3. **Protection Sessions, Force-Brute & Minimisation PII**:
   - Verrouillage progressif `423 Locked` après `3` échecs (`15 min`) puis `5+` échecs (`60 min`), révocation immédiate des jetons par `jti` sur `POST /api/auth/logout`, plafond de `2` sessions concurrentes pour `vendor` et `relay_operator`.
   - Masquage du téléphone acheteur (`•••• XXXX`) et de l'adresse de retrait pour vendeurs et opérateurs relais (`minimizeOrderForVendor` / `minimizeOrderForRelay`).
   - Signature HMAC-SHA256 et usage unique (`qr_used_at`) des QR codes de retrait sur `POST /api/relay/scan`.
4. **Conformité APDP Bénin & Audit WORM Chaîné**:
   - Self-service `GET /api/users/me/export` et `POST /api/users/me/anonymize` (révocation de session + préservation comptable légale des lignes `orders`).
   - Journal `audit_logs` en append-only muni de `prev_hash` et `entry_hash` SHA-256 chaînés exportable via `GET /api/admin/audit-logs/export`.
5. **Rapports Administratifs & Financiers en Lecture Seule (`0004_admin_financial_reports.sql`)**:
   - `POST /api/admin/reports/generate` et `POST /api/admin/reports/export-audit` protégés par `GENERATE_ADMIN_REPORTS` (défaut niveau `2`, interdit aux acheteurs/vendeurs/relais) sans jamais muter les commandes, paiements, remboursements ou reversements.
   - Verrouillage serveur non assouplissable de `VIEW_REPORT_PII` (`permissionLevel <= 1`) : les administrateurs de niveaux `2` à `5` reçoivent systématiquement des références masquées (`piiMode: 'restricted_masked'`), et aucun secret PSP, numéro complet de carte/Mobile Money ou jeton QR n'est transmis.
   - Neutralisation anti-injection de formules CSV (`sanitizeCsvCell`) et journalisation WORM des générations/exports sans recopie de données personnelles ou montants détaillés.

