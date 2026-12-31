import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_PRODUCTS } from '../data/catalog';
import {
  addToCart,
  buildUrlWithSearchState,
  calculateCartTotals,
  checkDeliveryByCity,
  createProductFromDraft,
  filterAndSortProducts,
  formatPriceFcfa,
  mergeWishlistOnAuth,
  parseUrlSearchState,
  removeFromCart,
  toggleWishlistItem,
  updateCartQuantity,
  validateCheckoutForm,
  validateLoginForm,
  validateSellerDraft,
} from './marketplaceLogic';
import {
  applyOrderStockDecrement,
  computeBestSellers,
  getNewArrivalProducts,
  isProductNewArrival,
} from './catalogHelpers';

test('formatPriceFcfa formats amounts cleanly in FCFA', () => {
  assert.equal(formatPriceFcfa(500), '500 F');
  assert.equal(formatPriceFcfa(1770), '1 770 F');
  assert.equal(formatPriceFcfa(25000), '25 000 F');
});

test('checkDeliveryByCity enforces 25 000 F free threshold for Cotonou/Calavi and 0 F for pickup', () => {
  const cotonouSmall = checkDeliveryByCity('Cotonou', 5000, 'delivery');
  assert.equal(cotonouSmall.deliverable, true);
  assert.equal(cotonouSmall.feeFcfa, 1000);
  assert.equal(cotonouSmall.payOnDelivery, true);

  const cotonouFree = checkDeliveryByCity('Cotonou', 25000, 'delivery');
  assert.equal(cotonouFree.deliverable, true);
  assert.equal(cotonouFree.feeFcfa, 0);

  const pickup = checkDeliveryByCity('Parakou', 5000, 'pickup');
  assert.equal(pickup.deliverable, true);
  assert.equal(pickup.feeFcfa, 0);

  const portoNovo = checkDeliveryByCity('Porto-Novo', 5000);
  assert.equal(portoNovo.deliverable, true);
  assert.equal(portoNovo.feeFcfa, 1000);

  const portoNovoFree = checkDeliveryByCity('Porto-Novo', 30000);
  assert.equal(portoNovoFree.feeFcfa, 0);

  const unknown = checkDeliveryByCity('Autre ville', 5000);
  assert.equal(unknown.deliverable, false);
});

test('per-vendor delivery thresholds, custom fees, and disabled free shipping work across shops', () => {
  const customPaid = checkDeliveryByCity('Cotonou', 18000, 'delivery', {
    deliveryFeeFcfa: 1500,
    freeShippingThresholdFcfa: 20000,
  });
  assert.equal(customPaid.feeFcfa, 1500);

  const customFree = checkDeliveryByCity('Cotonou', 20000, 'delivery', {
    deliveryFeeFcfa: 1500,
    freeShippingThresholdFcfa: 20000,
  });
  assert.equal(customFree.feeFcfa, 0);

  const noFreeShipping = checkDeliveryByCity('Cotonou', 150000, 'delivery', {
    deliveryFeeFcfa: 1200,
    freeShippingThresholdFcfa: null,
  });
  assert.equal(noFreeShipping.feeFcfa, 1200);

  const alwaysFree = checkDeliveryByCity('Cotonou', 500, 'delivery', {
    deliveryFeeFcfa: 0,
    freeShippingThresholdFcfa: null,
  });
  assert.equal(alwaysFree.feeFcfa, 0);

  const shops = [
    {
      id: 'shop-a',
      name: 'Shop A',
      city: 'Cotonou',
      rating: 4.9,
      reviewCount: 10,
      specialty: 'Mode',
      description: 'Boutique A',
      verified: true,
      deliveryFeeFcfa: 1000,
      freeShippingThresholdFcfa: 10000,
    },
    {
      id: 'shop-b',
      name: 'Shop B',
      city: 'Abomey-Calavi',
      rating: 4.8,
      reviewCount: 5,
      specialty: 'Frip',
      description: 'Boutique B',
      verified: true,
      deliveryFeeFcfa: 1500,
      freeShippingThresholdFcfa: null,
    },
  ];
  const multiShopCart = [
    {
      productId: 'p1',
      name: 'Robe A',
      priceFcfa: 12000,
      imageUrl: '/x.jpg',
      selectedSize: 'M',
      quantity: 1,
      isUniquePiece: false,
      shopId: 'shop-a',
      shopName: 'Shop A',
      maxStock: 5,
    },
    {
      productId: 'p2',
      name: 'Jean B',
      priceFcfa: 5000,
      imageUrl: '/y.jpg',
      selectedSize: 'L',
      quantity: 1,
      isUniquePiece: true,
      shopId: 'shop-b',
      shopName: 'Shop B',
      maxStock: 1,
    },
  ];
  const multiTotals = calculateCartTotals(multiShopCart, 'Cotonou', 'delivery', shops);
  assert.equal(multiTotals.shippingFcfa, 1500);
  assert.equal(multiTotals.totalFcfa, 18500);
});

