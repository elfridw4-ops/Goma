import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import QRCode from 'qrcode';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ExternalLink,
  FileText,
  Loader2,
  MapPin,
  MessageSquare,
  Minus,
  Plus,
  QrCode,
  ShoppingBag,
  Trash2,
  Truck,
  WifiOff,
  X,
} from 'lucide-react';
import type {
  CartItem,
  CheckoutFormValues,
  DeliveryMode,
  OrderConfirmation,
  PaymentMethod,
  UserSession,
} from '../../types/marketplace';
import {
  BENIN_CITIES,
  PAYMENT_METHOD_LABELS,
  PICKUP_POINTS,
  calculateCartTotals,
  formatPriceFcfa,
  validateCheckoutForm,
} from '../../utils/marketplaceLogic';
import { downloadOrderInvoicePdf } from '../../utils/pdfInvoice';
import { soundFx } from '../../utils/soundService';
import { useUnsavedChangesWarning } from '../../utils/uiHelpers';
import {
  focusFirstInvalidField,
  useModalAccessibility,
} from '../../utils/useModalAccessibility';
import { PaymentMethodIcon } from '../icons/BrandIcons';
import { ResilientImage } from '../ResilientImage';

export interface CompleteOrderResult {
  order: OrderConfirmation;
  paymentRedirectUrl?: string;
  paymentNote?: string;
}

interface MarketCartViewProps {
  cart: CartItem[];
  session: UserSession | null;
  lastOrder: OrderConfirmation | null;
  lastPaymentNotice?: { redirectUrl?: string; note?: string } | null;
  onUpdateQuantity: (productId: string, size: string, delta: number) => void;
  onRemoveItem: (productId: string, size: string) => void;
  onGoCatalogue: () => void;
  onGoOrders?: () => void;
  onRequireAuth: () => void;
  onCompleteOrder: (values: CheckoutFormValues) => Promise<CompleteOrderResult>;
  onClearReceipt: () => void;
}

const PAYMENT_OPTIONS: PaymentMethod[] = [
  'mtn_money',
  'moov_money',
  'cod',
  'card',
];

