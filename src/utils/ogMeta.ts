import { INITIAL_PRODUCTS, INITIAL_SHOPS, SEGMENT_VISUALS } from '../data/catalog';
import type { MarketSegment, Product, Shop } from '../types/marketplace';
import { formatPriceFcfa } from './marketplaceLogic';

export interface ResolvedOgMeta {
  title: string;
  description: string;
  url: string;
  canonicalUrl: string;
  imageUrl: string;
  imageType: 'image/jpeg' | 'image/png';
  imageWidth: string;
  imageHeight: string;
  imageAlt: string;
  ogType: 'website' | 'product';
}

export function clampSeoText(text: string, maxLength: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLength) return clean;
  const sliced = clean.slice(0, Math.max(1, maxLength - 1)).trimEnd();
  const lastSpace = sliced.lastIndexOf(' ');
  const base =
    lastSpace > Math.floor(maxLength * 0.55) ? sliced.slice(0, lastSpace) : sliced;
  return `${base}…`;
}

export function toShareImagePath(rawImagePath: string): string {
  if (!rawImagePath) {
    return '/og-image.jpg';
  }
  if (rawImagePath.startsWith('/src/assets/images/') && rawImagePath.endsWith('.jpg')) {
    const filename = rawImagePath.slice('/src/assets/images/'.length);
    return `/og/images/${filename}`;
  }
  return rawImagePath;
}

export function toAbsoluteShareImageUrl(rawImagePath: string, baseUrl: string): string {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  if (
    rawImagePath.startsWith('http://') ||
    rawImagePath.startsWith('https://') ||
    rawImagePath.startsWith('data:')
  ) {
    return rawImagePath;
  }
  const normalizedPath = toShareImagePath(rawImagePath);
  return `${cleanBase}${normalizedPath.startsWith('/') ? '' : '/'}${normalizedPath}`;
}

export function normalizeBaseUrl(
  protoHeader?: string | string[],
  hostHeader?: string | string[],
): string {
  const rawHost = Array.isArray(hostHeader) ? hostHeader[0] : hostHeader;
  const rawProto = Array.isArray(protoHeader) ? protoHeader[0] : protoHeader;
  const host = (rawHost || 'localhost:3000').split(',')[0].trim();
  const defaultProto =
    host.startsWith('localhost') || host.startsWith('127.0.0.1')
      ? 'http'
      : 'https';
  const proto = (rawProto || defaultProto).split(',')[0].trim();
  return `${proto}://${host}`;
}

