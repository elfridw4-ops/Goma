import { useEffect, useMemo, useRef, useState } from 'react';
import { PackageX, X } from 'lucide-react';
import { INITIAL_PRODUCTS, INITIAL_SHOPS } from './data/catalog';
import { firebaseMarketplaceService } from './services/firestoreMarketplace';
import { marketplaceRepository } from './services/marketplaceStorage';
import type {
  AppRoute,
  CartItem,
  CheckoutFormValues,
  FulfillmentStatus,
  MarketSegment,
  OrderConfirmation,
  PayoutRequest,
  Product,
  ProductCondition,
  ProductReview,
  SellerDraft,
  Shop,
  SortOption,
  UserSession,
} from './types/marketplace';
import { normalizeProduct } from './utils/catalogHelpers';
import {
  addToCart,
  buildUrlWithSearchState,
  calculateCartTotals,
  createProductFromDraft,
  filterAndSortProducts,
  parseUrlSearchState,
  removeFromCart,
  toggleWishlistItem,
  updateCartQuantity,
} from './utils/marketplaceLogic';
import { resolveOgMeta } from './utils/ogMeta';
import { soundFx } from './utils/soundService';
import { VitrineHeader } from './components/vitrine/VitrineHeader';
import { HeroSection } from './components/HeroSection';
import { VitrineUniversSection } from './components/vitrine/VitrineUniversSection';
import { ScrollytellingSection } from './components/ScrollytellingSection';
import { ConversionFooter } from './components/ConversionFooter';
import { MarketHeader } from './components/market/MarketHeader';
import { MarketBottomNav } from './components/market/MarketBottomNav';
import { MarketHomeView } from './components/market/MarketHomeView';
import { MarketCatalogueView } from './components/market/MarketCatalogueView';
import { MarketBestSellersView } from './components/market/MarketBestSellersView';
import { ProductDetailView } from './components/market/ProductDetailView';
import {
  MarketCartView,
  type CompleteOrderResult,
} from './components/market/MarketCartView';
import { MarketLoginView } from './components/market/MarketLoginView';
import { MarketAccountView } from './components/market/MarketAccountView';
import { MarketVendorView } from './components/market/MarketVendorView';
import { MarketAdminView } from './components/market/MarketAdminView';
import { MarketAiView } from './components/market/MarketAiView';
import { OfflineIndicator } from './components/pwa/OfflineIndicator';