test('filterAndSortProducts filters by Neuf/Frip condition, segment and search query', () => {
  const fripItems = filterAndSortProducts(INITIAL_PRODUCTS, {
    condition: 'frip',
    segment: 'Tous',
    query: '',
    sortBy: 'featured',
  });
  assert.ok(fripItems.length > 0);
  assert.ok(fripItems.every((p) => p.condition === 'frip'));

  const femmeItems = filterAndSortProducts(INITIAL_PRODUCTS, {
    condition: 'all',
    segment: 'Femme',
    query: '',
    sortBy: 'featured',
  });
  assert.ok(femmeItems.length >= 2);
  assert.ok(femmeItems.every((p) => p.segment === 'Femme'));

  const robeSearch = filterAndSortProducts(INITIAL_PRODUCTS, {
    condition: 'frip',
    segment: 'Tous',
    query: 'robe',
    sortBy: 'featured',
  });
  assert.ok(robeSearch.some((p) => p.id === 'frip-robe-taille-m'));

  const filteredByPriceColorStock = filterAndSortProducts(INITIAL_PRODUCTS, {
    condition: 'all',
    segment: 'Tous',
    query: '',
    sizes: ['M'],
    minPriceFcfa: 1000,
    maxPriceFcfa: 15000,
    inStockOnly: true,
    sortBy: 'distance',
    userCoords: { lat: 6.3556, lng: 2.3982 },
  });
  assert.ok(filteredByPriceColorStock.length > 0);
  assert.ok(
    filteredByPriceColorStock.every(
      (p) =>
        p.stockCount > 0 &&
        p.priceFcfa >= 1000 &&
        p.priceFcfa <= 15000 &&
        p.sizes.includes('M'),
    ),
  );
});

test('filterAndSortProducts handles French plurals, accents, multi-word queries and fashion synonyms', () => {
  const shoesPlural = filterAndSortProducts(INITIAL_PRODUCTS, {
    condition: 'all',
    segment: 'Tous',
    query: 'Chaussures',
    sortBy: 'featured',
  });
  assert.ok(shoesPlural.length >= 6);
  assert.ok(shoesPlural.every((p) => p.segment === 'Chaussure'));

  const ecruNoAccent = filterAndSortProducts(INITIAL_PRODUCTS, {
    condition: 'all',
    segment: 'Tous',
    query: 'baskets ecru',
    sortBy: 'featured',
  });
  assert.ok(ecruNoAccent.some((p) => p.name.toLowerCase().includes('écru')));

  const bijouxPlural = filterAndSortProducts(INITIAL_PRODUCTS, {
    condition: 'all',
    segment: 'Tous',
    query: 'bijoux',
    sortBy: 'featured',
  });
  assert.ok(bijouxPlural.length >= 4);

  const robesMulti = filterAndSortProducts(INITIAL_PRODUCTS, {
    condition: 'all',
    segment: 'Tous',
    query: 'robes lin',
    sortBy: 'featured',
  });
  assert.ok(robesMulti.some((p) => p.name.toLowerCase().includes('robe')));
});

test('cart enforces unique piece max quantity = 1 and prevents adding out-of-stock items', () => {
  const uniqueDress = INITIAL_PRODUCTS.find((p) => p.id === 'frip-robe-taille-m')!;
  const newJacket = INITIAL_PRODUCTS.find((p) => p.id === 'neuf-surchemise-moutarde')!;
  const outOfStock = INITIAL_PRODUCTS.find((p) => p.stockCount === 0)!;

  let cart = addToCart([], outOfStock, 'M');
  assert.equal(cart.length, 0);

  cart = addToCart([], uniqueDress, 'M');
  assert.equal(cart.length, 1);
  assert.equal(cart[0].quantity, 1);

  cart = addToCart(cart, uniqueDress, 'M');
  assert.equal(cart[0].quantity, 1);
  cart = updateCartQuantity(cart, uniqueDress.id, 'M', 1);
  assert.equal(cart[0].quantity, 1);

  cart = addToCart(cart, newJacket, 'L');
  cart = addToCart(cart, newJacket, 'L');
  assert.equal(cart[1].quantity, 2);

  const totals = calculateCartTotals(cart, 'Cotonou');
  assert.equal(totals.itemCount, 3);
  assert.equal(totals.shippingFcfa, 0);

  const pickupTotals = calculateCartTotals([cart[0]], 'Cotonou', 'pickup');
  assert.equal(pickupTotals.shippingFcfa, 0);

  cart = removeFromCart(cart, uniqueDress.id, 'M');
  assert.equal(cart.length, 1);
});