export function resolveOgMeta(options: {
  requestPath: string;
  baseUrl: string;
  products?: Product[];
}): ResolvedOgMeta {
  const cleanBase = options.baseUrl.replace(/\/+$/, '');
  const products = options.products ?? INITIAL_PRODUCTS;

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(
      options.requestPath.startsWith('http')
        ? options.requestPath
        : `${cleanBase}${options.requestPath.startsWith('/') ? '' : '/'}${options.requestPath}`,
    );
  } catch {
    parsedUrl = new URL(`${cleanBase}/`);
  }

  const pathname = parsedUrl.pathname;
  const search = parsedUrl.searchParams;
  const fullUrl = `${cleanBase}${pathname}${parsedUrl.search}`;

  // Default Site-level OG metadata (Title <= 60 chars, Description <= 160 chars)
  let title = 'Goma | Mode Neuf & Friperie au Bénin';
  let description =
    'Goma (propulsé par Delano Collection), marketplace de vêtements et accessoires neufs et friperie 1er choix au Bénin avec retrait point relais et Mobile Money.';
  let imageUrl = `${cleanBase}/og-image.jpg`;
  const imageType: 'image/jpeg' | 'image/png' = 'image/jpeg';
  let imageWidth = '1200';
  let imageHeight = '630';
  let imageAlt = 'Aperçu officiel de la marketplace Goma au Bénin';
  let ogType: 'website' | 'product' = 'website';

  if (pathname === '/' || pathname === '') {
    title = 'Goma | Mode Neuf & Friperie au Bénin';
    description =
      'Achetez et vendez des pièces neuves d’atelier et friperie 1er choix sur Goma au Bénin avec paiement Mobile Money et retrait point relais.';
  } else if (pathname === '/vitrine' || pathname === '/maison') {
    title = 'Goma — Vitrine éditoriale · Par Delano Collection';
    description =
      'Découvrez la plateforme Goma (propulsée par Delano Collection), ses boutiques partenaires et la marketplace au Bénin.';
  } else if (pathname === '/market' || pathname === '/market/') {
    const etat = search.get('etat');
    title =
      etat === 'neuf'
        ? 'Marketplace Goma (Neuf) · Bénin'
        : 'Marketplace Goma (Friperie) · Bénin';
    description =
      'Achetez et vendez des vêtements neufs et friperie 1er choix sur Goma au Bénin avec paiement Mobile Money.';
  } else if (pathname === '/market/meilleures-ventes') {
    title = 'Meilleures ventes — Marketplace Goma';
    description =
      'Classement officiel des meilleures ventes sur Goma Bénin : pièces plébiscitées, quantités et chiffre d’affaires FCFA.';
  } else if (pathname === '/market/catalogue' || pathname.startsWith('/market/shop/')) {
    const segmentParam = search.get('segment') as Exclude<MarketSegment, 'Tous'> | null;
    if (segmentParam && segmentParam in SEGMENT_VISUALS) {
      const segVisual = SEGMENT_VISUALS[segmentParam];
      title = `Catalogue ${segmentParam} — Marketplace Goma`;
      description = `${segVisual.subtitle} sur la marketplace Goma au Bénin. Paiement Mobile Money & livraison locale.`;
      imageUrl = toAbsoluteShareImageUrl(segVisual.imageUrl, cleanBase);
      imageWidth = '960';
      imageHeight = '720';
      imageAlt = `${segmentParam} — Goma Marketplace Bénin`;
    } else if (search.get('filter') === 'nouveautes') {
      title = 'Nouveautés (14 derniers jours) — Marketplace Goma';
      description =
        'Découvrez les pièces publiées ces 14 derniers jours sur la marketplace Goma au Bénin.';
    } else {
      title = 'Catalogue complet — Marketplace Goma';
      description =
        'Parcourez notre sélection rigoureuse de pièces neuves et friperie validées à Cotonou et Abomey-Calavi.';
    }
  } else if (pathname === '/market/vendor') {
    title = 'Espace Vendeur — Marketplace Goma';
    description =
      'Gérez votre boutique partenaire, votre stock, vos expéditions et vos retraits Mobile Money sur Goma.';
  } else if (pathname === '/admin') {
    title = 'Administration — Marketplace Goma';
    description =
      'Pilotage marketplace Goma : validation des boutiques, modération, commandes et retraits.';
  } else if (pathname === '/market/account') {
    title = 'Mon Dressing & Favoris — Marketplace Goma';
    description = 'Suivez vos favoris, tailles préférées, alertes stock, factures PDF et commandes sur Goma Bénin.';
  } else if (pathname === '/market/login') {
    title = 'Connexion — Marketplace Goma';
    description = 'Connectez-vous à votre espace sur la marketplace Goma au Bénin.';
  } else if (pathname === '/market/cart') {
    title = 'Panier & livraison — Marketplace Goma';
    description = 'Finalisez votre commande Goma par MTN Money, Moov Money ou à la livraison.';
  } else if (pathname.startsWith('/market/product/')) {
    const productId = decodeURIComponent(pathname.slice('/market/product/'.length));
    const product = products.find((p) => p.id === productId);
    const imgParam = Number.parseInt(search.get('img') ?? '0', 10);
    const imgIdx = Number.isFinite(imgParam) && imgParam >= 0 ? imgParam : 0;

    if (product) {
      const activeImg = product.images[imgIdx] ?? product.images[0];
      const suffix = ` — ${formatPriceFcfa(product.priceFcfa)} | Goma`;
      const maxNameLen = Math.max(12, 60 - suffix.length);
      const safeName = clampSeoText(product.name, maxNameLen);
      title = `${safeName}${suffix}`;
      description = `${product.description} · ${product.material} · Tailles : ${product.sizes.join(', ')} · Livraison Bénin.`;
      imageUrl = toAbsoluteShareImageUrl(activeImg, cleanBase);
      imageWidth = '960';
      imageHeight = '720';
      imageAlt = `${product.name} (${formatPriceFcfa(product.priceFcfa)}) — ${product.shopName}`;
      ogType = 'product';
    } else {
      const customTitle = search.get('title');
      const customImg = search.get('imgUrl');
      if (customTitle) {
        title = `${clampSeoText(customTitle, 52)} | Goma`;
      } else {
        title = 'Article introuvable — Marketplace Goma';
        description =
          'Cette pièce n’est plus disponible ou le lien est incorrect. Explorez le catalogue Goma au Bénin.';
      }
      if (
        customImg &&
        (customImg.startsWith('/src/assets/images/') || customImg.startsWith('/og/images/')) &&
        !customImg.includes('..')
      ) {
        imageUrl = toAbsoluteShareImageUrl(customImg, cleanBase);
        imageWidth = '960';
        imageHeight = '720';
        imageAlt = title;
        ogType = 'product';
      }
    }
  }

  return {
    title: clampSeoText(title, 60),
    description: clampSeoText(description, 160),
    url: fullUrl,
    canonicalUrl: fullUrl,
    imageUrl,
    imageType,
    imageWidth,
    imageHeight,
    imageAlt,
    ogType,
  };
}

