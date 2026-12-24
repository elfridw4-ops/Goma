import { useEffect, useMemo, useRef, useState } from 'react';
import { PackageX, X } from 'lucide-react';
import { INITIAL_PRODUCTS, INITIAL_SHOPS } from './data/catalog';
import { apiClient } from './services/apiClient';
import { marketplaceService } from './services/marketplaceService';
import { marketplaceRepository } from './services/marketplaceStorage';
import type {
  AppRoute,
  CartItem,
  CheckoutFormValues,
  DressingProfile,
  FulfillmentStatus,
  GeoCoordinates,
  OrderConfirmation,
  PayoutRequest,
  Product,
  ProductColor,
  ProductCondition,
  ProductReview,
  Shop,
  SortOption,
  UserSession,
} from './types/marketplace';
import { normalizeProduct } from './utils/catalogHelpers';
import { BENIN_DISTRICTS } from './utils/geoDistance';
import {
  addToCart,
  buildUrlWithSearchState,
  calculateCartTotals,
  filterAndSortProducts,
  parseUrlSearchState,
  removeFromCart,
  toggleWishlistItem,
  updateCartQuantity,
} from './utils/marketplaceLogic';
import { buildRouteJsonLd, resolveOgMeta } from './utils/ogMeta';
import { shouldShowFirstVisitIntro } from './utils/dashboardMetrics';
import { soundFx } from './utils/soundService';
import { useTheme } from './utils/useTheme';
import { registerGomaWebMcpTools } from './utils/webMcp';
import { MarketHeader } from './components/market/MarketHeader';
import { MarketFooter } from './components/market/MarketFooter';
import { MarketBottomNav } from './components/market/MarketBottomNav';
import { MarketHomeView } from './components/market/MarketHomeView';
import { MarketCatalogueView } from './components/market/MarketCatalogueView';
import { MarketShopProfileView } from './components/market/MarketShopProfileView';
import { MarketBestSellersView } from './components/market/MarketBestSellersView';
import { ProductDetailView } from './components/market/ProductDetailView';
import {
  MarketCartView,
  type CompleteOrderResult,
} from './components/market/MarketCartView';
import { MarketLoginView } from './components/market/MarketLoginView';
import {
  MarketAccountView,
  type DressingTab,
} from './components/market/MarketAccountView';
import { MarketBecomeSellerView } from './components/market/MarketBecomeSellerView';
import { MarketVendorView } from './components/market/MarketVendorView';
import { MarketAdminView } from './components/market/MarketAdminView';
import { MarketIntroOverlay } from './components/market/MarketIntroOverlay';
import { OfflineIndicator } from './components/pwa/OfflineIndicator';
import { PWABanner } from './components/pwa/PWABanner';

function parsePathToRoute(pathname: string, search = ''): AppRoute {
  const qState = parseUrlSearchState(search);

  if (
    pathname === '/' ||
    pathname === '' ||
    pathname === '/market' ||
    pathname === '/market/' ||
    pathname === '/market/assistant' ||
    pathname === '/vitrine' ||
    pathname === '/maison'
  ) {
    return { view: 'market-home' };
  }
  if (pathname === '/market/catalogue') {
    return {
      view: 'market-catalogue',
      segment: qState.segment,
      filter: qState.filter ?? 'all',
    };
  }
  if (pathname.startsWith('/market/shop/')) {
    const shopId = decodeURIComponent(pathname.slice('/market/shop/'.length));
    return { view: 'market-shop', shopId };
  }
  if (pathname === '/market/meilleures-ventes') {
    return { view: 'market-bestsellers' };
  }
  if (pathname.startsWith('/market/product/')) {
    const productId = decodeURIComponent(
      pathname.slice('/market/product/'.length),
    );
    return { view: 'market-product', productId };
  }
  if (pathname === '/market/cart') {
    return { view: 'market-cart' };
  }
  if (pathname === '/market/login') {
    return { view: 'market-login' };
  }
  if (pathname === '/market/account') {
    return { view: 'market-account' };
  }
  if (pathname === '/market/become-seller' || pathname === '/devenir-vendeur') {
    return { view: 'market-become-seller' };
  }
  if (pathname === '/market/vendor') {
    return { view: 'market-vendor' };
  }
  if (pathname === '/admin') {
    return { view: 'admin' };
  }
  return { view: 'market-home' };
}

function routeToPath(route: AppRoute): string {
  switch (route.view) {
    case 'market-home':
      return '/';
    case 'market-catalogue':
      return route.shopId
        ? `/market/shop/${encodeURIComponent(route.shopId)}`
        : '/market/catalogue';
    case 'market-shop':
      return `/market/shop/${encodeURIComponent(route.shopId)}`;
    case 'market-bestsellers':
      return '/market/meilleures-ventes';
    case 'market-product':
      return `/market/product/${encodeURIComponent(route.productId)}`;
    case 'market-cart':
      return '/market/cart';
    case 'market-login':
      return '/market/login';
    case 'market-account':
      return '/market/account';
    case 'market-become-seller':
      return '/market/become-seller';
    case 'market-vendor':
      return '/market/vendor';
    case 'admin':
      return '/admin';
  }
}

interface ToastState {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

export default function App() {
  useTheme();
  const initialQueryState = useMemo(
    () => parseUrlSearchState(window.location.search),
    [],
  );

  const [route, setRoute] = useState<AppRoute>(() =>
    parsePathToRoute(window.location.pathname, window.location.search),
  );
  const [introOpen, setIntroOpen] = useState<boolean>(() =>
    shouldShowFirstVisitIntro({
      seenFlag: marketplaceRepository.hasSeenIntro(),
      search: window.location.search,
      pathname: window.location.pathname,
    }),
  );

  const [products, setProducts] = useState<Product[]>(
    () =>
      marketplaceRepository.getCachedProducts()?.map(normalizeProduct) ??
      INITIAL_PRODUCTS.map(normalizeProduct),
  );
  const [shops, setShops] = useState<Shop[]>(
    () => marketplaceRepository.getCachedShops() ?? INITIAL_SHOPS,
  );

  const [condition, setCondition] = useState<ProductCondition>(() =>
    initialQueryState.etat === 'neuf' || initialQueryState.etat === 'frip'
      ? initialQueryState.etat
      : 'frip',
  );
  const [catalogueConditionFilter, setCatalogueConditionFilter] = useState<
    ProductCondition | 'all'
  >(() => initialQueryState.etat ?? 'all');
  const [catalogueFilterMode, setCatalogueFilterMode] = useState<
    'all' | 'nouveautes'
  >(() => initialQueryState.filter ?? 'all');
  const [selectedSegment, setSelectedSegment] = useState<string>(
    () => initialQueryState.segment ?? 'Tous',
  );
  const [searchQuery, setSearchQuery] = useState(
    () => initialQueryState.q ?? '',
  );
  const [sortBy, setSortBy] = useState<SortOption>(
    () => initialQueryState.sort ?? 'featured',
  );
  const [selectedSizeFilter, setSelectedSizeFilter] = useState(
    () => initialQueryState.size ?? '',
  );
  const [useMySizes, setUseMySizes] = useState(false);
  const [selectedColorFilter, setSelectedColorFilter] = useState<
    ProductColor | 'all'
  >(() => initialQueryState.color ?? 'all');
  const [minPriceFcfa, setMinPriceFcfa] = useState<number | undefined>(
    () => initialQueryState.pmin,
  );
  const [maxPriceFcfa, setMaxPriceFcfa] = useState<number | undefined>(
    () => initialQueryState.pmax,
  );
  const [inStockOnly, setInStockOnly] = useState(
    () => Boolean(initialQueryState.stock),
  );
  const [nearDistrictId, setNearDistrictId] = useState(
    () => initialQueryState.near ?? '',
  );
  const [maxDistanceKm, setMaxDistanceKm] = useState<number | undefined>(
    () => initialQueryState.dist,
  );
  const [gpsCoords, setGpsCoords] = useState<GeoCoordinates | null>(null);
  const [geoPending, setGeoPending] = useState(false);
  const [autoFocusSearchTick, setAutoFocusSearchTick] = useState(0);
  const [accountInitialTab, setAccountInitialTab] =
    useState<DressingTab>('favorites');

  const [cart, setCart] = useState<CartItem[]>(() =>
    marketplaceRepository.getCart(),
  );
  const [session, setSession] = useState<UserSession | null>(() => {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return marketplaceRepository.getCachedSession();
    }
    return null;
  });
  const [buyerOrders, setBuyerOrders] = useState<OrderConfirmation[]>([]);
  const [sellerOrders, setSellerOrders] = useState<OrderConfirmation[]>([]);
  const [payouts, setPayouts] = useState<PayoutRequest[]>([]);
  const [productReviews, setProductReviews] = useState<ProductReview[]>([]);