function parsePathToRoute(pathname: string, search = ''): AppRoute {
  const qState = parseUrlSearchState(search);

  if (pathname === '/' || pathname === '') {
    return { view: 'vitrine' };
  }
  if (pathname === '/market' || pathname === '/market/') {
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
    return { view: 'market-catalogue', shopId, filter: qState.filter ?? 'all' };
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
  if (pathname === '/market/vendor') {
    return { view: 'market-vendor' };
  }
  if (pathname === '/admin') {
    return { view: 'admin' };
  }
  if (pathname === '/market/assistant') {
    return { view: 'market-assistant', tab: qState.tab ?? 'buyer' };
  }
  return { view: 'vitrine' };
}

function routeToPath(route: AppRoute): string {
  switch (route.view) {
    case 'vitrine':
      return '/';
    case 'market-home':
      return '/market';
    case 'market-catalogue':
      return route.shopId
        ? `/market/shop/${encodeURIComponent(route.shopId)}`
        : '/market/catalogue';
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
    case 'market-vendor':
      return '/market/vendor';
    case 'admin':
      return '/admin';
    case 'market-assistant':
      return '/market/assistant';
  }
}

interface ToastState {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

export default function App() {
  const initialQueryState = useMemo(
    () => parseUrlSearchState(window.location.search),
    [],
  );

  const [route, setRoute] = useState<AppRoute>(() =>
    parsePathToRoute(window.location.pathname, window.location.search),
  );

  const [products, setProducts] = useState<Product[]>(() =>
    INITIAL_PRODUCTS.map(normalizeProduct),
  );
  const [shops, setShops] = useState<Shop[]>(() => INITIAL_SHOPS);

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
  const [selectedSegment, setSelectedSegment] = useState<MarketSegment>(
    () => initialQueryState.segment ?? 'Tous',
  );
  const [searchQuery, setSearchQuery] = useState(
    () => initialQueryState.q ?? '',
  );
  const [sortBy, setSortBy] = useState<SortOption>(
    () => initialQueryState.sort ?? 'featured',
  );
  const [autoFocusSearchTick, setAutoFocusSearchTick] = useState(0);

  const [cart, setCart] = useState<CartItem[]>(() =>
    marketplaceRepository.getCart(),
  );
  const [session, setSession] = useState<UserSession | null>(null);
  const [buyerOrders, setBuyerOrders] = useState<OrderConfirmation[]>([]);
  const [sellerOrders, setSellerOrders] = useState<OrderConfirmation[]>([]);
  const [payouts, setPayouts] = useState<PayoutRequest[]>([]);
  const [productReviews, setProductReviews] = useState<ProductReview[]>([]);

  const [guestWishlist, setGuestWishlist] = useState<string[]>(() =>
    marketplaceRepository.getGuestWishlist(),
  );
  const [accountWishlist, setAccountWishlist] = useState<string[]>([]);
  const guestWishlistRef = useRef<string[]>(guestWishlist);
  guestWishlistRef.current = guestWishlist;
  const syncedUidRef = useRef<string | null>(null);

  const activeWishlist = session ? accountWishlist : guestWishlist;

  const [lastOrder, setLastOrder] = useState<OrderConfirmation | null>(null);
  const [lastPaymentNotice, setLastPaymentNotice] = useState<{
    redirectUrl?: string;
    note?: string;
  } | null>(null);

  const [aiTab, setAiTab] = useState<'buyer' | 'seller'>(
    () => initialQueryState.tab ?? 'buyer',
  );
  const [prefilledBuyerPrompt, setPrefilledBuyerPrompt] = useState('');
  const [toast, setToast] = useState<ToastState | null>(null);
  const [toastPaused, setToastPaused] = useState(false);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = (nextToast: ToastState) => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToastPaused(false);
    setToast(nextToast);
  };

  // Initialize Firestore connection + catalog/shops listeners
  useEffect(() => {
    void firebaseMarketplaceService.initConnection();

    const unsubProducts = firebaseMarketplaceService.subscribePublishedProducts(
      (nextProducts) => setProducts(nextProducts),
      () => {
        // Keep initial catalog fallback gracefully if network offline
      },
    );

    const unsubShops = firebaseMarketplaceService.subscribeActiveShops(
      (nextShops) => setShops(nextShops),
      () => {
        // Keep initial shops fallback gracefully
      },
    );

    return () => {
      unsubProducts();
      unsubShops();
    };
  }, []);

  // Subscribe to Firebase Auth state & synchronize wishlist / orders
  useEffect(() => {
    const unsubAuth = firebaseMarketplaceService.subscribeAuth(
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
          void firebaseMarketplaceService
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

          if (
            nextSession.role === 'admin' ||
            nextSession.role === 'super_admin'
          ) {
            void firebaseMarketplaceService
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
      firebaseMarketplaceService.subscribeBuyerOrders(session.id, setBuyerOrders),
    );

    if (
      session.role === 'vendor' ||
      session.role === 'admin' ||
      session.role === 'super_admin'
    ) {
      unsubs.push(
        firebaseMarketplaceService.subscribeSellerOrders(
          session.id,
          setSellerOrders,
        ),
      );
      unsubs.push(
        firebaseMarketplaceService.subscribeVendorPayouts(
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
        const token = await firebaseMarketplaceService.getIdToken();
        if (!token) return;
        const res = await fetch('/api/orders/verify', {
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
          await firebaseMarketplaceService.markOrderPaid(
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
      } else if (nextRoute.view === 'market-home') {
        if (qState.etat === 'neuf' || qState.etat === 'frip') {
          setCondition(qState.etat);
        }
      } else if (nextRoute.view === 'market-assistant' && qState.tab) {
        setAiTab(qState.tab);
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
      });
      if (window.location.pathname + window.location.search !== nextUrl) {
        window.history.replaceState(window.history.state, '', nextUrl);
      }
    } else if (route.view === 'market-home') {
      const nextUrl = buildUrlWithSearchState('/market', { etat: condition });
      if (window.location.pathname + window.location.search !== nextUrl) {
        window.history.replaceState(window.history.state, '', nextUrl);
      }
    } else if (route.view === 'market-assistant') {
      const nextUrl = buildUrlWithSearchState('/market/assistant', { tab: aiTab });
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
    aiTab,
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
  }, [route, condition, selectedSegment, catalogueFilterMode, aiTab, products]);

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
    void firebaseMarketplaceService
      .fetchProductReviews(found.id)
      .then((revs) => {
        if (!cancelled) setProductReviews(revs);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [route, products]);

  // Toast auto-dismiss
  useEffect(() => {
    if (!toast || toastPaused) return;
    const duration = toast.actionLabel ? 6500 : 4500;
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
      });
    } else if (nextRoute.view === 'market-assistant') {
      targetUrl = buildUrlWithSearchState(basePath, {
        tab: nextRoute.tab ?? aiTab,
      });
    } else if (nextRoute.view === 'market-home') {
      targetUrl = buildUrlWithSearchState(basePath, { etat: condition });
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

  const cartTotals = useMemo(() => calculateCartTotals(cart), [cart]);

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
      void firebaseMarketplaceService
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

  const handleLoginGoogle = async (rememberMe: boolean) => {
    const user = await firebaseMarketplaceService.signInWithGoogle(rememberMe);
    soundFx.playSuccess();
    const { accountIds, syncedCount } =
      await firebaseMarketplaceService.syncWishlistOnLogin(
        user.id,
        guestWishlistRef.current,
      );
    syncedUidRef.current = user.id;
    setSession(user);
    setAccountWishlist(accountIds);
    setGuestWishlist([]);
    marketplaceRepository.clearGuestWishlist();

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
    } else if (redirect === 'vendor') {
      navigate({ view: 'market-vendor' });
    } else if (redirect === 'admin') {
      navigate({ view: 'admin' });
    } else if (redirect === 'assistant') {
      navigate({ view: 'market-assistant', tab: aiTab });
    } else {
      navigate({ view: 'market-account' });
    }
  };

  const handleCompleteOrder = async (
    values: CheckoutFormValues,
  ): Promise<CompleteOrderResult> => {
    if (!session) {
      throw new Error('Connexion requise pour finaliser votre commande.');
    }
    const orderNumber = `#DLN-${String(Date.now()).slice(-6)}`;
    const confirmedOrder = await firebaseMarketplaceService.placeAtomicOrder({
      session,
      cart,
      values,
      orderNumber,
    });

    let paymentRedirectUrl: string | undefined;
    let paymentNote: string | undefined;
    const token = await firebaseMarketplaceService.getIdToken();

    if (values.paymentMethod !== 'cod' && token) {
      try {
        const res = await fetch('/api/fedapay/checkout', {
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
      void fetch('/api/notifications/order-confirmation', {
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

    setLastOrder(confirmedOrder);
    setLastPaymentNotice(
      paymentRedirectUrl || paymentNote
        ? { redirectUrl: paymentRedirectUrl, note: paymentNote }
        : null,
    );
    setCart([]);

    return {
      order: confirmedOrder,
      paymentRedirectUrl,
      paymentNote,
    };
  };

  const handlePublishProductFromAi = async (
    draft: SellerDraft,
  ): Promise<Product> => {
    if (!session) {
      throw new Error('Connexion requise.');
    }
    const vendorShop =
      shops.find((s) => s.ownerUid === session.id || s.id === session.shopId) ??
      shops[0];
    const created = createProductFromDraft(
      draft,
      products.length + 1,
      vendorShop?.name || `Atelier ${session.fullName}`,
      {
        shopId: vendorShop?.id || session.shopId || 'shop-delano-cotonou',
        ownerUid: session.id,
      },
    );
    await firebaseMarketplaceService.saveVendorProduct(created, false);
    soundFx.playSuccess();
    setCondition(created.condition);
    return created;
  };

  const handleEnterMarketplace = () => {
    navigate({ view: 'market-home' });
  };

  const handleScrollToVitrine = () => {
    const el = document.getElementById('univers');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleHeaderSearchClick = () => {
    setCatalogueConditionFilter('all');
    setCatalogueFilterMode('all');
    setSelectedSegment('Tous');
    navigate({ view: 'market-catalogue', filter: 'all', segment: 'Tous' });
    setAutoFocusSearchTick((t) => t + 1);
  };

  const handleHeaderWishlistClick = () => {
    navigate({ view: 'market-account' });
    window.requestAnimationFrame(() => {
      document
        .getElementById('account-wishlist-heading')
        ?.scrollIntoView({ behavior: 'smooth' });
    });
  };

  // --- VITRINE ---
  if (route.view === 'vitrine') {
    return (
      <div id="app-shell" className="min-h-screen bg-[#FDFCFB] text-[#201F1C] relative">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[400] focus:rounded-[10px] focus:bg-[#2B211B] focus:px-4 focus:py-2.5 focus:text-xs focus:font-display focus:font-semibold focus:text-[#FDFCFB] focus:shadow-layer-md"
        >
          Aller au contenu principal
        </a>

        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[1] grain-overlay"
        />

        <VitrineHeader onEnterMarketplace={handleEnterMarketplace} />

        <main id="main-content" tabIndex={-1} className="outline-none">
          <HeroSection
            onEnterMarketplace={handleEnterMarketplace}
            onDiscoverVitrine={handleScrollToVitrine}
          />
          <VitrineUniversSection onEnterMarketplace={handleEnterMarketplace} />
          <ScrollytellingSection />
        </main>

        <ConversionFooter onEnterMarketplace={handleEnterMarketplace} />
      </div>
    );
  }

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

  return (
    <div className="min-h-screen bg-[#FDFCFB] text-[#201F1C] relative">
      <div id="app-shell">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[400] focus:rounded-[10px] focus:bg-[#2B211B] focus:px-4 focus:py-2.5 focus:text-xs focus:font-display focus:font-semibold focus:text-[#FDFCFB] focus:shadow-layer-md"
        >
          Aller au contenu principal
        </a>

        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[1] grain-overlay"
        />

        <MarketHeader
          condition={condition}
          cartItemCount={cartTotals.itemCount}
          wishlistCount={activeWishlist.length}
          session={session}
          activeView={route.view}
          showInfoBanner={route.view === 'market-home'}
          onChangeCondition={(next) => {
            setCondition(next);
            if (route.view === 'market-catalogue') {
              setCatalogueConditionFilter(next);
            } else if (route.view !== 'market-home') {
              navigate({ view: 'market-home' });
            }
          }}
          onGoVitrine={() => navigate({ view: 'vitrine' })}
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
          onGoAssistant={() => {
            setAiTab('buyer');
            navigate({ view: 'market-assistant', tab: 'buyer' });
          }}
          onGoCart={() => navigate({ view: 'market-cart' })}
          onGoAccount={() => navigate({ view: 'market-account' })}
          onGoVendor={() => navigate({ view: 'market-vendor' })}
          onGoAdmin={() => navigate({ view: 'admin' })}
        />

        <main id="main-content" tabIndex={-1} className="outline-none">
          {route.view === 'market-home' && (
            <MarketHomeView
              products={products}
              orders={combinedUserOrders}
              condition={condition}
              wishlistIds={activeWishlist}
              onToggleWishlist={handleToggleWishlist}
              onChangeCondition={setCondition}
              onSelectSegment={(segment) => {
                setSelectedSegment(segment);
                setCatalogueConditionFilter('all');
                setCatalogueFilterMode('all');
                navigate({ view: 'market-catalogue', segment, filter: 'all' });
              }}
              onSelectProduct={(product) =>
                navigate({ view: 'market-product', productId: product.id })
              }
              onGoCatalogueAll={() => {
                setCatalogueConditionFilter('all');
                setCatalogueFilterMode('all');
                setSelectedSegment('Tous');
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
              onGoAssistant={(tab) => {
                setAiTab(tab);
                navigate({ view: 'market-assistant', tab });
              }}
            />
          )}

          {route.view === 'market-catalogue' && (
            <MarketCatalogueView
              products={catalogueProducts}
              conditionFilter={catalogueConditionFilter}
              filterMode={catalogueFilterMode}
              selectedSegment={selectedSegment}
              searchQuery={searchQuery}
              sortBy={sortBy}
              activeShop={activeShop}
              wishlistIds={activeWishlist}
              autoFocusSearchTick={autoFocusSearchTick}
              onToggleWishlist={handleToggleWishlist}
              onChangeConditionFilter={setCatalogueConditionFilter}
              onChangeFilterMode={setCatalogueFilterMode}
              onSelectSegment={setSelectedSegment}
              onSearchChange={setSearchQuery}
              onSortChange={setSortBy}
              onClearShop={() => navigate({ view: 'market-catalogue' })}
              onResetFilters={() => {
                setCatalogueConditionFilter('all');
                setCatalogueFilterMode('all');
                setSelectedSegment('Tous');
                setSearchQuery('');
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
              session={session}
              similarProducts={similarProducts}
              prevProduct={prevProduct}
              nextProduct={nextProduct}
              isWishlisted={activeWishlist.includes(currentProduct.id)}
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
              onViewShop={(shopId) => {
                setSelectedSegment('Tous');
                setSearchQuery('');
                navigate({ view: 'market-catalogue', shopId });
              }}
              onAddToCart={handleAddToCart}
              onBuyNow={handleBuyNow}
              onAskAiAboutProduct={(product) => {
                setAiTab('buyer');
                setPrefilledBuyerPrompt(
                  `Comment porter et associer « ${product.name} » (${product.material}) ?`,
                );
                navigate({ view: 'market-assistant', tab: 'buyer' });
              }}
              onSubmitReview={async ({ productId, rating, comment }) => {
                if (!session) throw new Error('Connexion requise.');
                return firebaseMarketplaceService.submitProductReview({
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
              <div className="w-14 h-14 rounded-2xl bg-[#F5F3EF] border border-[#E7E2D9] flex items-center justify-center mx-auto text-[#8A5A36]">
                <PackageX className="w-7 h-7" aria-hidden="true" />
              </div>
              <div className="space-y-2">
                <p className="font-mono-tabular text-xs font-semibold uppercase tracking-wide text-[#8A5A36]">
                  Erreur 404 · Référence inconnue
                </p>
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#201F1C]">
                  Article introuvable
                </h1>
                <p className="font-body text-sm text-[#78716C] max-w-md mx-auto">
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
                  className="rounded-[10px] bg-[#C08A2E] px-5 py-3 text-sm font-display font-bold text-[#201F1C] hover:bg-[#D4973B] cursor-pointer"
                >
                  Parcourir le catalogue
                </button>
                <button
                  type="button"
                  onClick={() => navigate({ view: 'market-home' })}
                  className="rounded-[10px] border border-[#E7E2D9] bg-white px-5 py-3 text-sm font-display font-semibold text-[#201F1C] hover:border-[#8A5A36] cursor-pointer"
                >
                  Retour à l’accueil
                </button>
              </div>
            </div>
          )}

          {route.view === 'market-cart' && (
            <MarketCartView
              cart={cart}
              session={session}
              lastOrder={lastOrder}
              lastPaymentNotice={lastPaymentNotice}
              onUpdateQuantity={(productId, size, delta) =>
                setCart((prev) => updateCartQuantity(prev, productId, size, delta))
              }
              onRemoveItem={(productId, size) =>
                setCart((prev) => removeFromCart(prev, productId, size))
              }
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
              onLoginGoogle={handleLoginGoogle}
              onContinueWithoutAccount={() => navigate({ view: 'market-home' })}
            />
          )}

          {route.view === 'market-account' && (
            <MarketAccountView
              session={session}
              orders={buyerOrders}
              shops={shops}
              wishlistedProducts={wishlistedProducts}
              wishlistIds={activeWishlist}
              onToggleWishlist={handleToggleWishlist}
              onGoLogin={() => navigate({ view: 'market-login', redirectTo: 'account' })}
              onSignOut={async () => {
                await firebaseMarketplaceService.signOut();
                setSession(null);
                setAccountWishlist([]);
              }}
              onSelectProduct={(product) =>
                navigate({ view: 'market-product', productId: product.id })
              }
              onGoAssistant={(tab) => {
                setAiTab(tab);
                navigate({ view: 'market-assistant', tab });
              }}
              onGoVendor={() => navigate({ view: 'market-vendor' })}
              onGoAdmin={() => navigate({ view: 'admin' })}
              onUpdateProfile={async (profile) => {
                if (!session) return;
                await firebaseMarketplaceService.updateUserProfile(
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
                await firebaseMarketplaceService.updateOrderFulfillment(
                  orderId,
                  nextStatus,
                  session.role,
                );
              }}
              onApplyVendor={async (params) => {
                if (!session) throw new Error('Connexion requise.');
                return firebaseMarketplaceService.applyForVendorShop({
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
              onSaveProduct={async (product, isUpdate) => {
                await firebaseMarketplaceService.saveVendorProduct(
                  product,
                  isUpdate,
                );
              }}
              onArchiveProduct={async (productId) => {
                await firebaseMarketplaceService.archiveProduct(productId);
              }}
              onUpdateOrderFulfillment={async (orderId, nextStatus) => {
                if (!session) return;
                await firebaseMarketplaceService.updateOrderFulfillment(
                  orderId,
                  nextStatus,
                  session.role,
                );
              }}
              onRequestPayout={async (params) => {
                if (!session) return;
                await firebaseMarketplaceService.requestVendorPayout({
                  session,
                  ...params,
                });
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

          {route.view === 'market-assistant' && (
            <MarketAiView
              products={products}
              session={session}
              activeTab={aiTab}
              prefilledBuyerPrompt={prefilledBuyerPrompt}
              onTabChange={setAiTab}
              onSelectProduct={(product) =>
                navigate({ view: 'market-product', productId: product.id })
              }
              onPublishProduct={handlePublishProductFromAi}
              onGoCatalogue={() => {
                setCatalogueConditionFilter('all');
                setCatalogueFilterMode('all');
                navigate({ view: 'market-catalogue' });
              }}
              onGoLogin={() =>
                navigate({ view: 'market-login', redirectTo: 'assistant' })
              }
              onGoAccount={() => navigate({ view: 'market-account' })}
            />
          )}
        </main>

        {/* Mobile fixed 4-tab bottom bar (Compte always opens /market/account so guest wishlist works) */}
        {route.view !== 'market-product' && (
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
            onGoAccount={() => navigate({ view: 'market-account' })}
          />
        )}
      </div>

      {/* Non-intrusive offline connectivity status */}
      <OfflineIndicator />

      {/* Toast notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          data-testid="market-toast"
          onMouseEnter={() => setToastPaused(true)}
          onMouseLeave={() => setToastPaused(false)}
          onFocus={() => setToastPaused(true)}
          onBlur={() => setToastPaused(false)}
          className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] md:bottom-6 right-4 z-[400] max-w-sm rounded-xl glass-surface-toast text-[#FDFCFB] px-4 py-3 text-xs sm:text-sm font-display font-semibold shadow-layer-lg flex items-center gap-3 border border-[#F2E9DA]/15"
        >
          <span>{toast.message}</span>
          {toast.actionLabel && toast.onAction && (
            <button
              type="button"
              onClick={toast.onAction}
              className="text-[#D4973B] underline underline-offset-2 shrink-0 cursor-pointer active:scale-[0.97] transition-transform"
            >
              {toast.actionLabel}
            </button>
          )}
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Fermer la notification"
            className="ml-1 -mr-1 w-6 h-6 rounded-md inline-flex items-center justify-center text-[#F2E9DA]/75 hover:text-[#FDFCFB] hover:bg-[#FDFCFB]/10 shrink-0 cursor-pointer transition-colors"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
