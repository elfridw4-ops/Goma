import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  Copy,
  Download,
  Instagram,
  MessageCircle,
  Share2,
  X,
} from 'lucide-react';
import type { Product, RelayPoint } from '../../types/marketplace';
import {
  buildFacebookShareUrl,
  buildProductShareUrl,
  buildWhatsAppShareUrl,
  canvasToPngBlob,
  renderInstagramStoryCanvas,
} from '../../utils/socialShare';
import { soundFx } from '../../utils/soundService';
import { useModalAccessibility } from '../../utils/useModalAccessibility';

interface ProductSharePanelProps {
  product: Product;
  relay: RelayPoint;
  onToast?: (message: string) => void;
}

export function ProductSharePanel({
  product,
  relay,
  onToast,
}: ProductSharePanelProps) {
  const [copied, setCopied] = useState(false);
  const [storyModalOpen, setStoryModalOpen] = useState(false);
  const [storyReady, setStoryReady] = useState(false);
  const [storyHint, setStoryHint] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  const shareUrl = buildProductShareUrl(product.id);
  const whatsappHref = buildWhatsAppShareUrl(product, shareUrl);
  const facebookHref = buildFacebookShareUrl(shareUrl);

  const closeStoryModal = useCallback(() => {
    setStoryModalOpen(false);
    setStoryHint(null);
  }, []);

  useModalAccessibility(storyModalOpen, closeStoryModal, closeBtnRef);

  useEffect(() => {
    if (!storyModalOpen || !canvasRef.current) return;
    let cancelled = false;
    setStoryReady(false);
    void renderInstagramStoryCanvas(
      canvasRef.current,
      product,
      relay,
      shareUrl,
    ).then(() => {
      if (!cancelled) setStoryReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [storyModalOpen, product, relay, shareUrl]);

  const handleCopyLink = async () => {
    soundFx.playClick();
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
      }
      setCopied(true);
      onToast?.('Lien produit copié dans le presse-papiers.');
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    }
  };

  const triggerStoryDownload = async (blob: Blob) => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Goma-Story-${product.reference}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  const handleDownloadStory = async () => {
    if (!canvasRef.current) return;
    const blob = await canvasToPngBlob(canvasRef.current);
    if (!blob) return;
    soundFx.playSuccess();
    await triggerStoryDownload(blob);
    setStoryHint(
      'Image 9:16 enregistrée. Ouvrez Instagram Stories et importez-la depuis votre galerie.',
    );
  };

  const handleNativeStoryShare = async () => {
    if (!canvasRef.current) return;
    const blob = await canvasToPngBlob(canvasRef.current);
    if (!blob) return;
    const file = new File([blob], `Goma-Story-${product.reference}.png`, {
      type: 'image/png',
    });

    try {
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          title: product.name,
          text: `${product.name} sur Goma Marketplace`,
          files: [file],
        });
        soundFx.playSuccess();
        return;
      }
    } catch {
      // Fallback to direct PNG download if user cancels or platform rejects file share
    }

    await handleDownloadStory();
  };

  return (
    <div
      data-testid="product-share-panel"
      className="rounded-xl border border-border bg-bg-surface-1 p-4 space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Share2 className="w-4 h-4 text-secondary" aria-hidden="true" />
          <h2 className="font-display text-sm font-bold text-text-high">
            Partager cette pièce
          </h2>
        </div>
        <span className="font-mono-tabular text-[11px] text-text-medium">
          Aperçu fiche inclus
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <a
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-1.5 rounded-[10px] border border-border bg-bg-surface-2 px-3 py-2 min-h-[44px] sm:min-h-0 text-xs font-display font-semibold text-text-high hover:border-[#25D366] active:scale-[0.97] transition-[border-color,transform] duration-150"
        >
          <MessageCircle className="w-3.5 h-3.5 text-[#16A34A]" aria-hidden="true" />
          <span>WhatsApp</span>
        </a>

        <a
          href={facebookHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-1.5 rounded-[10px] border border-border bg-bg-surface-2 px-3 py-2 min-h-[44px] sm:min-h-0 text-xs font-display font-semibold text-text-high hover:border-[#1877F2] active:scale-[0.97] transition-[border-color,transform] duration-150"
        >
          <Share2 className="w-3.5 h-3.5 text-[#1877F2]" aria-hidden="true" />
          <span>Facebook</span>
        </a>

        <button
          type="button"
          onClick={() => {
            soundFx.playClick();
            setStoryModalOpen(true);
          }}
          className="inline-flex items-center justify-center gap-1.5 rounded-[10px] border border-primary/40 bg-primary/15 px-3 py-2 min-h-[44px] sm:min-h-0 text-xs font-display font-semibold text-text-high hover:border-primary active:scale-[0.97] transition-[border-color,transform] duration-150 cursor-pointer"
        >
          <Instagram className="w-3.5 h-3.5 text-error" aria-hidden="true" />
          <span>Story IG</span>
        </button>

        <button
          type="button"
          onClick={() => void handleCopyLink()}
          className="inline-flex items-center justify-center gap-1.5 rounded-[10px] border border-border bg-bg-surface-2 px-3 py-2 min-h-[44px] sm:min-h-0 text-xs font-display font-semibold text-text-high hover:border-secondary active:scale-[0.97] transition-[border-color,transform] duration-150 cursor-pointer"
        >
          {copied ? (
            <Check className="w-3.5 h-3.5 text-secondary" aria-hidden="true" />
          ) : (
            <Copy className="w-3.5 h-3.5 text-text-medium" aria-hidden="true" />
          )}
          <span>{copied ? 'Copié' : 'Copier lien'}</span>
        </button>
      </div>

      {storyModalOpen &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ig-story-modal-title"
            className="fixed inset-0 z-[310] glass-surface-toast flex items-end sm:items-center justify-center p-0 sm:p-4"
          >
            <div className="relative w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-bg-surface-1 border border-border p-5 sm:p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] space-y-4 shadow-lg max-h-[92vh] overflow-y-auto">
              <button
                ref={closeBtnRef}
                type="button"
                onClick={closeStoryModal}
                aria-label="Fermer l’aperçu Instagram Story"
                className="absolute top-4 right-4 w-10 h-10 rounded-full border border-border bg-bg-surface-2 flex items-center justify-center text-text-high hover:opacity-85 active:scale-[0.95] transition-transform cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>

              <div className="pr-10">
                <p className="font-mono-tabular text-[11px] font-semibold uppercase tracking-wide text-secondary">
                  Format 9:16 · 1080×1920
                </p>
                <h3
                  id="ig-story-modal-title"
                  className="font-display text-lg font-bold text-text-high"
                >
                  Aperçu Instagram Story
                </h3>
              </div>

              <canvas
                ref={canvasRef}
                data-testid="instagram-story-canvas"
                aria-label={`Carte Story pour ${product.name}`}
                className="w-full max-w-[230px] aspect-[9/16] rounded-2xl border border-border shadow-md mx-auto bg-bg-surface-2 block"
              />

              {storyHint && (
                <p
                  role="status"
                  aria-live="polite"
                  className="rounded-xl bg-bg-surface-2 border border-border px-3 py-2 text-xs font-body text-text-high text-center"
                >
                  {storyHint}
                </p>
              )}

              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  disabled={!storyReady}
                  onClick={() => void handleNativeStoryShare()}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-[10px] bg-primary px-4 py-3 min-h-[44px] text-xs font-display font-bold text-[#2B211B] hover:bg-accent disabled:opacity-50 active:scale-[0.98] transition-[background-color,transform] cursor-pointer"
                >
                  <Instagram className="w-4 h-4" aria-hidden="true" />
                  <span>Partager (Stories)</span>
                </button>
                <button
                  type="button"
                  disabled={!storyReady}
                  onClick={() => void handleDownloadStory()}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-[10px] border border-text-high bg-text-high px-4 py-3 min-h-[44px] text-xs font-display font-bold text-bg-surface-1 hover:opacity-90 disabled:opacity-50 active:scale-[0.98] transition-[opacity,transform] cursor-pointer"
                >
                  <Download className="w-4 h-4" aria-hidden="true" />
                  <span>Télécharger PNG</span>
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
