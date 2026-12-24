import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Clock,
  CreditCard,
  FileText,
  MapPin,
  Package,
  QrCode,
  Truck,
  X,
} from 'lucide-react';
import type { FulfillmentStatus, OrderConfirmation } from '../../types/marketplace';
import {
  PAYMENT_METHOD_LABELS,
  formatPriceFcfa,
} from '../../utils/marketplaceLogic';
import { downloadOrderInvoicePdf } from '../../utils/pdfInvoice';
import { ResilientImage } from '../ResilientImage';

interface OrderPreviewModalProps {
  order: OrderConfirmation | null;
  onClose: () => void;
}

const STATUS_LABELS: Record<FulfillmentStatus, string> = {
  pending: 'En attente',
  preparing: 'En préparation',
  shipped: 'En livraison',
  delivered: 'Livrée / Retirée',
  cancelled: 'Annulée',
  disputed: 'Litige ouvert',
};

const PAYMENT_STATUS_LABELS: Record<string, string> = {
  paid: 'Payé',
  cod_confirmed: 'À la remise',
  refunded: 'Remboursée',
  failed: 'Échec',
  pending: 'En attente',
};

const ORDER_STEPS: { id: FulfillmentStatus; label: string }[] = [
  { id: 'pending', label: 'Commandée' },
  { id: 'preparing', label: 'Préparation' },
  { id: 'shipped', label: 'Expédiée' },
  { id: 'delivered', label: 'Remise' },
];

