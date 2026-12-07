import { useEffect, useState, type FormEvent } from 'react';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  BellRing,
  Check,
  CheckCircle2,
  Clock,
  FileText,
  Heart,
  Loader2,
  LogOut,
  MapPin,
  Monitor,
  Moon,
  Package,
  Palette,
  QrCode,
  Ruler,
  Shield,
  Smartphone,
  Store,
  Sun,
  User,
} from 'lucide-react';
import { AUTH_LOOKBOOK_IMAGE } from '../../data/catalog';
import type {
  DressingProfile,
  FulfillmentStatus,
  OrderConfirmation,
  Product,
  Shop,
  UserSession,
} from '../../types/marketplace';
import { BENIN_DISTRICTS } from '../../utils/geoDistance';
import {
  BENIN_CITIES,
  PAYMENT_METHOD_LABELS,
  formatPriceFcfa,
} from '../../utils/marketplaceLogic';
import { downloadOrderInvoicePdf } from '../../utils/pdfInvoice';
import { useTheme } from '../../utils/useTheme';
import { useUnsavedChangesWarning } from '../../utils/uiHelpers';
import { PWAInstallButton } from '../pwa/PWAInstallButton';
import { usePWAInstall } from '../pwa/usePWAInstall';
import { ResilientImage } from '../ResilientImage';
import { ProductCard } from './ProductCard';

export type DressingTab =
  | 'favorites'
  | 'sizes'
  | 'orders'
  | 'profile'
  | 'become_vendor';