export function buildRouteJsonLd(options: {
  requestPath: string;
  baseUrl: string;
  products?: Product[];
  shops?: Shop[];
}): Record<string, unknown> {
  const cleanBase = options.baseUrl.replace(/\/+$/, '');
  const products = options.products ?? INITIAL_PRODUCTS;
  const shops = options.shops ?? INITIAL_SHOPS;

  let pathname = '/';
  try {
    const parsed = new URL(
      options.requestPath.startsWith('http')
        ? options.requestPath
        : `${cleanBase}${options.requestPath.startsWith('/') ? '' : '/'}${options.requestPath}`,
    );
    pathname = parsed.pathname;
  } catch {
    pathname = '/';
  }

  const breadcrumbs: Array<{ name: string; item: string }> = [
    { name: 'Accueil', item: `${cleanBase}/` },
  ];

  if (pathname !== '/' && pathname !== '') {
    breadcrumbs.push({ name: 'Marketplace', item: `${cleanBase}/market` });
  }

  if (pathname === '/market/catalogue') {
    breadcrumbs.push({ name: 'Catalogue', item: `${cleanBase}/market/catalogue` });
  } else if (pathname.startsWith('/market/shop/')) {
    const shopId = decodeURIComponent(pathname.slice('/market/shop/'.length));
    const shop = shops.find((s) => s.id === shopId);
    breadcrumbs.push({ name: 'Catalogue', item: `${cleanBase}/market/catalogue` });
    breadcrumbs.push({
      name: shop?.name || 'Boutique partenaire',
      item: `${cleanBase}${pathname}`,
    });
  } else if (pathname === '/market/meilleures-ventes') {
    breadcrumbs.push({
      name: 'Meilleures ventes',
      item: `${cleanBase}/market/meilleures-ventes`,
    });
  } else if (pathname === '/market/cart') {
    breadcrumbs.push({ name: 'Panier', item: `${cleanBase}/market/cart` });
  } else if (pathname === '/market/account') {
    breadcrumbs.push({ name: 'Mon Dressing', item: `${cleanBase}/market/account` });
  } else if (pathname === '/market/login') {
    breadcrumbs.push({ name: 'Connexion', item: `${cleanBase}/market/login` });
  } else if (pathname === '/market/vendor') {
    breadcrumbs.push({ name: 'Espace Vendeur', item: `${cleanBase}/market/vendor` });
  } else if (pathname === '/admin') {
    breadcrumbs.push({ name: 'Administration', item: `${cleanBase}/admin` });
  }

  const graph: Array<Record<string, unknown>> = [];

  if (pathname.startsWith('/market/product/')) {
    const productId = decodeURIComponent(pathname.slice('/market/product/'.length));
    const product = products.find((p) => p.id === productId);
    breadcrumbs.push({ name: 'Catalogue', item: `${cleanBase}/market/catalogue` });
    breadcrumbs.push({
      name: product ? product.name : 'Article introuvable',
      item: `${cleanBase}${pathname}`,
    });

    if (product) {
      graph.push({
        '@type': 'Product',
        name: product.name,
        description: product.description,
        sku: product.reference,
        image: product.images.map((img) => toAbsoluteShareImageUrl(img, cleanBase)),
        brand: {
          '@type': 'Brand',
          name: product.brand || product.shopName,
        },
        offers: {
          '@type': 'Offer',
          url: `${cleanBase}${pathname}`,
          priceCurrency: 'XOF',
          price: product.priceFcfa,
          availability:
            product.stockCount > 0
              ? 'https://schema.org/InStock'
              : 'https://schema.org/OutOfStock',
          itemCondition:
            product.condition === 'neuf'
              ? 'https://schema.org/NewCondition'
              : 'https://schema.org/UsedCondition',
        },
      });
    }
  }

  graph.unshift({
    '@type': 'BreadcrumbList',
    itemListElement: breadcrumbs.map((crumb, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: crumb.name,
      item: crumb.item,
    })),
  });

  return {
    '@context': 'https://schema.org',
    '@graph': graph,
  };
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function upsertMetaTag(
  html: string,
  attrKey: 'name' | 'property',
  attrVal: string,
  content: string,
): string {
  const safeContent = escapeHtmlAttr(content);
  const regex = new RegExp(
    `<meta\\s+[^>]*${attrKey}=["']${attrVal.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["'][^>]*>`,
    'i',
  );
  const replacement = `<meta ${attrKey}="${attrVal}" content="${safeContent}" />`;
  if (regex.test(html)) {
    return html.replace(regex, replacement);
  }
  return html.replace('</head>', `  ${replacement}\n  </head>`);
}

