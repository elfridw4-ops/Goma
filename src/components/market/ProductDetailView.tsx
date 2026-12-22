import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  Bell,
  BellRing,
  Check,
  ChevronLeft,
  ChevronRight,
  Heart,
  Loader2,
  Share2,
  Star,
  Store,
  Truck,
  X,
  ZoomIn,
} from 'lucide-react';
import type {
  DeliveryCheckResult,
  DeliveryMode,
  Product,
  ProductReview,
  Shop,
  UserSession,
} from '../../types/marketplace';
import { deriveProductColor, getColorSwatchStyle } from '../../utils/catalogHelpers';
import { getProductRelayPoint } from '../../utils/geoDistance';
import {
  BENIN_CITIES,
  PAYMENT_METHOD_LABELS,
  checkDeliveryByCity,
  formatPriceFcfa,
} from '../../utils/marketplaceLogic';
import { INITIAL_PRODUCTS } from '../../data/catalog';
import { toAbsoluteShareImageUrl } from '../../utils/ogMeta';
import {
  formatSubmitShortcutHint,
  useUnsavedChangesWarning,
} from '../../utils/uiHelpers';
import { useModalAccessibility } from '../../utils/useModalAccessibility';
import { soundFx } from '../../utils/soundService';
import { PaymentMethodIcon } from '../icons/BrandIcons';
import { ResilientImage } from '../ResilientImage';
import { ProductCard } from './ProductCard';
import { ProductSharePanel } from './ProductSharePanel';

interface ProductDetailViewProps {
  product: Product;
  shop: Shop | null;
  shops: Shop[];
  session: UserSession | null;
  similarProducts: Product[];
  prevProduct: Product | null;
  nextProduct: Product | null;
  isWishlisted: boolean;
  hasRestockAlert: boolean;
  wishlistIds: string[];
  liveReviews?: ProductReview[];
  onBack: () => void;
  onSelectProduct: (product: Product) => void;
  onToggleWishlist: (productId: string) => void;
  onToggleRestockAlert: (productId: string) => void;
  onViewShop: (shopId: string) => void;
  onAddToCart: (product: Product, size: string) => void;
  onBuyNow: (product: Product, size: string) => void;
  onToast?: (message: string) => void;
  onSubmitReview?: (params: {
    productId: string;
    rating: number;
    comment: string;
  }) => Promise<ProductReview>;
  onRequireLogin?: () => void;
}