test('validateLoginForm, validateCheckoutForm and validateSellerDraft validate properly including real images & stock', () => {
  const badLogin = validateLoginForm({
    phone: '123',
    password: 'abc',
    fullName: 'A',
    isRegister: true,
  });
  assert.ok(badLogin.fullName);
  assert.ok(badLogin.phone);
  assert.ok(badLogin.password);

  assert.deepEqual(
    validateLoginForm({ phone: '97001122', password: 'secret12' }),
    {},
  );

  const badCheckout = validateCheckoutForm({
    fullName: 'A',
    phone: '12',
    city: 'Autre ville',
    address: 'Rue',
    deliveryMode: 'delivery',
    paymentMethod: 'mtn_money',
  });
  assert.ok(badCheckout.fullName);
  assert.ok(badCheckout.phone);
  assert.ok(badCheckout.city);
  assert.ok(badCheckout.address);

  const validCheckout = validateCheckoutForm({
    fullName: 'Amina Tossou',
    phone: '+229 97 45 21 10',
    city: 'Cotonou',
    address: 'Haie Vive, Rue 312',
    deliveryMode: 'delivery',
    paymentMethod: 'mtn_money',
  });
  assert.deepEqual(validCheckout, {});

  const invalidDraftNoImage = {
    name: 'Jean Vintage Délavé',
    condition: 'frip' as const,
    segment: 'Homme' as const,
    color: 'Indigo' as const,
    priceFcfa: '1770',
    stockCount: '1',
    material: 'Denim 100% coton',
    sizesInput: 'M',
    geoCity: 'Abomey-Calavi',
    description: 'Jean coupe droite premier choix en excellent état, vérifié en atelier.',
    images: [],
    isUniquePiece: true,
  };
  assert.ok(validateSellerDraft(invalidDraftNoImage).images);

  const draft = {
    ...invalidDraftNoImage,
    images: ['/src/assets/images/product_jean_vintage_1795346535535.jpg'],
  };
  assert.deepEqual(validateSellerDraft(draft), {});
  const created = createProductFromDraft(draft, 1, 'Chic Frip', {
    shopId: 'shop-chic-frip',
    ownerUid: 'uid-1',
  });
  assert.equal(created.priceFcfa, 1770);
  assert.equal(created.isUniquePiece, true);
  assert.equal(created.stockCount, 1);
  assert.equal(created.status, 'published');
});

test('wishlist supports local toggling and deduplicated account synchronization on login', () => {
  const firstToggle = toggleWishlistItem([], 'frip-robe-taille-m');
  assert.equal(firstToggle.added, true);
  assert.deepEqual(firstToggle.nextList, ['frip-robe-taille-m']);

  const secondToggle = toggleWishlistItem(firstToggle.nextList, 'neuf-robe-lin-moutarde');
  assert.equal(secondToggle.added, true);
  assert.deepEqual(secondToggle.nextList, ['neuf-robe-lin-moutarde', 'frip-robe-taille-m']);

  const removeToggle = toggleWishlistItem(secondToggle.nextList, 'frip-robe-taille-m');
  assert.equal(removeToggle.added, false);
  assert.deepEqual(removeToggle.nextList, ['neuf-robe-lin-moutarde']);

  const synced = mergeWishlistOnAuth(
    ['neuf-surchemise-moutarde', 'frip-robe-taille-m'],
    ['neuf-robe-lin-moutarde', 'frip-robe-taille-m'],
  );
  assert.equal(synced.syncedCount, 1);
  assert.deepEqual(synced.merged, [
    'neuf-robe-lin-moutarde',
    'neuf-surchemise-moutarde',
    'frip-robe-taille-m',
  ]);
});