export function MarketCartView({
  cart,
  session,
  lastOrder,
  lastPaymentNotice,
  onUpdateQuantity,
  onRemoveItem,
  onGoCatalogue,
  onGoOrders,
  onRequireAuth,
  onCompleteOrder,
  onClearReceipt,
}: MarketCartViewProps) {
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const authCloseBtnRef = useRef<HTMLButtonElement>(null);

  const closeAuthModal = useCallback(() => {
    soundFx.playClick();
    setAuthModalOpen(false);
  }, []);

  useModalAccessibility(authModalOpen, closeAuthModal, authCloseBtnRef);

  useEffect(() => {
    if (!lastOrder) {
      setQrDataUrl('');
      return;
    }
    const token = lastOrder.qrToken || `GOMA-QR-${lastOrder.orderNumber}`;
    let cancelled = false;
    void QRCode.toDataURL(token, {
      width: 200,
      margin: 1,
      color: { dark: '#1E1A16', light: '#FFFFFF' },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [lastOrder]);

  const [form, setForm] = useState<CheckoutFormValues>({
    fullName: session?.fullName || '',
    phone: session?.phone || '',
    city: session?.city || 'Cotonou',
    address: session?.address || '',
    deliveryMode: 'delivery',
    paymentMethod: 'mtn_money',
  });
  const [errors, setErrors] = useState<
    Partial<Record<keyof CheckoutFormValues, string>>
  >({});

  const isCheckoutDirty =
    checkoutOpen &&
    !submitting &&
    (form.phone.trim() !== (session?.phone || '') ||
      form.address.trim() !== (session?.address || ''));
  useUnsavedChangesWarning(isCheckoutDirty);

  const totals = calculateCartTotals(cart, form.city, form.deliveryMode);
  const activeStep = lastOrder ? 3 : checkoutOpen ? 2 : 1;

  const handleModeChange = (mode: DeliveryMode) => {
    soundFx.playClick();
    setForm((prev) => ({
      ...prev,
      deliveryMode: mode,
      address:
        mode === 'pickup'
          ? PICKUP_POINTS.includes(prev.address as (typeof PICKUP_POINTS)[number])
            ? prev.address
            : PICKUP_POINTS[0]
          : PICKUP_POINTS.includes(prev.address as (typeof PICKUP_POINTS)[number])
            ? ''
            : prev.address,
    }));
    setErrors({});
  };

  const handleCheckoutTrigger = () => {
    soundFx.playClick();
    if (!session) {
      setAuthModalOpen(true);
      return;
    }
    setForm((prev) => ({
      ...prev,
      fullName: prev.fullName || session.fullName,
      phone: prev.phone || session.phone,
      city: prev.city || session.city || 'Cotonou',
      address: prev.address || session.address || '',
    }));
    setCheckoutOpen(true);
  };

  const handleOrderSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitError(null);

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      soundFx.playError();
      setSubmitError(
        'Connexion Internet requise pour valider votre commande et réserver les stocks en direct. Vos articles restent précieusement enregistrés dans votre panier hors-ligne.',
      );
      return;
    }

    const validationErrors = validateCheckoutForm(form);
    if (Object.keys(validationErrors).length > 0) {
      soundFx.playError();
      setErrors(validationErrors);
      focusFirstInvalidField([
        { id: 'co-name', hasError: Boolean(validationErrors.fullName) },
        { id: 'co-phone', hasError: Boolean(validationErrors.phone) },
        { id: 'co-city', hasError: Boolean(validationErrors.city) },
        { id: 'co-address', hasError: Boolean(validationErrors.address) },
      ]);
      return;
    }

    setErrors({});
    setSubmitting(true);
    const startedAt = Date.now();
    try {
      await onCompleteOrder(form);
      const elapsed = Date.now() - startedAt;
      if (elapsed < 320) {
        await new Promise((r) => window.setTimeout(r, 320 - elapsed));
      }
      soundFx.playSuccess();
      setCheckoutOpen(false);
    } catch (err) {
      soundFx.playError();
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Impossible d’enregistrer la commande. Vérifiez le stock ou votre connexion.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1160px] px-4 sm:px-6 py-6 sm:py-10 pb-28 md:pb-14">
      <div className="mb-6 space-y-4">
        <div>
          <p className="font-mono-tabular text-xs font-semibold uppercase tracking-wide text-secondary dark:text-primary mb-1">
            Tunnel 3 taps · {totals.itemCount}{' '}
            {totals.itemCount > 1 ? 'pièces' : 'pièce'}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-text-high">
            {lastOrder
              ? 'Commande confirmée'
              : checkoutOpen
                ? 'Paiement Mobile Money'
                : 'Votre panier'}
          </h1>
        </div>

        {(cart.length > 0 || lastOrder) && (
          <ol
            aria-label="Étapes de commande en 3 taps"
            data-testid="checkout-3tap-stepper"
            className="grid grid-cols-3 gap-2 sm:gap-4 rounded-2xl border border-border bg-bg-surface-1 p-3 sm:p-4"
          >
            {[
              { step: 1, label: '1. Panier', sub: 'Vérification' },
              { step: 2, label: '2. Mobile Money', sub: 'Livraison & règlement' },
              { step: 3, label: '3. SMS + QR Code', sub: 'Reçu & suivi' },
            ].map((item) => {
              const isCurrent = activeStep === item.step;
              const isDone = activeStep > item.step;
              return (
                <li
                  key={item.step}
                  aria-current={isCurrent ? 'step' : undefined}
                  className="flex flex-col gap-1.5"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-6 h-6 rounded-full font-mono-tabular text-[11px] font-bold flex items-center justify-center shrink-0 transition-colors ${
                        isCurrent
                          ? 'bg-primary text-[#1A120D]'
                          : isDone
                            ? 'bg-[#1A120D] text-[#D4A574] dark:bg-primary/25 dark:text-primary'
                            : 'bg-bg-surface-2 text-text-medium border border-border'
                      }`}
                    >
                      {isDone ? '✓' : item.step}
                    </span>
                    <div
                      className={`h-1 flex-1 rounded-full transition-colors ${
                        isCurrent || isDone ? 'bg-primary' : 'bg-border'
                      }`}
                    />
                  </div>
                  <div className="min-w-0">
                    <p
                      className={`text-xs font-display font-bold truncate ${
                        isCurrent || isDone ? 'text-text-high' : 'text-text-medium'
                      }`}
                    >
                      {item.label}
                    </p>
                    <p className="hidden sm:block text-[11px] font-body text-text-medium truncate">
                      {item.sub}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>

      {lastOrder ? (
        <div
          data-testid="order-confirmation-card"
          className="rounded-2xl border border-border bg-bg-surface-1 p-6 sm:p-8 space-y-5"
        >
          <div className="flex items-start gap-3">
            <CheckCircle2
              className="w-6 h-6 text-success shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div>
              <p className="font-mono-tabular text-xs font-semibold text-secondary">
                Commande {lastOrder.orderNumber} enregistrée
              </p>
              <h2 className="font-display text-xl font-bold text-text-high mt-1">
                Merci {lastOrder.customerName}, votre commande est suivie en temps réel.
              </h2>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-bg-surface-2 p-4 space-y-2 text-sm">
            <div className="flex justify-between gap-4">
              <span className="text-text-medium">Mode</span>
              <span className="font-display font-semibold text-text-high text-right">
                {lastOrder.deliveryMode === 'pickup'
                  ? `Retrait gratuit · ${lastOrder.address}`
                  : `Livraison ${lastOrder.city} · ${lastOrder.estimatedDelivery}`}
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-text-medium">Paiement</span>
              <span className="font-display font-semibold text-text-high">
                {PAYMENT_METHOD_LABELS[lastOrder.paymentMethod]} ·{' '}
                {lastOrder.paymentStatus === 'paid'
                  ? 'Payé'
                  : lastOrder.paymentStatus === 'cod_confirmed'
                    ? 'À régler à la remise'
                    : 'En attente de règlement'}
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-text-medium">Frais de livraison</span>
              <span className="font-mono-tabular font-semibold text-text-high">
                {lastOrder.shippingFcfa === 0
                  ? 'Offerte (0 F)'
                  : formatPriceFcfa(lastOrder.shippingFcfa)}
              </span>
            </div>
            <div className="flex justify-between pt-2 border-t border-border">
              <span className="font-display font-bold text-text-high">
                Montant total
              </span>
              <span className="font-mono-tabular font-bold text-secondary dark:text-primary">
                {formatPriceFcfa(lastOrder.totalFcfa)}
              </span>
            </div>
          </div>

          {lastPaymentNotice?.note && (
            <div className="rounded-xl border border-primary/40 bg-primary/15 px-4 py-3 text-xs font-body text-text-high">
              {lastPaymentNotice.note}
            </div>
          )}

          {/* Tap 3 : Confirmation SMS + QR Code Retrait / Livraison */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center rounded-xl border border-border bg-bg-surface-2/65 p-4">
            <div className="sm:col-span-4 flex flex-col items-center text-center gap-2">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={`QR code de vérification pour la commande ${lastOrder.orderNumber}`}
                  data-testid="order-qr-image"
                  className="w-36 h-36 rounded-xl border border-border bg-white p-1.5"
                />
              ) : (
                <div className="w-36 h-36 rounded-xl border border-border bg-bg-surface-1 flex items-center justify-center text-secondary">
                  <QrCode className="w-12 h-12" aria-hidden="true" />
                </div>
              )}
              <p className="font-mono-tabular text-[11px] font-bold text-text-high">
                {lastOrder.qrToken || `GOMA-QR-${lastOrder.orderNumber}`}
              </p>
            </div>

            <div className="sm:col-span-8 space-y-2.5">
              <div className="inline-flex items-center gap-1.5 rounded-md bg-primary/18 border border-primary/35 px-2.5 py-1 text-xs font-display font-semibold text-text-high">
                <MessageSquare className="w-3.5 h-3.5 text-secondary dark:text-primary" aria-hidden="true" />
                <span>
                  {lastOrder.smsSent
                    ? `SMS envoyé au ${lastOrder.phone}`
                    : `Confirmation SMS prête (${lastOrder.phone})`}
                </span>
              </div>
              <p
                data-testid="order-sms-preview"
                className="font-mono-tabular text-xs leading-relaxed text-text-medium bg-bg-surface-1 rounded-lg p-3 border border-border"
              >
                {lastOrder.smsPreview ||
                  `Goma : Commande ${lastOrder.orderNumber} confirmée (${formatPriceFcfa(lastOrder.totalFcfa)}). Présentez le code ${lastOrder.qrToken || `GOMA-QR-${lastOrder.orderNumber}`} au retrait ou à la livraison.`}
              </p>
              <p className="font-body text-[11px] text-text-medium">
                Présentez ce QR code au point relais ou au livreur lors de la remise.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              data-testid="download-invoice-pdf-btn"
              onClick={() => {
                soundFx.playClick();
                downloadOrderInvoicePdf(lastOrder);
              }}
              className="inline-flex items-center gap-2 rounded-[10px] border border-text-high bg-text-high px-5 py-3 min-h-[44px] sm:min-h-0 text-sm font-display font-bold text-bg-surface-1 hover:opacity-90 active:scale-[0.98] transition-[opacity,transform] cursor-pointer"
            >
              <FileText className="w-4 h-4 text-primary" aria-hidden="true" />
              <span>Télécharger la facture PDF</span>
            </button>

            {lastPaymentNotice?.redirectUrl && (
              <a
                href={lastPaymentNotice.redirectUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-[10px] bg-text-high px-5 py-3 min-h-[44px] sm:min-h-0 text-sm font-display font-bold text-bg-surface-1 hover:opacity-90"
              >
                <span>
                  Régler sur <span translate="no">FedaPay</span>
                </span>
                <ExternalLink className="w-4 h-4" aria-hidden="true" />
              </a>
            )}
            {onGoOrders && (
              <button
                type="button"
                onClick={() => {
                  onClearReceipt();
                  onGoOrders();
                }}
                className="rounded-[10px] border border-border bg-bg-surface-1 px-5 py-3 min-h-[44px] sm:min-h-0 text-sm font-display font-semibold text-text-high hover:border-secondary cursor-pointer"
              >
                Suivre dans Mon Dressing
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onClearReceipt();
                onGoCatalogue();
              }}
              className="rounded-[10px] bg-primary px-5 py-3 min-h-[44px] sm:min-h-0 text-sm font-display font-bold text-[#2B211B] hover:bg-accent cursor-pointer"
            >
              Continuer mes achats
            </button>
          </div>
        </div>
      ) : cart.length === 0 ? (
        <div className="rounded-2xl border border-border bg-bg-surface-1 p-10 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-bg-surface-2 flex items-center justify-center mx-auto text-secondary">
            <ShoppingBag className="w-6 h-6" aria-hidden="true" />
          </div>
          <h2 className="font-display text-lg font-bold text-text-high">
            Votre panier est vide
          </h2>
          <p className="font-body text-sm text-text-medium max-w-md mx-auto">
            Explorez les pièces neuves de créateurs béninois et les arrivages
            friperie premier choix dès 500 F.
          </p>
          <button
            type="button"
            onClick={onGoCatalogue}
            className="rounded-[10px] bg-primary px-5 py-3 text-sm font-display font-bold text-[#2B211B] hover:bg-accent cursor-pointer"
          >
            Parcourir le catalogue
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Items List */}
          <div className="lg:col-span-7 space-y-3">
            {cart.map((item) => (
              <div
                key={`${item.productId}-${item.selectedSize}`}
                className="rounded-2xl border border-border bg-bg-surface-1 p-4 flex gap-4"
              >
                <div className="w-28 h-32 sm:w-32 sm:h-36 rounded-xl overflow-hidden bg-bg-surface-2 shrink-0">
                  <ResilientImage
                    src={item.imageUrl}
                    sizes="128px"
                    alt={item.name}
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="font-display text-base font-bold text-text-high truncate">
                        {item.name}
                      </h2>
                      <p className="font-body text-xs text-text-medium">
                        Taille {item.selectedSize} ·{' '}
                        <span translate="no">{item.shopName}</span>
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono-tabular text-sm font-bold text-secondary dark:text-primary whitespace-nowrap">
                        {formatPriceFcfa(item.priceFcfa * item.quantity)}
                      </p>
                      {item.isUniquePiece && (
                        <p className="font-mono-tabular text-[10px] uppercase tracking-wide text-text-medium">
                          Pièce unique
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        soundFx.playClick();
                        onRemoveItem(item.productId, item.selectedSize);
                      }}
                      aria-label={`Retirer ${item.name} du panier`}
                      className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-0 px-2 sm:px-0 -mx-2 sm:mx-0 text-xs font-body text-text-medium hover:text-error underline underline-offset-2 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Retirer</span>
                    </button>

                    {item.isUniquePiece ? (
                      <span className="rounded-lg border border-border bg-bg-surface-2 px-2.5 py-1 font-mono-tabular text-[11px] text-text-medium">
                        Pièce unique · 1
                      </span>
                    ) : (
                      <div className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-bg-surface-2 px-1.5 py-1">
                        <button
                          type="button"
                          onClick={() => {
                            soundFx.playClick();
                            onUpdateQuantity(item.productId, item.selectedSize, -1);
                          }}
                          aria-label={`Diminuer la quantité de ${item.name}`}
                          className="w-11 h-11 sm:w-8 sm:h-8 rounded text-text-high flex items-center justify-center hover:bg-bg-surface-1 active:scale-[0.95] transition-transform cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <span className="font-mono-tabular text-xs font-semibold text-text-high px-1.5">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            soundFx.playClick();
                            onUpdateQuantity(item.productId, item.selectedSize, 1);
                          }}
                          disabled={item.quantity >= item.maxStock}
                          aria-label={`Augmenter la quantité de ${item.name}`}
                          className="w-11 h-11 sm:w-8 sm:h-8 rounded text-text-high flex items-center justify-center hover:bg-bg-surface-1 disabled:opacity-40 active:scale-[0.95] transition-transform cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Summary & Checkout Floating Sheet Panel (Money.jpg reference) */}
          <div className="lg:col-span-5">
            <div className="overflow-hidden rounded-3xl border border-border bg-bg-surface-1 shadow-layer-md">
              {/* Dark warm photography top strip */}
              <div className="relative h-32 bg-[#1A120D] text-[#FBF7EF] overflow-hidden flex flex-col justify-between p-5">
                {cart[0]?.imageUrl && (
                  <ResilientImage
                    src={cart[0].imageUrl}
                    decorative
                    sizes="(max-width: 1024px) 100vw, 40vw"
                    className="absolute inset-0 w-full h-full object-cover opacity-35 scale-105"
                  />
                )}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#1A120D] via-[#1A120D]/55 to-[#1A120D]/30"
                />
                <div className="relative z-10 flex items-center justify-between gap-2">
                  <span className="font-mono-tabular text-[10px] font-semibold uppercase tracking-[0.16em] text-[#D4A574]">
                    {checkoutOpen ? 'Étape 2 · Règlement' : 'Récapitulatif Goma'}
                  </span>
                  <span className="font-mono-tabular text-[11px] font-semibold text-[#FBF7EF]/90">
                    {totals.itemCount} {totals.itemCount > 1 ? 'pièces' : 'pièce'}
                  </span>
                </div>
                <p className="relative z-10 font-mono-tabular text-2xl sm:text-3xl font-extrabold text-[#FBF7EF] leading-none pb-2">
                  {formatPriceFcfa(totals.totalFcfa)}
                </p>
              </div>

              {/* Overlapping Rounded Cream Checkout Sheet */}
              <div className="relative -mt-4 rounded-t-3xl bg-bg-surface-1 p-5 sm:p-6 space-y-5">
                {/* Featured item + shop status row */}
                <div className="flex items-center gap-3.5">
                  <div className="w-16 h-16 rounded-full overflow-hidden border-2 border-bg-surface-1 shadow-sm bg-bg-surface-2 shrink-0 ring-1 ring-border">
                    <ResilientImage
                      src={cart[0]?.imageUrl}
                      sizes="64px"
                      alt={cart[0]?.name || 'Article'}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="font-mono-tabular text-[10px] uppercase tracking-wider text-secondary dark:text-primary font-semibold">
                      {checkoutOpen ? 'En attente de validation' : 'Panier vérifié'}
                    </p>
                    <h2 className="font-display text-base font-bold text-text-high truncate">
                      {cart.length === 1
                        ? cart[0].name
                        : `${totals.itemCount} articles sélectionnés`}
                    </h2>
                    <p className="font-body text-xs text-text-medium truncate">
                      {cart.length === 1 ? (
                        <span translate="no">{cart[0].shopName}</span>
                      ) : (
                        `${new Set(cart.map((c) => c.shopName)).size} boutique(s) partenaire(s)`
                      )}
                    </p>
                  </div>
                </div>

                {/* 2-Column Money.jpg Split: Stacked thumbnails | Remise prévue */}
                <div className="grid grid-cols-2 gap-3 py-3.5 border-y border-border items-center">
                  <div className="space-y-2 pr-2 border-r border-border">
                    <p className="font-mono-tabular text-[10px] uppercase tracking-wider text-text-medium">
                      Pièces choisies
                    </p>
                    <div className="flex items-center -space-x-2.5">
                      {cart.slice(0, 3).map((item) => (
                        <div
                          key={`${item.productId}-${item.selectedSize}-thumb`}
                          className="w-9 h-9 rounded-full overflow-hidden border-2 border-bg-surface-1 bg-bg-surface-2 ring-1 ring-border shrink-0"
                        >
                          <ResilientImage
                            src={item.imageUrl}
                            sizes="36px"
                            alt={item.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      ))}
                      {cart.length > 3 && (
                        <span className="w-9 h-9 rounded-full bg-[#1A120D] text-[#D4A574] font-mono-tabular text-[11px] font-bold flex items-center justify-center border-2 border-bg-surface-1 shrink-0">
                          +{cart.length - 3}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="space-y-1 pl-2 min-w-0">
                    <p className="font-mono-tabular text-[10px] uppercase tracking-wider text-text-medium">
                      {form.deliveryMode === 'pickup' ? 'Point relais' : 'Livraison'}
                    </p>
                    <p className="font-display text-sm font-bold text-text-high truncate">
                      {form.deliveryMode === 'pickup' ? 'Retrait 0 F' : form.city}
                    </p>
                    <p className="font-mono-tabular text-[11px] text-secondary dark:text-primary font-semibold">
                      {totals.shippingFcfa === 0
                        ? 'Offerte (0 F)'
                        : `+${formatPriceFcfa(totals.shippingFcfa)}`}
                    </p>
                  </div>
                </div>

                {/* Delivery mode selector */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    aria-pressed={form.deliveryMode === 'delivery'}
                    onClick={() => handleModeChange('delivery')}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-display font-semibold cursor-pointer transition-colors ${
                      form.deliveryMode === 'delivery'
                        ? 'border-primary bg-primary/18 text-text-high'
                        : 'border-border bg-bg-surface-2 text-text-medium hover:text-text-high'
                    }`}
                  >
                    <Truck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Livraison</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={form.deliveryMode === 'pickup'}
                    onClick={() => handleModeChange('pickup')}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-display font-semibold cursor-pointer transition-colors ${
                      form.deliveryMode === 'pickup'
                        ? 'border-primary bg-primary/18 text-text-high'
                        : 'border-border bg-bg-surface-2 text-text-medium hover:text-text-high'
                    }`}
                  >
                    <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Retrait (0 F)</span>
                  </button>
                </div>

                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-text-medium">
                      Sous-total ({totals.itemCount}{' '}
                      {totals.itemCount > 1 ? 'pièces' : 'pièce'})
                    </span>
                    <span className="font-mono-tabular font-semibold text-text-high">
                      {formatPriceFcfa(totals.subtotalFcfa)}
                    </span>
                  </div>

                  {form.deliveryMode === 'delivery' &&
                    totals.freeShippingRemainingFcfa > 0 && (
                      <p className="font-body text-[11px] text-secondary dark:text-primary">
                        Ajoutez {formatPriceFcfa(totals.freeShippingRemainingFcfa)} pour la livraison offerte dès 25 000 F (Cotonou/Calavi).
                      </p>
                    )}
                </div>

                {!checkoutOpen && (
                  <div className="space-y-2.5 pt-1">
                    <button
                      type="button"
                      data-testid="cart-step-next-btn"
                      onClick={handleCheckoutTrigger}
                      className="w-full rounded-2xl bg-[#14100C] dark:bg-primary px-5 py-4 min-h-[50px] text-sm font-display font-bold text-[#FBF7EF] dark:text-[#1A120D] hover:opacity-92 active:scale-[0.98] transition-[opacity,transform] duration-150 cursor-pointer shadow-md"
                    >
                      Payer {formatPriceFcfa(totals.totalFcfa)} →
                    </button>
                    <p className="text-center font-body text-[11px] text-text-medium">
                      {session
                        ? 'Validation instantanée Mobile Money (MTN, Moov), carte ou espèces à la remise.'
                        : 'Connectez-vous pour finaliser votre commande en 3 taps.'}
                    </p>
                  </div>
                )}

              {checkoutOpen && session && (
                <form
                  onSubmit={handleOrderSubmit}
                  noValidate
                  className="space-y-3.5 pt-3 border-t border-border"
                >
                  {/* Mode de remise */}
                  <div>
                    <p className="block text-xs font-display font-semibold text-text-high mb-1.5">
                      Mode de remise
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        aria-pressed={form.deliveryMode === 'delivery'}
                        onClick={() => handleModeChange('delivery')}
                        className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2.5 text-xs font-display font-semibold cursor-pointer ${
                          form.deliveryMode === 'delivery'
                            ? 'border-primary bg-primary/18 text-text-high'
                            : 'border-border bg-bg-surface-2 text-text-medium hover:text-text-high'
                        }`}
                      >
                        <Truck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Livraison</span>
                      </button>
                      <button
                        type="button"
                        aria-pressed={form.deliveryMode === 'pickup'}
                        onClick={() => handleModeChange('pickup')}
                        className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2.5 text-xs font-display font-semibold cursor-pointer ${
                          form.deliveryMode === 'pickup'
                            ? 'border-primary bg-primary/18 text-text-high'
                            : 'border-border bg-bg-surface-2 text-text-medium hover:text-text-high'
                        }`}
                      >
                        <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Retrait (0 F)</span>
                      </button>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="co-name"
                      className="block text-xs font-display font-semibold text-text-high mb-1"
                    >
                      Nom complet
                    </label>
                    <input
                      id="co-name"
                      name="name"
                      type="text"
                      autoComplete="name"
                      value={form.fullName}
                      onChange={(e) =>
                        setForm({ ...form, fullName: e.target.value })
                      }
                      aria-invalid={Boolean(errors.fullName)}
                      aria-describedby={errors.fullName ? 'co-name-error' : undefined}
                      className="w-full rounded-[10px] border border-border bg-bg-surface-2 px-3 py-2 text-base sm:text-sm text-text-high placeholder:text-text-muted"
                    />
                    {errors.fullName && (
                      <p
                        id="co-name-error"
                        aria-live="polite"
                        className="mt-1 text-xs text-error"
                      >
                        {errors.fullName}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="co-phone"
                      className="block text-xs font-display font-semibold text-text-high mb-1"
                    >
                      Téléphone (Bénin)
                    </label>
                    <input
                      id="co-phone"
                      name="tel"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      spellCheck={false}
                      value={form.phone}
                      onChange={(e) =>
                        setForm({ ...form, phone: e.target.value })
                      }
                      aria-invalid={Boolean(errors.phone)}
                      aria-describedby={errors.phone ? 'co-phone-error' : undefined}
                      placeholder="+229 97 00 00 00"
                      className="w-full rounded-[10px] border border-border bg-bg-surface-2 px-3 py-2 text-base sm:text-sm font-mono-tabular text-text-high placeholder:text-text-muted"
                    />
                    {errors.phone && (
                      <p
                        id="co-phone-error"
                        aria-live="polite"
                        className="mt-1 text-xs text-error"
                      >
                        {errors.phone}
                      </p>
                    )}
                  </div>

                  {form.deliveryMode === 'delivery' ? (
                    <>
                      <div>
                        <label
                          htmlFor="co-city"
                          className="block text-xs font-display font-semibold text-text-high mb-1"
                        >
                          Ville de livraison
                        </label>
                        <select
                          id="co-city"
                          name="city"
                          autoComplete="address-level2"
                          value={form.city}
                          onChange={(e) =>
                            setForm({ ...form, city: e.target.value })
                          }
                          aria-invalid={Boolean(errors.city)}
                          aria-describedby={errors.city ? 'co-city-error' : undefined}
                          className="w-full rounded-[10px] border border-border bg-bg-surface-2 px-3 py-2 text-base sm:text-sm text-text-high"
                        >
                          {BENIN_CITIES.filter((c) => c !== 'Autre ville').map(
                            (city) => (
                              <option key={city} value={city}>
                                {city}
                              </option>
                            ),
                          )}
                        </select>
                        {errors.city && (
                          <p
                            id="co-city-error"
                            aria-live="polite"
                            className="mt-1 text-xs text-error"
                          >
                            {errors.city}
                          </p>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor="co-address"
                          className="block text-xs font-display font-semibold text-text-high mb-1"
                        >
                          Quartier &amp; repère exact
                        </label>
                        <input
                          id="co-address"
                          name="street-address"
                          type="text"
                          autoComplete="street-address"
                          value={form.address}
                          onChange={(e) =>
                            setForm({ ...form, address: e.target.value })
                          }
                          aria-invalid={Boolean(errors.address)}
                          aria-describedby={errors.address ? 'co-address-error' : undefined}
                          placeholder="Haie Vive, près de la pharmacie"
                          className="w-full rounded-[10px] border border-border bg-bg-surface-2 px-3 py-2 text-base sm:text-sm text-text-high placeholder:text-text-muted"
                        />
                        {errors.address && (
                          <p
                            id="co-address-error"
                            aria-live="polite"
                            className="mt-1 text-xs text-error"
                          >
                            {errors.address}
                          </p>
                        )}
                      </div>
                    </>
                  ) : (
                    <div>
                      <label
                        htmlFor="co-address"
                        className="block text-xs font-display font-semibold text-text-high mb-1"
                      >
                        Point de retrait gratuit
                      </label>
                      <select
                        id="co-address"
                        name="pickupPoint"
                        value={form.address}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            address: e.target.value,
                            city: e.target.value.includes('Calavi')
                              ? 'Abomey-Calavi'
                              : 'Cotonou',
                          })
                        }
                        className="w-full rounded-[10px] border border-border bg-bg-surface-2 px-3 py-2 text-base sm:text-sm text-text-high"
                      >
                        {PICKUP_POINTS.map((point) => (
                          <option key={point} value={point}>
                            {point}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="block text-xs font-display font-semibold text-text-high">
                        Moyen de paiement
                      </p>
                      <span className="font-mono-tabular text-[10px] uppercase tracking-wider text-secondary dark:text-primary">
                        Chiffré · FedaPay
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {PAYMENT_OPTIONS.map((method) => {
                        const selected = form.paymentMethod === method;
                        const subtitle =
                          method === 'mtn_money'
                            ? 'Validation USSD instantanée'
                            : method === 'moov_money'
                              ? 'Portefeuille Mobile Bénin'
                              : method === 'cod'
                                ? 'Espèces / Mobile au retrait'
                                : 'Visa, Mastercard sécurisée';
                        return (
                          <button
                            key={method}
                            type="button"
                            aria-pressed={selected}
                            onClick={() =>
                              setForm({ ...form, paymentMethod: method })
                            }
                            className={`relative overflow-hidden text-left rounded-xl border p-3.5 min-h-[68px] flex flex-col justify-between gap-2 active:scale-[0.98] transition-all cursor-pointer ${
                              selected
                                ? 'border-[#C08A2E] bg-gradient-to-br from-[#2B211B] via-[#1A120D] to-[#3A2718] text-[#FBF7EF] shadow-md'
                                : 'border-border bg-bg-surface-2 text-text-high hover:border-secondary/60'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 w-full">
                              <span
                                className={`inline-flex items-center justify-center w-8 h-8 rounded-lg shrink-0 ${
                                  selected
                                    ? 'bg-[#D4A574]/20 text-[#D4A574]'
                                    : 'bg-bg-surface-1 text-text-high border border-border'
                                }`}
                              >
                                <PaymentMethodIcon method={method} className="w-4 h-4 shrink-0" />
                              </span>
                              <span
                                aria-hidden="true"
                                className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                                  selected
                                    ? 'border-[#D4A574] bg-[#C08A2E] text-[#1A120D]'
                                    : 'border-border bg-bg-surface-1'
                                }`}
                              >
                                {selected && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                              </span>
                            </div>
                            <div className="min-w-0">
                              <p
                                translate={
                                  method === 'mtn_money' || method === 'moov_money'
                                    ? 'no'
                                    : undefined
                                }
                                className={`font-display text-xs font-bold truncate ${
                                  selected ? 'text-[#FBF7EF]' : 'text-text-high'
                                }`}
                              >
                                {PAYMENT_METHOD_LABELS[method]}
                              </p>
                              <p
                                className={`font-body text-[11px] truncate ${
                                  selected ? 'text-[#F2E9DA]/75' : 'text-text-medium'
                                }`}
                              >
                                {subtitle}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {typeof navigator !== 'undefined' && !navigator.onLine && (
                    <div
                      role="status"
                      className="rounded-xl border border-primary/40 bg-bg-surface-2 p-3 text-xs text-text-high flex items-start gap-2.5"
                    >
                      <WifiOff className="w-4 h-4 text-secondary shrink-0 mt-0.5" aria-hidden="true" />
                      <div className="space-y-1">
                        <p className="font-semibold text-text-high">Mode hors-ligne actif</p>
                        <p className="text-text-medium leading-relaxed">
                          Vos articles restent bien conservés dans votre panier. Reconnectez-vous à Internet pour finaliser le paiement ou joignez l'atelier directement au +229 90 00 00 00.
                        </p>
                      </div>
                    </div>
                  )}

                  {submitError && (
                    <div
                      role="alert"
                      aria-live="polite"
                      className="rounded-xl border border-error/35 bg-error/10 px-3.5 py-2.5 flex items-start gap-2 text-xs text-error"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{submitError}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    aria-busy={submitting}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-[10px] bg-primary px-5 py-3.5 min-h-[44px] text-sm font-display font-bold text-[#2B211B] hover:bg-accent active:scale-[0.98] disabled:opacity-60 transition-[background-color,transform] duration-150 cursor-pointer"
                  >
                    {submitting && (
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    )}
                    <span>
                      {submitting
                        ? 'Validation SMS & QR…'
                        : `Confirmer · ${formatPriceFcfa(totals.totalFcfa)} →`}
                    </span>
                  </button>
                </form>
              )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Auth Gate Modal */}
      {authModalOpen &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="auth-gate-title"
            className="fixed inset-0 z-[300] glass-surface-toast flex items-end sm:items-center justify-center p-0 sm:p-4"
          >
            <div className="relative w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-bg-surface-1 border border-border p-6 pb-[calc(1.75rem+env(safe-area-inset-bottom))] sm:p-8 text-center space-y-5 shadow-lg">
              <button
                ref={authCloseBtnRef}
                type="button"
                onClick={closeAuthModal}
                aria-label="Fermer l’invitation à se connecter"
                className="absolute top-4 right-4 w-10 h-10 rounded-full border border-border bg-bg-surface-2 flex items-center justify-center text-text-high hover:opacity-85 active:scale-[0.95] transition-transform cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>

              <div className="w-12 h-12 rounded-2xl bg-primary text-[#2B211B] flex items-center justify-center mx-auto">
                <ShoppingBag className="w-5 h-5" aria-hidden="true" />
              </div>

              <div className="space-y-2">
                <h2
                  id="auth-gate-title"
                  className="font-display text-xl font-bold text-text-high"
                >
                  Connectez-vous pour commander
                </h2>
                <p className="font-body text-sm text-text-medium">
                  Vos pièces restent dans votre panier. Une fois connecté à votre compte Goma, vous finalisez votre commande et votre stock est réservé instantanément.
                </p>
              </div>

              <div className="space-y-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setAuthModalOpen(false);
                    onRequireAuth();
                  }}
                  className="w-full rounded-[10px] bg-primary px-5 py-3.5 text-sm font-display font-bold text-[#2B211B] hover:bg-accent active:scale-[0.98] transition-[background-color,transform] duration-150 cursor-pointer"
                >
                  Se connecter ou créer un compte
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