export function ProductDetailView({
  product,
  shop,
  shops,
  session,
  similarProducts,
  prevProduct,
  nextProduct,
  isWishlisted,
  hasRestockAlert,
  wishlistIds,
  liveReviews = [],
  onBack,
  onSelectProduct,
  onToggleWishlist,
  onToggleRestockAlert,
  onViewShop,
  onAddToCart,
  onBuyNow,
  onToast,
  onSubmitReview,
  onRequireLogin,
}: ProductDetailViewProps) {
  const [imageIdx, setImageIdx] = useState(() => {
    const param = new URLSearchParams(window.location.search).get('img');
    const parsed = param ? Number.parseInt(param, 10) : 0;
    return Number.isFinite(parsed) && parsed >= 0 && parsed < product.images.length
      ? parsed
      : 0;
  });
  const [selectedSize, setSelectedSize] = useState(product.sizes[0] || 'Unique');
  const [selectedCity, setSelectedCity] = useState('Cotonou');
  const [deliveryMode, setDeliveryMode] = useState<DeliveryMode>('delivery');
  const [deliveryCheck, setDeliveryCheck] =
    useState<DeliveryCheckResult | null>(null);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);

  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [addedReviews, setAddedReviews] = useState<ProductReview[]>([]);
  const [detailTab, setDetailTab] = useState<'overview' | 'payment' | 'reviews'>('overview');

  const zoomCloseBtnRef = useRef<HTMLButtonElement>(null);

  const closeZoom = useCallback(() => {
    setZoomOpen(false);
  }, []);

  useModalAccessibility(zoomOpen, closeZoom, zoomCloseBtnRef);
  useUnsavedChangesWarning(reviewComment.trim().length > 0 && !reviewSubmitting);

  useEffect(() => {
    const param = new URLSearchParams(window.location.search).get('img');
    const parsed = param ? Number.parseInt(param, 10) : 0;
    const validIdx =
      Number.isFinite(parsed) && parsed >= 0 && parsed < product.images.length
        ? parsed
        : 0;
    setImageIdx(validIdx);
    setSelectedSize(product.sizes[0] || 'Unique');
    setDeliveryCheck(null);
    setZoomOpen(false);
    setAddedReviews([]);
    setReviewError(null);
    setDetailTab('overview');
  }, [product]);

  const isOutOfStock = product.stockCount <= 0;
  const images = product.images.length > 0 ? product.images : [''];
  const currentImage = images[imageIdx] ?? images[0];
  const colorName = deriveProductColor(product);
  const colorSwatchStyle = getColorSwatchStyle(colorName);
  const relayPoint = useMemo(
    () => getProductRelayPoint(product, shops),
    [product, shops],
  );

  const allReviews = [
    ...addedReviews,
    ...liveReviews.filter(
      (lr) => !addedReviews.some((ar) => ar.id === lr.id),
    ),
    ...product.reviews.filter(
      (pr) =>
        !addedReviews.some((ar) => ar.id === pr.id) &&
        !liveReviews.some((lr) => lr.id === pr.id),
    ),
  ].filter((r) => r.status !== 'hidden');

  const avgReviewRating =
    allReviews.length > 0
      ? allReviews.reduce((acc, r) => acc + r.rating, 0) / allReviews.length
      : null;

  useEffect(() => {
    const url = new URL(window.location.href);
    if (imageIdx > 0) {
      url.searchParams.set('img', String(imageIdx));
    } else {
      url.searchParams.delete('img');
    }
    const nextPathAndSearch = url.pathname + url.search;
    if (window.location.pathname + window.location.search !== nextPathAndSearch) {
      window.history.replaceState(window.history.state, '', nextPathAndSearch);
    }

    const origin = window.location.origin;
    const imageUrl = toAbsoluteShareImageUrl(currentImage, origin);
    const setMeta = (propertyAttr: string, attrName: string, value: string) => {
      const el = document.querySelector(`meta[${propertyAttr}="${attrName}"]`);
      if (el) el.setAttribute('content', value);
    };
    setMeta('property', 'og:image', imageUrl);
    setMeta('property', 'og:image:secure_url', imageUrl);
    setMeta('property', 'og:image:type', 'image/jpeg');
    setMeta('property', 'og:url', window.location.href);
    setMeta('name', 'twitter:image', imageUrl);
  }, [currentImage, imageIdx]);

  const handleShare = async () => {
    soundFx.playSuccess();
    const shareUrl = new URL(window.location.href);
    if (imageIdx > 0) {
      shareUrl.searchParams.set('img', String(imageIdx));
    } else {
      shareUrl.searchParams.delete('img');
    }
    const isBuiltIn = INITIAL_PRODUCTS.some((p) => p.id === product.id);
    if (!isBuiltIn && currentImage.startsWith('/')) {
      shareUrl.searchParams.set(
        'title',
        `${product.name} — ${formatPriceFcfa(product.priceFcfa)}`,
      );
      shareUrl.searchParams.set('imgUrl', currentImage);
    }

    const shareData = {
      title: `${product.name} — ${formatPriceFcfa(product.priceFcfa)} | Goma`,
      text: `${product.name} (${formatPriceFcfa(product.priceFcfa)}) sur Goma au Bénin.`,
      url: shareUrl.toString(),
    };

    try {
      if (navigator.share) {
        await navigator.share(shareData);
        return;
      }
    } catch {
      // User cancelled share or unsupported
    }

    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl.toString());
      }
      setShareCopied(true);
      window.setTimeout(() => setShareCopied(false), 2400);
    } catch {
      setShareCopied(true);
      window.setTimeout(() => setShareCopied(false), 2400);
    }
  };

  const handleVerifyDelivery = () => {
    setDeliveryCheck(
      checkDeliveryByCity(selectedCity, product.priceFcfa, deliveryMode),
    );
  };

  const submitReview = async () => {
    if (!onSubmitReview || !session || reviewSubmitting) return;
    if (reviewComment.trim().length < 5) {
      setReviewError('Écrivez au moins 5 caractères pour partager votre avis.');
      return;
    }
    const startedAt = Date.now();
    setReviewError(null);
    setReviewSubmitting(true);
    try {
      const created = await onSubmitReview({
        productId: product.id,
        rating: reviewRating,
        comment: reviewComment.trim(),
      });
      const elapsed = Date.now() - startedAt;
      if (elapsed < 320) {
        await new Promise((r) => window.setTimeout(r, 320 - elapsed));
      }
      setAddedReviews((prev) => [created, ...prev]);
      setReviewComment('');
      setReviewRating(5);
      soundFx.playSuccess();
    } catch (err) {
      setReviewError(
        err instanceof Error
          ? err.message
          : 'Impossible d’enregistrer votre avis pour le moment.',
      );
    } finally {
      setReviewSubmitting(false);
    }
  };

  const handleReviewSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await submitReview();
  };

  return (
    <div className="mx-auto max-w-[1280px] px-4 sm:px-6 py-4 sm:py-8 pb-32 md:pb-14">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        {/* Left: Sticky Photo Gallery */}
        <div className="lg:col-span-7 lg:sticky lg:top-8 space-y-3">
          <div className="relative aspect-[4/5] sm:aspect-square rounded-2xl overflow-hidden bg-bg-surface-2 border border-border">
            <ResilientImage
              src={currentImage}
              lqip={product.imageBlurMap?.[currentImage]}
              priority
              sizes="(max-width: 1023px) 100vw, 58vw"
              alt={product.name}
              className="w-full h-full object-cover"
            />

            <div className="absolute top-3 inset-x-3 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={onBack}
                aria-label="Retour"
                className="inline-flex items-center justify-center w-11 h-11 sm:w-10 sm:h-10 rounded-xl bg-bg-surface-1/92 border border-border text-text-high hover:bg-bg-surface-1 active:scale-[0.95] transition-[background-color,transform] duration-150 cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" aria-hidden="true" />
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onToggleWishlist(product.id)}
                  aria-label={
                    isWishlisted ? 'Retirer des favoris' : 'Ajouter aux favoris'
                  }
                  aria-pressed={isWishlisted}
                  className="inline-flex items-center justify-center w-11 h-11 sm:w-10 sm:h-10 rounded-xl bg-bg-surface-1/92 border border-border text-text-high hover:bg-bg-surface-1 active:scale-[0.95] transition-[background-color,transform] duration-150 cursor-pointer"
                >
                  <Heart
                    className={`w-4 h-4 ${
                      isWishlisted ? 'fill-primary text-primary' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>

                <button
                  type="button"
                  onClick={handleShare}
                  aria-label={
                    shareCopied
                      ? 'Lien de la pièce copié'
                      : 'Copier le lien de cette pièce'
                  }
                  className="inline-flex items-center justify-center w-11 h-11 sm:w-10 sm:h-10 rounded-xl bg-bg-surface-1/92 border border-border text-text-high hover:bg-bg-surface-1 active:scale-[0.95] transition-[background-color,transform] duration-150 cursor-pointer"
                >
                  {shareCopied ? (
                    <Check className="w-4 h-4 text-secondary" aria-hidden="true" />
                  ) : (
                    <Share2 className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setZoomOpen(true)}
                  aria-label="Agrandir la photo"
                  className="inline-flex items-center justify-center w-11 h-11 sm:w-10 sm:h-10 rounded-xl bg-bg-surface-1/92 border border-border text-text-high hover:bg-bg-surface-1 active:scale-[0.95] transition-[background-color,transform] duration-150 cursor-pointer"
                >
                  <ZoomIn className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="absolute bottom-3 inset-x-3 flex items-center justify-between gap-2">
              <span className="rounded-md bg-[#2B211B]/90 px-2.5 py-1 font-mono-tabular text-[11px] font-semibold text-[#F2E9DA]">
                {isOutOfStock
                  ? 'Rupture de stock'
                  : product.isUniquePiece
                    ? 'Pièce unique'
                    : `En stock (${product.stockCount})`}
              </span>

              <span className="rounded-md bg-[#2B211B]/80 px-2.5 py-1 font-mono-tabular text-[11px] text-[#FBF7EF]">
                {imageIdx + 1}/{images.length}
              </span>
            </div>
          </div>

          {images.length > 1 && (
            <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
              {images.map((imgUrl, idx) => (
                <button
                  key={`${product.id}-thumb-${idx}`}
                  type="button"
                  onClick={() => setImageIdx(idx)}
                  aria-label={`Photo ${idx + 1}`}
                  className={`w-20 h-24 sm:w-24 sm:h-28 shrink-0 rounded-xl overflow-hidden border-2 transition-colors cursor-pointer ${
                    idx === imageIdx ? 'border-primary' : 'border-border'
                  }`}
                >
                  <ResilientImage
                    src={imgUrl}
                    lqip={product.imageBlurMap?.[imgUrl]}
                    sizes="96px"
                    alt={`${product.name} vue ${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Purchase & Verification Module */}
        <div className="lg:col-span-5 space-y-6">
          <div className="space-y-3">
            <p className="font-mono-tabular text-xs font-semibold uppercase tracking-wide text-secondary">
              {product.segment} · Réf. {product.reference}
            </p>

            <h1 className="font-display text-2xl sm:text-3xl font-bold text-text-high leading-tight">
              {product.name}
            </h1>

            {(prevProduct || nextProduct) && (
              <div className="flex items-center justify-between gap-4 text-xs text-text-medium pt-1">
                {prevProduct ? (
                  <button
                    type="button"
                    onClick={() => onSelectProduct(prevProduct)}
                    className="inline-flex items-center gap-1 hover:text-text-high truncate cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{prevProduct.name}</span>
                  </button>
                ) : (
                  <span />
                )}
                {nextProduct && (
                  <button
                    type="button"
                    onClick={() => onSelectProduct(nextProduct)}
                    className="inline-flex items-center gap-1 hover:text-text-high truncate cursor-pointer"
                  >
                    <span className="truncate">{nextProduct.name}</span>
                    <ChevronRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  </button>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-baseline justify-between gap-2 pt-1">
              <span className="font-mono-tabular text-2xl sm:text-[1.75rem] font-extrabold text-secondary dark:text-primary">
                {formatPriceFcfa(product.priceFcfa)}
              </span>

              {avgReviewRating !== null && (
                <button
                  type="button"
                  onClick={() => setDetailTab('reviews')}
                  className="inline-flex items-center gap-1.5 font-mono-tabular text-xs font-semibold text-text-high hover:text-primary cursor-pointer"
                >
                  <Star className="w-3.5 h-3.5 text-primary fill-primary" aria-hidden="true" />
                  <span>{avgReviewRating.toFixed(1).replace('.', ',')}</span>
                  <span className="text-text-medium">({allReviews.length} avis)</span>
                </button>
              )}
            </div>

            <p className="font-body text-xs sm:text-sm text-text-medium">
              Livraison offerte dès{' '}
              <span className="whitespace-nowrap font-semibold text-text-high">25 000 F</span> (sinon{' '}
              <span className="whitespace-nowrap">1 000 F</span>) · Retrait boutique{' '}
              <span className="whitespace-nowrap font-semibold text-text-high">0 F</span>
            </p>
          </div>

          {/* Interactive Size Selector */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="font-mono-tabular text-[11px] font-semibold uppercase tracking-wide text-text-medium">
                Taille sélectionnée : <span className="text-text-high font-bold">{selectedSize}</span>
              </p>
              <span className="font-mono-tabular text-[11px] text-text-medium">
                {product.condition === 'neuf' ? 'Neuf atelier' : 'Pièce unique'}
              </span>
            </div>
            <div
              role="group"
              aria-label="Choisir la taille"
              className="flex flex-wrap gap-2"
            >
              {product.sizes.map((s) => {
                const active = selectedSize === s;
                return (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      soundFx.playClick();
                      setSelectedSize(s);
                    }}
                    className={`min-w-[48px] min-h-[44px] sm:min-h-[38px] px-3.5 rounded-[10px] border font-mono-tabular text-xs font-bold transition-colors cursor-pointer ${
                      active
                        ? 'border-[#1A120D] bg-[#1A120D] text-[#FBF7EF] dark:border-primary dark:bg-primary dark:text-[#1A120D]'
                        : 'border-border bg-bg-surface-2 text-text-high hover:border-secondary'
                    }`}
                  >
                    {s}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3-card crisp attributes */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-xl border border-border bg-bg-surface-2 p-3">
              <p className="font-mono-tabular text-[10px] uppercase text-text-medium mb-1">
                Couleur
              </p>
              <p className="inline-flex items-center gap-1.5 font-display text-xs sm:text-sm font-bold text-text-high truncate">
                <span
                  aria-hidden="true"
                  className="w-3 h-3 rounded-full border border-text-high/25 shrink-0"
                  style={colorSwatchStyle}
                />
                <span>{colorName}</span>
              </p>
            </div>

            <div className="rounded-xl border border-border bg-bg-surface-2 p-3">
              <p className="font-mono-tabular text-[10px] uppercase text-text-medium mb-1">
                Catégorie
              </p>
              <p className="font-display text-xs sm:text-sm font-bold text-text-high truncate">
                {product.segment}
              </p>
            </div>

            <div className="rounded-xl border border-border bg-bg-surface-2 p-3">
              <p className="font-mono-tabular text-[10px] uppercase text-text-medium mb-1">
                Référence
              </p>
              <p className="font-mono-tabular text-xs sm:text-sm font-bold text-text-high truncate">
                {product.reference}
              </p>
            </div>
          </div>

          {/* Restock Alert Banner — réservé exclusivement aux utilisateurs connectés avec un compte */}
          {session && (
            <div className="rounded-xl border border-border bg-bg-surface-2/85 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5 min-w-0 flex-1">
                <p className="font-display text-xs font-bold text-text-high">
                  {isOutOfStock
                    ? 'Article temporairement épuisé'
                    : 'Suivi de disponibilité Mon Dressing'}
                </p>
                <p className="font-body text-[11px] text-text-medium">
                  {hasRestockAlert
                    ? 'Alerte active : vous serez prévenu dès le prochain réapprovisionnement.'
                    : 'Activez une alerte pour être averti dès qu’un nouvel exemplaire arrive.'}
                </p>
              </div>
              <button
                type="button"
                data-testid="restock-alert-toggle"
                aria-pressed={hasRestockAlert}
                onClick={() => onToggleRestockAlert(product.id)}
                className={`inline-flex items-center gap-1.5 rounded-[10px] border px-3 py-2 min-h-[44px] sm:min-h-0 text-xs font-display font-semibold cursor-pointer active:scale-[0.97] transition-[background-color,border-color,transform] shrink-0 ${
                  hasRestockAlert
                    ? 'border-primary bg-primary text-[#2B211B]'
                    : 'border-border bg-bg-surface-1 text-text-high hover:border-secondary'
                }`}
              >
                {hasRestockAlert ? (
                  <BellRing className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <Bell className="w-3.5 h-3.5 text-secondary" aria-hidden="true" />
                )}
                <span>
                  {hasRestockAlert
                    ? 'Alerte réappro activée'
                    : 'Me prévenir du réapprovisionnement'}
                </span>
              </button>
            </div>
          )}

          {/* Desktop Action Buttons */}
          <div className="hidden md:flex items-center gap-3">
            <button
              type="button"
              disabled={isOutOfStock}
              onClick={() => onAddToCart(product, selectedSize)}
              className="flex-1 rounded-[10px] bg-primary px-5 py-3.5 text-sm font-display font-bold text-[#2B211B] hover:bg-accent active:scale-[0.98] disabled:opacity-50 transition-[background-color,transform] duration-150 cursor-pointer"
            >
              {isOutOfStock
                ? 'Rupture de stock'
                : `Ajouter au panier · ${formatPriceFcfa(product.priceFcfa)}`}
            </button>

            <button
              type="button"
              disabled={isOutOfStock}
              onClick={() => onBuyNow(product, selectedSize)}
              className="rounded-[10px] border border-text-high bg-text-high px-5 py-3.5 text-sm font-display font-bold text-bg-surface-1 hover:opacity-90 active:scale-[0.98] disabled:opacity-50 transition-[opacity,transform] duration-150 cursor-pointer"
            >
              Acheter
            </button>
          </div>

          {/* Shop Card */}
          <div className="rounded-xl border border-border bg-bg-surface-1 p-4 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div className="w-10 h-10 rounded-xl bg-bg-surface-2 border border-border flex items-center justify-center font-display text-sm font-bold text-text-high shrink-0">
                {product.shopName.slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p translate="no" className="font-display text-sm font-bold text-text-high">
                  {product.shopName}
                </p>
                <p className="flex items-center gap-1 font-mono-tabular text-xs text-text-medium">
                  <Star className="w-3.5 h-3.5 text-primary fill-primary shrink-0" aria-hidden="true" />
                  <span>
                    {shop
                      ? `${shop.rating.toFixed(1).replace('.', ',')} · ${shop.city}`
                      : product.geoCity}
                  </span>
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onViewShop(product.shopId)}
              className="inline-flex items-center justify-center gap-1.5 rounded-[10px] border border-border bg-bg-surface-2 px-3 py-2 min-h-[44px] sm:min-h-0 text-xs font-display font-semibold text-text-high hover:border-secondary active:scale-[0.97] transition-[border-color,transform] duration-150 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Store className="w-3.5 h-3.5 text-secondary" aria-hidden="true" />
              <span>Voir la boutique</span>
            </button>
          </div>

          {/* Delivery & Pickup Checker */}
          <div className="rounded-xl border border-border bg-bg-surface-1 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Truck className="w-4 h-4 text-secondary" aria-hidden="true" />
                <label
                  htmlFor="delivery-city-select"
                  className="font-display text-sm font-bold text-text-high"
                >
                  Livraison ou Retrait boutique
                </label>
              </div>
              <div className="inline-flex rounded-lg border border-border bg-bg-surface-2 p-0.5 text-[11px] font-display font-semibold">
                <button
                  type="button"
                  aria-pressed={deliveryMode === 'delivery'}
                  onClick={() => {
                    setDeliveryMode('delivery');
                    setDeliveryCheck(null);
                  }}
                  className={`px-2.5 py-1.5 min-h-[44px] sm:min-h-0 rounded-md cursor-pointer ${
                    deliveryMode === 'delivery'
                      ? 'bg-text-high text-bg-surface-1'
                      : 'text-text-medium hover:text-text-high'
                  }`}
                >
                  Livraison
                </button>
                <button
                  type="button"
                  aria-pressed={deliveryMode === 'pickup'}
                  onClick={() => {
                    setDeliveryMode('pickup');
                    setDeliveryCheck(
                      checkDeliveryByCity(selectedCity, product.priceFcfa, 'pickup'),
                    );
                  }}
                  className={`px-2.5 py-1.5 min-h-[44px] sm:min-h-0 rounded-md cursor-pointer ${
                    deliveryMode === 'pickup'
                      ? 'bg-text-high text-bg-surface-1'
                      : 'text-text-medium hover:text-text-high'
                  }`}
                >
                  Retrait (0 F)
                </button>
              </div>
            </div>

            {deliveryMode === 'delivery' && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleVerifyDelivery();
                }}
                toolname="goma_check_delivery"
                tooldescription="Vérifier les frais et délais de livraison pour cette pièce au Bénin."
                className="flex gap-2"
              >
                <select
                  id="delivery-city-select"
                  name="city"
                  toolparamdescription="Ville de livraison au Bénin"
                  value={selectedCity}
                  onChange={(e) => setSelectedCity(e.target.value)}
                  className="flex-1 rounded-[10px] border border-border bg-bg-surface-2 px-3 py-2.5 text-base sm:text-sm text-text-high focus:border-secondary"
                >
                  {BENIN_CITIES.map((city) => (
                    <option key={city} value={city}>
                      {city}
                    </option>
                  ))}
                </select>

                <button
                  type="submit"
                  className="rounded-[10px] bg-primary px-4 py-2.5 min-h-[44px] sm:min-h-0 text-xs font-display font-bold uppercase tracking-wide text-[#2B211B] hover:bg-accent active:scale-[0.97] transition-[background-color,transform] duration-150 shrink-0 cursor-pointer"
                >
                  Vérifier
                </button>
              </form>
            )}

            {deliveryCheck ? (
              <p
                data-testid="delivery-check-result"
                aria-live="polite"
                className={`font-body text-xs leading-relaxed ${
                  deliveryCheck.deliverable
                    ? 'text-text-high font-medium'
                    : 'text-error'
                }`}
              >
                {deliveryCheck.message}
              </p>
            ) : (
              <p className="font-body text-xs text-text-medium">
                Livraison 1 000 F à Cotonou &amp; Calavi (offerte dès 25 000 F) · Retrait gratuit 0 F à Haie Vive &amp; Calavi.
              </p>
            )}
          </div>

          {/* Native Social Sharing (WhatsApp, Facebook, IG Story) */}
          <ProductSharePanel
            product={product}
            relay={relayPoint}
            onToast={onToast}
          />

          {/* Tabbed Product Info Module (Aperçu | Paiements | Avis) */}
          <div className="rounded-2xl border border-border bg-bg-surface-1 overflow-hidden">
            <div
              role="tablist"
              aria-label="Informations complémentaires sur la pièce"
              className="grid grid-cols-3 border-b border-border bg-bg-surface-2/75"
            >
              {(
                [
                  { id: 'overview', label: 'Détails & Matière' },
                  { id: 'payment', label: 'Paiements' },
                  { id: 'reviews', label: `Avis (${allReviews.length})` },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={detailTab === t.id}
                  onClick={() => setDetailTab(t.id)}
                  className={`py-3 px-2 text-xs font-display font-bold text-center transition-colors cursor-pointer border-b-2 ${
                    detailTab === t.id
                      ? 'border-primary text-text-high bg-bg-surface-1'
                      : 'border-transparent text-text-medium hover:text-text-high'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="p-4 sm:p-5">
              {detailTab === 'overview' && (
                <div className="space-y-3">
                  <p className="font-body text-sm leading-relaxed text-text-high max-w-[65ch]">
                    {product.description}
                  </p>
                  <div className="grid grid-cols-2 gap-3 pt-2 border-t border-border/70 text-xs">
                    <div>
                      <p className="font-mono-tabular text-[10px] uppercase text-text-medium">
                        Matière
                      </p>
                      <p className="font-display font-semibold text-text-high mt-0.5">
                        {product.material}
                      </p>
                    </div>
                    <div>
                      <p className="font-mono-tabular text-[10px] uppercase text-text-medium">
                        Origine &amp; État
                      </p>
                      <p className="font-display font-semibold text-text-high mt-0.5">
                        {product.origin}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {detailTab === 'payment' && (
                <div className="space-y-3">
                  <p className="font-body text-xs text-text-medium">
                    Règlements acceptés en FCFA avec confirmation SMS et reçu QR code :
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {product.paymentMethods.map((method) => (
                      <span
                        key={method}
                        className="inline-flex items-center gap-2 rounded-lg border border-border bg-bg-surface-2 px-3 py-2 font-display text-xs font-semibold text-text-high"
                      >
                        <PaymentMethodIcon method={method} className="w-4 h-4 shrink-0" />
                        <span
                          translate={
                            method === 'mtn_money' || method === 'moov_money'
                              ? 'no'
                              : undefined
                          }
                        >
                          {PAYMENT_METHOD_LABELS[method]}
                        </span>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {detailTab === 'reviews' && (
                <div className="space-y-4">
                  {allReviews.length === 0 ? (
                    <div className="flex items-center gap-2 text-xs font-body text-text-medium">
                      <Star className="w-4 h-4 text-primary fill-primary shrink-0" aria-hidden="true" />
                      <span>Aucun avis pour le moment sur cette pièce.</span>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {allReviews.map((rev) => (
                        <div
                          key={rev.id}
                          className="space-y-1 border-b border-border/80 last:border-b-0 pb-2.5 last:pb-0"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-display font-bold text-text-high">
                                {rev.author}
                              </span>
                              {rev.verifiedPurchase && (
                                <span className="inline-flex items-center gap-1 rounded border border-primary/35 bg-primary/15 px-1.5 py-0.5 font-mono-tabular text-[10px] font-semibold text-secondary dark:text-primary">
                                  <Check className="w-2.5 h-2.5" aria-hidden="true" />
                                  <span>Achat vérifié</span>
                                </span>
                              )}
                            </div>
                            <span className="font-mono-tabular text-text-medium shrink-0">
                              {rev.rating}/5 · {rev.date}
                            </span>
                          </div>
                          <p className="font-body text-xs text-text-medium">{rev.comment}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  {onSubmitReview && (
                    <div className="pt-3 border-t border-border">
                      {session ? (
                        <form onSubmit={handleReviewSubmit} noValidate className="space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <label
                              htmlFor="pdp-review-rating"
                              className="text-xs font-display font-semibold text-text-high"
                            >
                              Publier un avis (achat livré requis)
                            </label>
                            <select
                              id="pdp-review-rating"
                              name="rating"
                              value={reviewRating}
                              onChange={(e) => setReviewRating(Number(e.target.value))}
                              className="rounded-lg border border-border bg-bg-surface-2 px-2.5 py-1 text-base sm:text-xs font-mono-tabular text-text-high"
                            >
                              <option value={5}>5 / 5 — Excellent</option>
                              <option value={4}>4 / 5 — Très bien</option>
                              <option value={3}>3 / 5 — Correct</option>
                              <option value={2}>2 / 5 — Moyen</option>
                              <option value={1}>1 / 5 — Décevant</option>
                            </select>
                          </div>
                          <div>
                            <label htmlFor="pdp-review-comment" className="sr-only">
                              Votre ressenti sur la coupe, la matière et la livraison
                            </label>
                            <textarea
                              id="pdp-review-comment"
                              name="comment"
                              rows={2}
                              value={reviewComment}
                              onChange={(e) => setReviewComment(e.target.value)}
                              onKeyDown={(e) => {
                                if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                                  e.preventDefault();
                                  void submitReview();
                                }
                              }}
                              aria-invalid={Boolean(reviewError)}
                              aria-describedby={
                                reviewError ? 'pdp-review-error' : 'pdp-review-hint'
                              }
                              placeholder="Votre ressenti sur la coupe, la matière et la livraison…"
                              className="w-full rounded-lg border border-border bg-bg-surface-2 px-3 py-2 text-base sm:text-xs text-text-high placeholder:text-text-muted"
                            />
                            <p
                              id="pdp-review-hint"
                              className="mt-1 text-[11px] font-mono-tabular text-text-medium"
                            >
                              {formatSubmitShortcutHint('pour publier votre avis')}
                            </p>
                          </div>
                          {reviewError && (
                            <p
                              id="pdp-review-error"
                              aria-live="polite"
                              className="text-xs text-error"
                              role="alert"
                            >
                              {reviewError}
                            </p>
                          )}
                          <button
                            type="submit"
                            disabled={reviewSubmitting}
                            aria-busy={reviewSubmitting}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-text-high px-3.5 py-2 min-h-[44px] sm:min-h-0 text-xs font-display font-semibold text-bg-surface-1 hover:opacity-90 disabled:opacity-60 active:scale-[0.97] transition-[opacity,transform] duration-150 cursor-pointer"
                          >
                            {reviewSubmitting && (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                            )}
                            <span>
                              {reviewSubmitting ? 'Publication…' : 'Publier mon avis'}
                            </span>
                          </button>
                        </form>
                      ) : (
                        <div className="flex items-center justify-between gap-2 text-xs text-text-medium">
                          <span>Connectez-vous pour publier un avis sur cette pièce.</span>
                          {onRequireLogin && (
                            <button
                              type="button"
                              onClick={onRequireLogin}
                              className="inline-flex items-center min-h-[44px] sm:min-h-0 px-2 font-display font-semibold text-secondary underline underline-offset-4 cursor-pointer shrink-0"
                            >
                              Se connecter
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {similarProducts.length > 0 && (
        <section aria-labelledby="similar-heading" className="mt-14 pt-10 border-t border-border space-y-5">
          <h2
            id="similar-heading"
            className="font-display text-xl font-bold text-text-high"
          >
            Pièces similaires
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-5 contain-grid">
            {similarProducts.map((item) => (
              <ProductCard
                key={item.id}
                product={item}
                isWishlisted={wishlistIds.includes(item.id)}
                onToggleWishlist={onToggleWishlist}
                onSelect={onSelectProduct}
              />
            ))}
          </div>
        </section>
      )}

      {/* Mobile Sticky Purchase Bar */}
      <div className="md:hidden fixed bottom-0 inset-x-0 z-[100] glass-surface-light border-t border-border px-3 pt-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] flex items-center gap-2">
        <button
          type="button"
          disabled={isOutOfStock}
          onClick={() => onAddToCart(product, selectedSize)}
          className="flex-1 min-h-[44px] rounded-[10px] bg-primary px-3 py-2.5 text-xs font-display font-bold leading-tight text-[#2B211B] disabled:opacity-50 active:scale-[0.98] transition-[background-color,transform] duration-150 cursor-pointer"
        >
          {isOutOfStock ? (
            'Rupture de stock'
          ) : (
            <span>
              Ajouter au panier ·{' '}
              <span className="font-mono-tabular whitespace-nowrap">
                {formatPriceFcfa(product.priceFcfa)}
              </span>
            </span>
          )}
        </button>

        <button
          type="button"
          disabled={isOutOfStock}
          onClick={() => onBuyNow(product, selectedSize)}
          className="min-h-[44px] rounded-[10px] border border-text-high bg-text-high px-4 py-2.5 text-xs font-display font-bold text-bg-surface-1 disabled:opacity-50 shrink-0 active:scale-[0.98] transition-[opacity,transform] duration-150 cursor-pointer"
        >
          Acheter
        </button>
      </div>

      {zoomOpen &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Agrandissement ${product.name}`}
            className="fixed inset-0 z-[300] glass-surface-toast flex items-center justify-center p-4"
          >
            <button
              ref={zoomCloseBtnRef}
              type="button"
              onClick={closeZoom}
              aria-label="Fermer l’agrandissement"
              className="absolute top-4 right-4 w-11 h-11 rounded-full bg-bg-surface-1 border border-border text-text-high hover:bg-bg-surface-2 flex items-center justify-center shadow-md active:scale-[0.95] transition-transform cursor-pointer"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
            <div className="max-w-5xl w-full h-[78vh] sm:h-[85vh] rounded-2xl overflow-hidden bg-bg-surface-2 border border-border shadow-lg">
              <ResilientImage
                src={currentImage}
                lqip={product.imageBlurMap?.[currentImage]}
                priority
                sizes="(max-width: 767px) 100vw, 1024px"
                alt={product.name}
                className="w-full h-full object-contain"
              />
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