  const [guestWishlist, setGuestWishlist] = useState<string[]>(() =>
    marketplaceRepository.getGuestWishlist(),
  );
  const [accountWishlist, setAccountWishlist] = useState<string[]>(() => {
    const cached = marketplaceRepository.getCachedSession();
    return cached ? marketplaceRepository.getAccountWishlist(cached.id) : [];
  });
  const guestWishlistRef = useRef<string[]>(guestWishlist);
  guestWishlistRef.current = guestWishlist;
  const syncedUidRef = useRef<string | null>(null);

  const [dressingProfile, setDressingProfile] = useState<DressingProfile>(() =>
    marketplaceRepository.getDressingProfile(),
  );
  const dressingRef = useRef<DressingProfile>(dressingProfile);
  dressingRef.current = dressingProfile;
  const [restockedIds, setRestockedIds] = useState<string[]>([]);

  const activeWishlist = session ? accountWishlist : guestWishlist;

  const [lastOrder, setLastOrder] = useState<OrderConfirmation | null>(null);
  const [lastPaymentNotice, setLastPaymentNotice] = useState<{
    redirectUrl?: string;
    note?: string;
  } | null>(null);

  const [toast, setToast] = useState<ToastState | null>(null);
  const [toastPaused, setToastPaused] = useState(false);
  const toastTimerRef = useRef<number | null>(null);
  const productsRef = useRef<Product[]>(products);
  productsRef.current = products;

