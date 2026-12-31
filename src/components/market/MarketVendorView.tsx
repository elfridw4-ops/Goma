import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  Archive,
  ArrowLeft,
  CheckCircle2,
  Edit3,
  ImagePlus,
  Loader2,
  Package,
  Plus,
  Search,
  ShieldAlert,
  Star,
  Store,
  Trash2,
  Truck,
  Wallet,
  X,
} from 'lucide-react';
import { computeVendorProductPerformance } from '../../utils/dashboardMetrics';
import { marketplaceService } from '../../services/marketplaceService';
import type {
  ConfusionReport,
  FulfillmentStatus,
  MarketSegment,
  OrderConfirmation,
  PayoutRequest,
  Product,
  ProductColor,
  ProductCondition,
  SellerDraft,
  Shop,
  UserSession,
  VendorStatsSummary,
} from '../../types/marketplace';
import {
  deriveProductColor,
  getColorSwatchStyle,
  PRODUCT_COLORS,
} from '../../utils/catalogHelpers';
import {
  PAYMENT_METHOD_LABELS,
  createProductFromDraft,
  formatPriceFcfa,
  formatShopDeliverySummary,
  resolveDeliveryRuleForShop,
  validateSellerDraft,
} from '../../utils/marketplaceLogic';
import { compressAndUploadProductImageWithMeta } from '../../utils/imageUpload';
import {
  formatSubmitShortcutHint,
  useUnsavedChangesWarning,
} from '../../utils/uiHelpers';
import { useModalAccessibility } from '../../utils/useModalAccessibility';
import { ResilientImage } from '../ResilientImage';

interface MarketVendorViewProps {
  session: UserSession | null;
  products: Product[];
  shops: Shop[];
  sellerOrders: OrderConfirmation[];
  payouts: PayoutRequest[];
  onGoLogin: () => void;
  onGoAccount: () => void;
  onGoHome?: () => void;
  onSaveProduct: (product: Product, isUpdate: boolean) => Promise<void>;
  onArchiveProduct: (productId: string) => Promise<void>;
  onUpdateOrderFulfillment: (
    orderId: string,
    nextStatus: FulfillmentStatus,
  ) => Promise<void>;
  onRequestPayout: (params: {
    shopId: string;
    amountFcfa: number;
    mobileMoneyNumber: string;
    provider: 'mtn_money' | 'moov_money';
  }) => Promise<void>;
  onUpdateShopSettings?: (params: {
    shopId: string;
    deliveryFeeFcfa: number;
    freeShippingThresholdFcfa: number | null;
    pickupAddress?: string;
    pickupHours?: string;
  }) => Promise<Shop>;
}

const SEGMENTS: Exclude<MarketSegment, 'Tous'>[] = [
  'Femme',
  'Homme',
  'Chaussure',
  'Sacs',
  'Bijoux',
  'Enfant',
  'Accessoires',
  'Maison & Déco',
  'Beauté & Soin',
  'Électronique',
  'Sport & Loisirs',
];

const EMPTY_DRAFT: SellerDraft = {
  name: '',
  condition: 'frip',
  segment: 'Femme',
  color: 'Sable',
  priceFcfa: '',
  stockCount: '1',
  material: '',
  sizesInput: 'M',
  geoCity: 'Cotonou',
  description: '',
  images: [],
  isUniquePiece: true,
};

const GAUGE_SEGMENTS = 11;

function SegmentedArcGauge({
  pct,
  color,
  size = 'md',
  label,
}: {
  pct: number;
  color: string;
  size?: 'sm' | 'md';
  label: string;
}) {
  const clamped = Math.max(0, Math.min(100, pct));
  const filledCount = Math.round((clamped / 100) * GAUGE_SEGMENTS);
  const cx = 40;
  const cy = 40;
  const rInner = 22;
  const rOuter = 31;

  return (
    <svg
      viewBox="0 0 80 46"
      className={size === 'sm' ? 'w-12 h-7 shrink-0' : 'w-20 h-12 shrink-0'}
      role="img"
      aria-label={label}
    >
      {Array.from({ length: GAUGE_SEGMENTS }).map((_, idx) => {
        const angleDeg = 180 - (idx * 180) / (GAUGE_SEGMENTS - 1);
        const rad = (angleDeg * Math.PI) / 180;
        const x1 = cx + rInner * Math.cos(rad);
        const y1 = cy - rInner * Math.sin(rad);
        const x2 = cx + rOuter * Math.cos(rad);
        const y2 = cy - rOuter * Math.sin(rad);
        const active = idx < filledCount;
        return (
          <line
            key={idx}
            x1={x1.toFixed(1)}
            y1={y1.toFixed(1)}
            x2={x2.toFixed(1)}
            y2={y2.toFixed(1)}
            stroke={active ? color : 'currentColor'}
            className={active ? undefined : 'text-border'}
            strokeWidth={size === 'sm' ? '4.5' : '4.8'}
            strokeLinecap="round"
            opacity={active ? 1 : 0.65}
          />
        );
      })}
    </svg>
  );
}

