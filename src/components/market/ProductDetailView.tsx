import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Heart,
  Loader2,
  Share2,
  Sparkles,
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
import {
  BENIN_CITIES,
  PAYMENT_METHOD_LABELS,
  checkDeliveryByCity,
  formatPriceFcfa,
} from '../../utils/marketplaceLogic';
import { INITIAL_PRODUCTS } from '../../data/catalog';
import { toAbsoluteShareImageUrl } from '../../utils/ogMeta';
import { useModalAccessibility } from '../../utils/useModalAccessibility';
import { soundFx } from '../../utils/soundService';
import { PaymentMethodIcon } from '../icons/BrandIcons';
import { ResilientImage } from '../ResilientImage';
import { ProductCard } from './ProductCard';

interface ProductDetailViewProps {
  product: Product;
  shop: Shop | null;
  session: UserSession | null;
  similarProducts: Product[];
  prevProduct: Product | null;
  nextProduct: Product | null;
  isWishlisted: boolean;
  wishlistIds: string[];
  liveReviews?: ProductReview[];
  onBack: () => void;
  onSelectProduct: (product: Product) => void;
  onToggleWishlist: (productId: string) => void;
  onViewShop: (shopId: string) => void;
  onAddToCart: (product: Product, size: string) => void;
  onBuyNow: (product: Product, size: string) => void;
  onAskAiAboutProduct: (product: Product) => void;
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
  session,
  similarProducts,
  prevProduct,
  nextProduct,
  isWishlisted,
  wishlistIds,
  liveReviews = [],
  onBack,
  onSelectProduct,
  onToggleWishlist,
  onViewShop,
  onAddToCart,
  onBuyNow,
  onAskAiAboutProduct,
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

  const zoomCloseBtnRef = useRef<HTMLButtonElement>(null);

  const closeZoom = useCallback(() => {
    setZoomOpen(false);
  }, []);