  const showToast = (nextToast: ToastState) => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToastPaused(false);
    setToast(nextToast);
  };

  // Synchronise la couche réseau Firestore avec l'état en ligne / hors ligne et notifie la disponibilité PWA
  useEffect(() => {
    const syncNetworkState = () => {
      const online =
        typeof navigator === 'undefined' ? true : navigator.onLine;
      void marketplaceService.setNetworkEnabled(online);
    };

    const handleOnline = () => {
      void marketplaceService.setNetworkEnabled(true);
      void marketplaceService.initConnection();
      showToast({
        message: 'Connexion rétablie · Synchronisation du catalogue en cours',
      });
    };

    const handleOffline = () => {
      void marketplaceService.setNetworkEnabled(false);
    };

    const handleOfflineReady = () => {
      showToast({
        message: 'Application prête pour l’accès hors connexion',
      });
    };

    syncNetworkState();
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('goma:pwa-offline-ready', handleOfflineReady);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('goma:pwa-offline-ready', handleOfflineReady);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Initialize backend connection + catalog/shops listeners
  useEffect(() => {
    void marketplaceService.initConnection();

    const unsubProducts = marketplaceService.subscribePublishedProducts(
      (nextProducts) => setProducts(nextProducts),
      () => {
        // Keep initial/cached catalog fallback gracefully if network offline
      },
    );

    const unsubShops = marketplaceService.subscribeActiveShops(
      (nextShops) => setShops(nextShops),
      () => {
        // Keep initial/cached shops fallback gracefully
      },
    );

    return () => {
      unsubProducts();
      unsubShops();
    };
  }, []);

  // Subscribe to Auth state & synchronize wishlist / dressing / orders
  useEffect(() => {
    const unsubAuth = marketplaceService.subscribeAuth(
      (nextSession) => {
        setSession(nextSession);
        if (!nextSession) {
          syncedUidRef.current = null;
          setAccountWishlist([]);
          setBuyerOrders([]);
          setSellerOrders([]);
          setPayouts([]);
          return;
        }

        if (syncedUidRef.current !== nextSession.id) {
          syncedUidRef.current = nextSession.id;
          void marketplaceService
            .syncWishlistOnLogin(nextSession.id, guestWishlistRef.current)
            .then(({ accountIds, syncedCount }) => {
              setAccountWishlist(accountIds);
              if (guestWishlistRef.current.length > 0) {
                setGuestWishlist([]);
                marketplaceRepository.clearGuestWishlist();
              }
              if (syncedCount > 0) {
                showToast({
                  message: `${syncedCount} ${
                    syncedCount > 1
                      ? 'favoris locaux synchronisés'
                      : 'favori local synchronisé'
                  } sur votre compte`,
                });
              }
            })
            .catch(() => {});

          void marketplaceService
            .syncDressingOnLogin(nextSession.id, dressingRef.current)
            .then((mergedDressing) => {
              setDressingProfile(mergedDressing);
              marketplaceRepository.saveDressingProfile(mergedDressing);
            })
            .catch(() => {});

          if (
            nextSession.role === 'admin' ||
            nextSession.role === 'super_admin'
          ) {
            void marketplaceService
              .seedInitialCatalogIfEmpty(nextSession.id)
              .catch(() => {});
          }
        }
      },
      () => {
        // Auth listener error handled gracefully
      },
    );

    return () => unsubAuth();
  }, []);

  // Subscribe to buyer / seller orders & payouts strictly when authenticated
  useEffect(() => {
    if (!session) return;

    const unsubs: (() => void)[] = [];
    unsubs.push(
      marketplaceService.subscribeBuyerOrders(session.id, setBuyerOrders),
    );

    if (
      session.role === 'vendor' ||
      session.role === 'admin' ||
      session.role === 'super_admin'
    ) {
      unsubs.push(
        marketplaceService.subscribeSellerOrders(
          session.id,
          setSellerOrders,
        ),
      );
      unsubs.push(
        marketplaceService.subscribeVendorPayouts(
          session.id,
          setPayouts,
        ),
      );
    }

    return () => {
      for (const unsub of unsubs) unsub();
    };
  }, [session]);

  // Verify FedaPay return URL if redirected back from checkout
  useEffect(() => {
    if (!session) return;
    const params = new URLSearchParams(window.location.search);
    const fedapayOrder = params.get('fedapay_order');
    const txId = params.get('id') || params.get('transaction_id');
    if (!fedapayOrder || !txId) return;

    void (async () => {
      try {
        const token = await marketplaceService.getIdToken();
        if (!token) return;
        const res = await fetch(apiClient.buildUrl('/api/orders/verify'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ transactionId: txId }),
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          verified?: boolean;
          transactionId?: string;
        };
        if (data.verified) {
          await marketplaceService.markOrderPaid(
            fedapayOrder,
            data.transactionId || txId,
          );
          showToast({
            message: 'Paiement FedaPay vérifié et confirmé.',
          });
        }
      } catch {
        // Ignore transient verification failure
      }
    })();
  }, [session]);

  useEffect(() => {
    const onPopState = () => {
      const nextRoute = parsePathToRoute(
        window.location.pathname,
        window.location.search,
      );
      const qState = parseUrlSearchState(window.location.search);
      setRoute(nextRoute);
      if (nextRoute.view === 'market-catalogue') {
        setCatalogueConditionFilter(qState.etat ?? 'all');
        setCatalogueFilterMode(qState.filter ?? 'all');
        setSelectedSegment(qState.segment ?? 'Tous');
        setSearchQuery(qState.q ?? '');
        setSortBy(qState.sort ?? 'featured');
        setSelectedSizeFilter(qState.size ?? '');
        setSelectedColorFilter(qState.color ?? 'all');
        setMinPriceFcfa(qState.pmin);
        setMaxPriceFcfa(qState.pmax);
        setInStockOnly(Boolean(qState.stock));
        setNearDistrictId(qState.near ?? '');
        setMaxDistanceKm(qState.dist);
      } else if (nextRoute.view === 'market-home') {
        if (qState.etat === 'neuf' || qState.etat === 'frip') {
          setCondition(qState.etat);
        }
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    marketplaceRepository.saveCart(cart);
  }, [cart]);

  useEffect(() => {
    marketplaceRepository.saveGuestWishlist(guestWishlist);
  }, [guestWishlist]);

  useEffect(() => {
    marketplaceRepository.saveDressingProfile(dressingProfile);
  }, [dressingProfile]);

  // Track recently viewed products in Mon Dressing
  useEffect(() => {
    if (route.view !== 'market-product') return;
    const found = products.find((p) => p.id === route.productId);
    if (!found) return;
    if (dressingRef.current.recentlyViewedIds[0] === found.id) return;

    const nextRecent = [
      found.id,
      ...dressingRef.current.recentlyViewedIds.filter((id) => id !== found.id),
    ].slice(0, 40);
    const nextDressing: DressingProfile = {
      ...dressingRef.current,
      recentlyViewedIds: nextRecent,
      updatedAt: new Date().toISOString(),
    };
    setDressingProfile(nextDressing);
    if (session) {
      void marketplaceService
        .saveDressingProfile(session.id, nextDressing)
        .catch(() => {});
    }
  }, [route, products, session]);

  // Detect restocked watched products
  useEffect(() => {
    const prevOos = new Set(marketplaceRepository.getKnownOutOfStockIds());
    const currentOos = products
      .filter((p) => p.stockCount <= 0)
      .map((p) => p.id);
    marketplaceRepository.saveKnownOutOfStockIds(currentOos);

    const watchedSet = new Set(dressingRef.current.restockAlertProductIds);
    if (watchedSet.size === 0 || prevOos.size === 0) return;

    const backInStock = products.filter(
      (p) => p.stockCount > 0 && prevOos.has(p.id) && watchedSet.has(p.id),
    );
    if (backInStock.length > 0) {
      setRestockedIds((prev) =>
        Array.from(new Set([...prev, ...backInStock.map((p) => p.id)])),
      );
      const first = backInStock[0];
      showToast({
        message: `Réapprovisionnement : « ${first.name} » est de nouveau en stock !`,
        actionLabel: 'Voir l’article',
        onAction: () =>
          navigate({ view: 'market-product', productId: first.id }),
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [products]);

  // Synchronize filter/tab state in URL
  useEffect(() => {
    if (route.view === 'market-catalogue') {
      const basePath = routeToPath(route);
      const nextUrl = buildUrlWithSearchState(basePath, {
        etat: catalogueConditionFilter,
        segment: selectedSegment,
        filter: catalogueFilterMode,
        q: searchQuery,
        sort: sortBy,
        size: selectedSizeFilter || undefined,
        color: selectedColorFilter === 'all' ? undefined : selectedColorFilter,
        pmin: minPriceFcfa,
        pmax: maxPriceFcfa,
        stock: inStockOnly || undefined,
        near: nearDistrictId && nearDistrictId !== 'gps' ? nearDistrictId : undefined,
        dist: maxDistanceKm,
      });
      if (window.location.pathname + window.location.search !== nextUrl) {
        window.history.replaceState(window.history.state, '', nextUrl);
      }
    } else if (route.view === 'market-home') {
      const baseHome = window.location.pathname === '/market' ? '/market' : '/';
      const nextUrl =
        baseHome === '/' && condition === 'frip' && !window.location.search
          ? '/'
          : buildUrlWithSearchState(baseHome, { etat: condition });
      if (window.location.pathname + window.location.search !== nextUrl) {
        window.history.replaceState(window.history.state, '', nextUrl);
      }
    }
  }, [
    route,
    condition,
    catalogueConditionFilter,
    catalogueFilterMode,
    selectedSegment,
    searchQuery,
    sortBy,
    selectedSizeFilter,
    selectedColorFilter,
    minPriceFcfa,
    maxPriceFcfa,
    inStockOnly,
    nearDistrictId,
    maxDistanceKm,
  ]);

  // Dynamic metadata & OpenGraph / Twitter preview tags updater
  useEffect(() => {
    const meta = resolveOgMeta({
      requestPath: window.location.pathname + window.location.search,
      baseUrl: window.location.origin,
      products,
    });

    document.title = meta.title;

    const setMeta = (propertyAttr: string, attrName: string, value: string) => {
      let el = document.querySelector(`meta[${propertyAttr}="${attrName}"]`);
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(propertyAttr, attrName);
        document.head.appendChild(el);
      }
      el.setAttribute('content', value);
    };

    setMeta('property', 'og:type', meta.ogType);
    setMeta('property', 'og:title', meta.title);
    setMeta('property', 'og:description', meta.description);
    setMeta('property', 'og:image', meta.imageUrl);
    setMeta('property', 'og:image:secure_url', meta.imageUrl);
    setMeta('property', 'og:image:type', meta.imageType);
    setMeta('property', 'og:image:width', meta.imageWidth);
    setMeta('property', 'og:image:height', meta.imageHeight);
    setMeta('property', 'og:image:alt', meta.imageAlt);
    setMeta('property', 'og:url', window.location.href);

    setMeta('name', 'twitter:title', meta.title);
    setMeta('name', 'twitter:description', meta.description);
    setMeta('name', 'twitter:image', meta.imageUrl);
    setMeta('name', 'description', meta.description);

    let canon = document.querySelector('link[rel="canonical"]');
    if (!canon) {
      canon = document.createElement('link');
      canon.setAttribute('rel', 'canonical');
      document.head.appendChild(canon);
    }
    canon.setAttribute('href', window.location.href);

    let jsonLdScript = document.getElementById('goma-dynamic-jsonld');
    if (!jsonLdScript) {
      jsonLdScript = document.createElement('script');
      jsonLdScript.id = 'goma-dynamic-jsonld';
      jsonLdScript.setAttribute('type', 'application/ld+json');
      document.head.appendChild(jsonLdScript);
    }
    jsonLdScript.textContent = JSON.stringify(
      buildRouteJsonLd({
        requestPath: window.location.pathname + window.location.search,
        baseUrl: window.location.origin,
        products,
        shops,
      }),
    );
  }, [route, condition, selectedSegment, catalogueFilterMode, products, shops]);

  // Register WebMCP agentic tools if navigator.modelContext is supported
  useEffect(() => {
    return registerGomaWebMcpTools({
      getProducts: () => productsRef.current,
      onNavigateCatalogue: ({
        query,
        segment,
        condition: cond,
        size,
        color,
        maxPriceFcfa: pmax,
        inStockOnly: stock,
      }) => {
        setSearchQuery(query);
        setSelectedSegment(segment);
        setCatalogueConditionFilter(cond);
        setCatalogueFilterMode('all');
        setSelectedSizeFilter(size ?? '');
        setUseMySizes(false);
        setSelectedColorFilter(color ?? 'all');
        setMaxPriceFcfa(pmax);
        setInStockOnly(Boolean(stock));
        navigate({ view: 'market-catalogue', segment, filter: 'all' });
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load Firestore reviews when viewing a product
  useEffect(() => {
    if (route.view !== 'market-product') {
      setProductReviews([]);
      return;
    }
    const found = products.find((p) => p.id === route.productId);
    if (!found) {
      setProductReviews([]);
      return;
    }
    let cancelled = false;
    void marketplaceService
      .fetchProductReviews(found.id)
      .then((revs) => {
        if (!cancelled) setProductReviews(revs);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [route, products]);

  // Toast auto-dismiss (court et réactif façon app native)
  useEffect(() => {
    if (!toast || toastPaused) return;
    const duration = toast.actionLabel ? 2100 : 1700;
    toastTimerRef.current = window.setTimeout(() => setToast(null), duration);
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, [toast, toastPaused]);

  const navigate = (nextRoute: AppRoute) => {
    soundFx.playClick();
    const basePath = routeToPath(nextRoute);
    let targetUrl = basePath;
    if (nextRoute.view === 'market-catalogue') {
      targetUrl = buildUrlWithSearchState(basePath, {
        etat: catalogueConditionFilter,
        segment: nextRoute.segment ?? selectedSegment,
        filter: nextRoute.filter ?? catalogueFilterMode,
        q: searchQuery,
        sort: sortBy,
        size: selectedSizeFilter || undefined,
        color: selectedColorFilter === 'all' ? undefined : selectedColorFilter,
        pmin: minPriceFcfa,
        pmax: maxPriceFcfa,
        stock: inStockOnly || undefined,
        near: nearDistrictId && nearDistrictId !== 'gps' ? nearDistrictId : undefined,
        dist: maxDistanceKm,
      });
    } else if (nextRoute.view === 'market-home') {
      targetUrl =
        condition === 'frip'
          ? '/'
          : buildUrlWithSearchState('/', { etat: condition });
    }

    if (window.location.pathname + window.location.search !== targetUrl) {
      window.history.pushState({}, '', targetUrl);
    }
    if (nextRoute.view === 'market-cart' || nextRoute.view === 'market-login') {
      setToast(null);
    }
    setRoute(nextRoute);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const cartTotals = useMemo(
    () => calculateCartTotals(cart, 'Cotonou', 'delivery', shops),
    [cart, shops],
  );

  const activeUserCoords = useMemo<GeoCoordinates | null>(() => {
    if (nearDistrictId === 'gps' && gpsCoords) {
      return gpsCoords;
    }
    if (nearDistrictId) {
      const d = BENIN_DISTRICTS.find((item) => item.id === nearDistrictId);
      if (d) return { lat: d.lat, lng: d.lng };
    }
    return null;
  }, [nearDistrictId, gpsCoords]);

  const activeShopId =
    route.view === 'market-catalogue' ? route.shopId : undefined;
  const activeShop = useMemo(
    () =>
      activeShopId
        ? shops.find((s) => s.id === activeShopId) ?? null
        : null,
    [activeShopId, shops],
  );

  const catalogueProducts = useMemo(
    () =>
      filterAndSortProducts(products, {
        condition: activeShop ? 'all' : catalogueConditionFilter,
        segment: selectedSegment,
        filter: catalogueFilterMode,
        query: searchQuery,
        shopId: activeShopId,
        sizes: useMySizes
          ? dressingProfile.preferredSizes
          : selectedSizeFilter
            ? [selectedSizeFilter]
            : undefined,
        color: selectedColorFilter,
        minPriceFcfa,
        maxPriceFcfa,
        inStockOnly,
        maxDistanceKm,
        userCoords: activeUserCoords,
        shops,
        sortBy,
      }),
    [
      products,
      activeShop,
      catalogueConditionFilter,
      catalogueFilterMode,
      selectedSegment,
      searchQuery,
      activeShopId,
      useMySizes,
      dressingProfile.preferredSizes,
      selectedSizeFilter,
      selectedColorFilter,
      minPriceFcfa,
      maxPriceFcfa,
      inStockOnly,
      maxDistanceKm,
      activeUserCoords,
      shops,
      sortBy,
    ],
  );

  // Deduplicated order list visible to the current signed-in user for Best Sellers
  const combinedUserOrders = useMemo(() => {
    const map = new Map<string, OrderConfirmation>();
    for (const o of [...sellerOrders, ...buyerOrders]) {
      const key = o.id || o.orderNumber;
      if (!map.has(key)) map.set(key, o);
    }
    return Array.from(map.values());
  }, [buyerOrders, sellerOrders]);

  const handleAddToCart = (product: Product, size: string) => {
    if (product.stockCount <= 0) {
      showToast({ message: 'Cette pièce est en rupture de stock.' });
      return;
    }
    soundFx.playSuccess();
    setLastOrder(null);
    setLastPaymentNotice(null);
    setCart((prev) => addToCart(prev, product, size));
    showToast({
      message: `${product.name} ajouté au panier`,
      actionLabel: 'Voir panier',
      onAction: () => navigate({ view: 'market-cart' }),
    });
  };

  const handleBuyNow = (product: Product, size: string) => {
    if (product.stockCount <= 0) {
      showToast({ message: 'Cette pièce est en rupture de stock.' });
      return;
    }
    soundFx.playSuccess();
    setLastOrder(null);
    setLastPaymentNotice(null);
    setCart((prev) => addToCart(prev, product, size));
    navigate({ view: 'market-cart' });
  };

  const handleToggleWishlist = (productId: string) => {
    soundFx.playSuccess();
    if (session) {
      const { nextList, added } = toggleWishlistItem(accountWishlist, productId);
      setAccountWishlist(nextList);
      void marketplaceService
        .saveWishlist(session.id, nextList)
        .catch(() => {});
      showToast({
        message: added
          ? 'Ajouté aux favoris de votre compte'
          : 'Retiré de vos favoris',
      });
      return;
    }

    const { nextList, added } = toggleWishlistItem(guestWishlist, productId);
    setGuestWishlist(nextList);
    if (added) {
      showToast({
        message: 'Sauvegardé localement · Connectez-vous pour synchroniser',
        actionLabel: 'Voir mes favoris',
        onAction: () => navigate({ view: 'market-account' }),
      });
    } else {
      showToast({ message: 'Retiré des favoris locaux' });
    }
  };

  const handleUpdateDressingProfile = (patch: Partial<DressingProfile>) => {
    const next: DressingProfile = {
      ...dressingRef.current,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    setDressingProfile(next);
    if (session) {
      void marketplaceService
        .saveDressingProfile(session.id, next)
        .catch(() => {});
    }
  };

  const handleToggleRestockAlert = (productId: string) => {
    if (!session) {
      showToast({
        message: 'Connectez-vous pour activer le suivi de disponibilité.',
        actionLabel: 'Connexion',
        onAction: () => setRoute({ view: 'market-login' }),
      });
      return;
    }
    soundFx.playClick();
    const current = dressingRef.current.restockAlertProductIds;
    const exists = current.includes(productId);
    const nextIds = exists
      ? current.filter((id) => id !== productId)
      : [productId, ...current].slice(0, 100);
    handleUpdateDressingProfile({ restockAlertProductIds: nextIds });
    showToast({
      message: exists
        ? 'Alerte de réapprovisionnement désactivée.'
        : 'Alerte activée · Vous serez prévenu dès le retour en stock.',
    });
  };

  const handleUseGeolocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      showToast({
        message:
          'Géolocalisation non prise en charge par ce navigateur. Choisissez votre quartier.',
      });
      return;
    }
    setGeoPending(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords: GeoCoordinates = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        setGpsCoords(coords);
        setNearDistrictId('gps');
        setGeoPending(false);
        showToast({
          message: 'Position GPS détectée · Distances calculées en temps réel.',
        });
      },
      () => {
        setGeoPending(false);
        showToast({
          message:
            'Accès GPS refusé ou indisponible. Sélectionnez votre quartier (Haie Vive, Akpakpa, Calavi…).',
        });
      },
      { enableHighAccuracy: false, timeout: 7000, maximumAge: 180000 },
    );
  };

  const finalizeAuthenticatedLogin = async (user: UserSession) => {
    soundFx.playSuccess();
    const { accountIds, syncedCount } =
      await marketplaceService.syncWishlistOnLogin(
        user.id,
        guestWishlistRef.current,
      );
    const syncedDressing =
      await marketplaceService.syncDressingOnLogin(
        user.id,
        dressingRef.current,
      );
    syncedUidRef.current = user.id;
    setSession(user);
    setAccountWishlist(accountIds);
    setGuestWishlist([]);
    marketplaceRepository.clearGuestWishlist();
    setDressingProfile(syncedDressing);
    marketplaceRepository.saveDressingProfile(syncedDressing);

    if (syncedCount > 0) {
      showToast({
        message: `${syncedCount} ${
          syncedCount > 1
            ? 'favoris locaux synchronisés'
            : 'favori local synchronisé'
        } sur votre compte`,
      });
    }

    const redirect = route.view === 'market-login' ? route.redirectTo : undefined;
    if (redirect === 'cart') {
      navigate({ view: 'market-cart' });
    } else if (redirect === 'become-seller') {
      navigate({ view: 'market-become-seller' });
    } else if (redirect === 'vendor') {
      navigate({ view: 'market-vendor' });
    } else if (redirect === 'admin') {
      navigate({ view: 'admin' });
    } else {
      navigate({ view: 'market-account' });
    }
  };

  const handleLoginGoogle = async (rememberMe: boolean) => {
    const user = await marketplaceService.signInWithGoogle(rememberMe);
    await finalizeAuthenticatedLogin(user);
  };

  const handleLoginEmailPassword = async (params: {
    email: string;
    password: string;
    rememberMe: boolean;
  }) => {
    const user = await marketplaceService.signInWithEmailPassword(params);
    await finalizeAuthenticatedLogin(user);
  };

  const handleRegisterEmailPassword = async (params: {
    email: string;
    password: string;
    fullName: string;
    city: string;
    rememberMe: boolean;
  }) => {
    const user = await marketplaceService.registerWithEmailPassword(params);
    await finalizeAuthenticatedLogin(user);
  };

  const handleDevTestLogin = async (accountId: string) => {
    const user = await marketplaceService.signInWithDevTestAccount(accountId);
    soundFx.playSuccess();
    syncedUidRef.current = user.id;
    setSession(user);
    const merged = Array.from(
      new Set([
        ...marketplaceRepository.getAccountWishlist(user.id),
        ...guestWishlistRef.current,
      ]),
    );
    setAccountWishlist(merged);
    marketplaceRepository.saveAccountWishlist(user.id, merged);
    marketplaceRepository.clearGuestWishlist();
    setGuestWishlist([]);

    const redirect = route.view === 'market-login' ? route.redirectTo : undefined;
    if (redirect === 'cart') {
      navigate({ view: 'market-cart' });
    } else if (redirect === 'become-seller') {
      navigate({ view: 'market-become-seller' });
    } else if (redirect === 'vendor' || (!redirect && user.role === 'vendor')) {
      navigate({ view: 'market-vendor' });
    } else if (
      redirect === 'admin' ||
      (!redirect && (user.role === 'admin' || user.role === 'super_admin'))
    ) {
      navigate({ view: 'admin' });
    } else {
      navigate({ view: 'market-account' });
    }
    showToast({
      message: `Session aperçu activée : ${user.fullName} (${user.role})`,
    });
  };

  const handleCompleteOrder = async (
    values: CheckoutFormValues,
  ): Promise<CompleteOrderResult> => {
    if (!session) {
      throw new Error('Connexion requise pour finaliser votre commande.');
    }
    const orderNumber = `#DLN-${String(Date.now()).slice(-6)}`;
    const confirmedOrder = await marketplaceService.placeAtomicOrder({
      session,
      cart,
      values,
      orderNumber,
    });

    let paymentRedirectUrl: string | undefined;
    let paymentNote: string | undefined;
    const token = await marketplaceService.getIdToken();

    if (values.paymentMethod !== 'cod' && token) {
      try {
        const res = await fetch(apiClient.buildUrl('/api/fedapay/checkout'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            orderId: confirmedOrder.id,
            orderNumber: confirmedOrder.orderNumber,
            amountFcfa: confirmedOrder.totalFcfa,
            customerName: confirmedOrder.customerName,
            customerEmail: session.email,
            customerPhone: confirmedOrder.phone,
            paymentMethod: confirmedOrder.paymentMethod,
          }),
        });
        if (res.ok) {
          const fpData = (await res.json()) as {
            checkoutUrl?: string;
            note?: string;
          };
          paymentRedirectUrl = fpData.checkoutUrl;
          paymentNote = fpData.note;
        }
      } catch {
        // Payment link creation non-blocking once order atomically saved
      }
    }

    // Non-blocking order confirmation email notification
    if (session.email && token) {
      void fetch(apiClient.buildUrl('/api/notifications/order-confirmation'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          orderNumber: confirmedOrder.orderNumber,
          customerName: confirmedOrder.customerName,
          customerEmail: session.email,
          totalFcfa: confirmedOrder.totalFcfa,
          city: confirmedOrder.city,
          deliveryMode: confirmedOrder.deliveryMode,
          itemCount: confirmedOrder.itemCount,
        }),
      }).catch(() => {});
    }

    // Confirmation SMS + QR code token
    let smsPreview = `Goma Bénin : Commande ${confirmedOrder.orderNumber} confirmée (${confirmedOrder.totalFcfa} F). Code retrait : ${confirmedOrder.qrToken || `GOMA-QR-${confirmedOrder.orderNumber}`}.`;
    let smsSent = false;
    if (token) {
      try {
        const smsRes = await fetch(apiClient.buildUrl('/api/notifications/order-sms'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            orderNumber: confirmedOrder.orderNumber,
            customerName: confirmedOrder.customerName,
            phone: confirmedOrder.phone,
            totalFcfa: confirmedOrder.totalFcfa,
            deliveryMode: confirmedOrder.deliveryMode,
            address: confirmedOrder.address,
            qrToken:
              confirmedOrder.qrToken || `GOMA-QR-${confirmedOrder.orderNumber}`,
          }),
        });
        if (smsRes.ok) {
          const smsData = (await smsRes.json()) as {
            sent?: boolean;
            smsPreview?: string;
          };
          if (smsData.smsPreview) smsPreview = smsData.smsPreview;
          smsSent = Boolean(smsData.sent);
        }
      } catch {
        // Fallback local SMS preview
      }
    }

    const enrichedOrder: OrderConfirmation = {
      ...confirmedOrder,
      smsPreview,
      smsSent,
    };

    setLastOrder(enrichedOrder);
    setLastPaymentNotice(
      paymentRedirectUrl || paymentNote
        ? { redirectUrl: paymentRedirectUrl, note: paymentNote }
        : null,
    );
    setCart([]);

    return {
      order: enrichedOrder,
      paymentRedirectUrl,
      paymentNote,
    };
  };

  const handleHeaderSearchClick = () => {
    setCatalogueConditionFilter('all');
    setCatalogueFilterMode('all');
    setSelectedSegment('Tous');
    navigate({ view: 'market-catalogue', filter: 'all', segment: 'Tous' });
    setAutoFocusSearchTick((t) => t + 1);
  };

  const handleHeaderWishlistClick = () => {
    setAccountInitialTab('favorites');
    navigate({ view: 'market-account' });
    window.requestAnimationFrame(() => {
      document
        .getElementById('account-wishlist-heading')
        ?.scrollIntoView({ behavior: 'smooth' });
    });
  };

  const renderToast = (position: 'top-mobile' | 'bottom-offset' | 'bottom') =>
    toast ? (
      <div
        role="status"
        aria-live="polite"
        data-testid="market-toast"
        onMouseEnter={() => setToastPaused(true)}
        onMouseLeave={() => setToastPaused(false)}
        onFocus={() => setToastPaused(true)}
        onBlur={() => setToastPaused(false)}
        className={`fixed ${
          position === 'top-mobile'
            ? 'top-[calc(4.75rem+env(safe-area-inset-top))] md:top-auto md:bottom-6'
            : position === 'bottom-offset'
              ? 'bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-6'
              : 'bottom-[calc(1rem+env(safe-area-inset-bottom))] md:bottom-6'
        } right-4 left-4 sm:left-auto z-[400] max-w-sm rounded-[var(--radius-button)] glass-surface-toast text-[#FBF7EF] px-4 py-2.5 text-xs sm:text-sm font-display font-semibold shadow-layer-lg flex items-center justify-between sm:justify-start gap-3 border border-[#F2E9DA]/15`}
      >
        <span>{toast.message}</span>
        {toast.actionLabel && toast.onAction && (
          <button
            type="button"
            onClick={toast.onAction}
            className="text-[#D4A574] underline underline-offset-2 shrink-0 cursor-pointer active:scale-[0.97] transition-transform"
          >
            {toast.actionLabel}
          </button>
        )}
        <button
          type="button"
          onClick={() => setToast(null)}
          aria-label="Fermer la notification"
          className="ml-1 -mr-1 w-6 h-6 rounded-md inline-flex items-center justify-center text-[#F2E9DA]/75 hover:text-[#FBF7EF] hover:bg-[#FBF7EF]/10 shrink-0 cursor-pointer transition-colors"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    ) : null;

  // --- MARKETPLACE ---
  // Exact match lookup: NEVER fallback to products[0] on unknown ID (triggers 404 screen)
  const currentProduct =
    route.view === 'market-product'
      ? products.find((p) => p.id === route.productId) ?? null
      : null;

  const currentProductIndex = currentProduct
    ? products.findIndex((p) => p.id === currentProduct.id)
    : -1;
  const prevProduct =
    currentProductIndex > 0 ? products[currentProductIndex - 1] : null;
  const nextProduct =
    currentProductIndex >= 0 && currentProductIndex < products.length - 1
      ? products[currentProductIndex + 1]
      : null;

  const currentProductShop = currentProduct
    ? shops.find((s) => s.id === currentProduct.shopId) ?? null
    : null;

  const similarProducts = currentProduct
    ? products
        .filter(
          (p) =>
            p.id !== currentProduct.id &&
            p.status !== 'archived' &&
            (p.segment === currentProduct.segment ||
              p.condition === currentProduct.condition),
        )
        .slice(0, 4)
    : [];

  const wishlistedProducts = products.filter((p) =>
    activeWishlist.includes(p.id),
  );
  const recentlyViewedProducts = dressingProfile.recentlyViewedIds
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is Product => Boolean(p));
  const watchedRestockProducts = dressingProfile.restockAlertProductIds
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is Product => Boolean(p));

  const showMarketFooter =
    route.view === 'market-home' ||
    route.view === 'market-catalogue' ||
    route.view === 'market-bestsellers';

  return (
    <div className="min-h-[100dvh] bg-bg-canvas text-text-high relative">
      <div id="app-shell">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[400] focus:rounded-[var(--radius-button)] focus:bg-text-high focus:px-4 focus:py-2.5 focus:text-xs focus:font-display focus:font-semibold focus:text-bg-surface-1 focus:shadow-layer-md"
        >
          Aller au contenu principal
        </a>

        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[1] grain-overlay"
        />

        {route.view !== 'admin' &&
          route.view !== 'market-vendor' &&
          route.view !== 'market-become-seller' &&
          route.view !== 'market-login' && (
            <MarketHeader
              condition={condition}
              cartItemCount={cartTotals.itemCount}
              wishlistCount={activeWishlist.length}
              session={session}
              activeView={route.view}
              onChangeCondition={(next) => {
                setCondition(next);
                if (route.view === 'market-catalogue') {
                  setCatalogueConditionFilter(next);
                } else if (route.view !== 'market-home') {
                  navigate({ view: 'market-home' });
                }
              }}
              onGoMarketHome={() => navigate({ view: 'market-home' })}
              onGoCatalogue={() => {
                setCatalogueConditionFilter('all');
                setCatalogueFilterMode('all');
                setSelectedSegment('Tous');
                navigate({ view: 'market-catalogue', filter: 'all', segment: 'Tous' });
              }}
              onGoBestSellers={() => navigate({ view: 'market-bestsellers' })}
              onSearchClick={handleHeaderSearchClick}
              onWishlistClick={handleHeaderWishlistClick}
              onGoCart={() => navigate({ view: 'market-cart' })}
              onGoAccount={() => {
                setAccountInitialTab('favorites');
                navigate({ view: 'market-account' });
              }}
              onGoVendor={() => navigate({ view: 'market-vendor' })}
              onGoAdmin={() => navigate({ view: 'admin' })}
            />
          )}

        <main id="main-content" tabIndex={-1} className="outline-none">
          {route.view === 'market-home' && (
            <MarketHomeView
              products={products}
              shops={shops}
              orders={combinedUserOrders}
              condition={condition}
              wishlistIds={activeWishlist}
              onToggleWishlist={handleToggleWishlist}
              onChangeCondition={setCondition}
              onHeroSearch={(query) => {
                setSearchQuery(query);
                setCatalogueConditionFilter('all');
                setCatalogueFilterMode('all');
                setSelectedSegment('Tous');
                navigate({
                  view: 'market-catalogue',
                  segment: 'Tous',
                  filter: 'all',
                });
              }}
              onSelectSegment={(segment) => {
                setSelectedSegment(segment);
                setCatalogueConditionFilter('all');
                setCatalogueFilterMode('all');
                navigate({ view: 'market-catalogue', segment, filter: 'all' });
              }}
              onSelectShop={(shopId) => {
                navigate({ view: 'market-shop', shopId });
              }}
              onSelectProduct={(product) =>
                navigate({ view: 'market-product', productId: product.id })
              }
              onGoCatalogueAll={() => {
                setCatalogueConditionFilter('all');
                setCatalogueFilterMode('all');
                setSelectedSegment('Tous');
                setMaxPriceFcfa(undefined);
                setMinPriceFcfa(undefined);
                navigate({
                  view: 'market-catalogue',
                  segment: 'Tous',
                  filter: 'all',
                });
              }}
              onGoCatalogueByCondition={() => {
                setCatalogueConditionFilter(condition);
                setCatalogueFilterMode('all');
                setSelectedSegment('Tous');
                navigate({
                  view: 'market-catalogue',
                  segment: 'Tous',
                  filter: 'all',
                });
              }}
              onGoCatalogueBudget={(maxFcfa) => {
                setCatalogueConditionFilter('all');
                setCatalogueFilterMode('all');
                setSelectedSegment('Tous');
                setMinPriceFcfa(undefined);
                setMaxPriceFcfa(maxFcfa);
                navigate({
                  view: 'market-catalogue',
                  segment: 'Tous',
                  filter: 'all',
                });
              }}
              onGoNewArrivals={() => {
                setCatalogueConditionFilter(condition);
                setCatalogueFilterMode('nouveautes');
                setSelectedSegment('Tous');
                setSortBy('recent');
                navigate({
                  view: 'market-catalogue',
                  segment: 'Tous',
                  filter: 'nouveautes',
                });
              }}
              onGoBestSellers={() => navigate({ view: 'market-bestsellers' })}
              onGoAccount={() => {
                setAccountInitialTab('favorites');
                navigate({ view: 'market-account' });
              }}
            />
          )}

          {route.view === 'market-catalogue' && (
            <MarketCatalogueView
              products={catalogueProducts}
              shops={shops}
              conditionFilter={catalogueConditionFilter}
              filterMode={catalogueFilterMode}
              selectedSegment={selectedSegment}
              searchQuery={searchQuery}
              selectedSizeFilter={selectedSizeFilter}
              useMySizes={useMySizes}
              preferredSizes={dressingProfile.preferredSizes}
              selectedColorFilter={selectedColorFilter}
              minPriceFcfa={minPriceFcfa}
              maxPriceFcfa={maxPriceFcfa}
              inStockOnly={inStockOnly}
              nearDistrictId={nearDistrictId}
              maxDistanceKm={maxDistanceKm}
              userCoords={activeUserCoords}
              geoPending={geoPending}
              sortBy={sortBy}
              activeShop={activeShop}
              wishlistIds={activeWishlist}
              autoFocusSearchTick={autoFocusSearchTick}
              onToggleWishlist={handleToggleWishlist}
              onChangeConditionFilter={setCatalogueConditionFilter}
              onChangeFilterMode={setCatalogueFilterMode}
              onSelectSegment={setSelectedSegment}
              onSearchChange={setSearchQuery}
              onSelectSizeFilter={(size) => {
                setUseMySizes(false);
                setSelectedSizeFilter(size);
              }}
              onToggleUseMySizes={() => {
                setUseMySizes((prev) => !prev);
                setSelectedSizeFilter('');
              }}
              onGoDressingSizes={() => {
                setAccountInitialTab('sizes');
                navigate({ view: 'market-account' });
              }}
              onSelectColorFilter={setSelectedColorFilter}
              onChangePriceRange={(min, max) => {
                setMinPriceFcfa(min);
                setMaxPriceFcfa(max);
              }}
              onToggleInStockOnly={() => setInStockOnly((prev) => !prev)}
              onSelectNearDistrict={(districtId) => {
                setNearDistrictId(districtId);
                if (!districtId && sortBy === 'distance') {
                  setSortBy('featured');
                }
              }}
              onChangeMaxDistanceKm={setMaxDistanceKm}
              onUseGeolocation={handleUseGeolocation}
              onSortChange={setSortBy}
              onClearShop={() => navigate({ view: 'market-catalogue' })}
              onResetFilters={() => {
                setCatalogueConditionFilter('all');
                setCatalogueFilterMode('all');
                setSelectedSegment('Tous');
                setSearchQuery('');
                setSelectedSizeFilter('');
                setUseMySizes(false);
                setSelectedColorFilter('all');
                setMinPriceFcfa(undefined);
                setMaxPriceFcfa(undefined);
                setInStockOnly(false);
                setNearDistrictId('');
                setMaxDistanceKm(undefined);
                setSortBy('featured');
                if (activeShopId) {
                  navigate({ view: 'market-catalogue' });
                }
              }}
              onSelectProduct={(product) =>
                navigate({ view: 'market-product', productId: product.id })
              }
            />
          )}

          {route.view === 'market-shop' && (
            <MarketShopProfileView
              shop={shops.find((s) => s.id === route.shopId) ?? null}
              shopId={route.shopId}
              products={products}
              wishlistIds={activeWishlist}
              onBack={() => {
                if (window.history.length > 1) {
                  window.history.back();
                } else {
                  navigate({ view: 'market-home' });
                }
              }}
              onGoCatalogue={() => {
                setCatalogueConditionFilter('all');
                setCatalogueFilterMode('all');
                setSelectedSegment('Tous');
                navigate({ view: 'market-catalogue', filter: 'all' });
              }}
              onSelectProduct={(product) =>
                navigate({ view: 'market-product', productId: product.id })
              }
              onToggleWishlist={handleToggleWishlist}
            />
          )}

          {route.view === 'market-bestsellers' && (
            <MarketBestSellersView
              products={products}
              orders={combinedUserOrders}
              onSelectProduct={(product) =>
                navigate({ view: 'market-product', productId: product.id })
              }
              onGoCatalogue={() => {
                setCatalogueConditionFilter('all');
                setCatalogueFilterMode('all');
                navigate({ view: 'market-catalogue', filter: 'all' });
              }}
            />
          )}

          {route.view === 'market-product' && currentProduct && (
            <ProductDetailView
              product={currentProduct}
              shop={currentProductShop}
              shops={shops}
              session={session}
              similarProducts={similarProducts}
              prevProduct={prevProduct}
              nextProduct={nextProduct}
              isWishlisted={activeWishlist.includes(currentProduct.id)}
              hasRestockAlert={dressingProfile.restockAlertProductIds.includes(
                currentProduct.id,
              )}
              wishlistIds={activeWishlist}
              liveReviews={productReviews}
              onBack={() => {
                if (window.history.length > 1) {
                  window.history.back();
                } else {
                  navigate({ view: 'market-home' });
                }
              }}
              onSelectProduct={(product) =>
                navigate({ view: 'market-product', productId: product.id })
              }
              onToggleWishlist={handleToggleWishlist}
              onToggleRestockAlert={handleToggleRestockAlert}
              onViewShop={(shopId) => {
                navigate({ view: 'market-shop', shopId });
              }}
              onAddToCart={handleAddToCart}
              onBuyNow={handleBuyNow}
              onToast={(msg) => showToast({ message: msg })}
              onSubmitReview={async ({ productId, rating, comment }) => {
                if (!session) throw new Error('Connexion requise.');
                return marketplaceService.submitProductReview({
                  productId,
                  session,
                  rating,
                  comment,
                });
              }}
              onRequireLogin={() => navigate({ view: 'market-login' })}
            />
          )}

          {route.view === 'market-product' && !currentProduct && (
            <div
              data-testid="product-not-found-404"
              className="mx-auto max-w-[720px] px-4 sm:px-6 py-16 text-center space-y-5"
            >
              <div className="w-14 h-14 rounded-[var(--radius-card)] bg-bg-surface-1 border border-border flex items-center justify-center mx-auto text-secondary">
                <PackageX className="w-7 h-7" aria-hidden="true" />
              </div>
              <div className="space-y-2">
                <p className="font-mono-tabular text-xs font-semibold uppercase tracking-wide text-secondary">
                  Erreur 404 · Référence inconnue
                </p>
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-text-high">
                  Article introuvable
                </h1>
                <p className="font-body text-sm text-text-medium max-w-md mx-auto">
                  Cette pièce (« {route.productId} ») n’existe plus ou a été retirée du catalogue Marketplace Goma.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setCatalogueConditionFilter('all');
                    setCatalogueFilterMode('all');
                    navigate({ view: 'market-catalogue' });
                  }}
                  className="rounded-[var(--radius-button)] bg-primary px-5 py-3 text-sm font-display font-bold text-[#2B211B] hover:bg-accent cursor-pointer"
                >
                  Parcourir le catalogue
                </button>
                <button
                  type="button"
                  onClick={() => navigate({ view: 'market-home' })}
                  className="rounded-[var(--radius-button)] border border-border bg-bg-surface-1 px-5 py-3 text-sm font-display font-semibold text-text-high hover:border-primary cursor-pointer"
                >
                  Retour à l’accueil
                </button>
              </div>
            </div>
          )}

          {route.view === 'market-cart' && (
            <MarketCartView
              cart={cart}
              shops={shops}
              session={session}
              lastOrder={lastOrder}
              lastPaymentNotice={lastPaymentNotice}
              onUpdateQuantity={(productId, size, delta) =>
                setCart((prev) => updateCartQuantity(prev, productId, size, delta))
              }
              onRemoveItem={(productId, size) => {
                const removed = cart.find(
                  (c) => c.productId === productId && c.selectedSize === size,
                );
                setCart((prev) => removeFromCart(prev, productId, size));
                if (removed) {
                  showToast({
                    message: `${removed.name} retiré du panier`,
                    actionLabel: 'Annuler',
                    onAction: () => {
                      setCart((prev) => {
                        const exists = prev.some(
                          (c) =>
                            c.productId === removed.productId &&
                            c.selectedSize === removed.selectedSize,
                        );
                        return exists ? prev : [...prev, removed];
                      });
                      setToast(null);
                    },
                  });
                }
              }}
              onGoCatalogue={() => {
                setCatalogueConditionFilter('all');
                setCatalogueFilterMode('all');
                navigate({ view: 'market-catalogue' });
              }}
              onGoOrders={() => navigate({ view: 'market-account' })}
              onRequireAuth={() =>
                navigate({ view: 'market-login', redirectTo: 'cart' })
              }
              onCompleteOrder={handleCompleteOrder}
              onClearReceipt={() => {
                setLastOrder(null);
                setLastPaymentNotice(null);
              }}
            />
          )}

          {route.view === 'market-login' && (
            <MarketLoginView
              pendingGuestFavoritesCount={guestWishlist.length}
              hasGoogleOAuth={marketplaceService.hasSupabaseOAuth()}
              onLoginGoogle={handleLoginGoogle}
              onLoginEmailPassword={handleLoginEmailPassword}
              onRegisterEmailPassword={handleRegisterEmailPassword}
              onDevTestLogin={handleDevTestLogin}
              onContinueWithoutAccount={() => navigate({ view: 'market-home' })}
            />
          )}

          {route.view === 'market-account' && (
            <MarketAccountView
              session={session}
              orders={buyerOrders}
              shops={shops}
              wishlistedProducts={wishlistedProducts}
              recentlyViewedProducts={recentlyViewedProducts}
              watchedRestockProducts={watchedRestockProducts}
              restockedProductIds={restockedIds}
              wishlistIds={activeWishlist}
              cartProductIds={cart.map((c) => c.productId)}
              dressingProfile={dressingProfile}
              initialTab={accountInitialTab}
              onToggleWishlist={handleToggleWishlist}
              onToggleRestockAlert={handleToggleRestockAlert}
              onAddToCart={handleAddToCart}
              onGoCart={() => navigate({ view: 'market-cart' })}
              onUpdateDressingProfile={handleUpdateDressingProfile}
              onGoLogin={() => navigate({ view: 'market-login', redirectTo: 'account' })}
              onSignOut={async () => {
                await marketplaceService.signOut();
                setSession(null);
                setAccountWishlist([]);
              }}
              onSelectProduct={(product) =>
                navigate({ view: 'market-product', productId: product.id })
              }
              onGoCatalogue={() => {
                setCatalogueConditionFilter('all');
                setCatalogueFilterMode('all');
                navigate({ view: 'market-catalogue', filter: 'all' });
              }}
              onGoVendor={() => navigate({ view: 'market-vendor' })}
              onGoBecomeSeller={() => navigate({ view: 'market-become-seller' })}
              onGoAdmin={() => navigate({ view: 'admin' })}
              onUpdateProfile={async (profile) => {
                if (!session) return;
                await marketplaceService.updateUserProfile(
                  session.id,
                  profile,
                );
                setSession((prev) =>
                  prev
                    ? {
                        ...prev,
                        fullName: profile.fullName,
                        phone: profile.phone,
                        city: profile.city,
                        address: profile.address,
                      }
                    : null,
                );
              }}
              onBuyerOrderAction={async (orderId, nextStatus: FulfillmentStatus) => {
                if (!session) return;
                await marketplaceService.updateOrderFulfillment(
                  orderId,
                  nextStatus,
                  session.role,
                );
              }}
              onApplyVendor={async (params) => {
                if (!session) throw new Error('Connexion requise.');
                return marketplaceService.applyForVendorShop({
                  session,
                  ...params,
                });
              }}
              onReplayIntro={() => setIntroOpen(true)}
              onDevTestLogin={handleDevTestLogin}
            />
          )}

          {route.view === 'market-become-seller' && (
            <MarketBecomeSellerView
              session={session}
              shops={shops}
              onBack={() => navigate({ view: 'market-account' })}
              onGoLogin={() =>
                navigate({ view: 'market-login', redirectTo: 'become-seller' })
              }
              onGoVendor={() => navigate({ view: 'market-vendor' })}
              onApplyVendor={async (params) => {
                if (!session) throw new Error('Connexion requise.');
                return marketplaceService.applyForVendorShop({
                  session,
                  ...params,
                });
              }}
            />
          )}

          {route.view === 'market-vendor' && (
            <MarketVendorView
              session={session}
              products={products}
              shops={shops}
              sellerOrders={sellerOrders}
              payouts={payouts}
              onGoLogin={() =>
                navigate({ view: 'market-login', redirectTo: 'vendor' })
              }
              onGoAccount={() => navigate({ view: 'market-account' })}
              onGoHome={() => navigate({ view: 'market-home' })}
              onSaveProduct={async (product, isUpdate) => {
                await marketplaceService.saveVendorProduct(
                  product,
                  isUpdate,
                );
              }}
              onArchiveProduct={async (productId) => {
                await marketplaceService.archiveProduct(productId);
              }}
              onUpdateOrderFulfillment={async (orderId, nextStatus) => {
                if (!session) return;
                await marketplaceService.updateOrderFulfillment(
                  orderId,
                  nextStatus,
                  session.role,
                );
              }}
              onRequestPayout={async (params) => {
                if (!session) return;
                await marketplaceService.requestVendorPayout({
                  session,
                  ...params,
                });
              }}
              onUpdateShopSettings={async (params) => {
                const updated =
                  await marketplaceService.updateVendorShopSettings(params);
                showToast({
                  message: `Conditions de livraison mises à jour pour ${updated.name}`,
                });
                return updated;
              }}
            />
          )}

          {route.view === 'admin' && (
            <MarketAdminView
              session={session}
              onGoLogin={() =>
                navigate({ view: 'market-login', redirectTo: 'admin' })
              }
              onGoMarketHome={() => navigate({ view: 'market-home' })}
            />
          )}
        </main>

        {showMarketFooter && (
          <MarketFooter
            onGoHome={() => navigate({ view: 'market-home' })}
            onGoCatalogue={() => {
              setCatalogueConditionFilter('all');
              setCatalogueFilterMode('all');
              setSelectedSegment('Tous');
              navigate({ view: 'market-catalogue', segment: 'Tous', filter: 'all' });
            }}
            onGoBestSellers={() => navigate({ view: 'market-bestsellers' })}
            onGoAccount={() => {
              setAccountInitialTab('favorites');
              navigate({ view: 'market-account' });
            }}
          />
        )}

        {/* Mobile fixed 4-tab bottom bar (masqué sur panier, dressing/compte, fiche produit, login, vendeur et admin) */}
        {route.view !== 'market-cart' &&
          route.view !== 'market-account' &&
          route.view !== 'market-product' &&
          route.view !== 'market-vendor' &&
          route.view !== 'market-become-seller' &&
          route.view !== 'admin' &&
          route.view !== 'market-login' && (
            <MarketBottomNav
              activeView={route.view}
              cartItemCount={cartTotals.itemCount}
              wishlistCount={activeWishlist.length}
              onGoHome={() => navigate({ view: 'market-home' })}
              onGoCatalogue={() => {
                setCatalogueConditionFilter('all');
                setCatalogueFilterMode('all');
                navigate({ view: 'market-catalogue' });
              }}
              onGoCart={() => navigate({ view: 'market-cart' })}
              onGoAccount={() => {
                setAccountInitialTab('favorites');
                navigate({ view: 'market-account' });
              }}
            />
          )}
      </div>

      {/* Première visite : Intro Studio Cotonou */}
      <MarketIntroOverlay
        open={introOpen}
        onComplete={(target) => {
          marketplaceRepository.markIntroSeen();
          setIntroOpen(false);
          if (target === 'catalogue') {
            setCatalogueConditionFilter('all');
            setCatalogueFilterMode('all');
            navigate({ view: 'market-catalogue', filter: 'all' });
          } else if (target === 'login') {
            navigate({ view: 'market-login' });
          }
        }}
      />

      {/* Non-intrusive offline connectivity status & PWA update/install banner */}
      <OfflineIndicator
        hasBottomNav={
          route.view !== 'market-cart' &&
          route.view !== 'market-account' &&
          route.view !== 'market-product' &&
          route.view !== 'market-vendor' &&
          route.view !== 'market-become-seller' &&
          route.view !== 'admin' &&
          route.view !== 'market-login'
        }
      />
      <PWABanner />

      {/* Toast notification — évite tout recouvrement avec barre basse mobile, dock favoris ou CTA produit */}
      {renderToast(
        route.view === 'market-account' || route.view === 'market-product'
          ? 'top-mobile'
          : route.view === 'market-home' ||
              route.view === 'market-catalogue' ||
              route.view === 'market-bestsellers' ||
              route.view === 'market-shop'
            ? 'bottom-offset'
            : 'bottom',
      )}
    </div>
  );
}