export function injectOgIntoHtml(
  html: string,
  meta: ResolvedOgMeta,
  baseUrl: string,
): string {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  let next = html.replace(/https:\/\/goma-nine\.vercel\.app/g, cleanBase);

  next = next.replace(
    /<title>[\s\S]*?<\/title>/i,
    `<title>${escapeHtmlAttr(meta.title)}</title>`,
  );
  next = next.replace(
    /<link\s+rel=["']canonical["'][^>]*>/i,
    `<link rel="canonical" href="${escapeHtmlAttr(meta.canonicalUrl)}" />`,
  );

  next = upsertMetaTag(next, 'name', 'description', meta.description);
  next = upsertMetaTag(next, 'property', 'og:type', meta.ogType);
  next = upsertMetaTag(next, 'property', 'og:title', meta.title);
  next = upsertMetaTag(next, 'property', 'og:description', meta.description);
  next = upsertMetaTag(next, 'property', 'og:url', meta.url);
  next = upsertMetaTag(next, 'property', 'og:image', meta.imageUrl);
  next = upsertMetaTag(next, 'property', 'og:image:secure_url', meta.imageUrl);
  next = upsertMetaTag(next, 'property', 'og:image:type', meta.imageType);
  next = upsertMetaTag(next, 'property', 'og:image:width', meta.imageWidth);
  next = upsertMetaTag(next, 'property', 'og:image:height', meta.imageHeight);
  next = upsertMetaTag(next, 'property', 'og:image:alt', meta.imageAlt);

  next = upsertMetaTag(next, 'name', 'twitter:title', meta.title);
  next = upsertMetaTag(next, 'name', 'twitter:description', meta.description);
  next = upsertMetaTag(next, 'name', 'twitter:image', meta.imageUrl);

  const dynamicJsonLd = JSON.stringify(
    buildRouteJsonLd({ requestPath: meta.url, baseUrl: cleanBase }),
  ).replace(/</g, '\\u003c');
  const scriptTag = `<script id="goma-dynamic-jsonld" type="application/ld+json">${dynamicJsonLd}</script>`;
  if (/<script\s+id=["']goma-dynamic-jsonld["'][^>]*>[\s\S]*?<\/script>/i.test(next)) {
    next = next.replace(
      /<script\s+id=["']goma-dynamic-jsonld["'][^>]*>[\s\S]*?<\/script>/i,
      scriptTag,
    );
  } else {
    next = next.replace('</head>', `    ${scriptTag}\n  </head>`);
  }

  return next;
}