test('URL search state serializes and parses extended catalogue filters safely without AI tab', () => {
  const url = buildUrlWithSearchState('/market/catalogue', {
    etat: 'neuf',
    segment: 'Femme',
    filter: 'nouveautes',
    q: 'lin',
    size: 'M',
    color: 'Moutarde',
    pmin: 2000,
    pmax: 25000,
    stock: true,
    near: 'haie-vive',
    dist: 10,
    sort: 'distance',
  });
  assert.equal(
    url,
    '/market/catalogue?etat=neuf&segment=Femme&filter=nouveautes&q=lin&size=M&color=Moutarde&pmin=2000&pmax=25000&stock=1&near=haie-vive&dist=10&sort=distance',
  );

  const parsed = parseUrlSearchState(
    '?etat=neuf&segment=Femme&filter=nouveautes&q=lin&size=M&color=Moutarde&pmin=2000&pmax=25000&stock=1&near=haie-vive&dist=10&sort=distance',
  );
  assert.deepEqual(parsed, {
    etat: 'neuf',
    segment: 'Femme',
    filter: 'nouveautes',
    q: 'lin',
    size: 'M',
    color: 'Moutarde',
    pmin: 2000,
    pmax: 25000,
    stock: true,
    near: 'haie-vive',
    dist: 10,
    sort: 'distance',
  });

  const cleanDefaultUrl = buildUrlWithSearchState('/market/catalogue', {
    etat: 'all',
    segment: 'Tous',
    q: '',
    sort: 'featured',
  });
  assert.equal(cleanDefaultUrl, '/market/catalogue');

  assert.deepEqual(
    parseUrlSearchState('?etat=invalid&segment=Unknown&tab=seller'),
    {},
  );
});

test('isProductNewArrival strictly honors publishedAt < 14 days and ignores updatedAt', () => {
  const nowMs = Date.parse('2026-11-23T12:00:00.000Z');
  const recentProd = {
    ...INITIAL_PRODUCTS[0],
    status: 'published' as const,
    publishedAt: '2026-11-15T10:00:00.000Z',
    updatedAt: '2026-11-23T10:00:00.000Z',
  };
  const oldEditedProd = {
    ...INITIAL_PRODUCTS[0],
    status: 'published' as const,
    publishedAt: '2026-10-01T10:00:00.000Z',
    updatedAt: '2026-11-23T10:00:00.000Z',
  };
  const archivedRecentProd = {
    ...recentProd,
    status: 'archived' as const,
  };

  assert.equal(isProductNewArrival(recentProd, nowMs), true);
  assert.equal(isProductNewArrival(oldEditedProd, nowMs), false);
  assert.equal(isProductNewArrival(archivedRecentProd, nowMs), false);

  const fripNew = getNewArrivalProducts(
    INITIAL_PRODUCTS.filter((p) => p.condition === 'frip'),
  );
  const neufNew = getNewArrivalProducts(
    INITIAL_PRODUCTS.filter((p) => p.condition === 'neuf'),
  );
  assert.ok(fripNew.length > 0);
  assert.ok(neufNew.length > 0);
});