export function MarketVendorView({
  session,
  products,
  shops,
  sellerOrders,
  payouts,
  onGoLogin,
  onGoAccount,
  onGoHome,
  onSaveProduct,
  onArchiveProduct,
  onUpdateOrderFulfillment,
  onRequestPayout,
  onUpdateShopSettings,
}: MarketVendorViewProps) {
  const canAccess =
    session &&
    (session.role === 'vendor' ||
      session.role === 'admin' ||
      session.role === 'super_admin');

  const [tab, setTab] = useState<'catalog' | 'orders' | 'payouts' | 'reports' | 'settings'>('catalog');
  const [vendorStats, setVendorStats] = useState<VendorStatsSummary | null>(null);
  const [vendorReports, setVendorReports] = useState<ConfusionReport[]>([]);
  const [replyDraftMap, setReplyDraftMap] = useState<Record<string, string>>({});
  const [replyBusyId, setReplyBusyId] = useState<string | null>(null);
  const [draft, setDraft] = useState<SellerDraft>(EMPTY_DRAFT);
  const [colorManuallyEdited, setColorManuallyEdited] = useState(false);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);
  const [errors, setErrors] = useState<
    Partial<Record<keyof SellerDraft, string>>
  >({});
  const [feedback, setFeedback] = useState<string | null>(null);

  const [payoutAmount, setPayoutAmount] = useState('');
  const [payoutNumber, setPayoutNumber] = useState(session?.phone || '');
  const [payoutProvider, setPayoutProvider] = useState<
    'mtn_money' | 'moov_money'
  >('mtn_money');
  const [payoutBusy, setPayoutBusy] = useState(false);
  const [payoutMsg, setPayoutMsg] = useState<string | null>(null);
  const [confirmArchiveId, setConfirmArchiveId] = useState<string | null>(null);
  const [catalogSearch, setCatalogSearch] = useState('');
  const [stockFilter, setStockFilter] = useState<'all' | 'low' | 'out'>('all');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [customCategoryMode, setCustomCategoryMode] = useState(false);
  const [deliveryFeeInput, setDeliveryFeeInput] = useState('1000');
  const [freeShippingEnabled, setFreeShippingEnabled] = useState(true);
  const [freeThresholdInput, setFreeThresholdInput] = useState('25000');
  const [pickupAddressInput, setPickupAddressInput] = useState('');
  const [pickupHoursInput, setPickupHoursInput] = useState('');
  const [savingShopSettings, setSavingShopSettings] = useState(false);
  const [shopSettingsMsg, setShopSettingsMsg] = useState<string | null>(null);
  const drawerCloseBtnRef = useRef<HTMLButtonElement>(null);

  const closeDrawer = useCallback(() => {
    setDrawerOpen(false);
  }, []);

  useModalAccessibility(drawerOpen, closeDrawer, drawerCloseBtnRef);

  const openCreateDrawer = () => {
    setEditingProductId(null);
    setColorManuallyEdited(false);
    setCustomCategoryMode(false);
    setErrors({});
    setFeedback(null);
    setDraft(EMPTY_DRAFT);
    setDrawerOpen(true);
  };

  useEffect(() => {
    if (!canAccess) return;
    void marketplaceService
      .fetchVendorStats()
      .then(setVendorStats)
      .catch(() => {});
    void marketplaceService
      .fetchVendorReports()
      .then(setVendorReports)
      .catch(() => {});
  }, [canAccess, sellerOrders.length, payouts.length]);

  useEffect(() => {
    if (!session) return;
    const matched =
      shops.find((s) => s.ownerUid === session.id || s.id === session.shopId) ??
      shops[0];
    if (!matched) return;
    const rule = resolveDeliveryRuleForShop(matched);
    setDeliveryFeeInput(String(rule.baseFeeFcfa));
    setFreeShippingEnabled(rule.freeThresholdFcfa !== null);
    setFreeThresholdInput(String(rule.freeThresholdFcfa ?? 25000));
    setPickupAddressInput(matched.pickupAddress || '');
    setPickupHoursInput(matched.pickupHours || '');
  }, [
    session?.id,
    session?.shopId,
    shops,
  ]);

  const isCatalogDraftDirty =
    Boolean(canAccess) &&
    tab === 'catalog' &&
    !savingProduct &&
    (draft.name.trim() !== '' ||
      draft.description.trim() !== '' ||
      draft.priceFcfa.trim() !== '' ||
      draft.images.length > 0);
  useUnsavedChangesWarning(isCatalogDraftDirty);

  if (!session) {
    return (
      <div className="mx-auto max-w-[780px] px-4 sm:px-6 py-12">
        <div
          data-testid="vendor-rbac-guard"
          className="rounded-card border border-border bg-bg-surface-1 p-8 text-center space-y-4 shadow-sm"
        >
          <ShieldAlert className="w-10 h-10 text-secondary dark:text-primary mx-auto" aria-hidden="true" />
          <h1 className="font-display text-2xl font-bold text-text-high">
            Espace Vendeur protégé
          </h1>
          <p className="font-body text-sm text-text-medium">
            Connectez-vous avec votre compte Google pour accéder à votre boutique, gérer vos stocks et suivre vos commandes.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={onGoLogin}
              className="rounded-xl bg-primary px-5 py-3 text-sm font-display font-bold text-[#1A120D] hover:bg-accent cursor-pointer"
            >
              Se connecter
            </button>
            {onGoHome && (
              <button
                type="button"
                onClick={onGoHome}
                className="rounded-xl border border-border bg-bg-surface-2 px-5 py-3 text-sm font-display font-semibold text-text-high hover:border-secondary cursor-pointer"
              >
                Retour à la boutique
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (!canAccess) {
    return (
      <div className="mx-auto max-w-[820px] px-4 sm:px-6 py-12">
        <div
          data-testid="vendor-rbac-guard"
          className="relative overflow-hidden rounded-2xl border border-[#D4A574]/35 bg-[#120D09] text-[#FBF7EF] p-8 sm:p-10 text-center space-y-5 shadow-xl"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[360px] h-[200px] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(212,165,116,0.32),rgba(192,138,46,0.12)_50%,transparent_75%)] blur-2xl"
          />
          <div className="relative z-10 w-12 h-12 rounded-2xl bg-[#1E1611] border border-[#D4A574]/35 text-[#D4A574] flex items-center justify-center mx-auto">
            <Store className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="relative z-10 space-y-2 max-w-md mx-auto">
            <p className="font-mono-tabular text-[10px] uppercase tracking-[0.16em] text-[#D4A574]">
              Onboarding Boutique Partenaire
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold">
              Activez votre boutique vendeur
            </h1>
            <p className="font-body text-sm text-[#F2E9DA]/80">
              Votre compte actuel a le rôle <strong>Acheteur</strong>. Choisissez votre formule (Friperie 1er choix ou Atelier Neuf) depuis l’onglet « Devenir vendeur » de votre espace client.
            </p>
          </div>
          <button
            type="button"
            onClick={onGoAccount}
            className="relative z-10 rounded-button bg-primary px-6 py-3 min-h-[44px] text-sm font-display font-bold text-[#1A120D] hover:bg-accent cursor-pointer"
          >
            Ouvrir l’onboarding vendeur
          </button>
        </div>
      </div>
    );
  }

  const vendorShop =
    shops.find((s) => s.ownerUid === session.id || s.id === session.shopId) ??
    shops[0];
  const vendorProducts = products.filter(
    (p) =>
      p.status !== 'archived' &&
      (p.ownerUid === session.id ||
        (vendorShop && p.shopId === vendorShop.id) ||
        session.role === 'super_admin' ||
        session.role === 'admin'),
  );
  const totalStockUnits = vendorProducts.reduce(
    (sum, p) => sum + (p.stockCount ?? 0),
    0,
  );
  const nonCancelledOrders = sellerOrders.filter(
    (o) => o.fulfillmentStatus !== 'cancelled',
  );
  const vendorRevenue = nonCancelledOrders.reduce(
    (sum, o) => sum + o.totalFcfa,
    0,
  );
  const inStockProductsCount = vendorProducts.filter(
    (p) => (p.stockCount ?? 0) > 0,
  ).length;
  const lowOrOutProductsCount = vendorProducts.filter(
    (p) => (p.stockCount ?? 0) <= 2,
  ).length;
  const stockAvailabilityPct =
    vendorProducts.length > 0
      ? Math.round((inStockProductsCount / vendorProducts.length) * 100)
      : 0;
  const recentOrdersSlice = nonCancelledOrders.slice(0, 6).reverse();
  const maxRecentOrderTotal = Math.max(
    1,
    ...recentOrdersSlice.map((o) => o.totalFcfa),
  );
  const vendorPerfs = vendorProducts.map((item) => ({
    item,
    perf: computeVendorProductPerformance(item, sellerOrders),
  }));
  const totalSoldUnits = vendorPerfs.reduce((sum, entry) => sum + entry.perf.soldUnits, 0);
  const topVendorEntry =
    vendorPerfs.length > 0
      ? [...vendorPerfs].sort(
          (a, b) =>
            b.perf.soldUnits - a.perf.soldUnits ||
            (b.item.stockCount ?? 0) - (a.item.stockCount ?? 0),
        )[0]
      : null;
  const avgPerfLabel =
    vendorProducts.length === 0
      ? 'Vide'
      : stockAvailabilityPct >= 80
        ? 'Optimale'
        : stockAvailabilityPct >= 50
          ? 'Bonne'
          : 'À renforcer';
  const avgPerfColor =
    stockAvailabilityPct >= 80
      ? 'var(--status-success)'
      : stockAvailabilityPct >= 50
        ? 'var(--status-warning)'
        : 'var(--status-error)';
  const filteredVendorProducts = vendorProducts.filter((item) => {
    const q = catalogSearch.trim().toLowerCase();
    const matchesSearch =
      !q ||
      item.name.toLowerCase().includes(q) ||
      item.segment.toLowerCase().includes(q) ||
      item.material.toLowerCase().includes(q);
    if (!matchesSearch) return false;
    const stock = item.stockCount ?? 0;
    if (stockFilter === 'low') return stock > 0 && stock <= 2;
    if (stockFilter === 'out') return stock <= 0;
    return true;
  });

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    setErrors((prev) => ({ ...prev, images: undefined }));
    try {
      const result = await compressAndUploadProductImageWithMeta(file);
      const shouldAutoApplyColor =
        Boolean(result.suggestedColor) &&
        !colorManuallyEdited &&
        (!editingProductId || draft.images.length === 0);
      setDraft((prev) => ({
        ...prev,
        ...(shouldAutoApplyColor && result.suggestedColor
          ? { color: result.suggestedColor }
          : {}),
        images: [...prev.images, result.url].slice(0, 6),
        imageBlurMap: {
          ...(prev.imageBlurMap ?? {}),
          [result.url]: result.lqip,
        },
      }));
      setFeedback(
        shouldAutoApplyColor && result.suggestedColor
          ? `Photo optimisée en WebP (${Math.max(1, Math.round(result.compressedBytes / 1024))} Ko) · Couleur détectée : ${result.suggestedColor}.`
          : `Photo optimisée en WebP (${Math.max(1, Math.round(result.compressedBytes / 1024))} Ko).`,
      );
    } catch (err) {
      setErrors((prev) => ({
        ...prev,
        images:
          err instanceof Error
            ? err.message
            : 'Erreur lors du traitement de la photo.',
      }));
    } finally {
      setUploadingImage(false);
      e.target.value = '';
    }
  };

  const handleAddImageUrl = () => {
    const trimmed = imageUrlInput.trim();
    if (!trimmed.startsWith('https://') && !trimmed.startsWith('/')) {
      setErrors((prev) => ({
        ...prev,
        images: 'L’URL doit commencer par https:// ou /',
      }));
      return;
    }
    setDraft((prev) => ({
      ...prev,
      images: [...prev.images, trimmed].slice(0, 6),
    }));
    setImageUrlInput('');
  };

  const handleEditProduct = (p: Product) => {
    setEditingProductId(p.id);
    setColorManuallyEdited(true);
    setCustomCategoryMode(
      !SEGMENTS.includes(p.segment as Exclude<MarketSegment, 'Tous'>),
    );
    setDraft({
      id: p.id,
      name: p.name,
      condition: p.condition,
      segment: p.segment,
      color: deriveProductColor(p),
      priceFcfa: String(p.priceFcfa),
      stockCount: String(p.stockCount),
      material: p.material,
      sizesInput: p.sizes.join(', '),
      geoCity: p.geoCity,
      description: p.description,
      images: [...p.images],
      ...(p.imageBlurMap ? { imageBlurMap: { ...p.imageBlurMap } } : {}),
      isUniquePiece: p.isUniquePiece,
    });
    setFeedback(null);
    setErrors({});
    setDrawerOpen(true);
  };

  const submitProductDraft = async () => {
    if (savingProduct) return;
    const validation = validateSellerDraft(draft);
    if (Object.keys(validation).length > 0) {
      setErrors(validation);
      return;
    }
    setErrors({});
    setSavingProduct(true);
    setFeedback(null);
    const startedAt = Date.now();
    try {
      const product = createProductFromDraft(
        draft,
        vendorProducts.length + 1,
        vendorShop?.name || `Atelier ${session.fullName}`,
        {
          shopId: vendorShop?.id || session.shopId || `shop-${session.id.slice(0, 8)}`,
          ownerUid: session.id,
        },
      );
      await onSaveProduct(product, Boolean(editingProductId));
      const elapsed = Date.now() - startedAt;
      if (elapsed < 320) {
        await new Promise((r) => window.setTimeout(r, 320 - elapsed));
      }
      setFeedback(
        editingProductId
          ? `Article « ${product.name} » mis à jour.`
          : `Article « ${product.name} » publié sur la marketplace.`,
      );
      setEditingProductId(null);
      setColorManuallyEdited(false);
      setCustomCategoryMode(false);
      setDraft(EMPTY_DRAFT);
      setDrawerOpen(false);
    } catch (err) {
      setFeedback(
        err instanceof Error
          ? err.message
          : 'Impossible d’enregistrer cet article.',
      );
    } finally {
      setSavingProduct(false);
    }
  };

  const handleProductSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await submitProductDraft();
  };

  const handleDescriptionKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      void submitProductDraft();
    }
  };

  const handlePayoutSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (payoutBusy || !vendorShop) return;
    const amount = Number(payoutAmount);
    if (!Number.isFinite(amount) || amount < 1000) {
      setPayoutMsg('Montant minimum de retrait : 1 000 F.');
      return;
    }
    if (payoutNumber.replace(/\D/g, '').length < 8) {
      setPayoutMsg('Numéro Mobile Money Bénin invalide.');
      return;
    }
    setPayoutBusy(true);
    setPayoutMsg(null);
    try {
      await onRequestPayout({
        shopId: vendorShop.id,
        amountFcfa: amount,
        mobileMoneyNumber: payoutNumber.trim(),
        provider: payoutProvider,
      });
      setPayoutAmount('');
      setPayoutMsg('Demande de versement transmise pour validation.');
    } catch (err) {
      setPayoutMsg(
        err instanceof Error ? err.message : 'Erreur lors de la demande.',
      );
    } finally {
      setPayoutBusy(false);
    }
  };

  const vendorTabs = [
    { id: 'catalog', label: 'Catalogue', count: vendorProducts.length, icon: Package },
    { id: 'orders', label: 'Commandes', count: sellerOrders.length, icon: Store },
    { id: 'payouts', label: 'Versements', count: payouts.length, icon: Wallet },
    { id: 'reports', label: 'Signalements', count: vendorReports.length, icon: AlertTriangle },
    { id: 'settings', label: 'Livraison', count: 1, icon: Truck },
  ] as const;

  const activeTabLabel =
    vendorTabs.find((t) => t.id === tab)?.label ?? 'Catalogue';

  return (
    <div className="min-h-screen bg-bg-canvas lg:flex">
      {/* Rail latéral exécutif plein hauteur (Revendeur_all.jpg dans la palette Warm Obsidian / Moutarde de Goma) */}
      <aside
        aria-label="Navigation espace vendeur"
        className="hidden lg:flex lg:flex-col lg:w-64 xl:w-[272px] lg:min-h-screen lg:sticky lg:top-0 lg:self-start shrink-0 bg-[#1A120D] text-[#FBF7EF] border-r border-[#3B2B22] justify-between"
      >
        <div className="p-4 space-y-6 overflow-y-auto">
          <div className="px-2 pt-1 pb-4 border-b border-[#F2E9DA]/12 space-y-2.5">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-xl bg-[#C08A2E] text-[#1A120D] font-display text-sm font-black flex items-center justify-center shrink-0">
                G
              </span>
              <div className="min-w-0">
                <p
                  translate="no"
                  className="font-display text-sm font-bold text-[#FBF7EF] truncate"
                >
                  {vendorShop?.name || session.fullName}
                </p>
                <p className="text-[11px] text-[#D4A574] truncate">
                  {vendorShop?.verified ? 'Boutique vérifiée' : 'En attente'} · {vendorShop?.city || 'Bénin'}
                </p>
              </div>
            </div>
          </div>

          <nav role="tablist" aria-label="Sections vendeur" className="space-y-1">
            <p className="px-3 text-[11px] font-display font-semibold text-[#F2E9DA]/45 mb-1.5">
              Gestion boutique
            </p>
            {vendorTabs.map((t) => {
              const Icon = t.icon;
              const isActive = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setTab(t.id)}
                  className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-[13px] font-display font-semibold transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#C08A2E] text-[#1A120D] shadow-sm'
                      : 'text-[#F2E9DA]/80 hover:bg-[#2B211B] hover:text-[#FBF7EF]'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#1A120D]' : 'text-[#D4A574]'}`}
                      aria-hidden="true"
                    />
                    <span className="truncate">{t.label}</span>
                  </span>
                  <span
                    className={`font-mono-tabular text-[11px] px-1.5 py-0.5 rounded-md shrink-0 ${
                      isActive
                        ? 'bg-[#1A120D]/18 text-[#1A120D] font-bold'
                        : 'bg-[#2B211B] text-[#D4A574]'
                    }`}
                  >
                    {t.count}
                  </span>
                </button>
              );
            })}
          </nav>

          <div className="pt-4 mx-1 border-t border-[#F2E9DA]/12 space-y-2 text-xs">
            <p className="px-2 text-[11px] font-display font-semibold text-[#F2E9DA]/45">
              Santé stock
            </p>
            <div className="px-2 flex items-center justify-between text-[#F2E9DA]/85">
              <span>Disponibilité</span>
              <span className="font-mono-tabular font-bold text-[#D4A574]">
                {stockAvailabilityPct}%
              </span>
            </div>
            <div className="px-2 flex items-center justify-between text-[#F2E9DA]/85">
              <span>Alertes stock</span>
              <span className="font-mono-tabular font-bold">
                {lowOrOutProductsCount} pièce{lowOrOutProductsCount > 1 ? 's' : ''}
              </span>
            </div>
          </div>
        </div>

        <div className="p-4 border-t border-[#F2E9DA]/12 space-y-2">
          <button
            type="button"
            onClick={onGoHome ?? onGoAccount}
            className="w-full inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-[#F2E9DA]/15 bg-[#2B211B]/70 text-xs font-display font-semibold text-[#F2E9DA] hover:border-[#D4A574]/60 hover:text-[#FBF7EF] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#D4A574]" aria-hidden="true" />
            <span>{onGoHome ? 'Retour à la boutique' : 'Mon compte'}</span>
          </button>
        </div>
      </aside>

      {/* Colonne principale */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Barre supérieure fine bord à bord avec recherche et + Nouvelle pièce */}
        <header className="sticky top-0 z-20 h-16 bg-bg-surface-1 border-b border-border px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onGoHome ?? onGoAccount}
              aria-label={onGoHome ? 'Retour à la boutique' : 'Mon compte'}
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-xl border border-border bg-bg-surface-2 text-text-high hover:border-secondary shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-base sm:text-lg font-bold text-text-high truncate">
                {activeTabLabel}
              </h1>
              <p className="hidden sm:block text-xs text-text-medium truncate">
                <span translate="no">{vendorShop?.name || session.fullName}</span> · {totalStockUnits} unité{totalStockUnits > 1 ? 's' : ''} en stock
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="vendor-new-product-btn"
              onClick={openCreateDrawer}
              className="inline-flex items-center gap-1.5 min-h-[40px] rounded-xl bg-[#1A120D] text-[#FBF7EF] dark:bg-primary dark:text-[#1A120D] px-3.5 sm:px-4 py-2 text-xs sm:text-[13px] font-display font-semibold hover:opacity-92 active:scale-[0.98] transition-all cursor-pointer shadow-sm"
            >
              <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Nouvelle pièce</span>
            </button>
          </div>
        </header>

        <div className="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 py-5 sm:py-6 pb-16 space-y-6 max-w-[1440px] w-full">
          {/* Onglets mobiles / tablettes */}
          <div
            role="tablist"
            aria-label="Onglets vendeur mobile"
            className="flex lg:hidden overflow-x-auto gap-2 pb-1"
          >
            {vendorTabs.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => setTab(t.id)}
                className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-display font-semibold whitespace-nowrap cursor-pointer ${
                  tab === t.id
                    ? 'bg-[#1A120D] text-[#FBF7EF] dark:bg-primary dark:text-[#1A120D]'
                    : 'bg-bg-surface-1 border border-border text-text-medium hover:text-text-high'
                }`}
              >
                {t.label} ({t.count})
              </button>
            ))}
          </div>

          {feedback && !drawerOpen && (
            <div
              role="status"
              aria-live="polite"
              className="rounded-xl border border-primary/40 bg-primary/12 px-4 py-3 text-xs font-display font-semibold text-text-high flex items-center justify-between gap-2"
            >
              <span>{feedback}</span>
              <button
                type="button"
                onClick={() => setFeedback(null)}
                aria-label="Fermer la notification"
                className="p-1 text-text-medium hover:text-text-high cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* KPI Bento exécutif */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
              {/* 1. Highlight Obsidian Payout Balance Card */}
              <div className="rounded-xl bg-[#1A120D] text-[#FBF7EF] border border-[#3B2B22] p-4 shadow-sm flex flex-col justify-between gap-3">
                <div>
                  <p className="font-mono-tabular text-[11px] uppercase tracking-wider text-[#D4A574]">
                    Solde disponible (retraits)
                  </p>
                  <p className="font-mono-tabular text-2xl font-extrabold text-[#FBF7EF] mt-1 whitespace-nowrap">
                    {formatPriceFcfa(vendorStats?.availableBalanceFcfa ?? 0)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setTab('payouts')}
                  className="self-start font-display text-xs font-semibold text-[#D4A574] hover:underline cursor-pointer"
                >
                  Demander un retrait →
                </button>
              </div>

              {/* 2. Volume commandes + Real SVG Bar Sparkline */}
              <div className="rounded-xl border border-border bg-bg-surface-1 p-4 shadow-sm flex flex-col justify-between gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-mono-tabular text-[11px] uppercase text-text-medium">
                      Volume commandes
                    </p>
                    <p className="font-mono-tabular text-xl font-extrabold text-secondary dark:text-primary mt-1 whitespace-nowrap">
                      {formatPriceFcfa(vendorRevenue)}
                    </p>
                  </div>
                  <span className="font-mono-tabular text-[11px] text-text-medium">
                    {nonCancelledOrders.length} cmd
                  </span>
                </div>
                {recentOrdersSlice.length > 0 ? (
                  <svg
                    viewBox="0 0 120 32"
                    className="w-full h-8"
                    role="img"
                    aria-label={`Historique des ${recentOrdersSlice.length} dernières commandes`}
                  >
                    {recentOrdersSlice.map((ord, idx) => {
                      const barHeight = Math.max(
                        4,
                        Math.round((ord.totalFcfa / maxRecentOrderTotal) * 28),
                      );
                      const slotWidth = 120 / Math.max(6, recentOrdersSlice.length);
                      const x = Math.round(idx * slotWidth + 2);
                      const w = Math.max(8, Math.round(slotWidth - 5));
                      return (
                        <rect
                          key={ord.id || ord.orderNumber || idx}
                          x={x}
                          y={30 - barHeight}
                          width={w}
                          height={barHeight}
                          rx={2}
                          fill={
                            idx === recentOrdersSlice.length - 1
                              ? '#C08A2E'
                              : '#D4A574'
                          }
                          opacity={
                            idx === recentOrdersSlice.length - 1 ? 1 : 0.65
                          }
                        />
                      );
                    })}
                  </svg>
                ) : (
                  <div className="h-8 flex items-end border-b border-dashed border-border pb-1">
                    <span className="font-mono-tabular text-[11px] text-text-muted">
                      Aucune commande récente
                    </span>
                  </div>
                )}
              </div>

              {/* 3. Articles actifs + Real Stock Distribution Bar */}
              <div className="rounded-xl border border-border bg-bg-surface-1 p-4 shadow-sm flex flex-col justify-between gap-3">
                <div>
                  <p className="font-mono-tabular text-[11px] uppercase text-text-medium">
                    Articles actifs ({lowOrOutProductsCount} faible/rupture)
                  </p>
                  <p className="font-mono-tabular text-2xl font-extrabold text-text-high mt-1">
                    {vendorProducts.length}
                    <span className="ml-2 text-xs font-normal text-text-medium">
                      · {totalStockUnits} unités
                    </span>
                  </p>
                </div>
                <div className="space-y-1">
                  <div className="h-2 w-full rounded-full bg-bg-surface-2 overflow-hidden flex">
                    <div
                      className="h-full bg-[#C08A2E] transition-all"
                      style={{
                        width: `${stockAvailabilityPct}%`,
                      }}
                    />
                  </div>
                  <p className="font-mono-tabular text-[11px] text-text-medium">
                    {inStockProductsCount} en stock / {vendorProducts.length} publiés
                  </p>
                </div>
              </div>

              {/* 4. Disponibilité catalogue + Segmented Radial Arc Gauge (Revendeur_all.jpg) */}
              <div className="rounded-xl border border-border bg-bg-surface-1 p-4 shadow-sm flex items-center justify-between gap-3">
                <div>
                  <p className="font-mono-tabular text-[11px] uppercase text-text-medium">
                    Performance moy.
                  </p>
                  <p className="font-display text-xl font-bold text-text-high mt-1">
                    {avgPerfLabel}
                  </p>
                  <p className="font-mono-tabular text-[11px] text-text-medium mt-0.5">
                    {stockAvailabilityPct}% en ligne
                  </p>
                </div>
                <SegmentedArcGauge
                  pct={stockAvailabilityPct}
                  color={avgPerfColor}
                  size="md"
                  label={`Disponibilité du catalogue : ${stockAvailabilityPct}%`}
                />
              </div>
          </div>

      {/* Tab 1: Full-width Catalog Table (Revendeur_all.jpg) — formulaire déplacé dans un tiroir latéral */}
      {tab === 'catalog' && (
        <div className="space-y-4">
          <div className="space-y-4">
            {/* Compact Product Statistic Ribbon (Revendeur_all.jpg) */}
            <div className="rounded-2xl border border-border bg-bg-surface-1 p-4 shadow-sm grid grid-cols-2 sm:grid-cols-12 gap-3 divide-y sm:divide-y-0 sm:divide-x divide-border">
              <div className="sm:col-span-2 pt-1 sm:pt-0 sm:pr-3">
                <p className="font-mono-tabular text-[10px] uppercase tracking-wider text-text-medium">
                  Articles actifs
                </p>
                <p className="font-mono-tabular text-lg font-extrabold text-text-high mt-0.5 whitespace-nowrap">
                  {vendorProducts.length}
                  <span className="ml-1 text-[11px] font-normal text-text-medium">
                    pièces
                  </span>
                </p>
              </div>

              <div className="sm:col-span-4 pt-2 sm:pt-0 sm:px-3 min-w-0">
                <p className="font-mono-tabular text-[10px] uppercase tracking-wider text-text-medium">
                  Meilleure pièce
                </p>
                {topVendorEntry ? (
                  <div className="mt-1 flex items-center gap-2 min-w-0">
                    <div className="w-7 h-7 rounded-md overflow-hidden bg-bg-surface-2 border border-border shrink-0">
                      <ResilientImage
                        src={topVendorEntry.item.images[0]}
                        sizes="28px"
                        alt={topVendorEntry.item.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <p className="font-display text-xs font-bold text-text-high truncate">
                      {topVendorEntry.item.name}
                    </p>
                  </div>
                ) : (
                  <p className="font-body text-xs text-text-muted mt-1">—</p>
                )}
              </div>

              <div className="sm:col-span-3 pt-2 sm:pt-0 sm:px-3 flex items-center justify-between gap-2">
                <div>
                  <p className="font-mono-tabular text-[10px] uppercase tracking-wider text-text-medium">
                    Pièces vendues
                  </p>
                  <p className="font-mono-tabular text-lg font-extrabold text-text-high mt-0.5">
                    {totalSoldUnits}
                  </p>
                </div>
                <SegmentedArcGauge
                  pct={stockAvailabilityPct}
                  color={avgPerfColor}
                  size="sm"
                  label={`Performance moyenne : ${avgPerfLabel}`}
                />
              </div>

              <div className="sm:col-span-3 pt-2 sm:pt-0 sm:pl-3">
                <p className="font-mono-tabular text-[10px] uppercase tracking-wider text-text-medium">
                  Alertes stock
                </p>
                <p className="font-mono-tabular text-lg font-extrabold text-secondary dark:text-primary mt-0.5 whitespace-nowrap">
                  {lowOrOutProductsCount}
                  <span className="ml-1 text-[11px] font-normal text-text-medium">
                    faible/rupture
                  </span>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <div>
                <h2 className="font-display text-base font-bold text-text-high">
                  Catalogue Boutique ({filteredVendorProducts.length})
                </h2>
                <p className="font-body text-xs text-text-medium">
                  Disponibilité en temps réel, ventes et avis vérifiés par pièce.
                </p>
              </div>
              <span className="font-mono-tabular text-[11px] text-text-medium">
                {totalStockUnits} unité{totalStockUnits > 1 ? 's' : ''} en stock
              </span>
            </div>

            {/* Search & Stock Filters */}
            {vendorProducts.length > 0 && (
              <div className="rounded-xl border border-border bg-bg-surface-1 p-3 flex flex-col sm:flex-row sm:items-center gap-2.5 shadow-sm">
                <div className="relative flex-1">
                  <Search
                    className="w-3.5 h-3.5 text-text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={catalogSearch}
                    onChange={(e) => setCatalogSearch(e.target.value)}
                    placeholder="Rechercher un article, matière, segment…"
                    aria-label="Filtrer mes articles"
                    className="w-full rounded-input border border-border bg-bg-surface-2 pl-8 pr-3 py-1.5 text-base sm:text-xs text-text-high placeholder:text-text-muted"
                  />
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {(
                    [
                      { id: 'all', label: 'Tous' },
                      { id: 'low', label: 'Stock faible' },
                      { id: 'out', label: 'Rupture' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      aria-pressed={stockFilter === f.id}
                      onClick={() => setStockFilter(f.id)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-display font-semibold cursor-pointer ${
                        stockFilter === f.id
                          ? 'bg-text-high text-bg-surface-1'
                          : 'bg-bg-surface-2 text-text-medium hover:text-text-high'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {vendorProducts.length === 0 ? (
              <div className="rounded-card border border-border bg-bg-surface-1 p-8 text-center shadow-sm">
                <p className="font-display text-base font-bold text-text-high">
                  Aucun article actif dans votre boutique
                </p>
                <p className="font-body text-xs text-text-medium mt-1">
                  Cliquez sur « Nouvelle pièce » en haut à droite pour publier votre premier article.
                </p>
              </div>
            ) : filteredVendorProducts.length === 0 ? (
              <div className="rounded-card border border-border bg-bg-surface-1 p-8 text-center shadow-sm space-y-2">
                <p className="font-display text-sm font-bold text-text-high">
                  Aucun article ne correspond à ce filtre
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setCatalogSearch('');
                    setStockFilter('all');
                  }}
                  className="text-xs font-display font-semibold text-secondary underline cursor-pointer"
                >
                  Réinitialiser les filtres
                </button>
              </div>
            ) : (
              <div className="rounded-2xl border border-border bg-bg-surface-1 overflow-hidden shadow-sm">
                {/* Desktop Tabular Header (pleine largeur, colonnes aérées) */}
                <div className="hidden sm:grid sm:grid-cols-[minmax(0,1fr)_130px_120px_110px_84px] gap-4 px-5 py-3 bg-bg-surface-2/70 border-b border-border text-xs font-display font-semibold text-text-medium">
                  <div>Article</div>
                  <div className="text-center">Disponibilité</div>
                  <div className="text-right">Ventes / Avis</div>
                  <div className="text-right">Prix</div>
                  <div className="text-right">Actions</div>
                </div>

                <div className="divide-y divide-border">
                  {filteredVendorProducts.map((item) => {
                    const isConfirmingArchive = confirmArchiveId === item.id;
                    const stockUnits = item.stockCount ?? 0;
                    const perf = computeVendorProductPerformance(item, sellerOrders);
                    const arcColor =
                      perf.stockStatus === 'out'
                        ? 'var(--status-error)'
                        : perf.stockStatus === 'low'
                          ? 'var(--status-warning)'
                          : 'var(--status-success)';
                    const perfStatusText =
                      perf.stockStatus === 'out'
                        ? 'Rupture'
                        : perf.stockStatus === 'low'
                          ? 'Faible'
                          : 'Optimale';

                    return (
                      <div
                        key={item.id}
                        className="p-4 sm:px-5 sm:py-3.5 grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_130px_120px_110px_84px] items-center gap-4 hover:bg-bg-surface-2/40 transition-colors"
                      >
                        {/* Article + Photo + Rating & Stock text */}
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-11 h-11 rounded-xl overflow-hidden bg-bg-surface-2 border border-border shrink-0">
                            <ResilientImage
                              src={item.images[0]}
                              lqip={item.imageBlurMap?.[item.images[0]]}
                              sizes="44px"
                              alt={item.name}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <p className="font-display text-sm font-bold text-text-high truncate">
                              {item.name}
                            </p>
                            <p className="font-mono-tabular text-[11px] text-text-medium truncate">
                              {item.segment} · Stock {stockUnits} ·{' '}
                              {item.condition === 'neuf' ? 'Neuf' : 'Frip.'}
                            </p>
                          </div>
                        </div>

                        {/* Segmented Semicircular Availability Arc Gauge (Revendeur_all.jpg) */}
                        <div className="flex sm:flex-col items-center justify-between sm:justify-center gap-1">
                          <span className="sm:hidden font-mono-tabular text-[11px] text-text-medium">
                            Disponibilité :
                          </span>
                          <div className="flex flex-col items-center whitespace-nowrap">
                            <SegmentedArcGauge
                              pct={perf.availabilityPct}
                              color={arcColor}
                              size="sm"
                              label={`Disponibilité ${perf.availabilityPct}%`}
                            />
                            <span className="font-mono-tabular text-[10px] font-bold text-text-high -mt-0.5">
                              {perfStatusText} · {perf.availabilityPct}%
                            </span>
                          </div>
                        </div>

                        {/* Real Sales & Rating */}
                        <div className="flex sm:flex-col items-center sm:items-end justify-between gap-0.5 text-xs whitespace-nowrap">
                          <span className="font-mono-tabular font-semibold text-text-high">
                            {perf.soldUnits} vendu{perf.soldUnits > 1 ? 's' : ''}
                          </span>
                          <span className="inline-flex items-center gap-1 font-mono-tabular text-[11px] text-text-medium">
                            <Star
                              className="w-3 h-3 text-primary fill-primary shrink-0"
                              aria-hidden="true"
                            />
                            <span>
                              {perf.avgRating !== null
                                ? `${perf.avgRating.toFixed(1).replace('.', ',')} (${perf.reviewCount})`
                                : 'Aucun avis'}
                            </span>
                          </span>
                        </div>

                        {/* Tabular Price */}
                        <div className="flex sm:block items-center justify-between sm:text-right whitespace-nowrap">
                          <span className="sm:hidden font-mono-tabular text-[11px] text-text-medium">
                            Prix :
                          </span>
                          <span className="font-mono-tabular text-sm font-bold text-secondary dark:text-primary">
                            {formatPriceFcfa(item.priceFcfa)}
                          </span>
                        </div>

                        {/* Quick Actions */}
                        <div className="flex items-center justify-end gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleEditProduct(item)}
                            aria-label={`Modifier ${item.name}`}
                            className="w-10 h-10 sm:w-8 sm:h-8 inline-flex items-center justify-center rounded-lg border border-border bg-bg-surface-2 text-text-high hover:border-secondary cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          {!isConfirmingArchive ? (
                            <button
                              type="button"
                              onClick={() => setConfirmArchiveId(item.id)}
                              aria-label={`Archiver ${item.name}`}
                              className="w-10 h-10 sm:w-8 sm:h-8 inline-flex items-center justify-center rounded-lg border border-error/35 text-error hover:bg-error/10 cursor-pointer"
                            >
                              <Archive className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          ) : (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setConfirmArchiveId(null);
                                  void onArchiveProduct(item.id);
                                }}
                                className="min-h-[36px] px-2 py-1 rounded-lg bg-error text-[11px] font-display font-bold text-[#FBF7EF] hover:opacity-90 cursor-pointer"
                              >
                                OK
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmArchiveId(null)}
                                className="min-h-[36px] px-2 py-1 rounded-lg border border-border bg-bg-surface-2 text-[11px] font-display font-semibold text-text-medium hover:text-text-high cursor-pointer"
                              >
                                ×
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 2: Seller Orders */}
      {tab === 'orders' && (
        <div className="space-y-3">
          {sellerOrders.length === 0 ? (
            <div className="rounded-card border border-border bg-bg-surface-1 p-8 text-center space-y-2 shadow-sm">
              <Package className="w-8 h-8 text-secondary mx-auto" aria-hidden="true" />
              <p className="font-display text-base font-bold text-text-high">
                Aucune commande client reçue pour le moment
              </p>
            </div>
          ) : (
            sellerOrders.map((order) => (
              <div
                key={order.id || order.orderNumber}
                className="rounded-card border border-border bg-bg-surface-1 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm"
              >
                <div className="space-y-1">
                  <p className="font-mono-tabular text-xs font-bold text-secondary">
                    {order.orderNumber} · {order.customerName} ({order.phone})
                  </p>
                  <p className="font-body text-sm text-text-high">
                    {order.city} — {order.address} ·{' '}
                    {PAYMENT_METHOD_LABELS[order.paymentMethod]}
                  </p>
                  <p className="font-mono-tabular text-xs text-text-medium">
                    Statut actuel : {order.fulfillmentStatus ?? 'pending'} ·{' '}
                    {formatPriceFcfa(order.totalFcfa)}
                  </p>
                </div>

                {order.id && (
                  <div className="flex flex-wrap items-center gap-2">
                    {(
                      [
                        { status: 'preparing', label: 'Préparer' },
                        { status: 'shipped', label: 'Expédier' },
                        { status: 'delivered', label: 'Marquer livrée' },
                      ] as const
                    ).map((btn) => {
                      const blockedByPickupQr =
                        btn.status === 'delivered' &&
                        order.deliveryMode === 'pickup';
                      return (
                        <button
                          key={btn.status}
                          type="button"
                          disabled={
                            order.fulfillmentStatus === btn.status ||
                            blockedByPickupQr
                          }
                          title={
                            blockedByPickupQr
                              ? 'Retrait validé par scan QR en point relais'
                              : undefined
                          }
                          onClick={() =>
                            void onUpdateOrderFulfillment(order.id!, btn.status)
                          }
                          className="rounded-lg border border-border bg-bg-surface-2 px-3 py-1.5 text-xs font-display font-semibold text-text-high hover:border-secondary disabled:opacity-45 cursor-pointer"
                        >
                          {btn.label}
                        </button>
                      );
                    })}
                    {order.deliveryMode === 'pickup' && (
                      <span className="font-mono-tabular text-[11px] text-text-medium">
                        Remise validée par QR point relais
                      </span>
                    )}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Tab 3: Mobile Money Payouts */}
      {tab === 'payouts' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handlePayoutSubmit}
            className="lg:col-span-5 rounded-card border border-border bg-bg-surface-1 p-5 space-y-4 shadow-sm"
          >
            <div className="flex items-center gap-2">
              <Wallet className="w-5 h-5 text-secondary dark:text-primary" aria-hidden="true" />
              <h2 className="font-display text-lg font-bold text-text-high">
                Demander un versement
              </h2>
            </div>

            <div>
              <label
                htmlFor="pay-amount"
                className="block text-xs font-display font-semibold text-text-high mb-1"
              >
                Montant (FCFA)
              </label>
              <input
                id="pay-amount"
                name="amountFcfa"
                type="number"
                inputMode="numeric"
                spellCheck={false}
                min={1000}
                value={payoutAmount}
                onChange={(e) => setPayoutAmount(e.target.value)}
                placeholder="15000"
                className="w-full rounded-input border border-border bg-bg-surface-2 px-3 py-2 text-base sm:text-sm font-mono-tabular text-text-high placeholder:text-text-muted"
              />
            </div>

            <div>
              <label
                htmlFor="pay-provider"
                className="block text-xs font-display font-semibold text-text-high mb-1"
              >
                Opérateur Mobile Money
              </label>
              <select
                id="pay-provider"
                name="provider"
                value={payoutProvider}
                onChange={(e) =>
                  setPayoutProvider(
                    e.target.value as 'mtn_money' | 'moov_money',
                  )
                }
                className="w-full rounded-input border border-border bg-bg-surface-2 px-3 py-2 text-base sm:text-sm text-text-high"
              >
                <option value="mtn_money">MTN Mobile Money</option>
                <option value="moov_money">Moov Money</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="pay-phone"
                className="block text-xs font-display font-semibold text-text-high mb-1"
              >
                Numéro Mobile Money Bénin
              </label>
              <input
                id="pay-phone"
                name="mobileMoneyNumber"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                spellCheck={false}
                value={payoutNumber}
                onChange={(e) => setPayoutNumber(e.target.value)}
                placeholder="+229 97 00 00 00"
                className="w-full rounded-input border border-border bg-bg-surface-2 px-3 py-2 text-base sm:text-sm font-mono-tabular text-text-high placeholder:text-text-muted"
              />
            </div>

            {payoutMsg && (
              <p role="status" aria-live="polite" className="text-xs font-body text-secondary">
                {payoutMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={payoutBusy}
              aria-busy={payoutBusy}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-button bg-text-high px-4 py-3 text-sm font-display font-bold text-bg-surface-1 hover:opacity-90 disabled:opacity-60 cursor-pointer"
            >
              {payoutBusy && (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              )}
              <span>
                {payoutBusy ? 'Envoi en cours…' : 'Envoyer la demande'}
              </span>
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {payouts.length === 0 ? (
              <div className="rounded-card border border-border bg-bg-surface-1 p-8 text-center shadow-sm">
                <p className="font-display text-sm font-bold text-text-high">
                  Aucune demande de versement enregistrée.
                </p>
              </div>
            ) : (
              payouts.map((p) => (
                <div
                  key={p.id}
                  className="rounded-xl border border-border bg-bg-surface-1 p-4 flex items-center justify-between gap-4 shadow-sm"
                >
                  <div>
                    <p className="font-mono-tabular text-sm font-bold text-text-high whitespace-nowrap">
                      {formatPriceFcfa(p.amountFcfa)}
                    </p>
                    <p className="font-body text-xs text-text-medium">
                      <span translate="no">
                        {p.provider === 'mtn_money' ? 'MTN Money' : 'Moov Money'}
                      </span>{' '}
                      · {p.mobileMoneyNumber}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-md border border-primary/35 bg-primary/18 px-2.5 py-1 font-mono-tabular text-xs font-semibold text-secondary dark:text-primary">
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{p.status}</span>
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Tab 4: Confusion Reports */}
      {tab === 'reports' && (
        <div className="space-y-3">
          {vendorReports.length === 0 ? (
            <div className="rounded-card border border-border bg-bg-surface-1 p-8 text-center space-y-2 shadow-sm">
              <AlertTriangle className="w-8 h-8 text-secondary mx-auto" aria-hidden="true" />
              <p className="font-display text-base font-bold text-text-high">
                Aucun signalement client sur vos pièces
              </p>
            </div>
          ) : (
            vendorReports.map((rep) => (
              <div
                key={rep.id}
                className="rounded-card border border-border bg-bg-surface-1 p-4 sm:p-5 space-y-3 shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-mono-tabular text-xs font-bold text-secondary">
                    {rep.orderNumber} · {rep.productName}
                  </p>
                  <span className="rounded-md border border-border bg-bg-surface-2 px-2.5 py-0.5 font-mono-tabular text-[11px] font-semibold text-text-high">
                    {rep.status}
                  </span>
                </div>
                <p className="font-body text-sm text-text-high">{rep.message}</p>
                {rep.vendorReply ? (
                  <p className="rounded-lg border border-primary/35 bg-primary/10 px-3 py-2 text-xs text-text-high">
                    Votre réponse : {rep.vendorReply}
                  </p>
                ) : (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const text = (replyDraftMap[rep.id] || '').trim();
                      if (text.length < 2 || replyBusyId) return;
                      setReplyBusyId(rep.id);
                      try {
                        await marketplaceService.replyConfusionReport(
                          rep.id,
                          text,
                          'resolved',
                        );
                        const refreshed =
                          await marketplaceService.fetchVendorReports();
                        setVendorReports(refreshed);
                      } finally {
                        setReplyBusyId(null);
                      }
                    }}
                    className="flex flex-col sm:flex-row gap-2"
                  >
                    <input
                      type="text"
                      value={replyDraftMap[rep.id] || ''}
                      onChange={(e) =>
                        setReplyDraftMap((prev) => ({
                          ...prev,
                          [rep.id]: e.target.value,
                        }))
                      }
                      placeholder="Proposer échange, retour ou solution…"
                      className="flex-1 rounded-input border border-border bg-bg-surface-2 px-3 py-2 text-base sm:text-xs text-text-high"
                    />
                    <button
                      type="submit"
                      disabled={replyBusyId === rep.id}
                      className="rounded-lg bg-text-high px-4 py-2 text-xs font-display font-bold text-bg-surface-1 hover:opacity-90 cursor-pointer"
                    >
                      {replyBusyId === rep.id ? 'Envoi…' : 'Répondre & résoudre'}
                    </button>
                  </form>
                )}
              </div>
            ))
          )}
        </div>
      )}
      {/* Tab 5: Shop Delivery Rules & Pickup Settings */}
      {tab === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            data-testid="vendor-delivery-settings-form"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!vendorShop || savingShopSettings) return;
              const feeParsed = Number.parseInt(deliveryFeeInput, 10);
              const thresholdParsed = Number.parseInt(freeThresholdInput, 10);
              if (!Number.isFinite(feeParsed) || feeParsed < 0 || feeParsed > 50000) {
                setShopSettingsMsg('Saisissez des frais valides entre 0 et 50 000 FCFA.');
                return;
              }
              if (
                freeShippingEnabled &&
                (!Number.isFinite(thresholdParsed) || thresholdParsed < 0)
              ) {
                setShopSettingsMsg('Saisissez un seuil de gratuité valide en FCFA.');
                return;
              }
              setSavingShopSettings(true);
              setShopSettingsMsg(null);
              try {
                const payload = {
                  shopId: vendorShop.id,
                  deliveryFeeFcfa: feeParsed,
                  freeShippingThresholdFcfa: freeShippingEnabled ? thresholdParsed : null,
                  pickupAddress: pickupAddressInput.trim(),
                  pickupHours: pickupHoursInput.trim(),
                };
                if (onUpdateShopSettings) {
                  await onUpdateShopSettings(payload);
                } else {
                  await marketplaceService.updateVendorShopSettings(payload);
                }
                setShopSettingsMsg(
                  'Paramètres de livraison enregistrés et appliqués en direct à votre boutique.',
                );
              } catch (err) {
                setShopSettingsMsg(
                  err instanceof Error
                    ? err.message
                    : 'Impossible d’enregistrer les paramètres pour le moment.',
                );
              } finally {
                setSavingShopSettings(false);
              }
            }}
            className="lg:col-span-7 rounded-card border border-border bg-bg-surface-1 p-5 sm:p-6 space-y-4 shadow-sm"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Truck className="w-5 h-5 text-secondary dark:text-primary shrink-0" aria-hidden="true" />
                <div>
                  <h2 className="font-display text-lg font-bold text-text-high">
                    Livraison &amp; seuil de gratuité
                  </h2>
                  <p className="font-body text-xs text-text-medium">
                    Définissez les frais appliqués aux acheteurs sur vos fiches produits et au panier.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  const rule = resolveDeliveryRuleForShop(vendorShop ?? undefined);
                  setDeliveryFeeInput(String(rule.baseFeeFcfa));
                  setFreeShippingEnabled(rule.freeThresholdFcfa !== null);
                  setFreeThresholdInput(String(rule.freeThresholdFcfa ?? 25000));
                  setPickupAddressInput(vendorShop?.pickupAddress || '');
                  setPickupHoursInput(vendorShop?.pickupHours || '');
                  setShopSettingsMsg(null);
                }}
                className="rounded-lg border border-border bg-bg-surface-2 px-3 py-1.5 text-xs font-display font-semibold text-text-high hover:border-secondary cursor-pointer shrink-0"
              >
                Charger valeurs actuelles
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="shop-delivery-fee"
                  className="block text-xs font-display font-semibold text-text-high mb-1"
                >
                  Frais de livraison (FCFA)
                </label>
                <input
                  id="shop-delivery-fee"
                  name="deliveryFeeFcfa"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={50000}
                  step={100}
                  value={deliveryFeeInput}
                  onChange={(e) => setDeliveryFeeInput(e.target.value)}
                  className="w-full rounded-input border border-border bg-bg-surface-2 px-3 py-2 text-base sm:text-sm font-mono-tabular text-text-high"
                />
                <p className="mt-1 text-[11px] font-body text-text-medium">
                  Appliqués sur Cotonou &amp; Abomey-Calavi (0 F pour livraison toujours gratuite).
                </p>
              </div>

              <div>
                <label
                  htmlFor="shop-free-threshold"
                  className="block text-xs font-display font-semibold text-text-high mb-1"
                >
                  Seuil livraison offerte (FCFA)
                </label>
                <input
                  id="shop-free-threshold"
                  name="freeShippingThresholdFcfa"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step={500}
                  disabled={!freeShippingEnabled}
                  value={freeThresholdInput}
                  onChange={(e) => setFreeThresholdInput(e.target.value)}
                  className="w-full rounded-input border border-border bg-bg-surface-2 px-3 py-2 text-base sm:text-sm font-mono-tabular text-text-high disabled:opacity-50"
                />
                <label className="mt-2 inline-flex items-center gap-2 text-xs font-body text-text-high cursor-pointer">
                  <input
                    type="checkbox"
                    checked={freeShippingEnabled}
                    onChange={(e) => setFreeShippingEnabled(e.target.checked)}
                    className="rounded border-border accent-primary"
                  />
                  <span>Offrir la livraison à partir de ce montant</span>
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div>
                <label
                  htmlFor="shop-pickup-address"
                  className="block text-xs font-display font-semibold text-text-high mb-1"
                >
                  Adresse de retrait boutique / relais
                </label>
                <input
                  id="shop-pickup-address"
                  type="text"
                  value={pickupAddressInput}
                  onChange={(e) => setPickupAddressInput(e.target.value)}
                  placeholder={vendorShop?.pickupAddress || 'Ex. Haie Vive, Rue des Ambassades'}
                  className="w-full rounded-input border border-border bg-bg-surface-2 px-3 py-2 text-base sm:text-sm text-text-high"
                />
              </div>

              <div>
                <label
                  htmlFor="shop-pickup-hours"
                  className="block text-xs font-display font-semibold text-text-high mb-1"
                >
                  Horaires de remise (retrait 0 F)
                </label>
                <input
                  id="shop-pickup-hours"
                  type="text"
                  value={pickupHoursInput}
                  onChange={(e) => setPickupHoursInput(e.target.value)}
                  placeholder={vendorShop?.pickupHours || 'Lun–Sam · 09h00 – 19h00'}
                  className="w-full rounded-input border border-border bg-bg-surface-2 px-3 py-2 text-base sm:text-sm text-text-high"
                />
              </div>
            </div>

            {shopSettingsMsg && (
              <p
                role="status"
                aria-live="polite"
                className="rounded-xl border border-primary/35 bg-primary/12 px-3.5 py-2.5 text-xs font-display font-semibold text-text-high"
              >
                {shopSettingsMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={savingShopSettings || !vendorShop}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] rounded-xl bg-[#1A120D] text-[#FBF7EF] dark:bg-primary dark:text-[#1A120D] px-5 py-2.5 text-sm font-display font-bold hover:opacity-92 disabled:opacity-55 cursor-pointer"
            >
              {savingShopSettings ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Enregistrement…</span>
                </>
              ) : (
                <span>Enregistrer les conditions de livraison</span>
              )}
            </button>
          </form>

          <aside className="lg:col-span-5 rounded-card border border-border bg-bg-surface-1 p-5 sm:p-6 space-y-3 shadow-sm">
            <p className="font-mono-tabular text-[11px] font-semibold uppercase tracking-wider text-secondary dark:text-primary">
              Aperçu acheteur en direct
            </p>
            <h3 translate="no" className="font-display text-base font-bold text-text-high">
              {vendorShop?.name || 'Votre boutique'}
            </h3>
            <div className="rounded-xl border border-border bg-bg-surface-2 p-3.5 text-xs text-text-high leading-relaxed">
              {formatShopDeliverySummary({
                deliveryFeeFcfa: Number.isFinite(Number.parseInt(deliveryFeeInput, 10))
                  ? Number.parseInt(deliveryFeeInput, 10)
                  : 1000,
                freeShippingThresholdFcfa: freeShippingEnabled
                  ? Number.isFinite(Number.parseInt(freeThresholdInput, 10))
                    ? Number.parseInt(freeThresholdInput, 10)
                    : 25000
                  : null,
              })}
            </div>
            <p className="font-body text-xs text-text-medium leading-relaxed">
              Ces conditions s’affichent automatiquement sur vos fiches produits, votre profil boutique et dans le calcul du panier client. Le retrait en point relais reste gratuit (0 F).
            </p>
          </aside>
        </div>
      )}
        </div>
      </div>

      {/* Tiroir latéral de publication / édition de pièce (portail body pour éviter inert) */}
      {drawerOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[520] flex justify-end bg-[#1A120D]/55 backdrop-blur-[2px]"
            onClick={(e) => {
              if (e.target === e.currentTarget) closeDrawer();
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="vendor-drawer-title"
              data-testid="vendor-product-drawer"
              className="relative w-full max-w-[480px] h-full bg-bg-surface-1 border-l border-border shadow-2xl flex flex-col"
            >
              <div className="h-16 px-5 border-b border-border flex items-center justify-between gap-3 shrink-0 bg-bg-surface-1">
                <div>
                  <h2
                    id="vendor-drawer-title"
                    className="font-display text-lg font-bold text-text-high"
                  >
                    {editingProductId ? 'Modifier la pièce' : 'Nouvelle pièce'}
                  </h2>
                </div>
                <button
                  ref={drawerCloseBtnRef}
                  type="button"
                  onClick={closeDrawer}
                  aria-label="Fermer le formulaire"
                  className="w-9 h-9 rounded-xl border border-border bg-bg-surface-2 text-text-high hover:border-secondary inline-flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <form
                onSubmit={handleProductSubmit}
                className="flex-1 overflow-y-auto p-5 space-y-4"
              >
                <div>
                  <label
                    htmlFor="v-name"
                    className="block text-xs font-display font-semibold text-text-high mb-1"
                  >
                    Nom de l’article
                  </label>
                  <input
                    id="v-name"
                    name="name"
                    type="text"
                    value={draft.name}
                    onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                    className="w-full min-h-[42px] rounded-xl border border-border bg-bg-surface-2 px-3 py-2 text-base sm:text-sm text-text-high placeholder:text-text-muted"
                  />
                  {errors.name && (
                    <p aria-live="polite" className="mt-1 text-xs text-error">
                      {errors.name}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="v-cond"
                      className="block text-xs font-display font-semibold text-text-high mb-1"
                    >
                      Univers
                    </label>
                    <select
                      id="v-cond"
                      name="condition"
                      value={draft.condition}
                      onChange={(e) => {
                        const next = e.target.value as ProductCondition;
                        setDraft({
                          ...draft,
                          condition: next,
                          isUniquePiece: next === 'frip',
                          stockCount: next === 'frip' ? '1' : draft.stockCount,
                        });
                      }}
                      className="w-full min-h-[42px] rounded-xl border border-border bg-bg-surface-2 px-3 py-2 text-base sm:text-sm text-text-high"
                    >
                      <option value="frip">Friperie (1 pièce)</option>
                      <option value="neuf">Neuf</option>
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="v-seg"
                      className="block text-xs font-display font-semibold text-text-high mb-1"
                    >
                      Catégorie
                    </label>
                    {(() => {
                      const availableCategories = Array.from(
                        new Set([
                          ...SEGMENTS,
                          ...vendorProducts
                            .map((p) => p.segment?.trim())
                            .filter((s): s is string => Boolean(s)),
                        ]),
                      );
                      const selectValue = customCategoryMode
                        ? '__custom__'
                        : availableCategories.includes(draft.segment)
                          ? draft.segment
                          : '__custom__';
                      return (
                        <div className="space-y-2">
                          <select
                            id="v-seg"
                            name="segment"
                            value={selectValue}
                            onChange={(e) => {
                              const nextVal = e.target.value;
                              if (nextVal === '__custom__') {
                                setCustomCategoryMode(true);
                                setDraft({ ...draft, segment: '' });
                              } else {
                                setCustomCategoryMode(false);
                                setDraft({ ...draft, segment: nextVal });
                                setErrors((prev) => ({ ...prev, segment: undefined }));
                              }
                            }}
                            className="w-full min-h-[42px] rounded-xl border border-border bg-bg-surface-2 px-3 py-2 text-base sm:text-sm text-text-high"
                          >
                            {availableCategories.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                            <option value="__custom__">+ Autre catégorie…</option>
                          </select>
                          {(customCategoryMode || selectValue === '__custom__') && (
                            <input
                              id="v-custom-segment"
                              name="customSegment"
                              type="text"
                              data-testid="vendor-custom-category-input"
                              value={draft.segment}
                              onChange={(e) => {
                                setDraft({ ...draft, segment: e.target.value });
                                setErrors((prev) => ({ ...prev, segment: undefined }));
                              }}
                              placeholder="Ex. Wax, Streetwear, Traditionnel…"
                              maxLength={48}
                              className="w-full min-h-[40px] rounded-xl border border-primary/60 bg-bg-surface-1 px-3 py-2 text-base sm:text-sm text-text-high placeholder:text-text-muted"
                            />
                          )}
                          {errors.segment && (
                            <p aria-live="polite" className="text-xs text-error">
                              {errors.segment}
                            </p>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="v-price"
                      className="block text-xs font-display font-semibold text-text-high mb-1"
                    >
                      Prix (FCFA)
                    </label>
                    <input
                      id="v-price"
                      name="priceFcfa"
                      type="number"
                      inputMode="numeric"
                      spellCheck={false}
                      min={100}
                      value={draft.priceFcfa}
                      onChange={(e) =>
                        setDraft({ ...draft, priceFcfa: e.target.value })
                      }
                      className="w-full min-h-[42px] rounded-xl border border-border bg-bg-surface-2 px-3 py-2 text-base sm:text-sm font-mono-tabular text-text-high"
                    />
                    {errors.priceFcfa && (
                      <p aria-live="polite" className="mt-1 text-xs text-error">
                        {errors.priceFcfa}
                      </p>
                    )}
                  </div>
                  <div>
                    <label
                      htmlFor="v-stock"
                      className="block text-xs font-display font-semibold text-text-high mb-1"
                    >
                      Stock réel
                    </label>
                    <input
                      id="v-stock"
                      name="stockCount"
                      type="number"
                      inputMode="numeric"
                      spellCheck={false}
                      min={0}
                      max={10000}
                      disabled={draft.isUniquePiece}
                      value={draft.isUniquePiece ? '1' : draft.stockCount}
                      onChange={(e) =>
                        setDraft({ ...draft, stockCount: e.target.value })
                      }
                      className="w-full min-h-[42px] rounded-xl border border-border bg-bg-surface-2 px-3 py-2 text-base sm:text-sm font-mono-tabular text-text-high disabled:opacity-60"
                    />
                    {errors.stockCount && (
                      <p aria-live="polite" className="mt-1 text-xs text-error">
                        {errors.stockCount}
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="v-material"
                      className="block text-xs font-display font-semibold text-text-high mb-1"
                    >
                      Matière
                    </label>
                    <input
                      id="v-material"
                      name="material"
                      type="text"
                      value={draft.material}
                      onChange={(e) =>
                        setDraft({ ...draft, material: e.target.value })
                      }
                      placeholder="Lin, Coton, Cuir…"
                      className="w-full min-h-[42px] rounded-xl border border-border bg-bg-surface-2 px-3 py-2 text-base sm:text-sm text-text-high placeholder:text-text-muted"
                    />
                    {errors.material && (
                      <p aria-live="polite" className="mt-1 text-xs text-error">
                        {errors.material}
                      </p>
                    )}
                  </div>
                  <div>
                    <label
                      htmlFor="v-sizes"
                      className="block text-xs font-display font-semibold text-text-high mb-1"
                    >
                      Tailles
                    </label>
                    <input
                      id="v-sizes"
                      name="sizesInput"
                      type="text"
                      spellCheck={false}
                      value={draft.sizesInput}
                      onChange={(e) =>
                        setDraft({ ...draft, sizesInput: e.target.value })
                      }
                      placeholder="S, M, L ou 41"
                      className="w-full min-h-[42px] rounded-xl border border-border bg-bg-surface-2 px-3 py-2 text-base sm:text-sm font-mono-tabular text-text-high placeholder:text-text-muted"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="v-color"
                      className="block text-xs font-display font-semibold text-text-high mb-1"
                    >
                      Couleur dominante
                    </label>
                    <div className="flex items-center gap-2">
                      <span
                        aria-hidden="true"
                        className="w-7 h-7 rounded-lg border border-text-high/25 shrink-0"
                        style={getColorSwatchStyle(draft.color)}
                      />
                      <select
                        id="v-color"
                        name="color"
                        value={draft.color}
                        onChange={(e) => {
                          setColorManuallyEdited(true);
                          setDraft({
                            ...draft,
                            color: e.target.value as ProductColor,
                          });
                        }}
                        className="w-full min-h-[42px] rounded-xl border border-border bg-bg-surface-2 px-3 py-2 text-base sm:text-sm text-text-high"
                      >
                        {PRODUCT_COLORS.map((color) => (
                          <option key={color} value={color}>
                            {color}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label
                      htmlFor="v-city"
                      className="block text-xs font-display font-semibold text-text-high mb-1"
                    >
                      Ville / Quartier
                    </label>
                    <input
                      id="v-city"
                      name="geoCity"
                      type="text"
                      value={draft.geoCity}
                      onChange={(e) =>
                        setDraft({ ...draft, geoCity: e.target.value })
                      }
                      placeholder="Cotonou, Calavi…"
                      className="w-full min-h-[42px] rounded-xl border border-border bg-bg-surface-2 px-3 py-2 text-base sm:text-sm text-text-high placeholder:text-text-muted"
                    />
                  </div>
                </div>

                {/* Image Upload & Preview */}
                <div className="space-y-2">
                  <p className="block text-xs font-display font-semibold text-text-high">
                    Photos réelles ({draft.images.length}/6)
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <label className="inline-flex items-center gap-1.5 min-h-[42px] rounded-xl border border-border bg-bg-surface-2 px-3 py-2 text-xs font-display font-semibold text-text-high hover:border-secondary cursor-pointer">
                      {uploadingImage ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <ImagePlus className="w-3.5 h-3.5 text-secondary" aria-hidden="true" />
                      )}
                      <span>Importer…</span>
                      <input
                        name="productImageFile"
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="sr-only"
                        onChange={(e) => void handleFileChange(e)}
                      />
                    </label>

                    <div className="flex-1 flex gap-1.5 min-w-0">
                      <label htmlFor="v-img-url" className="sr-only">
                        URL d’image externe
                      </label>
                      <input
                        id="v-img-url"
                        name="imageUrlInput"
                        type="url"
                        spellCheck={false}
                        value={imageUrlInput}
                        onChange={(e) => setImageUrlInput(e.target.value)}
                        placeholder="ou https://…"
                        className="flex-1 min-w-0 rounded-xl border border-border bg-bg-surface-2 px-3 py-2 text-base sm:text-xs text-text-high placeholder:text-text-muted"
                      />
                      <button
                        type="button"
                        onClick={handleAddImageUrl}
                        aria-label="Ajouter URL image"
                        className="shrink-0 w-[42px] h-[42px] rounded-xl border border-border bg-bg-surface-2 text-text-high hover:border-secondary inline-flex items-center justify-center cursor-pointer"
                      >
                        <Plus className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {draft.images.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {draft.images.map((url, idx) => (
                        <div
                          key={`${url.slice(0, 24)}-${idx}`}
                          className="relative w-16 h-16 rounded-xl overflow-hidden border border-border bg-bg-surface-2"
                        >
                          <ResilientImage
                            src={url}
                            lqip={draft.imageBlurMap?.[url]}
                            sizes="64px"
                            alt={`Aperçu ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />
                          <button
                            type="button"
                            aria-label={`Supprimer photo ${idx + 1}`}
                            onClick={() =>
                              setDraft((prev) => ({
                                ...prev,
                                images: prev.images.filter((_, i) => i !== idx),
                              }))
                            }
                            className="absolute top-0.5 right-0.5 w-6 h-6 rounded-full bg-[#1A120D]/85 text-[#FBF7EF] flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" aria-hidden="true" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  {errors.images && (
                    <p aria-live="polite" className="text-xs text-error">
                      {errors.images}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="v-desc"
                    className="block text-xs font-display font-semibold text-text-high mb-1"
                  >
                    Description
                  </label>
                  <textarea
                    id="v-desc"
                    name="description"
                    rows={3}
                    value={draft.description}
                    onChange={(e) =>
                      setDraft({ ...draft, description: e.target.value })
                    }
                    onKeyDown={handleDescriptionKeyDown}
                    aria-describedby="v-desc-hint"
                    className="w-full rounded-xl border border-border bg-bg-surface-2 px-3 py-2 text-base sm:text-sm text-text-high placeholder:text-text-muted"
                  />
                  <p
                    id="v-desc-hint"
                    className="mt-1 text-[11px] font-mono-tabular text-text-medium"
                  >
                    {formatSubmitShortcutHint(
                      editingProductId ? 'pour enregistrer' : 'pour publier',
                    )}
                  </p>
                  {errors.description && (
                    <p aria-live="polite" className="mt-1 text-xs text-error">
                      {errors.description}
                    </p>
                  )}
                </div>

                {feedback && (
                  <p
                    role="status"
                    aria-live="polite"
                    className="rounded-xl border border-primary/35 bg-primary/15 px-3 py-2 text-xs text-text-high"
                  >
                    {feedback}
                  </p>
                )}

                <div className="pt-2 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={closeDrawer}
                    className="min-h-[46px] rounded-xl border border-border bg-bg-surface-2 px-4 py-2.5 text-sm font-display font-semibold text-text-high hover:border-secondary cursor-pointer"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    disabled={savingProduct}
                    aria-busy={savingProduct}
                    className="flex-1 min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-display font-bold text-[#1A120D] hover:bg-accent disabled:opacity-60 cursor-pointer"
                  >
                    {savingProduct && (
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    )}
                    <span>
                      {savingProduct
                        ? 'Enregistrement…'
                        : editingProductId
                          ? 'Enregistrer'
                          : 'Publier l’article'}
                    </span>
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