function formatOrderDate(iso?: string): string {
  if (!iso) return 'Date indisponible';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function OrderPreviewModal({ order, onClose }: OrderPreviewModalProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [showQr, setShowQr] = useState(false);

  useEffect(() => {
    setShowQr(false);
    setQrDataUrl(null);
  }, [order?.id, order?.orderNumber]);

  useEffect(() => {
    if (!order) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [order, onClose]);

  useEffect(() => {
    if (!order || !showQr) return;
    const token = order.qrToken || `GOMA-QR-${order.orderNumber}`;
    let cancelled = false;
    void QRCode.toDataURL(token, {
      margin: 1,
      width: 196,
      color: { dark: '#1A120D', light: '#FFFFFF' },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [order, showQr]);

  if (!order) return null;

  const status: FulfillmentStatus = order.fulfillmentStatus ?? 'pending';
  const isPickup = order.deliveryMode === 'pickup';
  const isCancelledOrDisputed = status === 'cancelled' || status === 'disputed';
  const activeStepIndex = ORDER_STEPS.findIndex((s) => s.id === status);
  const qrToken = order.qrToken || `GOMA-QR-${order.orderNumber}`;

  return (
    <div
      className="fixed inset-0 z-[260] flex items-end sm:items-center justify-center bg-[#1A120D]/55 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="order-preview-title"
        data-testid="order-preview-modal"
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-xl max-h-[90dvh] flex flex-col rounded-t-3xl sm:rounded-3xl border border-border bg-bg-surface-1 shadow-xl overflow-hidden"
      >
        {/* En-tête */}
        <div className="px-5 py-4 border-b border-border flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0 space-y-0.5">
            <p className="font-mono-tabular text-[11px] font-semibold text-secondary dark:text-primary">
              {order.orderNumber} · {formatOrderDate(order.createdAt)}
            </p>
            <h2
              id="order-preview-title"
              className="font-display text-lg font-bold text-text-high"
            >
              Aperçu de la commande
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer l’aperçu de la commande"
            className="w-9 h-9 rounded-full border border-border bg-bg-surface-2 flex items-center justify-center text-text-high hover:border-primary shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Contenu scrollable */}
        <div className="overflow-y-auto px-5 py-5 space-y-5 flex-1">
          {/* Statut & Timeline */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <span className="font-display text-xs font-semibold text-text-medium">
                Suivi de préparation
              </span>
              <span
                className={`font-display text-xs font-bold ${
                  isCancelledOrDisputed ? 'text-error' : 'text-secondary dark:text-primary'
                }`}
              >
                {STATUS_LABELS[status]}
              </span>
            </div>

            {!isCancelledOrDisputed && (
              <div className="grid grid-cols-4 gap-1.5">
                {ORDER_STEPS.map((step, idx) => {
                  const done = activeStepIndex >= idx;
                  const stepLabel =
                    isPickup && step.id === 'shipped' ? 'Point relais' : step.label;
                  return (
                    <div key={step.id} className="space-y-1.5">
                      <div
                        className={`h-1.5 rounded-full transition-colors ${
                          done ? 'bg-primary' : 'bg-border'
                        }`}
                      />
                      <p
                        className={`text-[11px] font-display leading-tight flex items-center gap-1 ${
                          done ? 'font-bold text-text-high' : 'text-text-muted'
                        }`}
                      >
                        {done && (
                          <Check className="w-3 h-3 text-primary shrink-0" aria-hidden="true" />
                        )}
                        <span className="truncate">{stepLabel}</span>
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Articles commandés */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xs font-bold uppercase tracking-wider text-text-medium inline-flex items-center gap-1.5">
                <Package className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                <span>
                  Articles ({order.items?.length ? order.itemCount : order.itemCount})
                </span>
              </h3>
            </div>

            <div className="divide-y divide-border border-y border-border">
              {(order.items ?? []).length > 0 ? (
                order.items.map((item) => (
                  <div
                    key={`${item.productId}-${item.selectedSize}`}
                    className="py-3 flex items-center gap-3.5"
                  >
                    <div className="w-16 h-20 rounded-xl overflow-hidden bg-bg-surface-2 shrink-0 border border-border">
                      <ResilientImage
                        src={item.imageUrl}
                        alt={item.name}
                        sizes="64px"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="font-display text-sm font-bold text-text-high truncate">
                        {item.name}
                      </p>
                      <p className="font-body text-xs text-text-medium truncate">
                        {item.shopName} · Taille {item.selectedSize} · Qté {item.quantity}
                      </p>
                      <p className="font-mono-tabular text-xs font-semibold text-text-high pt-0.5">
                        {formatPriceFcfa(item.priceFcfa * item.quantity)}
                      </p>
                    </div>
                  </div>
                ))
              ) : (
                <p className="py-4 text-xs text-text-medium">
                  Détail des {order.itemCount} article(s) inclus dans votre facture PDF.
                </p>
              )}
            </div>
          </section>

          {/* Livraison / Retrait & Paiement */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <p className="font-display text-xs font-bold uppercase tracking-wider text-text-medium inline-flex items-center gap-1.5">
                {isPickup ? (
                  <MapPin className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                ) : (
                  <Truck className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                )}
                <span>{isPickup ? 'Retrait point relais' : 'Livraison'}</span>
              </p>
              <p className="font-display text-sm font-semibold text-text-high">
                {order.customerName}
              </p>
              <p className="font-body text-xs text-text-medium leading-relaxed">
                {order.address}
                {order.city &&
                !order.address?.toLowerCase().includes(order.city.toLowerCase())
                  ? `, ${order.city}`
                  : ''}
              </p>
              {order.estimatedDelivery && (
                <p className="font-body text-xs text-text-medium inline-flex items-center gap-1 pt-0.5">
                  <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span>{order.estimatedDelivery}</span>
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <p className="font-display text-xs font-bold uppercase tracking-wider text-text-medium inline-flex items-center gap-1.5">
                <CreditCard className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                <span>Paiement</span>
              </p>
              <p className="font-display text-sm font-semibold text-text-high">
                {isPickup && order.paymentMethod === 'cod'
                  ? 'Au retrait'
                  : PAYMENT_METHOD_LABELS[order.paymentMethod]}
              </p>
              <p className="font-body text-xs text-text-medium">
                Statut : {PAYMENT_STATUS_LABELS[order.paymentStatus ?? 'pending'] ?? 'En attente'}
              </p>
              {order.loyaltyPointsEarned ? (
                <p className="font-mono-tabular text-xs font-semibold text-secondary dark:text-primary">
                  +{order.loyaltyPointsEarned} pts fidélité
                </p>
              ) : null}
            </div>
          </div>

          {/* Récapitulatif montants */}
          <div className="rounded-2xl bg-bg-surface-2 px-4 py-3.5 space-y-1.5 text-xs">
            <div className="flex items-center justify-between text-text-medium">
              <span>Sous-total</span>
              <span className="font-mono-tabular font-medium text-text-high">
                {formatPriceFcfa(order.subtotalFcfa)}
              </span>
            </div>
            {order.premiumDiscountFcfa ? (
              <div className="flex items-center justify-between text-secondary dark:text-primary">
                <span>Avantage Goma Privilège</span>
                <span className="font-mono-tabular font-semibold">
                  −{formatPriceFcfa(order.premiumDiscountFcfa)}
                </span>
              </div>
            ) : null}
            <div className="flex items-center justify-between text-text-medium">
              <span>{isPickup ? 'Retrait point relais' : 'Livraison'}</span>
              <span className="font-mono-tabular font-medium text-text-high">
                {order.shippingFcfa === 0
                  ? 'Offerte (0 F)'
                  : formatPriceFcfa(order.shippingFcfa)}
              </span>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-border font-display text-sm font-bold text-text-high">
              <span>Total</span>
              <span className="font-mono-tabular text-secondary dark:text-primary">
                {formatPriceFcfa(order.totalFcfa)}
              </span>
            </div>
          </div>

          {/* QR Code de retrait à la demande */}
          {showQr && (
            <div className="rounded-2xl border border-border bg-bg-surface-2 p-4 flex items-center gap-4">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={`QR code ${order.orderNumber}`}
                  className="w-24 h-24 rounded-lg bg-white p-1 border border-border shrink-0"
                />
              ) : (
                <div className="w-24 h-24 rounded-lg bg-bg-surface-1 flex items-center justify-center text-secondary shrink-0">
                  <QrCode className="w-8 h-8" aria-hidden="true" />
                </div>
              )}
              <div className="min-w-0 space-y-1 text-xs">
                <p className="font-mono-tabular font-bold text-text-high break-all">
                  {qrToken}
                </p>
                <p className="font-body text-text-medium leading-relaxed">
                  Présentez ce code unique au point relais ou au livreur lors de la remise.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="px-5 py-3.5 border-t border-border bg-bg-surface-1 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => downloadOrderInvoicePdf(order)}
              className="inline-flex items-center gap-1.5 min-h-[40px] rounded-xl bg-[#1A120D] text-[#FBF7EF] dark:bg-primary dark:text-[#1A120D] px-3.5 py-2 text-xs font-display font-semibold hover:opacity-90 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Facture PDF</span>
            </button>
            <button
              type="button"
              onClick={() => setShowQr((prev) => !prev)}
              className="inline-flex items-center gap-1.5 min-h-[40px] rounded-xl border border-border bg-bg-surface-2 px-3.5 py-2 text-xs font-display font-semibold text-text-high hover:border-primary cursor-pointer"
            >
              <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{showQr ? 'Masquer QR' : 'Afficher QR'}</span>
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] rounded-xl border border-border px-4 py-2 text-xs font-display font-semibold text-text-medium hover:text-text-high cursor-pointer"
          >
            Fermer
          </button>
        </div>
      </div>
    </div>
  );
}
