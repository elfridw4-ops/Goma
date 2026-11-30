import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Heart,
  Loader2,
  LogOut,
  Package,
  Shield,
  Smartphone,
  Sparkles,
  Store,
  User,
} from 'lucide-react';
import { AUTH_LOOKBOOK_IMAGE } from '../../data/catalog';
import type {
  FulfillmentStatus,
  OrderConfirmation,
  Product,
  Shop,
  UserSession,
} from '../../types/marketplace';
import {
  BENIN_CITIES,
  PAYMENT_METHOD_LABELS,
  formatPriceFcfa,
} from '../../utils/marketplaceLogic';
import { PWAInstallButton } from '../pwa/PWAInstallButton';
import { ResilientImage } from '../ResilientImage';
import { ProductCard } from './ProductCard';

interface MarketAccountViewProps {
  session: UserSession | null;
  orders: OrderConfirmation[];
  shops: Shop[];
  wishlistedProducts: Product[];
  wishlistIds: string[];
  onToggleWishlist: (productId: string) => void;
  onGoLogin: () => void;
  onSignOut: () => Promise<void>;
  onSelectProduct: (product: Product) => void;
  onGoAssistant: (tab: 'buyer' | 'seller') => void;
  onGoVendor: () => void;
  onGoAdmin: () => void;
  onUpdateProfile: (profile: {
    fullName: string;
    phone: string;
    city: string;
    address: string;
  }) => Promise<void>;
  onBuyerOrderAction: (
    orderId: string,
    nextStatus: Extract<FulfillmentStatus, 'cancelled' | 'disputed'>,
  ) => Promise<void>;
  onApplyVendor: (params: {
    name: string;
    city: string;
    specialty: string;
    description: string;
    phone: string;
  }) => Promise<Shop>;
}

const FULFILLMENT_LABELS: Record<FulfillmentStatus, string> = {
  pending: 'En attente',
  preparing: 'En préparation',
  shipped: 'En livraison',
  delivered: 'Livrée / Retirée',
  cancelled: 'Annulée',
  disputed: 'Litige ouvert',
};