  useModalAccessibility(zoomOpen, closeZoom, zoomCloseBtnRef);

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
  }, [product]);

  const isOutOfStock = product.stockCount <= 0;
  const images = product.images.length > 0 ? product.images : [''];
  const currentImage = images[imageIdx] ?? images[0];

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
      text: `${product.name} (${formatPriceFcfa(product.priceFcfa)}) sur Goma Delano Collection au Bénin.`,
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

  const handleReviewSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!onSubmitReview || !session) return;
    if (reviewComment.trim().length < 5) {
      setReviewError('Écrivez au moins 5 caractères pour partager votre avis.');
      return;
    }
    setReviewError(null);
    setReviewSubmitting(true);
    try {
      const created = await onSubmitReview({
        productId: product.id,
        rating: reviewRating,
        comment: reviewComment.trim(),
      });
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

  return (
    <div className="mx-auto max-w-[1200px] px-4 sm:px-6 py-4 sm:py-8 pb-32 md:pb-14">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        {/* Left: Sticky Photo Gallery */}
        <div className="lg:col-span-7 lg:sticky lg:top-8 space-y-3">
          <div className="relative aspect-[4/3] sm:aspect-square lg:aspect-[4/3] rounded-2xl overflow-hidden bg-[#F5F3EF] border border-[#E7E2D9]">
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
                className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[#FDFCFB]/90 backdrop-blur-xs border border-[#E7E2D9] text-[#201F1C] hover:bg-white cursor-pointer"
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
                  className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[#FDFCFB]/90 backdrop-blur-xs border border-[#E7E2D9] text-[#201F1C] hover:bg-white cursor-pointer"
                >
                  <Heart
                    className={`w-4 h-4 ${
                      isWishlisted ? 'fill-[#8A5A36] text-[#8A5A36]' : ''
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
                  className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[#FDFCFB]/90 backdrop-blur-xs border border-[#E7E2D9] text-[#201F1C] hover:bg-white cursor-pointer"
                >
                  {shareCopied ? (
                    <Check className="w-4 h-4 text-[#8A5A36]" aria-hidden="true" />
                  ) : (
                    <Share2 className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setZoomOpen(true)}
                  aria-label="Agrandir la photo"
                  className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[#FDFCFB]/90 backdrop-blur-xs border border-[#E7E2D9] text-[#201F1C] hover:bg-white cursor-pointer"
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

              <span className="rounded-md bg-[#2B211B]/80 px-2.5 py-1 font-mono-tabular text-[11px] text-[#FDFCFB]">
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
                  className={`w-16 h-16 shrink-0 rounded-xl overflow-hidden border-2 transition-colors cursor-pointer ${
                    idx === imageIdx ? 'border-[#C08A2E]' : 'border-[#E7E2D9]'
                  }`}
                >
                  <ResilientImage
                    src={imgUrl}
                    lqip={product.imageBlurMap?.[imgUrl]}
                    sizes="64px"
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
            <p className="font-mono-tabular text-xs font-semibold uppercase tracking-wide text-[#8A5A36]">
              {product.segment} · Réf. {product.reference}
            </p>

            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#201F1C] leading-tight">
              {product.name}
            </h1>

            {(prevProduct || nextProduct) && (
              <div className="flex items-center justify-between gap-4 text-xs text-[#78716C] pt-1">
                {prevProduct ? (
                  <button
                    type="button"
                    onClick={() => onSelectProduct(prevProduct)}
                    className="inline-flex items-center gap-1 hover:text-[#201F1C] truncate cursor-pointer"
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
                    className="inline-flex items-center gap-1 hover:text-[#201F1C] truncate cursor-pointer"
                  >
                    <span className="truncate">{nextProduct.name}</span>
                    <ChevronRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  </button>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 pt-1">
              <span className="font-mono-tabular text-2xl font-extrabold text-[#C08A2E]">
                {formatPriceFcfa(product.priceFcfa)}
              </span>
              <span className="font-body text-xs sm:text-sm text-[#78716C]">
                Livraison offerte dès 25 000 F (sinon 1 000 F) · Retrait boutique 0 F
              </span>
            </div>
          </div>

          {/* 3-card attributes */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-xl border border-[#E7E2D9] bg-[#F5F3EF] p-3">
              <p className="font-mono-tabular text-[10px] uppercase text-[#78716C] mb-1">
                Taille
              </p>
              {product.sizes.length > 1 ? (
                <select
                  aria-label="Choisir la taille"
                  value={selectedSize}
                  onChange={(e) => setSelectedSize(e.target.value)}
                  className="w-full rounded bg-white px-1.5 py-1 font-display text-base sm:text-sm font-bold text-[#8A5A36] cursor-pointer"
                >
                  {product.sizes.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              ) : (
                <p className="font-display text-sm font-bold text-[#C08A2E]">
                  {selectedSize}
                </p>
              )}
            </div>

            <div className="rounded-xl border border-[#E7E2D9] bg-[#F5F3EF] p-3">
              <p className="font-mono-tabular text-[10px] uppercase text-[#78716C] mb-1">
                Catégorie
              </p>
              <p className="font-display text-sm font-bold text-[#201F1C] truncate">
                {product.segment}
              </p>
            </div>

            <div className="rounded-xl border border-[#E7E2D9] bg-[#F5F3EF] p-3">
              <p className="font-mono-tabular text-[10px] uppercase text-[#78716C] mb-1">
                Référence
              </p>
              <p className="font-mono-tabular text-sm font-bold text-[#201F1C] truncate">
                {product.reference}
              </p>
            </div>
          </div>

          {/* Desktop Action Buttons */}
          <div className="hidden md:flex items-center gap-3">
            <button
              type="button"
              disabled={isOutOfStock}
              onClick={() => onAddToCart(product, selectedSize)}
              className="flex-1 rounded-[10px] bg-[#C08A2E] px-5 py-3.5 text-sm font-display font-bold text-[#201F1C] hover:bg-[#D4973B] active:scale-[0.98] disabled:opacity-50 transition-[background-color,transform] duration-150 cursor-pointer"
            >
              {isOutOfStock
                ? 'Rupture de stock'
                : `Ajouter au panier · ${formatPriceFcfa(product.priceFcfa)}`}
            </button>

            <button
              type="button"
              disabled={isOutOfStock}
              onClick={() => onBuyNow(product, selectedSize)}
              className="rounded-[10px] border border-[#2B211B] bg-[#2B211B] px-5 py-3.5 text-sm font-display font-bold text-[#FDFCFB] hover:bg-[#201F1C] active:scale-[0.98] disabled:opacity-50 transition-[background-color,transform] duration-150 cursor-pointer"
            >
              Acheter
            </button>
          </div>

          {/* Shop Card */}
          <div className="rounded-xl border border-[#E7E2D9] bg-white p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#F2E9DA] border border-[#E7E2D9] flex items-center justify-center font-display text-sm font-bold text-[#2B211B] shrink-0">
                {product.shopName.slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="font-display text-sm font-bold text-[#201F1C] truncate">
                  {product.shopName}
                </p>
                <p className="flex items-center gap-1 font-mono-tabular text-xs text-[#78716C] min-w-0">
                  <Star className="w-3.5 h-3.5 text-[#C08A2E] fill-[#C08A2E] shrink-0" aria-hidden="true" />
                  <span className="truncate">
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
              className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#E7E2D9] bg-[#FDFCFB] px-3 py-2 text-xs font-display font-semibold text-[#201F1C] hover:border-[#8A5A36] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Store className="w-3.5 h-3.5 text-[#8A5A36]" aria-hidden="true" />
              <span>Voir la boutique</span>
            </button>
          </div>

          {/* Delivery & Pickup Checker */}
          <div className="rounded-xl border border-[#E7E2D9] bg-white p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Truck className="w-4 h-4 text-[#8A5A36]" aria-hidden="true" />
                <label
                  htmlFor="delivery-city-select"
                  className="font-display text-sm font-bold text-[#201F1C]"
                >
                  Livraison ou Retrait boutique
                </label>
              </div>
              <div className="inline-flex rounded-lg border border-[#E7E2D9] bg-[#F5F3EF] p-0.5 text-[11px] font-display font-semibold">
                <button
                  type="button"
                  aria-pressed={deliveryMode === 'delivery'}
                  onClick={() => {
                    setDeliveryMode('delivery');
                    setDeliveryCheck(null);
                  }}
                  className={`px-2 py-1 rounded-md cursor-pointer ${
                    deliveryMode === 'delivery'
                      ? 'bg-[#2B211B] text-[#FDFCFB]'
                      : 'text-[#44403C]'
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
                  className={`px-2 py-1 rounded-md cursor-pointer ${
                    deliveryMode === 'pickup'
                      ? 'bg-[#2B211B] text-[#FDFCFB]'
                      : 'text-[#44403C]'
                  }`}
                >
                  Retrait (0 F)
                </button>
              </div>
            </div>

            {deliveryMode === 'delivery' && (
              <div className="flex gap-2">
                <select
                  id="delivery-city-select"
                  value={selectedCity}
                  onChange={(e) => setSelectedCity(e.target.value)}
                  className="flex-1 rounded-[10px] border border-[#E7E2D9] bg-[#FDFCFB] px-3 py-2.5 text-base sm:text-sm text-[#201F1C] focus:border-[#8A5A36]"
                >
                  {BENIN_CITIES.map((city) => (
                    <option key={city} value={city}>
                      {city}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={handleVerifyDelivery}
                  className="rounded-[10px] bg-[#C08A2E] px-4 py-2.5 text-xs font-display font-bold uppercase tracking-wide text-[#201F1C] hover:bg-[#D4973B] active:scale-[0.97] transition-[background-color,transform] duration-150 shrink-0 cursor-pointer"
                >
                  Vérifier
                </button>
              </div>
            )}

            {deliveryCheck ? (
              <p
                data-testid="delivery-check-result"
                aria-live="polite"
                className={`font-body text-xs leading-relaxed ${
                  deliveryCheck.deliverable
                    ? 'text-[#2B211B] font-medium'
                    : 'text-[#991B1B]'
                }`}
              >
                {deliveryCheck.message}
              </p>
            ) : (
              <p className="font-body text-xs text-[#78716C]">
                Livraison 1 000 F à Cotonou &amp; Calavi (offerte dès 25 000 F) · Retrait gratuit 0 F à Haie Vive &amp; Calavi.
              </p>
            )}
          </div>

          {/* Détail de la pièce */}
          <div className="space-y-2 pt-2 border-t border-[#E7E2D9]">
            <h2 className="font-mono-tabular text-xs font-semibold uppercase tracking-wide text-[#78716C]">
              Détail de la pièce
            </h2>
            <p className="font-body text-sm sm:text-base leading-relaxed text-[#201F1C] max-w-[65ch]">
              {product.description}
            </p>
            <p className="font-body text-xs text-[#78716C]">
              Matière : {product.material} · Origine : {product.origin}
            </p>
          </div>

          {/* Moyens de paiement */}
          <div className="space-y-2.5">
            <h2 className="font-mono-tabular text-xs font-semibold uppercase tracking-wide text-[#78716C]">
              Moyens de paiement
            </h2>
            <div className="flex flex-wrap gap-2">
              {product.paymentMethods.map((method) => (
                <span
                  key={method}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#E7E2D9] bg-[#F5F3EF] px-3 py-1.5 font-display text-xs font-semibold text-[#201F1C]"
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

          {/* Avis clients + Formulaire */}
          <div className="rounded-xl border border-[#E7E2D9] bg-[#F5F3EF] p-4 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-bold text-[#201F1C]">
                Avis acheteurs ({allReviews.length})
              </h2>
            </div>

            {allReviews.length === 0 ? (
              <div className="flex items-center gap-2 text-xs font-body text-[#44403C]">
                <Star className="w-4 h-4 text-[#C08A2E] fill-[#C08A2E] shrink-0" aria-hidden="true" />
                <span>Aucun avis pour le moment sur cette pièce.</span>
              </div>
            ) : (
              <div className="space-y-3">
                {allReviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="space-y-1 border-b border-[#E7E2D9]/80 last:border-b-0 pb-2.5 last:pb-0"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-display font-bold text-[#201F1C]">
                        {rev.author}
                      </span>
                      <span className="font-mono-tabular text-[#78716C]">
                        {rev.rating}/5 · {rev.date}
                      </span>
                    </div>
                    <p className="font-body text-xs text-[#44403C]">{rev.comment}</p>
                  </div>
                ))}
              </div>
            )}

            {onSubmitReview && (
              <div className="pt-2 border-t border-[#E7E2D9]">
                {session ? (
                  <form onSubmit={handleReviewSubmit} className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="pdp-review-rating"
                        className="text-xs font-display font-semibold text-[#201F1C]"
                      >
                        Laisser un avis vérifié
                      </label>
                      <select
                        id="pdp-review-rating"
                        value={reviewRating}
                        onChange={(e) => setReviewRating(Number(e.target.value))}
                        className="rounded-lg border border-[#E7E2D9] bg-white px-2.5 py-1 text-xs font-mono-tabular text-[#201F1C]"
                      >
                        <option value={5}>5 / 5 — Excellent</option>
                        <option value={4}>4 / 5 — Très bien</option>
                        <option value={3}>3 / 5 — Correct</option>
                        <option value={2}>2 / 5 — Moyen</option>
                        <option value={1}>1 / 5 — Décevant</option>
                      </select>
                    </div>
                    <textarea
                      rows={2}
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      placeholder="Votre ressenti sur la coupe, la matière et la livraison…"
                      className="w-full rounded-lg border border-[#E7E2D9] bg-white px-3 py-2 text-xs text-[#201F1C]"
                    />
                    {reviewError && (
                      <p className="text-xs text-[#991B1B]" role="alert">
                        {reviewError}
                      </p>
                    )}
                    <button
                      type="submit"
                      disabled={reviewSubmitting}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#2B211B] px-3.5 py-2 text-xs font-display font-semibold text-[#FDFCFB] hover:bg-[#201F1C] disabled:opacity-60 cursor-pointer"
                    >
                      {reviewSubmitting && (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                      )}
                      <span>Publier mon avis</span>
                    </button>
                  </form>
                ) : (
                  <div className="flex items-center justify-between gap-2 text-xs text-[#44403C]">
                    <span>Connectez-vous pour publier un avis sur cette pièce.</span>
                    {onRequireLogin && (
                      <button
                        type="button"
                        onClick={onRequireLogin}
                        className="font-display font-semibold text-[#8A5A36] underline underline-offset-4 cursor-pointer shrink-0"
                      >
                        Se connecter
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onAskAiAboutProduct(product)}
            className="w-full inline-flex items-center justify-center gap-2 rounded-[10px] border border-[#E7E2D9] bg-white px-4 py-2.5 text-xs font-display font-semibold text-[#8A5A36] hover:border-[#8A5A36] transition-colors cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-[#C08A2E]" aria-hidden="true" />
            <span>Demander au conseiller IA comment l’associer</span>
          </button>
        </div>
      </div>

      {similarProducts.length > 0 && (
        <section aria-labelledby="similar-heading" className="mt-14 pt-10 border-t border-[#E7E2D9] space-y-5">
          <h2
            id="similar-heading"
            className="font-display text-xl font-bold text-[#201F1C]"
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
      <div className="md:hidden fixed bottom-0 inset-x-0 z-[100] glass-surface-light border-t border-[#2B211B]/12 px-3 pt-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] flex items-center gap-2">
        <button
          type="button"
          disabled={isOutOfStock}
          onClick={() => onAddToCart(product, selectedSize)}
          className="flex-1 rounded-[10px] bg-[#C08A2E] px-4 py-3 text-xs font-display font-bold text-[#201F1C] disabled:opacity-50 whitespace-nowrap truncate active:scale-[0.98] transition-transform cursor-pointer"
        >
          {isOutOfStock
            ? 'Rupture de stock'
            : `Ajouter au panier · ${formatPriceFcfa(product.priceFcfa)}`}
        </button>

        <button
          type="button"
          disabled={isOutOfStock}
          onClick={() => onBuyNow(product, selectedSize)}
          className="rounded-[10px] border border-[#2B211B] bg-[#2B211B] px-4 py-3 text-xs font-display font-bold text-[#FDFCFB] disabled:opacity-50 shrink-0 active:scale-[0.98] transition-transform cursor-pointer"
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
              className="absolute top-4 right-4 w-11 h-11 rounded-full bg-white text-[#201F1C] flex items-center justify-center shadow-layer-md active:scale-[0.95] transition-transform cursor-pointer"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
            <div className="max-w-3xl w-full aspect-[4/3] rounded-2xl overflow-hidden bg-[#F5F3EF] shadow-layer-lg">
              <ResilientImage
                src={currentImage}
                lqip={product.imageBlurMap?.[currentImage]}
                priority
                sizes="(max-width: 767px) 100vw, 768px"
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
