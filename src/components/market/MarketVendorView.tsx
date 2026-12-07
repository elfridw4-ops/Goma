import { useState, type ChangeEvent, type FormEvent, type KeyboardEvent } from 'react';
import {
  Archive,
  CheckCircle2,
  Edit3,
  ImagePlus,
  Loader2,
  Package,
  Plus,
  ShieldAlert,
  Store,
  Trash2,
  Wallet,
} from 'lucide-react';
import type {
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
  validateSellerDraft,
} from '../../utils/marketplaceLogic';
import { compressAndUploadProductImageWithMeta } from '../../utils/imageUpload';
import {
  formatSubmitShortcutHint,
  useUnsavedChangesWarning,
} from '../../utils/uiHelpers';
import { ResilientImage } from '../ResilientImage';

interface MarketVendorViewProps {
  session: UserSession | null;
  products: Product[];
  shops: Shop[];
  sellerOrders: OrderConfirmation[];
  payouts: PayoutRequest[];
  onGoLogin: () => void;
  onGoAccount: () => void;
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
}

const SEGMENTS: Exclude<MarketSegment, 'Tous'>[] = [
  'Femme',
  'Homme',
  'Chaussure',
  'Sacs',
  'Bijoux',
  'Enfant',
  'Accessoires',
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

export function MarketVendorView({
  session,
  products,
  shops,
  sellerOrders,
  payouts,
  onGoLogin,
  onGoAccount,
  onSaveProduct,
  onArchiveProduct,
  onUpdateOrderFulfillment,
  onRequestPayout,
}: MarketVendorViewProps) {
  const canAccess =
    session &&
    (session.role === 'vendor' ||
      session.role === 'admin' ||
      session.role === 'super_admin');

  const [tab, setTab] = useState<'catalog' | 'orders' | 'payouts'>('catalog');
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
          <button
            type="button"
            onClick={onGoLogin}
            className="rounded-button bg-primary px-5 py-3 text-sm font-display font-bold text-[#2B211B] hover:bg-accent cursor-pointer"
          >
            Se connecter
          </button>
        </div>
      </div>
    );
  }

  if (!canAccess) {
    return (
      <div className="mx-auto max-w-[780px] px-4 sm:px-6 py-12">
        <div
          data-testid="vendor-rbac-guard"
          className="rounded-card border border-border bg-bg-surface-1 p-8 text-center space-y-4 shadow-sm"
        >
          <Store className="w-10 h-10 text-secondary mx-auto" aria-hidden="true" />
          <h1 className="font-display text-2xl font-bold text-text-high">
            Activez votre boutique vendeur
          </h1>
          <p className="font-body text-sm text-text-medium">
            Votre compte actuel a le rôle <strong>Acheteur</strong>. Déposez votre demande d’ouverture de boutique depuis l’onglet « Devenir vendeur » de votre espace client.
          </p>
          <button
            type="button"
            onClick={onGoAccount}
            className="rounded-button bg-text-high px-5 py-3 text-sm font-display font-bold text-bg-surface-1 hover:opacity-90 cursor-pointer"
          >
            Aller dans Mon espace client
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
  const vendorRevenue = sellerOrders
    .filter((o) => o.fulfillmentStatus !== 'cancelled')
    .reduce((sum, o) => sum + o.totalFcfa, 0);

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
    window.scrollTo({ top: 0, behavior: 'smooth' });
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
      setDraft(EMPTY_DRAFT);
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

  return (
    <div className="mx-auto max-w-[1200px] px-4 sm:px-6 py-6 sm:py-10 space-y-8 pb-24 md:pb-14">
      {/* Header & KPIs */}
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="font-mono-tabular text-xs font-semibold uppercase tracking-wide text-secondary mb-1">
              Boutique · <span translate="no">{vendorShop?.name || session.fullName}</span>
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-text-high">
              Espace Vendeur
            </h1>
          </div>

          <div
            role="tablist"
            aria-label="Onglets vendeur"
            className="inline-flex rounded-xl border border-border bg-bg-surface-2 p-1 self-start sm:self-auto"
          >
            {(
              [
                { id: 'catalog', label: `Catalogue (${vendorProducts.length})` },
                { id: 'orders', label: `Commandes (${sellerOrders.length})` },
                { id: 'payouts', label: `Versements (${payouts.length})` },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => setTab(t.id)}
                className={`px-3.5 py-2 rounded-lg text-xs font-display font-semibold cursor-pointer ${
                  tab === t.id
                    ? 'bg-text-high text-bg-surface-1'
                    : 'text-text-medium hover:text-text-high'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-xl border border-border bg-bg-surface-1 p-4 shadow-sm">
            <p className="font-mono-tabular text-[11px] uppercase text-text-medium">
              Articles actifs
            </p>
            <p className="font-mono-tabular text-2xl font-extrabold text-text-high mt-1">
              {vendorProducts.length}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-bg-surface-1 p-4 shadow-sm">
            <p className="font-mono-tabular text-[11px] uppercase text-text-medium">
              Stock cumulé
            </p>
            <p className="font-mono-tabular text-2xl font-extrabold text-secondary mt-1">
              {totalStockUnits}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-bg-surface-1 p-4 shadow-sm">
            <p className="font-mono-tabular text-[11px] uppercase text-text-medium">
              Commandes reçues
            </p>
            <p className="font-mono-tabular text-2xl font-extrabold text-text-high mt-1">
              {sellerOrders.length}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-bg-surface-1 p-4 shadow-sm">
            <p className="font-mono-tabular text-[11px] uppercase text-text-medium">
              Volume commandes
            </p>
            <p className="font-mono-tabular text-2xl font-extrabold text-secondary dark:text-primary mt-1">
              {formatPriceFcfa(vendorRevenue)}
            </p>
          </div>
        </div>
      </div>

      {/* Tab 1: Catalog + Creation / Edit Form */}
      {tab === 'catalog' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleProductSubmit}
            className="lg:col-span-5 rounded-card border border-border bg-bg-surface-1 p-5 space-y-4 shadow-sm"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-text-high">
                {editingProductId ? 'Modifier la pièce' : 'Publier une pièce'}
              </h2>
              {editingProductId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingProductId(null);
                    setColorManuallyEdited(false);
                    setDraft(EMPTY_DRAFT);
                  }}
                  className="text-xs font-display font-semibold text-secondary underline cursor-pointer"
                >
                  Annuler l’édition
                </button>
              )}
            </div>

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
                className="w-full rounded-input border border-border bg-bg-surface-2 px-3 py-2 text-base sm:text-sm text-text-high placeholder:text-text-muted"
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
                  className="w-full rounded-input border border-border bg-bg-surface-2 px-3 py-2 text-base sm:text-sm text-text-high"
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
                  Segment
                </label>
                <select
                  id="v-seg"
                  name="segment"
                  value={draft.segment}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      segment: e.target.value as Exclude<MarketSegment, 'Tous'>,
                    })
                  }
                  className="w-full rounded-input border border-border bg-bg-surface-2 px-3 py-2 text-base sm:text-sm text-text-high"
                >
                  {SEGMENTS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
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
                  className="w-full rounded-input border border-border bg-bg-surface-2 px-3 py-2 text-base sm:text-sm font-mono-tabular text-text-high"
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
                  className="w-full rounded-input border border-border bg-bg-surface-2 px-3 py-2 text-base sm:text-sm font-mono-tabular text-text-high disabled:opacity-60"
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
                  className="w-full rounded-input border border-border bg-bg-surface-2 px-3 py-2 text-base sm:text-sm text-text-high placeholder:text-text-muted"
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
                  className="w-full rounded-input border border-border bg-bg-surface-2 px-3 py-2 text-base sm:text-sm font-mono-tabular text-text-high placeholder:text-text-muted"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="v-color"
                  className="block text-xs font-display font-semibold text-text-high mb-1"
                >
                  Couleur dominante (auto-détectée ou manuelle)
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
                    className="w-full rounded-input border border-border bg-bg-surface-2 px-3 py-2 text-base sm:text-sm text-text-high"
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
                  className="w-full rounded-input border border-border bg-bg-surface-2 px-3 py-2 text-base sm:text-sm text-text-high placeholder:text-text-muted"
                />
              </div>
            </div>

            {/* Image Upload & Preview */}
            <div className="space-y-2">
              <p className="block text-xs font-display font-semibold text-text-high">
                Photos réelles ({draft.images.length}/6)
              </p>
              <div className="flex flex-wrap gap-2">
                <label className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-0 rounded-input border border-border bg-bg-surface-2 px-3 py-2 text-xs font-display font-semibold text-text-high hover:border-secondary cursor-pointer">
                  {uploadingImage ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <ImagePlus className="w-3.5 h-3.5 text-secondary" aria-hidden="true" />
                  )}
                  <span>Importer photo…</span>
                  <input
                    name="productImageFile"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="sr-only"
                    onChange={(e) => void handleFileChange(e)}
                  />
                </label>

                <div className="flex-1 flex gap-1.5 min-w-[180px]">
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
                    className="flex-1 rounded-input border border-border bg-bg-surface-2 px-2.5 py-1.5 text-base sm:text-xs text-text-high placeholder:text-text-muted"
                  />
                  <button
                    type="button"
                    onClick={handleAddImageUrl}
                    aria-label="Ajouter URL image"
                    className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] rounded-input border border-border bg-bg-surface-2 px-2.5 py-1.5 text-xs font-display font-semibold text-text-high hover:border-secondary inline-flex items-center justify-center cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {draft.images.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {draft.images.map((url, idx) => (
                    <div
                      key={`${url.slice(0, 24)}-${idx}`}
                      className="relative w-20 h-20 sm:w-16 sm:h-16 rounded-lg overflow-hidden border border-border bg-bg-surface-2"
                    >
                      <ResilientImage
                        src={url}
                        lqip={draft.imageBlurMap?.[url]}
                        sizes="80px"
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
                        className="absolute top-0.5 right-0.5 w-8 h-8 sm:w-5 sm:h-5 rounded-full bg-[#2B211B]/85 text-[#FBF7EF] flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5 sm:w-3 sm:h-3" aria-hidden="true" />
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
                className="w-full rounded-input border border-border bg-bg-surface-2 px-3 py-2 text-base sm:text-sm text-text-high placeholder:text-text-muted"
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
                className="rounded-lg border border-primary/35 bg-primary/15 px-3 py-2 text-xs text-text-high"
              >
                {feedback}
              </p>
            )}

            <button
              type="submit"
              disabled={savingProduct}
              aria-busy={savingProduct}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-button bg-primary px-5 py-3 text-sm font-display font-bold text-[#2B211B] hover:bg-accent disabled:opacity-60 cursor-pointer"
            >
              {savingProduct && (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              )}
              <span>
                {savingProduct
                  ? 'Enregistrement…'
                  : editingProductId
                    ? 'Enregistrer les modifications'
                    : 'Publier l’article'}
              </span>
            </button>
          </form>

          {/* Vendor Products Table */}
          <div className="lg:col-span-7 space-y-3">
            {vendorProducts.length === 0 ? (
              <div className="rounded-card border border-border bg-bg-surface-1 p-8 text-center shadow-sm">
                <p className="font-display text-base font-bold text-text-high">
                  Aucun article actif dans votre boutique
                </p>
                <p className="font-body text-xs text-text-medium mt-1">
                  Publiez votre première pièce via le formulaire ci-contre.
                </p>
              </div>
            ) : (
              vendorProducts.map((item) => {
                const isConfirmingArchive = confirmArchiveId === item.id;
                return (
                  <div
                    key={item.id}
                    className="rounded-xl border border-border bg-bg-surface-1 p-3.5 flex items-center justify-between gap-3 shadow-sm"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-14 h-14 rounded-lg overflow-hidden bg-bg-surface-2 shrink-0">
                        <ResilientImage
                          src={item.images[0]}
                          lqip={item.imageBlurMap?.[item.images[0]]}
                          sizes="56px"
                          alt={item.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="font-display text-sm font-bold text-text-high truncate">
                          {item.name}
                        </p>
                        <p className="font-mono-tabular text-xs text-text-medium">
                          <span className="whitespace-nowrap">
                            {formatPriceFcfa(item.priceFcfa)}
                          </span>{' '}
                          · Stock : {item.stockCount} · {item.segment}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleEditProduct(item)}
                        aria-label={`Modifier ${item.name}`}
                        className="w-11 h-11 sm:w-9 sm:h-9 inline-flex items-center justify-center rounded-lg border border-border bg-bg-surface-2 text-text-high hover:border-secondary cursor-pointer"
                      >
                        <Edit3 className="w-4 h-4" aria-hidden="true" />
                      </button>
                      {!isConfirmingArchive ? (
                        <button
                          type="button"
                          onClick={() => setConfirmArchiveId(item.id)}
                          aria-label={`Archiver ${item.name}`}
                          className="w-11 h-11 sm:w-9 sm:h-9 inline-flex items-center justify-center rounded-lg border border-error/35 text-error hover:bg-error/10 cursor-pointer"
                        >
                          <Archive className="w-4 h-4" aria-hidden="true" />
                        </button>
                      ) : (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmArchiveId(null);
                              void onArchiveProduct(item.id);
                            }}
                            className="min-h-[44px] sm:min-h-0 px-2.5 py-1.5 rounded-lg bg-error text-[11px] font-display font-bold text-[#FBF7EF] hover:opacity-90 cursor-pointer"
                          >
                            Archiver
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmArchiveId(null)}
                            className="min-h-[44px] sm:min-h-0 px-2 py-1.5 rounded-lg border border-border bg-bg-surface-2 text-[11px] font-display font-semibold text-text-medium hover:text-text-high cursor-pointer"
                          >
                            Annuler
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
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
                  <div className="flex flex-wrap gap-2">
                    {(
                      [
                        { status: 'preparing', label: 'Préparer' },
                        { status: 'shipped', label: 'Expédier' },
                        { status: 'delivered', label: 'Marquer livrée' },
                      ] as const
                    ).map((btn) => (
                      <button
                        key={btn.status}
                        type="button"
                        disabled={order.fulfillmentStatus === btn.status}
                        onClick={() =>
                          void onUpdateOrderFulfillment(order.id!, btn.status)
                        }
                        className="rounded-lg border border-border bg-bg-surface-2 px-3 py-1.5 text-xs font-display font-semibold text-text-high hover:border-secondary disabled:opacity-45 cursor-pointer"
                      >
                        {btn.label}
                      </button>
                    ))}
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
    </div>
  );
}