export function MarketAccountView({
  session,
  orders,
  shops,
  wishlistedProducts,
  wishlistIds,
  onToggleWishlist,
  onGoLogin,
  onSignOut,
  onSelectProduct,
  onGoAssistant,
  onGoVendor,
  onGoAdmin,
  onUpdateProfile,
  onBuyerOrderAction,
  onApplyVendor,
}: MarketAccountViewProps) {
  const [activeTab, setActiveTab] = useState<
    'profile' | 'favorites' | 'orders' | 'become_vendor'
  >('favorites');

  // Profile state
  const [fullName, setFullName] = useState(session?.fullName || '');
  const [phone, setPhone] = useState(session?.phone || '');
  const [city, setCity] = useState(session?.city || 'Cotonou');
  const [address, setAddress] = useState(session?.address || '');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState<string | null>(null);

  // Order action loading state
  const [orderBusyId, setOrderBusyId] = useState<string | null>(null);
  const [orderFeedback, setOrderFeedback] = useState<string | null>(null);

  // Become vendor form state
  const [shopName, setShopName] = useState('');
  const [shopCity, setShopCity] = useState('Cotonou');
  const [shopSpecialty, setShopSpecialty] = useState(
    'Friperie sélection & prêt-à-porter',
  );
  const [shopDescription, setShopDescription] = useState('');
  const [shopPhone, setShopPhone] = useState(session?.phone || '');
  const [vendorApplying, setVendorApplying] = useState(false);
  const [vendorFeedback, setVendorFeedback] = useState<string | null>(null);
  const [vendorError, setVendorError] = useState<string | null>(null);

  useEffect(() => {
    if (session) {
      setFullName(session.fullName || '');
      setPhone(session.phone || '');
      setCity(session.city || 'Cotonou');
      setAddress(session.address || '');
      setShopPhone(session.phone || '');
    }
  }, [session]);

  const userShop = session
    ? shops.find((s) => s.ownerUid === session.id || s.id === session.shopId) ??
      null
    : null;

  const isVendorOrAdmin =
    session &&
    (session.role === 'vendor' ||
      session.role === 'admin' ||
      session.role === 'super_admin');
  const isAdmin =
    session && (session.role === 'admin' || session.role === 'super_admin');

  const handleProfileSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!session || profileSaving) return;
    if (fullName.trim().length < 2) {
      setProfileFeedback('Le nom complet doit contenir au moins 2 caractères.');
      return;
    }
    setProfileSaving(true);
    setProfileFeedback(null);
    try {
      await onUpdateProfile({
        fullName: fullName.trim(),
        phone: phone.trim(),
        city,
        address: address.trim(),
      });
      setProfileFeedback('Profil enregistré dans votre espace sécurisé.');
    } catch (err) {
      setProfileFeedback(
        err instanceof Error
          ? err.message
          : 'Impossible de mettre à jour le profil.',
      );
    } finally {
      setProfileSaving(false);
    }
  };

  const handleOrderMutation = async (
    orderId: string | undefined,
    status: Extract<FulfillmentStatus, 'cancelled' | 'disputed'>,
  ) => {
    if (!orderId || orderBusyId) return;
    setOrderBusyId(orderId);
    setOrderFeedback(null);
    try {
      await onBuyerOrderAction(orderId, status);
      setOrderFeedback(
        status === 'cancelled'
          ? 'Commande annulée avec succès.'
          : 'Litige signalé à la modération Goma.',
      );
    } catch (err) {
      setOrderFeedback(
        err instanceof Error
          ? err.message
          : 'Action impossible sur cette commande.',
      );
    } finally {
      setOrderBusyId(null);
    }
  };

  const handleApplyVendorSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!session || vendorApplying) return;
    setVendorError(null);
    setVendorFeedback(null);

    if (shopName.trim().length < 2 || shopDescription.trim().length < 10) {
      setVendorError(
        'Indiquez le nom de votre boutique et une description d’au moins 10 caractères.',
      );
      return;
    }

    setVendorApplying(true);
    try {
      const created = await onApplyVendor({
        name: shopName.trim(),
        city: shopCity,
        specialty: shopSpecialty.trim(),
        description: shopDescription.trim(),
        phone: shopPhone.trim(),
      });
      setVendorFeedback(
        `Demande d’ouverture pour « ${created.name} » envoyée pour validation par l’équipe Goma.`,
      );
      setShopName('');
      setShopDescription('');
    } catch (err) {
      setVendorError(
        err instanceof Error
          ? err.message
          : 'Impossible d’enregistrer votre demande boutique.',
      );
    } finally {
      setVendorApplying(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1080px] px-4 sm:px-6 py-6 sm:py-10 space-y-8 pb-24 md:pb-14">
      {/* Editorial Account Banner */}
      {session ? (
        <div className="relative overflow-hidden rounded-2xl border border-[#E7E2D9] bg-[#2B211B] text-[#FDFCFB] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-[#C08A2E] text-[#201F1C] flex items-center justify-center font-display text-xl font-bold shrink-0">
              {session.fullName.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <p className="inline-flex items-center gap-1.5 font-mono-tabular text-[11px] text-[#D4973B] mb-0.5 whitespace-nowrap">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  Compte vérifié · Rôle{' '}
                  {session.role === 'super_admin'
                    ? 'Super Admin'
                    : session.role === 'admin'
                      ? 'Admin'
                      : session.role === 'vendor'
                        ? 'Vendeur'
                        : 'Client'}
                </span>
              </p>
              <h1 className="font-display text-xl sm:text-2xl font-bold">
                {session.fullName}
              </h1>
              <p className="font-mono-tabular text-xs text-[#F2E9DA]/85 mt-0.5">
                {session.email || 'Google Auth'}
                {session.phone ? ` · ${session.phone}` : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
            {isVendorOrAdmin && (
              <button
                type="button"
                onClick={onGoVendor}
                className="inline-flex items-center gap-1.5 rounded-[10px] bg-[#C08A2E] px-4 py-2.5 text-xs font-display font-bold text-[#201F1C] hover:bg-[#D4973B] cursor-pointer"
              >
                <Store className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Espace Vendeur</span>
              </button>
            )}
            {isAdmin && (
              <button
                type="button"
                onClick={onGoAdmin}
                className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#F2E9DA]/35 bg-[#FDFCFB]/15 px-4 py-2.5 text-xs font-display font-bold text-[#FDFCFB] hover:bg-[#FDFCFB]/25 cursor-pointer"
              >
                <Shield className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Administration</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => void onSignOut()}
              className="inline-flex items-center gap-2 rounded-[10px] border border-[#F2E9DA]/30 bg-[#FDFCFB]/12 px-4 py-2.5 text-xs font-display font-semibold text-[#FDFCFB] hover:bg-[#991B1B] hover:border-[#991B1B] transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Se déconnecter</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="relative overflow-hidden rounded-2xl border border-[#E7E2D9] bg-[#2B211B] text-[#FDFCFB] p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <ResilientImage
            src={AUTH_LOOKBOOK_IMAGE}
            decorative
            sizes="(max-width: 767px) 100vw, 50vw"
            className="absolute inset-0 w-full h-full object-cover opacity-25"
          />
          <div className="relative z-10 flex items-start sm:items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-[#C08A2E] text-[#201F1C] flex items-center justify-center shrink-0">
              <User className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h1 className="font-display text-xl sm:text-2xl font-bold">
                Espace Client &amp; Favoris locaux
              </h1>
              <p className="font-body text-sm text-[#F2E9DA]/90 max-w-xl">
                {wishlistedProducts.length > 0
                  ? `Connectez-vous avec Google pour finaliser vos commandes et synchroniser vos ${wishlistedProducts.length} ${
                      wishlistedProducts.length > 1
                        ? 'favoris locaux'
                        : 'favori local'
                    } sur tous vos appareils.`
                  : 'Connectez-vous avec Google pour finaliser vos commandes, suivre vos colis et demander l’ouverture d’une boutique vendeur.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onGoLogin}
            className="relative z-10 rounded-[10px] bg-[#C08A2E] px-5 py-3 text-sm font-display font-bold text-[#201F1C] hover:bg-[#D4973B] shrink-0 cursor-pointer"
          >
            Se connecter avec Google
          </button>
        </div>
      )}

      {/* Signed-in Tabs Navigation */}
      {session && (
        <div
          role="tablist"
          aria-label="Sections de votre compte"
          className="flex items-center gap-2 overflow-x-auto pb-1 border-b border-[#E7E2D9]"
        >
          {(
            [
              { id: 'favorites', label: `Mes favoris (${wishlistedProducts.length})` },
              { id: 'orders', label: `Mes commandes (${orders.length})` },
              { id: 'profile', label: 'Mon profil' },
              {
                id: 'become_vendor',
                label: isVendorOrAdmin ? 'Ma boutique' : 'Devenir vendeur',
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2.5 rounded-t-xl text-xs sm:text-sm font-display font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                activeTab === tab.id
                  ? 'bg-[#2B211B] text-[#FDFCFB]'
                  : 'text-[#44403C] hover:text-[#201F1C]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      {/* Wishlist (always visible for guests or when favorites tab is active) */}
      {(!session || activeTab === 'favorites') && (
        <section aria-labelledby="account-wishlist-heading" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Heart className="w-4 h-4 text-[#8A5A36] fill-[#8A5A36]" aria-hidden="true" />
              <h2
                id="account-wishlist-heading"
                className="font-display text-lg font-bold text-[#201F1C]"
              >
                Mes favoris ({wishlistedProducts.length})
              </h2>
            </div>

            <span className="font-mono-tabular text-xs text-[#78716C]">
              {session
                ? 'Synchronisés dans le cloud Firebase'
                : 'Sauvegarde locale · Connexion requise pour synchroniser'}
            </span>
          </div>

          {!session && wishlistedProducts.length > 0 && (
            <div className="rounded-xl border border-[#C08A2E]/35 bg-[#F2E9DA]/60 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="font-body text-xs text-[#2B211B]">
                Ces pièces sont enregistrées sur cet appareil. Connectez-vous pour les conserver sur votre compte Goma.
              </p>
              <button
                type="button"
                onClick={onGoLogin}
                className="rounded-lg bg-[#2B211B] px-3.5 py-2 text-xs font-display font-semibold text-[#FDFCFB] hover:bg-[#201F1C] shrink-0 cursor-pointer"
              >
                Synchroniser maintenant
              </button>
            </div>
          )}

          {wishlistedProducts.length === 0 ? (
            <p className="font-body text-sm text-[#78716C] border-t border-[#E7E2D9] pt-4">
              Ajoutez vos pièces coup de cœur en cliquant sur le cœur depuis le catalogue ou une fiche produit.
            </p>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-5 contain-grid">
              {wishlistedProducts.map((item) => (
                <ProductCard
                  key={item.id}
                  product={item}
                  isWishlisted={wishlistIds.includes(item.id)}
                  onToggleWishlist={onToggleWishlist}
                  onSelect={onSelectProduct}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* Orders Tab (Signed-in only) */}
      {session && activeTab === 'orders' && (
        <section aria-labelledby="account-orders-heading" className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Package className="w-4 h-4 text-[#8A5A36]" aria-hidden="true" />
              <h2
                id="account-orders-heading"
                className="font-display text-lg font-bold text-[#201F1C]"
              >
                Mes commandes ({orders.length})
              </h2>
            </div>
          </div>

          {orderFeedback && (
            <p className="rounded-xl border border-[#C08A2E]/40 bg-[#F2E9DA]/60 px-4 py-2.5 text-xs font-body text-[#2B211B]">
              {orderFeedback}
            </p>
          )}

          {orders.length === 0 ? (
            <p className="font-body text-sm text-[#78716C] border-t border-[#E7E2D9] pt-4">
              Aucune commande enregistrée sur votre compte pour le moment.
            </p>
          ) : (
            <div className="space-y-3">
              {orders.map((order) => {
                const status = order.fulfillmentStatus ?? 'pending';
                const canCancel = status === 'pending';
                const canDispute = status === 'shipped' || status === 'delivered';
                return (
                  <div
                    key={order.id || order.orderNumber}
                    className="rounded-2xl border border-[#E7E2D9] bg-white p-4 sm:p-5 space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <p className="font-mono-tabular text-xs font-bold text-[#8A5A36]">
                          {order.orderNumber} · {order.city} ·{' '}
                          {order.deliveryMode === 'pickup'
                            ? 'Retrait boutique'
                            : 'Livraison'}
                        </p>
                        <p className="font-body text-sm text-[#201F1C] mt-0.5">
                          {order.itemCount}{' '}
                          {order.itemCount > 1 ? 'pièces' : 'pièce'} ·{' '}
                          {PAYMENT_METHOD_LABELS[order.paymentMethod]} (
                          {order.paymentStatus === 'paid'
                            ? 'Payé'
                            : order.paymentStatus === 'cod_confirmed'
                              ? 'À la remise'
                              : order.paymentStatus === 'refunded'
                                ? 'Remboursée'
                                : 'En attente'}
                          )
                        </p>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className="rounded-md bg-[#F5F3EF] border border-[#E7E2D9] px-2.5 py-1 font-mono-tabular text-[11px] font-semibold text-[#2B211B]">
                          {FULFILLMENT_LABELS[status]}
                        </span>
                        <span className="font-mono-tabular text-sm font-bold text-[#C08A2E]">
                          {formatPriceFcfa(order.totalFcfa)}
                        </span>
                      </div>
                    </div>

                    {(canCancel || canDispute) && order.id && (
                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E7E2D9]">
                        {canCancel && (
                          <button
                            type="button"
                            disabled={orderBusyId === order.id}
                            onClick={() =>
                              void handleOrderMutation(order.id, 'cancelled')
                            }
                            className="rounded-lg border border-[#991B1B]/30 px-3 py-1.5 text-xs font-display font-semibold text-[#991B1B] hover:bg-[#FEF2F2] disabled:opacity-50 cursor-pointer"
                          >
                            Annuler la commande
                          </button>
                        )}
                        {canDispute && (
                          <button
                            type="button"
                            disabled={orderBusyId === order.id}
                            onClick={() =>
                              void handleOrderMutation(order.id, 'disputed')
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-[#E7E2D9] px-3 py-1.5 text-xs font-display font-semibold text-[#44403C] hover:border-[#8A5A36] disabled:opacity-50 cursor-pointer"
                          >
                            <AlertTriangle className="w-3.5 h-3.5 text-[#C08A2E]" aria-hidden="true" />
                            <span>Signaler un litige</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Profile Tab */}
      {session && activeTab === 'profile' && (
        <section className="rounded-2xl border border-[#E7E2D9] bg-white p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="font-display text-lg font-bold text-[#201F1C]">
              Informations personnelles &amp; adresse
            </h2>
            <p className="font-body text-xs text-[#78716C]">
              Ces coordonnées restent strictement privées (APDP) et pré-remplissent vos commandes.
            </p>
          </div>

          <form onSubmit={handleProfileSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="prof-name"
                className="block text-xs font-display font-semibold text-[#201F1C] mb-1"
              >
                Nom complet
              </label>
              <input
                id="prof-name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-[10px] border border-[#E7E2D9] bg-white px-3 py-2 text-sm text-[#201F1C]"
              />
            </div>
            <div>
              <label
                htmlFor="prof-phone"
                className="block text-xs font-display font-semibold text-[#201F1C] mb-1"
              >
                Téléphone (Bénin)
              </label>
              <input
                id="prof-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+229 97 00 00 00"
                className="w-full rounded-[10px] border border-[#E7E2D9] bg-white px-3 py-2 text-sm font-mono-tabular text-[#201F1C]"
              />
            </div>
            <div>
              <label
                htmlFor="prof-city"
                className="block text-xs font-display font-semibold text-[#201F1C] mb-1"
              >
                Ville par défaut
              </label>
              <select
                id="prof-city"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full rounded-[10px] border border-[#E7E2D9] bg-white px-3 py-2 text-sm text-[#201F1C]"
              >
                {BENIN_CITIES.filter((c) => c !== 'Autre ville').map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="prof-address"
                className="block text-xs font-display font-semibold text-[#201F1C] mb-1"
              >
                Quartier &amp; repère habituel
              </label>
              <input
                id="prof-address"
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Haie Vive, Akpakpa, Calavi…"
                className="w-full rounded-[10px] border border-[#E7E2D9] bg-white px-3 py-2 text-sm text-[#201F1C]"
              />
            </div>
            <div className="sm:col-span-2 flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={profileSaving}
                className="inline-flex items-center gap-2 rounded-[10px] bg-[#2B211B] px-5 py-2.5 text-xs sm:text-sm font-display font-bold text-[#FDFCFB] hover:bg-[#201F1C] disabled:opacity-60 cursor-pointer"
              >
                {profileSaving && (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                )}
                <span>Enregistrer mon profil</span>
              </button>
              {profileFeedback && (
                <p className="text-xs font-body text-[#8A5A36]">
                  {profileFeedback}
                </p>
              )}
            </div>
          </form>
        </section>
      )}

      {/* Become Vendor Tab */}
      {session && activeTab === 'become_vendor' && (
        <section className="rounded-2xl border border-[#E7E2D9] bg-white p-5 sm:p-6 space-y-4">
          {userShop ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-bold text-[#201F1C]">
                  Boutique : {userShop.name}
                </h2>
                <span className="rounded-md bg-[#F2E9DA] px-2.5 py-1 font-mono-tabular text-xs font-semibold text-[#8A5A36]">
                  {userShop.status === 'active'
                    ? 'Active & vérifiée'
                    : userShop.status === 'pending_verification'
                      ? 'En attente de validation'
                      : userShop.status === 'suspended'
                        ? 'Suspendue'
                        : 'Refusée'}
                </span>
              </div>
              <p className="font-body text-sm text-[#44403C]">
                {userShop.city} · {userShop.specialty}
              </p>
              <p className="font-body text-xs text-[#78716C]">
                {userShop.description}
              </p>
              {userShop.status === 'active' && (
                <button
                  type="button"
                  onClick={onGoVendor}
                  className="rounded-[10px] bg-[#C08A2E] px-5 py-2.5 text-xs sm:text-sm font-display font-bold text-[#201F1C] hover:bg-[#D4973B] cursor-pointer"
                >
                  Ouvrir mon Tableau de Bord Vendeur
                </button>
              )}
            </div>
          ) : (
            <>
              <div>
                <h2 className="font-display text-lg font-bold text-[#201F1C]">
                  Ouvrir une boutique vendeur sur Goma
                </h2>
                <p className="font-body text-xs text-[#78716C]">
                  Votre demande est examinée par la modération Goma avant activation du droit de publication.
                </p>
              </div>

              <form onSubmit={handleApplyVendorSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="bv-name"
                    className="block text-xs font-display font-semibold text-[#201F1C] mb-1"
                  >
                    Nom de l’atelier ou boutique
                  </label>
                  <input
                    id="bv-name"
                    type="text"
                    value={shopName}
                    onChange={(e) => setShopName(e.target.value)}
                    placeholder="Atelier Zongo Couture"
                    className="w-full rounded-[10px] border border-[#E7E2D9] bg-white px-3 py-2 text-sm text-[#201F1C]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="bv-city"
                    className="block text-xs font-display font-semibold text-[#201F1C] mb-1"
                  >
                    Ville d’activité
                  </label>
                  <select
                    id="bv-city"
                    value={shopCity}
                    onChange={(e) => setShopCity(e.target.value)}
                    className="w-full rounded-[10px] border border-[#E7E2D9] bg-white px-3 py-2 text-sm text-[#201F1C]"
                  >
                    {BENIN_CITIES.filter((c) => c !== 'Autre ville').map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="bv-specialty"
                    className="block text-xs font-display font-semibold text-[#201F1C] mb-1"
                  >
                    Spécialité
                  </label>
                  <input
                    id="bv-specialty"
                    type="text"
                    value={shopSpecialty}
                    onChange={(e) => setShopSpecialty(e.target.value)}
                    className="w-full rounded-[10px] border border-[#E7E2D9] bg-white px-3 py-2 text-sm text-[#201F1C]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="bv-phone"
                    className="block text-xs font-display font-semibold text-[#201F1C] mb-1"
                  >
                    Téléphone professionnel
                  </label>
                  <input
                    id="bv-phone"
                    type="tel"
                    value={shopPhone}
                    onChange={(e) => setShopPhone(e.target.value)}
                    placeholder="+229 97 00 00 00"
                    className="w-full rounded-[10px] border border-[#E7E2D9] bg-white px-3 py-2 text-sm font-mono-tabular text-[#201F1C]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label
                    htmlFor="bv-desc"
                    className="block text-xs font-display font-semibold text-[#201F1C] mb-1"
                  >
                    Présentation de vos pièces
                  </label>
                  <textarea
                    id="bv-desc"
                    rows={3}
                    value={shopDescription}
                    onChange={(e) => setShopDescription(e.target.value)}
                    placeholder="Décrivez votre univers (neuf, friperie premier choix, maroquinerie…) et votre rythme d’expédition."
                    className="w-full rounded-[10px] border border-[#E7E2D9] bg-white px-3 py-2 text-sm text-[#201F1C]"
                  />
                </div>
                {vendorError && (
                  <p className="sm:col-span-2 text-xs text-[#991B1B]" role="alert">
                    {vendorError}
                  </p>
                )}
                {vendorFeedback && (
                  <p className="sm:col-span-2 text-xs text-[#8A5A36]" role="status">
                    {vendorFeedback}
                  </p>
                )}
                <div className="sm:col-span-2">
                  <button
                    type="submit"
                    disabled={vendorApplying}
                    className="inline-flex items-center gap-2 rounded-[10px] bg-[#C08A2E] px-5 py-2.5 text-xs sm:text-sm font-display font-bold text-[#201F1C] hover:bg-[#D4973B] disabled:opacity-60 cursor-pointer"
                  >
                    {vendorApplying && (
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    )}
                    <span>Soumettre ma demande vendeur</span>
                  </button>
                </div>
              </form>
            </>
          )}
        </section>
      )}

      {/* AI & Seller Shortcuts */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <button
          type="button"
          onClick={() => onGoAssistant('buyer')}
          className="text-left rounded-2xl border border-[#E7E2D9] bg-[#F5F3EF] p-5 space-y-1.5 hover:border-[#C08A2E] transition-colors cursor-pointer"
        >
          <div className="inline-flex items-center gap-1.5 text-xs font-display font-semibold text-[#8A5A36]">
            <Sparkles className="w-4 h-4 text-[#C08A2E]" aria-hidden="true" />
            <span>Assistant Acheteur</span>
          </div>
          <p className="font-display text-base font-bold text-[#201F1C]">
            Conseiller Style IA
          </p>
          <p className="font-body text-xs text-[#44403C]">
            Composer une tenue en FCFA sur les pièces disponibles.
          </p>
        </button>

        <button
          type="button"
          onClick={() => (isVendorOrAdmin ? onGoVendor() : onGoAssistant('seller'))}
          className="text-left rounded-2xl border border-[#E7E2D9] bg-[#F5F3EF] p-5 space-y-1.5 hover:border-[#C08A2E] transition-colors cursor-pointer"
        >
          <div className="inline-flex items-center gap-1.5 text-xs font-display font-semibold text-[#8A5A36]">
            <Store className="w-4 h-4 text-[#C08A2E]" aria-hidden="true" />
            <span>Espace Vendeur</span>
          </div>
          <p className="font-display text-base font-bold text-[#201F1C]">
            {isVendorOrAdmin
              ? 'Gérer ma boutique & mon stock'
              : 'Mettre en vente une pièce'}
          </p>
          <p className="font-body text-xs text-[#44403C]">
            {isVendorOrAdmin
              ? 'Publiez vos photos, suivez vos commandes et demandez vos retraits.'
              : 'Réservé aux vendeurs vérifiés Goma (demande activable ci-dessus).'}
          </p>
        </button>
      </div>

      {/* PWA Mobile Installation Section */}
      <div className="rounded-2xl border border-[#E7E2D9] bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-display font-semibold text-[#8A5A36]">
            <Smartphone className="w-4 h-4 text-[#C08A2E]" aria-hidden="true" />
            <span>Application mobile Goma</span>
          </div>
          <p className="font-display text-base font-bold text-[#201F1C]">
            Installer sur votre écran d’accueil
          </p>
          <p className="font-body text-xs text-[#44403C]">
            Accès instantané plein écran, catalogue fluide et notifications de suivi au Bénin.
          </p>
        </div>
        <div className="w-full sm:w-auto shrink-0">
          <PWAInstallButton variant="account" />
        </div>
      </div>
    </div>
  );
}