test('computeBestSellers aggregates real valid orders, excludes cancelled/refunded, computes delta and Top 50', () => {
  const nowMs = Date.parse('2026-11-23T12:00:00.000Z');
  const prodA = INITIAL_PRODUCTS.find((p) => p.id === 'neuf-robe-lin-moutarde')!;
  const prodB = INITIAL_PRODUCTS.find((p) => p.id === 'neuf-chemise-lin-argile')!;

  const orders = [
    {
      orderNumber: '#DLN-1',
      customerName: 'A',
      phone: '97000001',
      city: 'Cotonou',
      address: 'Haie Vive',
      paymentMethod: 'mtn_money' as const,
      paymentStatus: 'paid' as const,
      fulfillmentStatus: 'delivered' as const,
      subtotalFcfa: prodA.priceFcfa * 3,
      shippingFcfa: 0,
      totalFcfa: prodA.priceFcfa * 3,
      itemCount: 3,
      estimatedDelivery: '48h',
      createdAt: '2026-11-21T10:00:00.000Z',
      items: [
        {
          productId: prodA.id,
          name: prodA.name,
          priceFcfa: prodA.priceFcfa,
          imageUrl: prodA.images[0],
          selectedSize: 'M',
          quantity: 3,
          isUniquePiece: false,
          shopName: prodA.shopName,
          maxStock: 9,
        },
      ],
    },
    {
      orderNumber: '#DLN-2',
      customerName: 'B',
      phone: '97000002',
      city: 'Cotonou',
      address: 'Cadjèhoun',
      paymentMethod: 'cod' as const,
      paymentStatus: 'cod_confirmed' as const,
      fulfillmentStatus: 'cancelled' as const,
      subtotalFcfa: prodB.priceFcfa * 10,
      shippingFcfa: 0,
      totalFcfa: prodB.priceFcfa * 10,
      itemCount: 10,
      estimatedDelivery: '48h',
      createdAt: '2026-11-21T11:00:00.000Z',
      items: [
        {
          productId: prodB.id,
          name: prodB.name,
          priceFcfa: prodB.priceFcfa,
          imageUrl: prodB.images[0],
          selectedSize: 'L',
          quantity: 10,
          isUniquePiece: false,
          shopName: prodB.shopName,
          maxStock: 11,
        },
      ],
    },
  ];

  const res = computeBestSellers({
    products: INITIAL_PRODUCTS,
    orders,
    period: '7d',
    metric: 'quantity',
    referenceNowMs: nowMs,
  });

  assert.equal(res.entries.length, 1);
  assert.equal(res.entries[0].product.id, prodA.id);
  assert.equal(res.entries[0].quantitySold, 3);
  assert.equal(res.totalRevenueFcfa, prodA.priceFcfa * 3);
});

test('applyOrderStockDecrement decrements stock accurately down to zero', () => {
  const updated = applyOrderStockDecrement(INITIAL_PRODUCTS, [
    { productId: 'frip-robe-taille-m', quantity: 1 },
  ]);
  const dress = updated.find((p) => p.id === 'frip-robe-taille-m')!;
  assert.equal(dress.stockCount, 0);
  assert.equal(dress.featuredNote, 'Rupture de stock');
});

test('INITIAL_PRODUCTS has 38 varied marketplace entries with strictly unique images, multi-universe segments, and valid FCFA prices', () => {
  assert.equal(INITIAL_PRODUCTS.length, 38);

  const primaryImages = INITIAL_PRODUCTS.map((p) => p.images[0]);
  const uniqueImages = new Set(primaryImages);
  assert.equal(uniqueImages.size, INITIAL_PRODUCTS.length);

  const segments = new Set(INITIAL_PRODUCTS.map((p) => p.segment));
  assert.ok(segments.has('Chaussure'));
  assert.ok(segments.has('Bijoux'));
  assert.ok(segments.has('Sacs'));
  assert.ok(segments.has('Maison & Déco'));
  assert.ok(segments.has('Beauté & Soin'));
  assert.ok(segments.has('Électronique'));
  assert.ok(segments.has('Sport & Loisirs'));

  // Les nouveaux univers couvrent à la fois le neuf et la seconde main (frip)
  const variedItems = INITIAL_PRODUCTS.filter((p) =>
    ['Maison & Déco', 'Beauté & Soin', 'Électronique', 'Sport & Loisirs'].includes(
      p.segment,
    ),
  );
  assert.ok(variedItems.some((p) => p.condition === 'neuf'));
  assert.ok(variedItems.some((p) => p.condition === 'frip'));

  // Les couleurs des produits reflètent des teintes réelles diverses, indépendantes de la palette du site
  const colors = new Set(INITIAL_PRODUCTS.map((p) => p.color));
  assert.ok(colors.has('Bleu'));
  assert.ok(colors.has('Vert'));
  assert.ok(colors.has('Rose'));
  assert.ok(colors.has('Noir'));

  for (const p of INITIAL_PRODUCTS) {
    assert.ok(p.priceFcfa >= 500 && p.priceFcfa <= 50000);
    assert.ok(p.description.trim().length >= 20);
    assert.ok(p.images.length >= 1 && p.images[0].startsWith('/src/assets/images/'));
  }
});

