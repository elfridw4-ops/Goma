import { useEffect, useState, type FormEvent } from 'react';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  Bell,
  BellRing,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Compass,
  Download,
  FileText,
  Heart,
  Loader2,
  Lock,
  LogOut,
  MapPin,
  Monitor,
  Moon,
  Package,
  Palette,
  QrCode,
  Ruler,
  Shield,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Store,
  Sun,
  User,
  Wallet,
} from 'lucide-react';
import { AUTH_LOOKBOOK_IMAGE } from '../../data/catalog';
import { marketplaceService } from '../../services/marketplaceService';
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
  | 'become_vendor'
  | 'relay';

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
  onReplayIntro?: () => void;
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
  onReplayIntro,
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
  const [vendorTier, setVendorTier] = useState<'frip' | 'neuf'>('frip');
  const [shopName, setShopName] = useState('');
  const [shopCity, setShopCity] = useState('Cotonou');
  const [shopSpecialty, setShopSpecialty] = useState(
    'Friperie 1er choix & pièces uniques',
  );
  const [shopDescription, setShopDescription] = useState('');
  const [shopPhone, setShopPhone] = useState(session?.phone || '');
  const [vendorApplying, setVendorApplying] = useState(false);
  const [vendorFeedback, setVendorFeedback] = useState<string | null>(null);
  const [vendorError, setVendorError] = useState<string | null>(null);
  const [profileFormExpanded, setProfileFormExpanded] = useState(false);
  const [vendorAlertLowStock, setVendorAlertLowStock] = useState(true);
  const [vendorDefaultPayout, setVendorDefaultPayout] = useState<'mtn_money' | 'moov_money'>('mtn_money');

  // Confusion report inline state
  const [reportOrderId, setReportOrderId] = useState<string | null>(null);
  const [reportProductId, setReportProductId] = useState<string>('');
  const [reportMessage, setReportMessage] = useState('');
  const [reportBusy, setReportBusy] = useState(false);
  const [reportFeedback, setReportFeedback] = useState<string | null>(null);

  // Premium, Loyalty & GDPR state
  const [loyaltyPoints, setLoyaltyPoints] = useState(session?.loyaltyPoints ?? 0);
  const [isPremiumMember, setIsPremiumMember] = useState(Boolean(session?.isPremium));
  const [premiumBusy, setPremiumBusy] = useState(false);
  const [gdprBusy, setGdprBusy] = useState<'export' | 'anonymize' | null>(null);
  const [confirmAnonymize, setConfirmAnonymize] = useState(false);
  const [gdprFeedback, setGdprFeedback] = useState<string | null>(null);

  // Relay Operator scanner state
  const isRelayOrAdmin =
    session &&
    (session.role === 'relay_operator' ||
      session.role === 'admin' ||
      session.role === 'super_admin');
  const [relayOrders, setRelayOrders] = useState<
    Awaited<ReturnType<typeof marketplaceService.fetchRelayOrders>>
  >([]);
  const [qrInput, setQrInput] = useState('');
  const [relayBusy, setRelayBusy] = useState(false);
  const [relayFeedback, setRelayFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (session) {
      setLoyaltyPoints(session.loyaltyPoints ?? 0);
      setIsPremiumMember(Boolean(session.isPremium));
      void marketplaceService
        .fetchMyLoyalty()
        .then((res) => setLoyaltyPoints(res.points))
        .catch(() => {});
      if (isRelayOrAdmin) {
        void marketplaceService
          .fetchRelayOrders()
          .then(setRelayOrders)
          .catch(() => {});
      }
    }
  }, [session, isRelayOrAdmin]);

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
        ...(isRelayOrAdmin
          ? [{ id: 'relay' as const, label: 'Point Relais · QR' }]
          : []),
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
      {/* Mon Dressing Header Banner (carte éditoriale obsidienne & résumé 3 colonnes) */}
      {session ? (
        <div className="overflow-hidden rounded-2xl border border-[#D4A574]/25 bg-[#1A120D] text-[#FBF7EF] grid grid-cols-1 md:grid-cols-12 items-stretch shadow-layer-md">
          <div className="md:col-span-8 p-6 sm:p-8 flex flex-col justify-between gap-5">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-primary text-[#1A120D] flex items-center justify-center font-display text-xl font-bold shrink-0">
                {session.fullName.slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="inline-flex flex-wrap items-center gap-1.5 font-mono-tabular text-[11px] text-[#D4A574] mb-0.5">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    Mon Dressing ·{' '}
                    {session.role === 'super_admin'
                      ? 'Super Admin'
                      : session.role === 'admin'
                        ? 'Admin'
                        : session.role === 'vendor'
                          ? 'Vendeur'
                          : session.role === 'relay_operator'
                            ? 'Opérateur Relais'
                            : 'Client'}
                  </span>
                  {isPremiumMember && (
                    <span className="rounded bg-primary/25 border border-primary/40 px-1.5 py-0.5 text-[10px] font-bold text-[#FBF7EF]">
                      Goma Privilège
                    </span>
                  )}
                </p>
                <h1 className="font-display text-xl sm:text-2xl font-bold truncate">
                  {session.fullName}
                </h1>
                <p className="font-mono-tabular text-xs text-[#F2E9DA]/80 mt-0.5 truncate">
                  {session.email || 'Google Auth'}
                  {session.phone ? ` · ${session.phone}` : ''}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5 border-y border-[#F2E9DA]/12 py-3.5">
              <div>
                <p className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#F2E9DA]/65">
                  Favoris
                </p>
                <p className="font-mono-tabular text-lg sm:text-xl font-bold text-[#FBF7EF]">
                  {wishlistedProducts.length}
                </p>
              </div>
              <div>
                <p className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#F2E9DA]/65">
                  Commandes
                </p>
                <p className="font-mono-tabular text-lg sm:text-xl font-bold text-[#FBF7EF]">
                  {orders.length}
                </p>
              </div>
              <div>
                <p className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#F2E9DA]/65">
                  Points fidélité
                </p>
                <p className="font-mono-tabular text-lg sm:text-xl font-bold text-[#D4A574]">
                  {loyaltyPoints}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {isVendorOrAdmin && (
                <button
                  type="button"
                  onClick={onGoVendor}
                  className="inline-flex items-center gap-1.5 rounded-[10px] bg-primary px-4 py-2.5 text-xs font-display font-bold text-[#1A120D] hover:bg-accent cursor-pointer"
                >
                  <Store className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Espace Vendeur</span>
                </button>
              )}
              {isAdmin && (
                <button
                  type="button"
                  onClick={onGoAdmin}
                  className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#F2E9DA]/30 bg-[#FBF7EF]/12 px-4 py-2.5 text-xs font-display font-bold text-[#FBF7EF] hover:bg-[#FBF7EF]/22 cursor-pointer"
                >
                  <Shield className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Administration</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => void onSignOut()}
                className="inline-flex items-center gap-2 rounded-[10px] border border-[#F2E9DA]/25 bg-[#FBF7EF]/10 px-4 py-2.5 text-xs font-display font-semibold text-[#FBF7EF] hover:bg-[#B5432E] hover:border-[#B5432E] transition-colors cursor-pointer"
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
              alt="Sélection mode et lookbook de la marketplace Goma"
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
            className={`px-4 py-2.5 min-h-[44px] sm:min-h-0 rounded-t-xl text-xs sm:text-sm font-display font-semibold whitespace-nowrap cursor-pointer transition-[background-color,color] duration-75 ${
              activeTab === tab.id
                ? 'bg-[#2B211B] text-[#FBF7EF] dark:bg-primary dark:text-[#2B211B]'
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
                  ? 'Synchronisés sur votre compte Goma'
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
              <div className="space-y-4">
                {/* Moodboard Summary Banner (Money.jpg aesthetic) */}
                <div className="rounded-2xl border border-[#D4A574]/25 bg-gradient-to-r from-[#1A120D] via-[#2B211B] to-[#1A120D] text-[#FBF7EF] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
                  <div className="space-y-1">
                    <p className="font-mono-tabular text-[10px] uppercase tracking-[0.14em] text-[#D4A574]">
                      Moodboard · Mon Dressing
                    </p>
                    <p className="font-display text-base sm:text-lg font-bold">
                      {wishlistedProducts.length} pièce{wishlistedProducts.length > 1 ? 's' : ''} sélectionnée{wishlistedProducts.length > 1 ? 's' : ''} ·{' '}
                      <span className="font-mono-tabular text-[#D4A574]">
                        {formatPriceFcfa(
                          wishlistedProducts.reduce((sum, p) => sum + p.priceFcfa, 0),
                        )}
                      </span>
                    </p>
                    <p className="font-body text-xs text-[#F2E9DA]/75">
                      {wishlistedProducts.filter((p) => p.isUniquePiece).length} pièce(s) unique(s) ·{' '}
                      {wishlistedProducts.filter((p) => !p.isUniquePiece).length} pièce(s) d’atelier neuf
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onGoCatalogue}
                    className="self-start sm:self-center inline-flex items-center gap-1.5 min-h-[40px] rounded-xl bg-primary px-4 py-2 text-xs font-display font-bold text-[#1A120D] hover:bg-accent cursor-pointer shrink-0"
                  >
                    <span>Compléter ma sélection</span>
                    <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>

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

                          {status === 'delivered' &&
                            order.id &&
                            (order.items?.length ?? 0) > 0 && (
                              <button
                                type="button"
                                onClick={() => {
                                  const nextOpen =
                                    reportOrderId === order.id ? null : order.id!;
                                  setReportOrderId(nextOpen);
                                  setReportProductId(
                                    order.items?.[0]?.productId ?? '',
                                  );
                                  setReportMessage('');
                                  setReportFeedback(null);
                                }}
                                className="inline-flex items-center gap-1 min-h-[40px] sm:min-h-0 rounded-lg border border-border px-3 py-1.5 text-xs font-display font-semibold text-text-high hover:border-secondary cursor-pointer"
                              >
                                <span>Signaler une confusion…</span>
                              </button>
                            )}
                        </div>

                        {reportOrderId === order.id && (
                          <form
                            onSubmit={async (e) => {
                              e.preventDefault();
                              if (!order.id || !reportProductId || reportBusy)
                                return;
                              setReportBusy(true);
                              setReportFeedback(null);
                              try {
                                await marketplaceService.submitConfusionReport({
                                  orderId: order.id,
                                  productId: reportProductId,
                                  message: reportMessage.trim(),
                                });
                                setReportFeedback(
                                  'Signalement transmis au vendeur et à la modération.',
                                );
                                setReportMessage('');
                              } catch (err) {
                                setReportFeedback(
                                  err instanceof Error
                                    ? err.message
                                    : 'Impossible d’envoyer le signalement.',
                                );
                              } finally {
                                setReportBusy(false);
                              }
                            }}
                            className="rounded-xl border border-border bg-bg-surface-2 p-3.5 space-y-2.5"
                          >
                            <p className="font-display text-xs font-bold text-text-high">
                              Signaler une erreur de taille, modèle ou état
                            </p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <select
                                aria-label="Article concerné"
                                value={reportProductId}
                                onChange={(e) => setReportProductId(e.target.value)}
                                className="rounded-lg border border-border bg-bg-surface-1 px-2.5 py-2 text-base sm:text-xs text-text-high"
                              >
                                {(order.items ?? []).map((item) => (
                                  <option
                                    key={`${item.productId}-${item.selectedSize}`}
                                    value={item.productId}
                                  >
                                    {item.name} ({item.selectedSize})
                                  </option>
                                ))}
                              </select>
                              <input
                                type="text"
                                value={reportMessage}
                                onChange={(e) => setReportMessage(e.target.value)}
                                placeholder="Ex. Taille reçue M au lieu de L…"
                                className="rounded-lg border border-border bg-bg-surface-1 px-2.5 py-2 text-base sm:text-xs text-text-high placeholder:text-text-muted"
                              />
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="submit"
                                disabled={reportBusy}
                                className="min-h-[40px] sm:min-h-0 rounded-lg bg-text-high px-3 py-1.5 text-xs font-display font-bold text-bg-surface-1 hover:opacity-90 disabled:opacity-50 cursor-pointer"
                              >
                                {reportBusy ? 'Envoi…' : 'Envoyer le signalement'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setReportOrderId(null)}
                                className="min-h-[40px] sm:min-h-0 rounded-lg border border-border px-3 py-1.5 text-xs font-display font-semibold text-text-medium cursor-pointer"
                              >
                                Fermer
                              </button>
                              {reportFeedback && (
                                <p
                                  role="status"
                                  aria-live="polite"
                                  className="text-xs text-secondary"
                                >
                                  {reportFeedback}
                                </p>
                              )}
                            </div>
                          </form>
                        )}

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

      {/* Profile Tab — Grouped Settings (Mobile_compte.jpg + Paramètres Rôles) */}
      {session && activeTab === 'profile' && (
        <div className="space-y-5">
          {/* Groupe 1 : Compte & Identité */}
          <section aria-labelledby="grouped-account-heading" className="space-y-2">
            <h2
              id="grouped-account-heading"
              className="px-1 font-mono-tabular text-[11px] font-semibold uppercase tracking-[0.14em] text-text-medium"
            >
              Compte
            </h2>
            <div className="rounded-2xl border border-border bg-bg-surface-1 divide-y divide-border overflow-hidden">
              <button
                type="button"
                aria-expanded={profileFormExpanded}
                onClick={() => setProfileFormExpanded((prev) => !prev)}
                className="w-full min-h-[56px] px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-bg-surface-2/70 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <span className="w-8 h-8 rounded-lg bg-bg-surface-2 border border-border flex items-center justify-center text-secondary dark:text-primary shrink-0">
                    <User className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block font-display text-sm font-bold text-text-high">
                      Informations personnelles &amp; livraison
                    </span>
                    <span className="block font-body text-xs text-text-medium truncate">
                      {fullName || session.fullName} · {city}
                      {address ? `, ${address}` : ''}
                    </span>
                  </span>
                </span>
                <span className="inline-flex items-center gap-1.5 font-mono-tabular text-xs font-semibold text-secondary dark:text-primary shrink-0">
                  <span>{profileFormExpanded ? 'Masquer' : 'Modifier'}</span>
                  <ChevronRight
                    className={`w-4 h-4 transition-transform ${profileFormExpanded ? 'rotate-90' : ''}`}
                    aria-hidden="true"
                  />
                </span>
              </button>

              {profileFormExpanded && (
                <div className="p-4 sm:p-6 bg-bg-surface-2/40 space-y-4">
                  <p className="font-body text-xs text-text-medium">
                    Ces coordonnées restent strictement privées (APDP) et pré-remplissent vos commandes.
                  </p>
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
                        className="w-full rounded-[10px] border border-border bg-bg-surface-1 px-3 py-2 text-base sm:text-sm text-text-high"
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
                        className="w-full rounded-[10px] border border-border bg-bg-surface-1 px-3 py-2 text-base sm:text-sm font-mono-tabular text-text-high placeholder:text-text-muted"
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
                        className="w-full rounded-[10px] border border-border bg-bg-surface-1 px-3 py-2 text-base sm:text-sm text-text-high"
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
                        className="w-full rounded-[10px] border border-border bg-bg-surface-1 px-3 py-2 text-base sm:text-sm text-text-high placeholder:text-text-muted"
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
                </div>
              )}

              <button
                type="button"
                onClick={() => setActiveTab('sizes')}
                className="w-full min-h-[56px] px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-bg-surface-2/70 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <span className="w-8 h-8 rounded-lg bg-bg-surface-2 border border-border flex items-center justify-center text-secondary dark:text-primary shrink-0">
                    <Ruler className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <span className="font-display text-sm font-bold text-text-high">
                    Mes tailles &amp; quartier favori
                  </span>
                </span>
                <span className="inline-flex items-center gap-1.5 font-mono-tabular text-xs text-text-medium shrink-0">
                  <span>{dressingProfile.preferredSizes.length} taille(s)</span>
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </span>
              </button>

              <div className="px-4 sm:px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3 min-w-0">
                  <span className="w-8 h-8 rounded-lg bg-bg-surface-2 border border-border flex items-center justify-center text-primary shrink-0 mt-0.5">
                    <Sparkles className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div className="space-y-0.5 min-w-0">
                    <p className="font-display text-sm font-bold text-text-high">
                      Goma Privilège · <span className="font-mono-tabular">{loyaltyPoints} pts</span>
                    </p>
                    <p className="font-body text-xs text-text-medium">
                      {isPremiumMember
                        ? 'Abonnement actif : accès anticipé aux ventes privées.'
                        : 'Ventes privées & accès prioritaire (3 500 F / mois).'}
                    </p>
                  </div>
                </div>
                <div className="shrink-0">
                  {!isPremiumMember ? (
                    <button
                      type="button"
                      disabled={premiumBusy}
                      onClick={async () => {
                        setPremiumBusy(true);
                        try {
                          await marketplaceService.subscribePremium('mtn_money');
                          setIsPremiumMember(true);
                          setGdprFeedback('Abonnement Goma Privilège activé.');
                        } finally {
                          setPremiumBusy(false);
                        }
                      }}
                      className="min-h-[40px] rounded-[10px] bg-primary px-4 py-2 text-xs font-display font-bold text-[#2B211B] hover:bg-accent cursor-pointer"
                    >
                      {premiumBusy ? 'Activation…' : 'Activer'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={premiumBusy}
                      onClick={async () => {
                        setPremiumBusy(true);
                        try {
                          await marketplaceService.cancelPremium();
                          setIsPremiumMember(false);
                          setGdprFeedback('Abonnement Goma Privilège résilié.');
                        } finally {
                          setPremiumBusy(false);
                        }
                      }}
                      className="min-h-[40px] rounded-[10px] border border-border px-4 py-2 text-xs font-display font-semibold text-text-high hover:border-error cursor-pointer"
                    >
                      {premiumBusy ? 'Mise à jour…' : 'Résilier'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* Groupe 2 (Rôle Vendeur) : Paramètres Boutique */}
          {isVendorOrAdmin && (
            <section aria-labelledby="grouped-vendor-heading" className="space-y-2">
              <h2
                id="grouped-vendor-heading"
                className="px-1 font-mono-tabular text-[11px] font-semibold uppercase tracking-[0.14em] text-secondary dark:text-primary"
              >
                Paramètres Vendeur
              </h2>
              <div className="rounded-2xl border border-border bg-bg-surface-1 divide-y divide-border overflow-hidden">
                <button
                  type="button"
                  onClick={onGoVendor}
                  className="w-full min-h-[54px] px-4 sm:px-5 py-3 flex items-center justify-between gap-3 text-left hover:bg-bg-surface-2/70 transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <span className="w-8 h-8 rounded-lg bg-[#1A120D] text-[#D4A574] flex items-center justify-center shrink-0">
                      <Store className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <span className="font-display text-sm font-bold text-text-high truncate">
                      Console Boutique &amp; Catalogue
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-mono-tabular text-xs font-semibold text-secondary dark:text-primary shrink-0">
                    <span translate="no">{userShop?.name || 'Ma boutique'}</span>
                    <ChevronRight className="w-4 h-4" aria-hidden="true" />
                  </span>
                </button>

                <button
                  type="button"
                  role="switch"
                  aria-checked={vendorAlertLowStock}
                  onClick={() => setVendorAlertLowStock((prev) => !prev)}
                  className="w-full min-h-[54px] px-4 sm:px-5 py-3 flex items-center justify-between gap-3 text-left hover:bg-bg-surface-2/70 transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <span className="w-8 h-8 rounded-lg bg-bg-surface-2 border border-border flex items-center justify-center text-secondary dark:text-primary shrink-0">
                      <Bell className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0">
                      <span className="block font-display text-sm font-bold text-text-high">
                        Alertes stock faible (&lt;= 2 unités)
                      </span>
                      <span className="block font-body text-xs text-text-medium">
                        Notification automatique dès seuil critique
                      </span>
                    </span>
                  </span>
                  <span
                    className={`font-mono-tabular text-xs font-bold px-2.5 py-1 rounded-md shrink-0 ${
                      vendorAlertLowStock
                        ? 'bg-[#1A120D] text-[#D4A574]'
                        : 'bg-bg-surface-2 text-text-medium'
                    }`}
                  >
                    {vendorAlertLowStock ? 'Activées' : 'Inactives'}
                  </span>
                </button>

                <div className="min-h-[54px] px-4 sm:px-5 py-3 flex items-center justify-between gap-3">
                  <span className="flex items-center gap-3 min-w-0">
                    <span className="w-8 h-8 rounded-lg bg-bg-surface-2 border border-border flex items-center justify-center text-secondary dark:text-primary shrink-0">
                      <Wallet className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <span className="font-display text-sm font-bold text-text-high">
                      Canal de versement préféré
                    </span>
                  </span>
                  <select
                    aria-label="Canal de versement vendeur préféré"
                    value={vendorDefaultPayout}
                    onChange={(e) =>
                      setVendorDefaultPayout(
                        e.target.value as 'mtn_money' | 'moov_money',
                      )
                    }
                    className="rounded-lg border border-border bg-bg-surface-2 px-2.5 py-1.5 text-xs font-mono-tabular font-semibold text-text-high"
                  >
                    <option value="mtn_money">MTN Money</option>
                    <option value="moov_money">Moov Money</option>
                  </select>
                </div>
              </div>
            </section>
          )}

          {/* Groupe 3 (Rôle Admin / Super Admin) : Paramètres Gouvernance & Sécurité */}
          {isAdmin && (
            <section aria-labelledby="grouped-admin-heading" className="space-y-2">
              <h2
                id="grouped-admin-heading"
                className="px-1 font-mono-tabular text-[11px] font-semibold uppercase tracking-[0.14em] text-secondary dark:text-primary"
              >
                Paramètres Administration
              </h2>
              <div className="rounded-2xl border border-border bg-bg-surface-1 divide-y divide-border overflow-hidden">
                <button
                  type="button"
                  onClick={onGoAdmin}
                  className="w-full min-h-[54px] px-4 sm:px-5 py-3 flex items-center justify-between gap-3 text-left hover:bg-bg-surface-2/70 transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <span className="w-8 h-8 rounded-lg bg-[#1A120D] text-[#D4A574] flex items-center justify-center shrink-0">
                      <Shield className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0">
                      <span className="block font-display text-sm font-bold text-text-high">
                        Console Supervision Marketplace
                      </span>
                      <span className="block font-body text-xs text-text-medium">
                        Boutiques, matrice RBAC, retraits &amp; audit
                      </span>
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-mono-tabular text-xs font-bold text-secondary dark:text-primary shrink-0">
                    <span>
                      {session.role === 'super_admin'
                        ? 'Niveau 0'
                        : `Niveau ${session.permissionLevel ?? 2}`}
                    </span>
                    <ChevronRight className="w-4 h-4" aria-hidden="true" />
                  </span>
                </button>

                <div className="min-h-[54px] px-4 sm:px-5 py-3 flex items-center justify-between gap-3">
                  <span className="flex items-center gap-3 min-w-0">
                    <span className="w-8 h-8 rounded-lg bg-bg-surface-2 border border-border flex items-center justify-center text-secondary dark:text-primary shrink-0">
                      <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <span className="font-display text-sm font-bold text-text-high">
                      Validation des boutiques &amp; matrice RBAC
                    </span>
                  </span>
                  <span className="font-mono-tabular text-xs text-text-medium shrink-0">
                    {session.role === 'super_admin' ? 'Écriture Niv. 0' : 'Lecture'}
                  </span>
                </div>
              </div>
            </section>
          )}

          {/* Groupe 4 : Support & Données APDP */}
          <section aria-labelledby="grouped-apdp-heading" className="space-y-2">
            <h2
              id="grouped-apdp-heading"
              className="px-1 font-mono-tabular text-[11px] font-semibold uppercase tracking-[0.14em] text-text-medium"
            >
              Support &amp; Loi APDP Bénin
            </h2>
            <div className="rounded-2xl border border-border bg-bg-surface-1 divide-y divide-border overflow-hidden">
              <div className="px-4 sm:px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <p className="font-display text-sm font-bold text-text-high">
                    Mes données personnelles (APDP / RGPD)
                  </p>
                  <p className="font-body text-xs text-text-medium">
                    Archive JSON complète de votre compte ou anonymisation irréversible.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={gdprBusy !== null}
                    onClick={async () => {
                      setGdprBusy('export');
                      setGdprFeedback(null);
                      try {
                        const data = await marketplaceService.exportMyGdprData();
                        const blob = new Blob([JSON.stringify(data, null, 2)], {
                          type: 'application/json',
                        });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = `goma-export-apdp-${new Date().toISOString().slice(0, 10)}.json`;
                        a.click();
                        URL.revokeObjectURL(url);
                        setGdprFeedback('Export JSON APDP téléchargé.');
                      } catch (err) {
                        setGdprFeedback(
                          err instanceof Error
                            ? err.message
                            : 'Échec de l’export APDP.',
                        );
                      } finally {
                        setGdprBusy(null);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-0 rounded-lg border border-border bg-bg-surface-2 px-3.5 py-2 text-xs font-display font-semibold text-text-high hover:border-secondary cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {gdprBusy === 'export'
                        ? 'Export…'
                        : 'Exporter mes données (JSON)'}
                    </span>
                  </button>

                  {!confirmAnonymize ? (
                    <button
                      type="button"
                      disabled={gdprBusy !== null}
                      onClick={() => setConfirmAnonymize(true)}
                      className="min-h-[44px] sm:min-h-0 rounded-lg border border-error/35 px-3.5 py-2 text-xs font-display font-semibold text-error hover:bg-error/10 cursor-pointer"
                    >
                      Anonymiser mon compte…
                    </button>
                  ) : (
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        disabled={gdprBusy !== null}
                        onClick={async () => {
                          setGdprBusy('anonymize');
                          setGdprFeedback(null);
                          try {
                            await marketplaceService.anonymizeMyAccount();
                            await onSignOut();
                          } catch (err) {
                            setGdprFeedback(
                              err instanceof Error
                                ? err.message
                                : 'Impossible d’anonymiser ce compte.',
                            );
                            setConfirmAnonymize(false);
                          } finally {
                            setGdprBusy(null);
                          }
                        }}
                        className="min-h-[44px] sm:min-h-0 rounded-lg bg-error px-3 py-2 text-xs font-display font-bold text-[#FBF7EF] hover:opacity-90 cursor-pointer"
                      >
                        Confirmer l’effacement APDP
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmAnonymize(false)}
                        className="min-h-[44px] sm:min-h-0 rounded-lg border border-border px-3 py-2 text-xs font-display font-semibold text-text-medium cursor-pointer"
                      >
                        Annuler
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {gdprFeedback && (
                <p role="status" aria-live="polite" className="px-4 sm:px-5 py-3 text-xs text-secondary bg-bg-surface-2/50">
                  {gdprFeedback}
                </p>
              )}
            </div>
          </section>
        </div>
      )}

      {/* Relay Operator Tab */}
      {session && isRelayOrAdmin && activeTab === 'relay' && (
        <section className="rounded-2xl border border-border bg-bg-surface-1 p-5 sm:p-6 space-y-5">
          <div>
            <h2 className="font-display text-lg font-bold text-text-high">
              Point Relais · Validation de retrait par QR code
            </h2>
            <p className="font-body text-xs text-text-medium">
              Saisissez ou scannez le code QR présenté par le client (usage unique, données minimisées).
            </p>
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!qrInput.trim() || relayBusy) return;
              setRelayBusy(true);
              setRelayFeedback(null);
              try {
                await marketplaceService.scanRelayOrderQr({
                  qrToken: qrInput.trim(),
                });
                setRelayFeedback('Retrait validé avec succès : colis remis et points fidélité crédités.');
                setQrInput('');
                const refreshed = await marketplaceService.fetchRelayOrders();
                setRelayOrders(refreshed);
              } catch (err) {
                setRelayFeedback(
                  err instanceof Error
                    ? err.message
                    : 'Impossible de valider ce code QR.',
                );
              } finally {
                setRelayBusy(false);
              }
            }}
            className="flex flex-col sm:flex-row gap-2"
          >
            <input
              type="text"
              value={qrInput}
              onChange={(e) => setQrInput(e.target.value)}
              placeholder="GOMA-QR-CMD-…"
              className="flex-1 rounded-[10px] border border-border bg-bg-surface-2 px-3 py-2 text-base sm:text-sm font-mono-tabular text-text-high"
            />
            <button
              type="submit"
              disabled={relayBusy}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] sm:min-h-0 rounded-[10px] bg-primary px-4 py-2 text-xs font-display font-bold text-[#2B211B] hover:bg-accent cursor-pointer"
            >
              <QrCode className="w-4 h-4" aria-hidden="true" />
              <span>{relayBusy ? 'Validation…' : 'Valider la remise'}</span>
            </button>
          </form>

          {relayFeedback && (
            <p role="status" aria-live="polite" className="text-xs font-body text-secondary">
              {relayFeedback}
            </p>
          )}

          <div className="space-y-2">
            {relayOrders.length === 0 ? (
              <p className="text-xs text-text-medium">
                Aucun colis en attente de retrait dans ce point relais.
              </p>
            ) : (
              relayOrders.map((ro) => (
                <div
                  key={ro.orderNumber}
                  className="rounded-xl border border-border bg-bg-surface-2 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <p className="font-mono-tabular font-bold text-text-high">
                      {ro.orderNumber} · {ro.customerFirstName} ({ro.phoneLast4})
                    </p>
                    <p className="text-text-medium">
                      {ro.itemCount} article(s) · Paiement : {ro.paymentStatus} · Statut : {ro.fulfillmentStatus}
                    </p>
                  </div>
                  <span className="font-mono-tabular text-secondary">
                    {ro.qrUsedAt ? `Retiré le ${ro.qrUsedAt.slice(0, 10)}` : 'En attente de scan'}
                  </span>
                </div>
              ))
            )}
          </div>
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
              {/* Carte d'onboarding lumineuse On-boarding_revendeur.jpg avec stepper & comparaison Check/Lock */}
              <div className="relative overflow-hidden rounded-3xl border border-[#D4A574]/35 bg-[#120D09] text-[#FBF7EF] p-5 sm:p-7 space-y-5 shadow-xl">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 w-[420px] h-[240px] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(212,165,116,0.38),rgba(192,138,46,0.14)_50%,transparent_75%)] blur-2xl"
                />

                <div className="relative z-10 flex items-center justify-between gap-3">
                  <div className="inline-flex items-center gap-2 font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.16em] text-[#D4A574]">
                    <span className="w-5 h-5 rounded-full bg-primary text-[#1A120D] font-bold flex items-center justify-center">
                      1
                    </span>
                    <span>Formule</span>
                    <span className="w-6 h-px bg-[#F2E9DA]/25" aria-hidden="true" />
                    <span className="w-5 h-5 rounded-full border border-[#F2E9DA]/35 text-[#F2E9DA]/70 flex items-center justify-center">
                      2
                    </span>
                    <span className="text-[#F2E9DA]/70">Fiche boutique</span>
                  </div>
                  <span className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#F2E9DA]/65 hidden sm:inline">
                    Bénin · Vérifié
                  </span>
                </div>

                <div className="relative z-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div className="space-y-1.5 max-w-xl">
                    <h2 className="font-display text-2xl sm:text-3xl font-bold leading-tight">
                      Ouvrez votre boutique sur <span translate="no">Goma</span>
                    </h2>
                    <p className="font-body text-xs sm:text-sm text-[#F2E9DA]/80">
                      Comparez les deux formules ci-dessous avant de renseigner votre fiche : notre équipe valide chaque demande.
                    </p>
                  </div>

                  {/* Sélecteur 2 niveaux (Friperie 1er choix / Atelier Neuf) */}
                  <div
                    role="tablist"
                    aria-label="Choisir le type de boutique"
                    className="inline-flex rounded-xl border border-[#F2E9DA]/18 bg-[#1E1611] p-1 shrink-0 self-start sm:self-end"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={vendorTier === 'frip'}
                      onClick={() => {
                        setVendorTier('frip');
                        setShopSpecialty('Friperie 1er choix & pièces uniques');
                      }}
                      className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-display font-bold whitespace-nowrap transition-colors cursor-pointer ${
                        vendorTier === 'frip'
                          ? 'bg-primary text-[#1A120D] shadow-sm'
                          : 'text-[#F2E9DA]/75 hover:text-[#FBF7EF]'
                      }`}
                    >
                      Friperie 1er choix
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={vendorTier === 'neuf'}
                      onClick={() => {
                        setVendorTier('neuf');
                        setShopSpecialty('Prêt-à-porter neuf & création locale');
                      }}
                      className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-display font-bold whitespace-nowrap transition-colors cursor-pointer ${
                        vendorTier === 'neuf'
                          ? 'bg-primary text-[#1A120D] shadow-sm'
                          : 'text-[#F2E9DA]/75 hover:text-[#FBF7EF]'
                      }`}
                    >
                      Atelier Neuf
                    </button>
                  </div>
                </div>

                {/* Liste comparative Check / Lock fidèle à On-boarding_revendeur.jpg */}
                <div className="relative z-10 rounded-2xl border border-[#F2E9DA]/15 bg-[#1B1410]/90 divide-y divide-[#F2E9DA]/10 overflow-hidden">
                  {(
                    [
                      {
                        title: 'Publication express pièce unique',
                        desc: 'Compression WebP automatique & détection couleur dominante en 1 clic.',
                        included: vendorTier === 'frip',
                      },
                      {
                        title: 'Gestion multi-tailles & variantes',
                        desc: 'Stocks automatisés S/M/L/XL ou pointures avec alertes seuil faible.',
                        included: vendorTier === 'neuf',
                      },
                      {
                        title: 'Retraits Mobile Money tracés',
                        desc: 'Versements vers MTN Mobile Money & Moov Money dès 1 000 F.',
                        included: true,
                      },
                      {
                        title: 'Remise QR & factures PDF',
                        desc: 'Validation point relais sécurisée et reçus téléchargeables pour vos clients.',
                        included: true,
                      },
                    ] as const
                  ).map((row) => (
                    <div
                      key={row.title}
                      className="px-4 py-3.5 flex items-center justify-between gap-4"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p
                          className={`font-display text-sm font-bold ${
                            row.included ? 'text-[#FBF7EF]' : 'text-[#F2E9DA]/55'
                          }`}
                        >
                          {row.title}
                        </p>
                        <p className="font-body text-xs text-[#F2E9DA]/70 leading-relaxed">
                          {row.desc}
                        </p>
                      </div>
                      {row.included ? (
                        <span
                          aria-label="Inclus dans cette formule"
                          className="w-7 h-7 rounded-full bg-[#FBF7EF] text-[#1A120D] flex items-center justify-center shrink-0"
                        >
                          <Check className="w-4 h-4 stroke-[2.75]" aria-hidden="true" />
                        </span>
                      ) : (
                        <span
                          aria-label="Réservé à l’autre formule"
                          className="w-7 h-7 rounded-full border border-[#F2E9DA]/25 text-[#F2E9DA]/55 flex items-center justify-center shrink-0"
                        >
                          <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                        </span>
                      )}
                    </div>
                  ))}
                </div>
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

      {/* Bloc groupé Préférences & Application (Mobile_compte.jpg) */}
      <div className="space-y-2">
        <h2 className="px-1 font-mono-tabular text-[11px] font-semibold uppercase tracking-[0.14em] text-text-medium">
          Préférences
        </h2>
        <div className="rounded-2xl border border-border bg-bg-surface-1 divide-y divide-border overflow-hidden">
          <section
            aria-labelledby="account-theme-heading"
            className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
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

        {onReplayIntro && (
          <button
            type="button"
            onClick={onReplayIntro}
            className="w-full p-5 flex items-center justify-between gap-4 text-left hover:bg-bg-surface-2/70 transition-colors cursor-pointer"
          >
            <div className="space-y-0.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-display font-semibold text-secondary">
                <Compass className="w-4 h-4 text-primary" aria-hidden="true" />
                <span>Découverte éditoriale</span>
              </div>
              <p className="font-display text-base font-bold text-text-high">
                Revoir l’introduction Studio Cotonou
              </p>
            </div>
            <span className="inline-flex items-center gap-1 font-mono-tabular text-xs font-semibold text-secondary dark:text-primary shrink-0">
              <span>Lancer</span>
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </span>
          </button>
        )}

        {!isInstalled && (
          <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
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
      </div>
    </div>
  );
}