interface MarketAccountViewProps {
  session: UserSession | null;
  orders: OrderConfirmation[];
  shops: Shop[];
  wishlistedProducts: Product[];
  recentlyViewedProducts: Product[];
  watchedRestockProducts: Product[];
  restockedProductIds: string[];
  wishlistIds: string[];
  dressingProfile: DressingProfile;
  initialTab?: DressingTab;
  onToggleWishlist: (productId: string) => void;
  onToggleRestockAlert: (productId: string) => void;
  onUpdateDressingProfile: (next: Partial<DressingProfile>) => void;
  onGoLogin: () => void;
  onSignOut: () => Promise<void>;
  onSelectProduct: (product: Product) => void;
  onGoCatalogue: () => void;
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

const CLOTHING_SIZES = ['XS', 'S', 'M', 'L', 'XL'];
const SHOE_SIZES = ['37', '38', '39', '40', '41', '42', '43', '44'];
const OTHER_SIZES = ['4 ans', '6 ans', '8 ans', '10 ans', 'Unique'];

export function MarketAccountView({
  session,
  orders,
  shops,
  wishlistedProducts,
  recentlyViewedProducts,
  watchedRestockProducts,
  restockedProductIds,
  wishlistIds,
  dressingProfile,
  initialTab = 'favorites',
  onToggleWishlist,
  onToggleRestockAlert,
  onUpdateDressingProfile,
  onGoLogin,
  onSignOut,
  onSelectProduct,
  onGoCatalogue,
  onGoVendor,
  onGoAdmin,
  onUpdateProfile,
  onBuyerOrderAction,
  onApplyVendor,
}: MarketAccountViewProps) {
  const [activeTab, setActiveTab] = useState<DressingTab>(initialTab);
  const { themePreference, setThemePreference } = useTheme();
  const { isInstalled } = usePWAInstall();

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  // Profile state
  const [fullName, setFullName] = useState(session?.fullName || '');
  const [phone, setPhone] = useState(session?.phone || '');
  const [city, setCity] = useState(session?.city || 'Cotonou');
  const [address, setAddress] = useState(session?.address || '');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState<string | null>(null);
  const [sizesSavedFeedback, setSizesSavedFeedback] = useState<string | null>(
    null,
  );

  // Order QR modal/inline state
  const [expandedQrOrderKey, setExpandedQrOrderKey] = useState<string | null>(
    null,
  );
  const [qrMap, setQrMap] = useState<Record<string, string>>({});

  // Order action loading state & inline confirmation
  const [orderBusyId, setOrderBusyId] = useState<string | null>(null);
  const [confirmCancelOrderId, setConfirmCancelOrderId] = useState<string | null>(
    null,
  );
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

  const isProfileDirty =
    Boolean(session) &&
    activeTab === 'profile' &&
    !profileSaving &&
    (fullName !== (session?.fullName || '') ||
      phone !== (session?.phone || '') ||
      city !== (session?.city || 'Cotonou') ||
      address !== (session?.address || ''));

  const isVendorFormDirty =
    Boolean(session) &&
    activeTab === 'become_vendor' &&
    !vendorApplying &&
    (shopName.trim() !== '' || shopDescription.trim() !== '');

  useUnsavedChangesWarning(isProfileDirty || isVendorFormDirty);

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

  const togglePreferredSize = (size: string) => {
    const exists = dressingProfile.preferredSizes.includes(size);
    const nextSizes = exists
      ? dressingProfile.preferredSizes.filter((s) => s !== size)
      : [...dressingProfile.preferredSizes, size];
    onUpdateDressingProfile({ preferredSizes: nextSizes });
    setSizesSavedFeedback(
      exists
        ? `Taille ${size} retirée de Mon Dressing.`
        : `Taille ${size} sauvegardée pour filtrer le catalogue en 1 clic.`,
    );
  };

  const handleToggleOrderQr = async (order: OrderConfirmation) => {
    const key = order.id || order.orderNumber;
    if (expandedQrOrderKey === key) {
      setExpandedQrOrderKey(null);
      return;
    }
    setExpandedQrOrderKey(key);
    if (!qrMap[key]) {
      const token = order.qrToken || `GOMA-QR-${order.orderNumber}`;
      try {
        const url = await QRCode.toDataURL(token, {
          width: 160,
          margin: 1,
          color: { dark: '#1E1A16', light: '#FFFFFF' },
        });
        setQrMap((prev) => ({ ...prev, [key]: url }));
      } catch {
        // Ignore QR generation fallback
      }
    }
  };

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
    setConfirmCancelOrderId(null);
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

  const tabs: Array<{ id: DressingTab; label: string }> = session
    ? [
        {
          id: 'favorites',
          label: `Favoris & Alertes (${wishlistedProducts.length})`,
        },
        {
          id: 'sizes',
          label: `Mes tailles (${dressingProfile.preferredSizes.length})`,
        },
        {
          id: 'orders',
          label: `Historique (${orders.length})`,
        },
        { id: 'profile', label: 'Mon profil' },
        {
          id: 'become_vendor',
          label: isVendorOrAdmin ? 'Ma boutique' : 'Devenir vendeur',
        },
      ]
    : [
        {
          id: 'favorites',
          label: `Favoris (${wishlistedProducts.length})`,
        },
        {
          id: 'sizes',
          label: `Mes tailles (${dressingProfile.preferredSizes.length})`,
        },
        {
          id: 'orders',
          label: `Consultées (${recentlyViewedProducts.length})`,
        },
      ];

  return (
    <div className="mx-auto max-w-[1280px] px-4 sm:px-6 py-6 sm:py-10 space-y-8 pb-24 md:pb-14">
      {/* Mon Dressing Header Banner (carte éditoriale sombre sur lookbook) */}
      {session ? (
        <div className="overflow-hidden rounded-2xl border border-border bg-[#2B211B] text-[#FBF7EF] grid grid-cols-1 md:grid-cols-12 items-stretch">
          <div className="md:col-span-8 p-6 sm:p-8 flex flex-col justify-between gap-5">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-primary text-[#2B211B] flex items-center justify-center font-display text-xl font-bold shrink-0">
                {session.fullName.slice(0, 2).toUpperCase()}
              </div>
              <div>
                <p className="inline-flex items-center gap-1.5 font-mono-tabular text-[11px] text-[#D4A574] mb-0.5 whitespace-nowrap">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    Mon Dressing ·{' '}
                    {session.role === 'super_admin'
                      ? 'Super Admin'
                      : session.role === 'admin'
                        ? 'Admin'
                        : session.role === 'vendor'
                          ? 'Vendeur'
                          : 'Client'}
                  </span>
                </p>
                <h1 className="font-display text-xl sm:2xl font-bold">
                  {session.fullName}
                </h1>
                <p className="font-mono-tabular text-xs text-[#F2E9DA]/85 mt-0.5">
                  {session.email || 'Google Auth'}
                  {session.phone ? ` · ${session.phone}` : ''}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {isVendorOrAdmin && (
                <button
                  type="button"
                  onClick={onGoVendor}
                  className="inline-flex items-center gap-1.5 rounded-[10px] bg-primary px-4 py-2.5 text-xs font-display font-bold text-[#2B211B] hover:bg-accent cursor-pointer"
                >
                  <Store className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Espace Vendeur</span>
                </button>
              )}
              {isAdmin && (
                <button
                  type="button"
                  onClick={onGoAdmin}
                  className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#F2E9DA]/35 bg-[#FBF7EF]/15 px-4 py-2.5 text-xs font-display font-bold text-[#FBF7EF] hover:bg-[#FBF7EF]/25 cursor-pointer"
                >
                  <Shield className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Administration</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => void onSignOut()}
                className="inline-flex items-center gap-2 rounded-[10px] border border-[#F2E9DA]/30 bg-[#FBF7EF]/12 px-4 py-2.5 text-xs font-display font-semibold text-[#FBF7EF] hover:bg-[#B5432E] hover:border-[#B5432E] transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Se déconnecter</span>
              </button>
            </div>
          </div>

          <div className="relative h-52 sm:h-60 md:h-auto md:min-h-[220px] md:col-span-4 bg-[#1A120D] overflow-hidden order-first md:order-last">
            <ResilientImage
              src={AUTH_LOOKBOOK_IMAGE}
              decorative
              priority
              sizes="(max-width: 767px) 100vw, 34vw"
              className="absolute inset-0 w-full h-full object-cover object-[50%_22%]"
            />
          </div>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-[#2B211B] text-[#FBF7EF] grid grid-cols-1 md:grid-cols-12 items-stretch">
          <div className="relative h-60 sm:h-72 md:h-auto md:min-h-[270px] lg:min-h-[300px] md:col-span-5 bg-[#1A120D] overflow-hidden">
            <ResilientImage
              src={AUTH_LOOKBOOK_IMAGE}
              alt="Sélection mode et lookbook Goma Delano Collection"
              priority
              sizes="(max-width: 767px) 100vw, 42vw"
              className="absolute inset-0 w-full h-full object-cover object-[50%_20%]"
            />
          </div>

          <div className="md:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-center gap-5">
            <div className="flex items-start gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-primary text-[#2B211B] flex items-center justify-center shrink-0">
                <User className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="space-y-1.5">
                <h1 className="font-display text-xl sm:text-2xl lg:text-[1.75rem] font-bold leading-tight">
                  Mon Dressing &amp; Favoris
                </h1>
                <p className="font-body text-sm text-[#F2E9DA]/90 max-w-xl leading-relaxed">
                  Sauvegardez vos tailles préférées et vos coups de cœur. Connectez-vous pour retrouver vos factures PDF, activer le suivi de disponibilité et synchroniser votre dressing.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onGoLogin}
                className="rounded-[10px] bg-primary px-5 py-3 min-h-[44px] sm:min-h-0 text-sm font-display font-bold text-[#2B211B] hover:bg-accent active:scale-[0.98] transition-[background-color,transform] duration-150 shrink-0 cursor-pointer"
              >
                Se connecter avec Google
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mon Dressing Tabs Navigation */}
      <div
        role="tablist"
        aria-label="Sections de Mon Dressing"
        className="flex items-center gap-2 overflow-x-auto pb-1 border-b border-border"
      >
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2.5 min-h-[44px] sm:min-h-0 rounded-t-xl text-xs sm:text-sm font-display font-semibold whitespace-nowrap cursor-pointer transition-colors ${
              activeTab === tab.id
                ? 'bg-text-high text-bg-surface-1'
                : 'text-text-medium hover:text-text-high'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab 1: Favoris & Alertes de réapprovisionnement */}
      {activeTab === 'favorites' && (
        <div className="space-y-8">
          <section aria-labelledby="account-wishlist-heading" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Heart className="w-4 h-4 text-primary fill-primary" aria-hidden="true" />
                <h2
                  id="account-wishlist-heading"
                  className="font-display text-lg font-bold text-text-high"
                >
                  Mes favoris ({wishlistedProducts.length})
                </h2>
              </div>

              <span className="font-mono-tabular text-xs text-text-medium">
                {session
                  ? 'Synchronisés dans le cloud Firebase'
                  : 'Sauvegarde locale · Connexion requise pour synchroniser'}
              </span>
            </div>

            {!session && wishlistedProducts.length > 0 && (
              <div className="rounded-xl border border-primary/35 bg-bg-surface-2 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="font-body text-xs text-text-high">
                  Ces pièces sont enregistrées sur cet appareil. Connectez-vous pour les conserver sur votre compte Goma.
                </p>
                <button
                  type="button"
                  onClick={onGoLogin}
                  className="rounded-lg bg-text-high px-3.5 py-2 text-xs font-display font-semibold text-bg-surface-1 hover:opacity-90 shrink-0 cursor-pointer"
                >
                  Synchroniser maintenant
                </button>
              </div>
            )}

            {wishlistedProducts.length === 0 ? (
              <p className="font-body text-sm text-text-medium border-t border-border pt-4">
                Ajoutez vos pièces coup de cœur en cliquant sur le cœur depuis le catalogue ou une fiche produit.
              </p>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-5 contain-grid">
                {wishlistedProducts.map((item) => (
                  <div key={item.id} className="space-y-1.5">
                    <ProductCard
                      product={item}
                      isWishlisted={wishlistIds.includes(item.id)}
                      onToggleWishlist={onToggleWishlist}
                      onSelect={onSelectProduct}
                    />
                    {session && restockedProductIds.includes(item.id) && (
                      <p className="rounded-md bg-primary/18 border border-primary/35 px-2 py-1 text-[11px] font-display font-bold text-secondary dark:text-primary text-center">
                        De retour en stock !
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Alertes de réapprovisionnement suivies — réservé aux utilisateurs avec compte */}
          {session && (
            <section
              aria-labelledby="restock-alerts-heading"
              className="rounded-2xl border border-border bg-bg-surface-2/85 p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <BellRing className="w-4 h-4 text-primary" aria-hidden="true" />
                  <h2
                    id="restock-alerts-heading"
                    className="font-display text-base font-bold text-text-high"
                  >
                    Alertes de réapprovisionnement ({watchedRestockProducts.length})
                  </h2>
                </div>
              </div>

              {watchedRestockProducts.length === 0 ? (
                <p className="font-body text-xs text-text-medium">
                  Sur une fiche produit épuisée ou favorite, cliquez sur « Me prévenir du réapprovisionnement » pour recevoir une alerte dès le retour en stock.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {watchedRestockProducts.map((item) => {
                    const isRestocked =
                      restockedProductIds.includes(item.id) || item.stockCount > 0;
                    return (
                      <div
                        key={`alert-${item.id}`}
                        className="rounded-xl border border-border bg-bg-surface-1 p-3.5 flex items-center justify-between gap-3"
                      >
                        <button
                          type="button"
                          onClick={() => onSelectProduct(item)}
                          className="flex items-center gap-3 min-w-0 text-left cursor-pointer"
                        >
                          <div className="w-20 h-24 sm:w-24 sm:h-28 rounded-xl overflow-hidden bg-bg-surface-2 shrink-0">
                            <ResilientImage
                              src={item.images[0]}
                              lqip={item.imageBlurMap?.[item.images[0]]}
                              sizes="96px"
                              alt={item.name}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="font-display text-sm font-bold text-text-high truncate">
                              {item.name}
                            </p>
                            <p className="font-mono-tabular text-[11px] text-text-medium">
                              {isRestocked
                                ? `Disponible (${item.stockCount} en stock)`
                                : 'En attente de réapprovisionnement'}
                            </p>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => onToggleRestockAlert(item.id)}
                          className="rounded-lg border border-border bg-bg-surface-2 px-2.5 py-1.5 min-h-[38px] sm:min-h-0 text-[11px] font-display font-semibold text-text-medium hover:border-error hover:text-error shrink-0 cursor-pointer"
                        >
                          Désactiver
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {/* Tab 2: Mes tailles & Quartier favori */}
      {activeTab === 'sizes' && (
        <section
          aria-labelledby="dressing-sizes-heading"
          data-testid="dressing-sizes-panel"
          className="rounded-2xl border border-border bg-bg-surface-1 p-5 sm:p-6 space-y-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-display font-semibold text-secondary mb-1">
                <Ruler className="w-4 h-4 text-primary" aria-hidden="true" />
                <span>Mensurations &amp; Proximité</span>
              </div>
              <h2
                id="dressing-sizes-heading"
                className="font-display text-lg font-bold text-text-high"
              >
                Mes tailles préférées
              </h2>
              <p className="font-body text-xs text-text-medium mt-0.5">
                Utilisées pour filtrer le catalogue en un tap via le bouton « Mes tailles ».
              </p>
            </div>

            {dressingProfile.preferredSizes.length > 0 && (
              <button
                type="button"
                onClick={onGoCatalogue}
                className="rounded-[10px] bg-primary px-4 py-2 min-h-[44px] sm:min-h-0 text-xs font-display font-bold text-[#2B211B] hover:bg-accent cursor-pointer"
              >
                Voir le catalogue à mes tailles
              </button>
            )}
          </div>

          <div className="space-y-4">
            <div className="space-y-2">
              <p className="font-mono-tabular text-[11px] font-semibold uppercase text-text-medium">
                Vêtements (Haut, Robes, Vestes)
              </p>
              <div className="flex flex-wrap gap-2">
                {CLOTHING_SIZES.map((size) => {
                  const selected = dressingProfile.preferredSizes.includes(size);
                  return (
                    <button
                      key={size}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => togglePreferredSize(size)}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 min-h-[44px] sm:min-h-0 text-xs font-mono-tabular font-bold cursor-pointer transition-colors ${
                        selected
                          ? 'border-text-high bg-text-high text-bg-surface-1'
                          : 'border-border bg-bg-surface-2 text-text-high hover:border-secondary'
                      }`}
                    >
                      {selected && <Check className="w-3.5 h-3.5 text-primary" aria-hidden="true" />}
                      <span>{size}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <p className="font-mono-tabular text-[11px] font-semibold uppercase text-text-medium">
                Pointures chaussures (EU)
              </p>
              <div className="flex flex-wrap gap-2">
                {SHOE_SIZES.map((size) => {
                  const selected = dressingProfile.preferredSizes.includes(size);
                  return (
                    <button
                      key={size}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => togglePreferredSize(size)}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 min-h-[44px] sm:min-h-0 text-xs font-mono-tabular font-bold cursor-pointer transition-colors ${
                        selected
                          ? 'border-text-high bg-text-high text-bg-surface-1'
                          : 'border-border bg-bg-surface-2 text-text-high hover:border-secondary'
                      }`}
                    >
                      {selected && <Check className="w-3.5 h-3.5 text-primary" aria-hidden="true" />}
                      <span>{size}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <p className="font-mono-tabular text-[11px] font-semibold uppercase text-text-medium">
                Enfant &amp; Accessoires
              </p>
              <div className="flex flex-wrap gap-2">
                {OTHER_SIZES.map((size) => {
                  const selected = dressingProfile.preferredSizes.includes(size);
                  return (
                    <button
                      key={size}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => togglePreferredSize(size)}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 min-h-[44px] sm:min-h-0 text-xs font-mono-tabular font-bold cursor-pointer transition-colors ${
                        selected
                          ? 'border-text-high bg-text-high text-bg-surface-1'
                          : 'border-border bg-bg-surface-2 text-text-high hover:border-secondary'
                      }`}
                    >
                      {selected && <Check className="w-3.5 h-3.5 text-primary" aria-hidden="true" />}
                      <span>{size}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-4 border-t border-border max-w-md space-y-1.5">
              <label
                htmlFor="dressing-neighborhood-select"
                className="block text-xs font-display font-semibold text-text-high"
              >
                Quartier favori au Bénin (calcul des distances)
              </label>
              <select
                id="dressing-neighborhood-select"
                value={dressingProfile.preferredNeighborhoodId || 'haie-vive'}
                onChange={(e) => {
                  onUpdateDressingProfile({
                    preferredNeighborhoodId: e.target.value,
                  });
                  setSizesSavedFeedback('Quartier favori mis à jour.');
                }}
                className="w-full rounded-[10px] border border-border bg-bg-surface-2 px-3 py-2 text-base sm:text-sm text-text-high cursor-pointer"
              >
                {BENIN_DISTRICTS.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.label}
                  </option>
                ))}
              </select>
            </div>

            {sizesSavedFeedback && (
              <p
                role="status"
                aria-live="polite"
                className="text-xs font-body text-secondary"
              >
                {sizesSavedFeedback}
              </p>
            )}
          </div>
        </section>
      )}

      {/* Tab 3: Historique commandes, Factures PDF & Pièces consultées récemment */}
      {activeTab === 'orders' && (
        <div className="space-y-8">
          {session && (
            <section aria-labelledby="account-orders-heading" className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Package className="w-4 h-4 text-secondary" aria-hidden="true" />
                  <h2
                    id="account-orders-heading"
                    className="font-display text-lg font-bold text-text-high"
                  >
                    Mes commandes &amp; Factures PDF ({orders.length})
                  </h2>
                </div>
              </div>

              {orderFeedback && (
                <p
                  role="status"
                  aria-live="polite"
                  className="rounded-xl border border-primary/40 bg-primary/15 px-4 py-2.5 text-xs font-body text-text-high"
                >
                  {orderFeedback}
                </p>
              )}

              {orders.length === 0 ? (
                <p className="font-body text-sm text-text-medium border-t border-border pt-4">
                  Aucune commande enregistrée sur votre compte pour le moment.
                </p>
              ) : (
                <div className="space-y-3">
                  {orders.map((order) => {
                    const orderKey = order.id || order.orderNumber;
                    const status = order.fulfillmentStatus ?? 'pending';
                    const canCancel = status === 'pending';
                    const canDispute =
                      status === 'shipped' || status === 'delivered';
                    const isConfirmingCancel = confirmCancelOrderId === order.id;
                    const isQrOpen = expandedQrOrderKey === orderKey;
                    return (
                      <div
                        key={orderKey}
                        className="rounded-2xl border border-border bg-bg-surface-1 p-4 sm:p-5 space-y-3"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div>
                            <p className="font-mono-tabular text-xs font-bold text-secondary">
                              {order.orderNumber} · {order.city} ·{' '}
                              {order.deliveryMode === 'pickup'
                                ? 'Retrait boutique'
                                : 'Livraison'}
                            </p>
                            <p className="font-body text-sm text-text-high mt-0.5">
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
                            <span className="rounded-md bg-bg-surface-2 border border-border px-2.5 py-1 font-mono-tabular text-[11px] font-semibold text-text-high">
                              {FULFILLMENT_LABELS[status]}
                            </span>
                            <span className="font-mono-tabular text-sm font-bold text-secondary dark:text-primary whitespace-nowrap">
                              {formatPriceFcfa(order.totalFcfa)}
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border">
                          <button
                            type="button"
                            onClick={() => downloadOrderInvoicePdf(order)}
                            className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-0 rounded-lg border border-text-high bg-text-high px-3 py-1.5 text-xs font-display font-semibold text-bg-surface-1 hover:opacity-90 cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                            <span>Facture PDF</span>
                          </button>

                          <button
                            type="button"
                            aria-expanded={isQrOpen}
                            onClick={() => void handleToggleOrderQr(order)}
                            className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-0 rounded-lg border border-border bg-bg-surface-2 px-3 py-1.5 text-xs font-display font-semibold text-text-high hover:border-secondary cursor-pointer"
                          >
                            <QrCode className="w-3.5 h-3.5 text-secondary" aria-hidden="true" />
                            <span>{isQrOpen ? 'Masquer QR' : 'Afficher QR'}</span>
                          </button>

                          {canCancel && order.id && !isConfirmingCancel && (
                            <button
                              type="button"
                              disabled={orderBusyId === order.id}
                              onClick={() => setConfirmCancelOrderId(order.id!)}
                              className="min-h-[40px] sm:min-h-0 rounded-lg border border-error/35 px-3 py-1.5 text-xs font-display font-semibold text-error hover:bg-error/10 disabled:opacity-50 cursor-pointer"
                            >
                              Annuler…
                            </button>
                          )}

                          {canCancel && order.id && isConfirmingCancel && (
                            <div className="inline-flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                disabled={orderBusyId === order.id}
                                aria-busy={orderBusyId === order.id}
                                onClick={() =>
                                  void handleOrderMutation(order.id, 'cancelled')
                                }
                                className="min-h-[40px] sm:min-h-0 rounded-lg bg-error px-3 py-1.5 text-xs font-display font-bold text-[#FBF7EF] hover:opacity-90 disabled:opacity-50 cursor-pointer"
                              >
                                {orderBusyId === order.id
                                  ? 'Annulation…'
                                  : 'Confirmer l’annulation'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmCancelOrderId(null)}
                                className="min-h-[40px] sm:min-h-0 rounded-lg border border-border px-3 py-1.5 text-xs font-display font-semibold text-text-medium hover:border-secondary cursor-pointer"
                              >
                                Garder
                              </button>
                            </div>
                          )}

                          {canDispute && order.id && (
                            <button
                              type="button"
                              disabled={orderBusyId === order.id}
                              aria-busy={orderBusyId === order.id}
                              onClick={() =>
                                void handleOrderMutation(order.id, 'disputed')
                              }
                              className="inline-flex items-center gap-1 min-h-[40px] sm:min-h-0 rounded-lg border border-border px-3 py-1.5 text-xs font-display font-semibold text-text-medium hover:border-secondary disabled:opacity-50 cursor-pointer"
                            >
                              <AlertTriangle className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                              <span>Signaler un litige</span>
                            </button>
                          )}
                        </div>

                        {isQrOpen && (
                          <div className="rounded-xl border border-border bg-bg-surface-2 p-3 flex items-center gap-4">
                            {qrMap[orderKey] ? (
                              <img
                                src={qrMap[orderKey]}
                                alt={`QR code ${order.orderNumber}`}
                                className="w-24 h-24 rounded-lg bg-white p-1 border border-border"
                              />
                            ) : (
                              <div className="w-24 h-24 rounded-lg bg-bg-surface-1 flex items-center justify-center text-secondary">
                                <QrCode className="w-8 h-8" aria-hidden="true" />
                              </div>
                            )}
                            <div className="space-y-1 text-xs">
                              <p className="font-mono-tabular font-bold text-text-high">
                                {order.qrToken || `GOMA-QR-${order.orderNumber}`}
                              </p>
                              <p className="font-body text-text-medium">
                                Code à présenter au point relais ou au livreur lors de la remise.
                              </p>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* Historique de navigation : Pièces consultées récemment */}
          <section
            aria-labelledby="recently-viewed-heading"
            className="space-y-4 pt-2 border-t border-border"
          >
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-secondary" aria-hidden="true" />
              <h2
                id="recently-viewed-heading"
                className="font-display text-lg font-bold text-text-high"
              >
                Pièces consultées récemment ({recentlyViewedProducts.length})
              </h2>
            </div>

            {recentlyViewedProducts.length === 0 ? (
              <p className="font-body text-sm text-text-medium">
                Les pièces que vous ouvrez dans le catalogue apparaissent ici pour un accès rapide.
              </p>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-5 contain-grid">
                {recentlyViewedProducts.map((item) => (
                  <ProductCard
                    key={`recent-${item.id}`}
                    product={item}
                    isWishlisted={wishlistIds.includes(item.id)}
                    onToggleWishlist={onToggleWishlist}
                    onSelect={onSelectProduct}
                  />
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Profile Tab */}
      {session && activeTab === 'profile' && (
        <section className="rounded-2xl border border-border bg-bg-surface-1 p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="font-display text-lg font-bold text-text-high">
              Informations personnelles &amp; adresse
            </h2>
            <p className="font-body text-xs text-text-medium">
              Ces coordonnées restent strictement privées (APDP) et pré-remplissent vos commandes.
            </p>
          </div>

          <form onSubmit={handleProfileSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="prof-name"
                className="block text-xs font-display font-semibold text-text-high mb-1"
              >
                Nom complet
              </label>
              <input
                id="prof-name"
                name="name"
                type="text"
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-[10px] border border-border bg-bg-surface-2 px-3 py-2 text-base sm:text-sm text-text-high"
              />
            </div>
            <div>
              <label
                htmlFor="prof-phone"
                className="block text-xs font-display font-semibold text-text-high mb-1"
              >
                Téléphone (Bénin)
              </label>
              <input
                id="prof-phone"
                name="tel"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                spellCheck={false}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+229 97 00 00 00"
                className="w-full rounded-[10px] border border-border bg-bg-surface-2 px-3 py-2 text-base sm:text-sm font-mono-tabular text-text-high placeholder:text-text-muted"
              />
            </div>
            <div>
              <label
                htmlFor="prof-city"
                className="block text-xs font-display font-semibold text-text-high mb-1"
              >
                Ville par défaut
              </label>
              <select
                id="prof-city"
                name="city"
                autoComplete="address-level2"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full rounded-[10px] border border-border bg-bg-surface-2 px-3 py-2 text-base sm:text-sm text-text-high"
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
                className="block text-xs font-display font-semibold text-text-high mb-1"
              >
                Quartier &amp; repère habituel
              </label>
              <input
                id="prof-address"
                name="street-address"
                type="text"
                autoComplete="street-address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Haie Vive, Akpakpa, Calavi…"
                className="w-full rounded-[10px] border border-border bg-bg-surface-2 px-3 py-2 text-base sm:text-sm text-text-high placeholder:text-text-muted"
              />
            </div>
            <div className="sm:col-span-2 flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={profileSaving}
                aria-busy={profileSaving}
                className="inline-flex items-center gap-2 min-h-[44px] sm:min-h-0 rounded-[10px] bg-text-high px-5 py-2.5 text-xs sm:text-sm font-display font-bold text-bg-surface-1 hover:opacity-90 disabled:opacity-60 cursor-pointer"
              >
                {profileSaving && (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                )}
                <span>
                  {profileSaving ? 'Enregistrement…' : 'Enregistrer mon profil'}
                </span>
              </button>
              {profileFeedback && (
                <p role="status" aria-live="polite" className="text-xs font-body text-secondary">
                  {profileFeedback}
                </p>
              )}
            </div>
          </form>
        </section>
      )}

      {/* Become Vendor Tab */}
      {session && activeTab === 'become_vendor' && (
        <section className="rounded-2xl border border-border bg-bg-surface-1 p-5 sm:p-6 space-y-4">
          {userShop ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-bold text-text-high">
                  Boutique : <span translate="no">{userShop.name}</span>
                </h2>
                <span className="rounded-md bg-bg-surface-2 border border-border px-2.5 py-1 font-mono-tabular text-xs font-semibold text-secondary">
                  {userShop.status === 'active'
                    ? 'Active & vérifiée'
                    : userShop.status === 'pending_verification'
                      ? 'En attente de validation'
                      : userShop.status === 'suspended'
                        ? 'Suspendue'
                        : 'Refusée'}
                </span>
              </div>
              <p className="font-body text-sm text-text-medium">
                {userShop.city} · {userShop.specialty}
              </p>
              <p className="font-body text-xs text-text-medium">
                {userShop.description}
              </p>
              {userShop.status === 'active' && (
                <button
                  type="button"
                  onClick={onGoVendor}
                  className="min-h-[44px] sm:min-h-0 rounded-[10px] bg-primary px-5 py-2.5 text-xs sm:text-sm font-display font-bold text-[#2B211B] hover:bg-accent cursor-pointer"
                >
                  Ouvrir mon Tableau de Bord Vendeur
                </button>
              )}
            </div>
          ) : (
            <>
              <div>
                <h2 className="font-display text-lg font-bold text-text-high">
                  Ouvrir une boutique vendeur sur <span translate="no">Goma</span>
                </h2>
                <p className="font-body text-xs text-text-medium">
                  Votre demande est examinée par la modération <span translate="no">Goma</span> avant activation du droit de publication.
                </p>
              </div>

              <form onSubmit={handleApplyVendorSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="bv-name"
                    className="block text-xs font-display font-semibold text-text-high mb-1"
                  >
                    Nom de l’atelier ou boutique
                  </label>
                  <input
                    id="bv-name"
                    name="shopName"
                    type="text"
                    autoComplete="organization"
                    value={shopName}
                    onChange={(e) => setShopName(e.target.value)}
                    placeholder="Atelier Zongo Couture"
                    className="w-full rounded-[10px] border border-border bg-bg-surface-2 px-3 py-2 text-base sm:text-sm text-text-high placeholder:text-text-muted"
                  />
                </div>
                <div>
                  <label
                    htmlFor="bv-city"
                    className="block text-xs font-display font-semibold text-text-high mb-1"
                  >
                    Ville d’activité
                  </label>
                  <select
                    id="bv-city"
                    name="shopCity"
                    autoComplete="address-level2"
                    value={shopCity}
                    onChange={(e) => setShopCity(e.target.value)}
                    className="w-full rounded-[10px] border border-border bg-bg-surface-2 px-3 py-2 text-base sm:text-sm text-text-high"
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
                    className="block text-xs font-display font-semibold text-text-high mb-1"
                  >
                    Spécialité
                  </label>
                  <input
                    id="bv-specialty"
                    name="shopSpecialty"
                    type="text"
                    value={shopSpecialty}
                    onChange={(e) => setShopSpecialty(e.target.value)}
                    className="w-full rounded-[10px] border border-border bg-bg-surface-2 px-3 py-2 text-base sm:text-sm text-text-high"
                  />
                </div>
                <div>
                  <label
                    htmlFor="bv-phone"
                    className="block text-xs font-display font-semibold text-text-high mb-1"
                  >
                    Téléphone professionnel
                  </label>
                  <input
                    id="bv-phone"
                    name="shopPhone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    spellCheck={false}
                    value={shopPhone}
                    onChange={(e) => setShopPhone(e.target.value)}
                    placeholder="+229 97 00 00 00"
                    className="w-full rounded-[10px] border border-border bg-bg-surface-2 px-3 py-2 text-base sm:text-sm font-mono-tabular text-text-high placeholder:text-text-muted"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label
                    htmlFor="bv-desc"
                    className="block text-xs font-display font-semibold text-text-high mb-1"
                  >
                    Présentation de vos pièces
                  </label>
                  <textarea
                    id="bv-desc"
                    name="shopDescription"
                    rows={3}
                    value={shopDescription}
                    onChange={(e) => setShopDescription(e.target.value)}
                    placeholder="Décrivez votre univers (neuf, friperie premier choix, maroquinerie…) et votre rythme d’expédition."
                    className="w-full rounded-[10px] border border-border bg-bg-surface-2 px-3 py-2 text-base sm:text-sm text-text-high placeholder:text-text-muted"
                  />
                </div>
                {vendorError && (
                  <p className="sm:col-span-2 text-xs text-error" role="alert" aria-live="polite">
                    {vendorError}
                  </p>
                )}
                {vendorFeedback && (
                  <p className="sm:col-span-2 text-xs text-secondary" role="status" aria-live="polite">
                    {vendorFeedback}
                  </p>
                )}
                <div className="sm:col-span-2">
                  <button
                    type="submit"
                    disabled={vendorApplying}
                    aria-busy={vendorApplying}
                    className="inline-flex items-center gap-2 min-h-[44px] sm:min-h-0 rounded-[10px] bg-primary px-5 py-2.5 text-xs sm:text-sm font-display font-bold text-[#2B211B] hover:bg-accent disabled:opacity-60 cursor-pointer"
                  >
                    {vendorApplying && (
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    )}
                    <span>
                      {vendorApplying
                        ? 'Envoi en cours…'
                        : 'Soumettre ma demande vendeur'}
                    </span>
                  </button>
                </div>
              </form>
            </>
          )}
        </section>
      )}

      {/* Catalogue & Seller Shortcuts (Zero AI in V1) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <button
          type="button"
          onClick={onGoCatalogue}
          className="text-left rounded-2xl border border-border bg-bg-surface-2 p-5 space-y-1.5 hover:border-primary transition-colors cursor-pointer"
        >
          <div className="inline-flex items-center gap-1.5 text-xs font-display font-semibold text-secondary">
            <MapPin className="w-4 h-4 text-primary" aria-hidden="true" />
            <span>Catalogue &amp; Proximité</span>
          </div>
          <p className="font-display text-base font-bold text-text-high">
            Explorer avec mes tailles
          </p>
          <p className="font-body text-xs text-text-medium">
            Filtrez par taille, couleur, budget FCFA et distance réelle autour de vous.
          </p>
        </button>

        <button
          type="button"
          onClick={() => (isVendorOrAdmin ? onGoVendor() : setActiveTab('become_vendor'))}
          className="text-left rounded-2xl border border-border bg-bg-surface-2 p-5 space-y-1.5 hover:border-primary transition-colors cursor-pointer"
        >
          <div className="inline-flex items-center gap-1.5 text-xs font-display font-semibold text-secondary">
            <Store className="w-4 h-4 text-primary" aria-hidden="true" />
            <span>Espace Vendeur</span>
          </div>
          <p className="font-display text-base font-bold text-text-high">
            {isVendorOrAdmin
              ? 'Gérer ma boutique & mon stock'
              : 'Mettre en vente une pièce'}
          </p>
          <p className="font-body text-xs text-text-medium">
            {isVendorOrAdmin
              ? 'Publiez vos photos WebP, suivez vos commandes et demandez vos retraits.'
              : 'Réservé aux vendeurs vérifiés Goma (demande activable ci-dessus).'}
          </p>
        </button>
      </div>

      {/* Apparence : Système / Clair / Sombre */}
      <section
        aria-labelledby="account-theme-heading"
        className="rounded-2xl border border-border bg-bg-surface-1 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-display font-semibold text-secondary">
            <Palette className="w-4 h-4 text-primary" aria-hidden="true" />
            <span>Apparence de l’interface</span>
          </div>
          <h2 id="account-theme-heading" className="font-display text-base font-bold text-text-high">
            Mode d’affichage (Clair / Sombre)
          </h2>
          <p className="font-body text-xs text-text-medium">
            Palette Argile &amp; Moutarde adaptée au plein soleil ou à la lecture nocturne.
          </p>
        </div>

        <div
          role="group"
          aria-label="Choisir le thème d’affichage"
          className="inline-flex items-center rounded-[12px] border border-border bg-bg-surface-2 p-1 self-start sm:self-center shrink-0"
        >
          {(
            [
              { id: 'system', label: 'Système', Icon: Monitor },
              { id: 'light', label: 'Clair', Icon: Sun },
              { id: 'dark', label: 'Sombre', Icon: Moon },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = themePreference === id;
            return (
              <button
                key={id}
                type="button"
                data-testid={`account-theme-${id}`}
                aria-pressed={active}
                onClick={() => setThemePreference(id)}
                className={`inline-flex items-center gap-1.5 rounded-[9px] px-3 py-2 min-h-[40px] sm:min-h-0 text-xs font-display font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-primary text-[#2B211B] shadow-sm'
                    : 'text-text-medium hover:text-text-high'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* PWA Mobile Installation Section — masqué automatiquement une fois installé */}
      {!isInstalled && (
        <div className="rounded-2xl border border-border bg-bg-surface-1 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-display font-semibold text-secondary">
              <Smartphone className="w-4 h-4 text-primary" aria-hidden="true" />
              <span>Accès direct &amp; Écran d’accueil</span>
            </div>
            <p className="font-display text-base font-bold text-text-high">
              Ajouter à votre écran d’accueil
            </p>
            <p className="font-body text-xs text-text-medium">
              Accès rapide d’un simple geste, catalogue consultable hors ligne et navigation fluide.
            </p>
          </div>
          <div className="w-full sm:w-auto shrink-0">
            <PWAInstallButton variant="account" />
          </div>
        </div>
      )}
    </div>
  );
}