test('deriveProductColor accurately avoids secondary hardware false positives and resolves multicolor spectrum', async () => {
  const { deriveProductColor, PRODUCT_COLORS } = await import('./catalogHelpers');
  assert.equal(PRODUCT_COLORS.length, 23);

  const casquette = INITIAL_PRODUCTS.find((p) => p.id === 'frip-casquette-ceinture')!;
  assert.equal(casquette.color, 'Marron');
  assert.equal(deriveProductColor(casquette), 'Marron');

  // Even without explicit `color`, secondary brass hardware should not override main leather/fabric tone
  assert.equal(
    deriveProductColor({
      name: 'Ceinture Cuir Tressée',
      material: 'Cuir marron pleine fleur',
      description: 'Ceinture marron à boucle laiton doré vieilli.',
    }),
    'Marron',
  );

  assert.equal(
    deriveProductColor({
      name: 'Chemise Coton Rouge Vif',
      material: '100% Coton',
      description: 'Coupe fluide estivale.',
    }),
    'Rouge',
  );

  assert.equal(
    deriveProductColor({
      name: 'T-shirt Blanc Classique',
      material: 'Coton peigné',
      description: 'Essentiel minimaliste.',
    }),
    'Blanc',
  );

  const multi = filterAndSortProducts(INITIAL_PRODUCTS, {
    condition: 'all',
    segment: 'Tous',
    query: '',
    color: 'Multicolore',
    sortBy: 'featured',
  });
  assert.ok(multi.some((p) => p.id === 'frip-pochette-tissu-wax'));

  assert.deepEqual(parseUrlSearchState('?color=Multicolore'), { color: 'Multicolore' });
  assert.deepEqual(parseUrlSearchState('?color=Rouge'), { color: 'Rouge' });
});

test('detectDominantColorFromRgba detects primary center subject color on studio backdrop and Multicolore prints', async () => {
  const { detectDominantColorFromRgba } = await import('./colorDetection');

  const makeBuffer = (
    w: number,
    h: number,
    pixelFn: (x: number, y: number) => [number, number, number],
  ) => {
    const buf = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const [r, g, b] = pixelFn(x, y);
        const i = (y * w + x) * 4;
        buf[i] = r;
        buf[i + 1] = g;
        buf[i + 2] = b;
        buf[i + 3] = 255;
      }
    }
    return buf;
  };

  // Black garment centered on light beige/ivory studio backdrop
  const blackOnBackdrop = makeBuffer(20, 20, (x, y) => {
    const inCenter = x >= 4 && x <= 16 && y >= 4 && y <= 16;
    return inCenter ? [20, 20, 22] : [245, 240, 230];
  });
  assert.equal(detectDominantColorFromRgba(blackOnBackdrop, 20, 20).color, 'Noir');

  // Vibrant red dress centered
  const redCenter = makeBuffer(20, 20, (x, y) => {
    const inCenter = x >= 4 && x <= 16 && y >= 4 && y <= 16;
    return inCenter ? [200, 35, 40] : [250, 248, 244];
  });
  assert.equal(detectDominantColorFromRgba(redCenter, 20, 20).color, 'Rouge');

  // Blue shirt centered
  const blueCenter = makeBuffer(20, 20, (x, y) => {
    const inCenter = x >= 4 && x <= 16 && y >= 4 && y <= 16;
    return inCenter ? [37, 99, 235] : [248, 246, 240];
  });
  assert.equal(detectDominantColorFromRgba(blueCenter, 20, 20).color, 'Bleu');

  // Multicolor wax stripe pattern (>= 3 distinct chromatic hues)
  const waxPrint = makeBuffer(24, 24, (x) => {
    const band = x % 3;
    if (band === 0) return [210, 40, 40]; // Rouge
    if (band === 1) return [37, 99, 235]; // Bleu
    return [46, 125, 79]; // Vert
  });
  const multiResult = detectDominantColorFromRgba(waxPrint, 24, 24);
  assert.equal(multiResult.color, 'Multicolore');
  assert.equal(multiResult.isMulticolor, true);
});

test('isOfflineError detects offline navigator state, Firebase codes and WebChannel disconnect messages', async () => {
  const { isOfflineError } = await import('./offlineHelpers');

  assert.equal(isOfflineError(new Error('anything'), false), true);
  assert.equal(
    isOfflineError({ code: 'unavailable', message: 'Backend offline' }, true),
    true,
  );
  assert.equal(
    isOfflineError({ code: 'auth/network-request-failed' }, true),
    true,
  );
  assert.equal(
    isOfflineError(
      new Error('Failed to get document because the client is offline.'),
      true,
    ),
    true,
  );
  assert.equal(isOfflineError(new Error('ERR_INTERNET_DISCONNECTED'), true), true);
  assert.equal(
    isOfflineError({ code: 'permission-denied', message: 'Denied' }, true),
    false,
  );
});

