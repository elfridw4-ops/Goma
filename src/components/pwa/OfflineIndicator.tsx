import { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

interface OfflineIndicatorProps {
  hasBottomNav?: boolean;
}

export function OfflineIndicator({ hasBottomNav = true }: OfflineIndicatorProps) {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (isOnline) return null;

  const bottomOffsetClass = hasBottomNav
    ? 'bottom-[calc(4.5rem+env(safe-area-inset-bottom))] md:bottom-6'
    : 'bottom-4 md:bottom-6';

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="pwa-offline-indicator"
      className={`fixed ${bottomOffsetClass} left-4 right-4 sm:right-auto z-[250] inline-flex items-center gap-2.5 rounded-xl border border-[#C08A2E]/35 bg-[#2B211B] px-4 py-2.5 text-xs font-display font-medium text-[#FDFCFB] shadow-layer-lg`}
    >
      <span
        aria-hidden="true"
        className="inline-flex rounded-full h-2.5 w-2.5 bg-[#C08A2E] shrink-0"
      />
      <WifiOff className="w-3.5 h-3.5 text-[#C08A2E] shrink-0" aria-hidden="true" />
      <span>Mode hors ligne actif · Catalogue en cache disponible</span>
    </div>
  );
}
