// server.ts
import "dotenv/config";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import fs3 from "node:fs";
import { createServer } from "node:http";
import path3 from "node:path";
import { fileURLToPath } from "node:url";

// src/utils/catalogHelpers.ts
var NEW_ARRIVAL_WINDOW_DAYS = 14;
var MS_PER_DAY = 24 * 60 * 60 * 1e3;
var PRODUCT_COLORS = [
  "Noir",
  "Blanc",
  "Ivoire",
  "Gris",
  "Beige",
  "Sable",
  "Marron",
  "Cognac",
  "Argile",
  "Bleu",
  "Indigo",
  "Vert",
  "Olive",
  "Jaune",
  "Moutarde",
  "Orange",
  "Rouge",
  "Bordeaux",
  "Rose",
  "Violet",
  "Dor\xE9",
  "Argent\xE9",
  "Multicolore"
];
var COLOR_KEYWORDS = [
  { color: "Multicolore", pattern: /\b(multicolore|arc-en-ciel|patchwork)\b/i },
  { color: "Noir", pattern: /\b(noir|noire|ébène|ebene)\b/i },
  { color: "Ivoire", pattern: /\b(ivoire|écru|ecru|crème|creme|blanc cassé)\b/i },
  { color: "Blanc", pattern: /\b(blanc|blanche)\b/i },
  { color: "Gris", pattern: /\b(gris|grise|anthracite|chiné|chine)\b/i },
  { color: "Moutarde", pattern: /\b(moutarde|ocre|miel|ambre|ambré|ambrée)\b/i },
  { color: "Jaune", pattern: /\b(jaune|citron|solaire)\b/i },
  { color: "Bordeaux", pattern: /\b(bordeaux|grenat|lie de vin)\b/i },
  { color: "Rouge", pattern: /\b(rouge|carmin|vermillon)\b/i },
  { color: "Rose", pattern: /\b(rose|fuchsia|corail|poudré|poudrée)\b/i },
  { color: "Violet", pattern: /\b(violet|violette|lilas|mauve|prune)\b/i },
  { color: "Orange", pattern: /\b(orange|mandarine|abricot|corail vif)\b/i },
  { color: "Argile", pattern: /\b(argile|terre|terracotta|terre cuite|cuivre)\b/i },
  { color: "Indigo", pattern: /\b(indigo|jean|denim|selvedge|bleu profond)\b/i },
  { color: "Bleu", pattern: /\b(bleu|bleue|cobalt|turquoise|azur|marine)\b/i },
  { color: "Olive", pattern: /\b(olive|kaki|sauge)\b/i },
  { color: "Vert", pattern: /\b(vert|verte|émeraude|emeraude|menthe)\b/i },
  { color: "Cognac", pattern: /\b(cognac|caramel)\b/i },
  { color: "Marron", pattern: /\b(marron|chocolat|brun|brune|café|noisette)\b/i },
  { color: "Beige", pattern: /\b(beige|taupe|grège)\b/i },
  { color: "Sable", pattern: /\b(sable|raphia)\b/i },
  { color: "Dor\xE9", pattern: /\b(doré|dorée|laiton|or\b)\b/i },
  { color: "Argent\xE9", pattern: /\b(argenté|argentée|argent)\b/i }
];
function stripSecondaryHardwareMentions(text) {
  return text.replace(
    /\b(?:à|avec)\s+(?:boucle|fermoir|zip|fermeture\s+éclair|bouton)s?\s+(?:en\s+)?(?:laiton|doré|dorée|argenté|argentée|métal)(?:\s+\w+)?/gi,
    " "
  ).replace(/\bbouclerie\s+(?:en\s+)?(?:laiton|dorée?|argentée?)(?:\s+brossé)?/gi, " ").replace(/\bzip\s+laiton\b/gi, " ");
}
function deriveProductColor(product) {
  if (product.color && PRODUCT_COLORS.includes(product.color)) {
    return product.color;
  }
  const sources = [
    product.name || "",
    stripSecondaryHardwareMentions(product.material || ""),
    stripSecondaryHardwareMentions(product.description || ""),
    `${product.name || ""} ${product.material || ""} ${product.description || ""}`
  ];
  for (const source of sources) {
    for (const entry of COLOR_KEYWORDS) {
      if (entry.pattern.test(source)) {
        return entry.color;
      }
    }
  }
  return "Sable";
}
function derivePickupPointId(shopId) {
  if (shopId === "shop-chic-frip") return "relay-chic-frip-akpakpa";
  if (shopId === "shop-atelier-calavi") return "relay-atelier-calavi";
  return "relay-delano-haie-vive";
}
var DEFAULT_RECENT_PUBLISHED_ISO = new Date(
  Date.now() - 3 * MS_PER_DAY
).toISOString();
var DEFAULT_OLDER_PUBLISHED_ISO = new Date(
  Date.now() - 45 * MS_PER_DAY
).toISOString();
function normalizeProduct(product) {
  const status = product.status ?? "published";
  const publishedAt = product.publishedAt ?? (product.isNewArrival ? DEFAULT_RECENT_PUBLISHED_ISO : DEFAULT_OLDER_PUBLISHED_ISO);
  const updatedAt = product.updatedAt ?? publishedAt;
  return {
    ...product,
    color: deriveProductColor(product),
    pickupPointId: product.pickupPointId ?? derivePickupPointId(product.shopId),
    status,
    publishedAt,
    updatedAt,
    ownerUid: product.ownerUid ?? "seed-admin"
  };
}
function isProductNewArrival(product, referenceNowMs = Date.now()) {
  const normalized = normalizeProduct(product);
  if (normalized.status !== "published") {
    return false;
  }
  const publishedMs = Date.parse(normalized.publishedAt || "");
  if (!Number.isFinite(publishedMs)) {
    return false;
  }
  const ageMs = referenceNowMs - publishedMs;
  return ageMs >= -6e4 && ageMs <= NEW_ARRIVAL_WINDOW_DAYS * MS_PER_DAY;
}

// src/data/catalog.ts
var SEGMENT_VISUALS = {
  Homme: {
    imageUrl: "/src/assets/images/product_chemise_lin_argile_1795348151429.jpg",
    subtitle: "Chemises lin, polos & denim"
  },
  Femme: {
    imageUrl: "/src/assets/images/product_robe_moutarde_1795348151011.jpg",
    subtitle: "Robes, ensembles & tailleurs"
  },
  Chaussure: {
    imageUrl: "/src/assets/images/product_sneakers_sable_1795348151065.jpg",
    subtitle: "Sneakers, sandales, derbies & mules"
  },
  Sacs: {
    imageUrl: "/src/assets/images/prod_sac_bandouliere_ivoire_1795442302858.jpg",
    subtitle: "Cabas cuir, besaces & raphia"
  },
  Bijoux: {
    imageUrl: "/src/assets/images/prod_collier_laiton_marte_1795442301646.jpg",
    subtitle: "Laiton martel\xE9, cr\xE9oles & perles"
  },
  Enfant: {
    imageUrl: "/src/assets/images/product_chemise_enfant_1795346537168.jpg",
    subtitle: "Robes brod\xE9es & ensembles coton"
  },
  Accessoires: {
    imageUrl: "/src/assets/images/product_casquette_atelier_1795348151051.jpg",
    subtitle: "Solaires, casquettes & ceintures"
  }
};
var INITIAL_SHOPS = [
  {
    id: "shop-chic-frip",
    name: "Chic Frip",
    city: "Cotonou \xB7 Akpakpa",
    rating: 4.8,
    reviewCount: 24,
    specialty: "Friperie 1er choix & pi\xE8ces uniques",
    description: "S\xE9lection quotidienne de robes, hauts et denims tri\xE9s \xE0 la main, lav\xE9s et pr\xEAts \xE0 porter \xE0 Cotonou.",
    phone: "+229 01 96 44 20 10",
    verified: true,
    lat: 6.3646,
    lng: 2.4559,
    pickupAddress: "Carrefour Cin\xE9 Concorde, Voie Pav\xE9e, Akpakpa, Cotonou",
    pickupHours: "Lun\u2013Sam \xB7 08h30 \u2013 19h30"
  },
  {
    id: "shop-delano-cotonou",
    name: "Delano Cotonou",
    city: "Cotonou \xB7 Haie Vive",
    rating: 4.9,
    reviewCount: 41,
    specialty: "Pr\xEAt-\xE0-porter neuf & maroquinerie",
    description: "Maison phare Delano Collection au B\xE9nin : coupes structur\xE9es, lins l\xE9gers et cuirs pleine fleur disponibles en point relais.",
    phone: "+229 01 97 00 11 22",
    verified: true,
    lat: 6.3563,
    lng: 2.3991,
    pickupAddress: "Rue 308, R\xE9sidence Les Cocotiers, Haie Vive, Cotonou",
    pickupHours: "Lun\u2013Sam \xB7 09h00 \u2013 20h00"
  },
  {
    id: "shop-atelier-calavi",
    name: "Atelier Calavi",
    city: "Abomey-Calavi",
    rating: 4.7,
    reviewCount: 16,
    specialty: "Denim vintage, chaussures & enfant",
    description: "Boutique locale sp\xE9cialis\xE9e dans les jeans selvedge seconde main, sneakers sable, mocassins cuir et ensembles enfant.",
    phone: "+229 01 95 22 40 15",
    verified: true,
    lat: 6.4479,
    lng: 2.3549,
    pickupAddress: "Face Carrefour IITA / Campus UAC, Abomey-Calavi",
    pickupHours: "Lun\u2013Sam \xB7 09h00 \u2013 19h00"
  }
];
var RAW_INITIAL_PRODUCTS = [
  {
    id: "frip-robe-taille-m",
    reference: "Robe",
    name: "Robe Taille M",
    brand: "Chic Frip",
    shopId: "shop-chic-frip",
    shopName: "Chic Frip",
    condition: "frip",
    segment: "Femme",
    priceFcfa: 500,
    material: "Coton structur\xE9 noir",
    origin: "Friperie 1er choix \xB7 Cotonou",
    sizes: ["M"],
    stockCount: 1,
    isUniquePiece: true,
    isNewArrival: true,
    isBestSeller: false,
    images: ["/src/assets/images/product_robe_noire_1795346536134.jpg"],
    description: "Robe \xE9l\xE9gante et confortable en coton structur\xE9, id\xE9ale pour sublimer votre style au quotidien comme en sortie. Coupe ajust\xE9e et excellente tenue.",
    geoCity: "Cotonou \xB7 Abomey-Calavi",
    paymentMethods: ["mtn_money", "moov_money", "cod", "card"],
    reviews: [
      {
        id: "rev-1",
        author: "S\xE8na K.",
        rating: 5,
        comment: "Tissu impeccable, livraison rapide \xE0 Haie Vive.",
        date: "Il y a 3 jours"
      }
    ],
    featuredNote: "1 seul"
  },
  {
    id: "frip-jeans-homme-1",
    reference: "Jean-104",
    name: "Jeans Coupe Droite Indigo",
    brand: "Atelier Calavi",
    shopId: "shop-atelier-calavi",
    shopName: "Atelier Calavi",
    condition: "frip",
    segment: "Homme",
    priceFcfa: 1770,
    material: "Denim 100% coton \xE9pais",
    origin: "Friperie 1er choix \xB7 Calavi",
    sizes: ["M"],
    stockCount: 1,
    isUniquePiece: true,
    isNewArrival: true,
    isBestSeller: false,
    images: ["/src/assets/images/product_jean_vintage_1795346535535.jpg"],
    description: "Jean indigo authentique patin\xE9 avec soin. Couture renforc\xE9e et coupe droite polyvalente, lav\xE9 et pr\xEAt \xE0 \xEAtre port\xE9.",
    geoCity: "Abomey-Calavi \xB7 Cotonou",
    paymentMethods: ["mtn_money", "moov_money", "cod", "card"],
    reviews: [],
    featuredNote: "1 seul"
  },
  {
    id: "frip-casquette-ceinture",
    reference: "ACC-311",
    name: "Casquette Canvas & Ceinture Tress\xE9e",
    brand: "Atelier Calavi",
    shopId: "shop-atelier-calavi",
    shopName: "Atelier Calavi",
    condition: "frip",
    segment: "Accessoires",
    color: "Marron",
    priceFcfa: 2200,
    material: "Toile coton lav\xE9e & cuir cognac",
    origin: "Friperie s\xE9lectionn\xE9e \xB7 Calavi",
    sizes: ["Unique"],
    stockCount: 1,
    isUniquePiece: true,
    isNewArrival: true,
    isBestSeller: true,
    images: ["/src/assets/images/product_casquette_atelier_1795348151051.jpg"],
    description: "Duo vintage compos\xE9 d\u2019une casquette en toile argile d\xE9lav\xE9e et d\u2019une ceinture en cuir tress\xE9 \xE0 boucle laiton.",
    geoCity: "Abomey-Calavi \xB7 Cotonou",
    paymentMethods: ["mtn_money", "moov_money", "cod"],
    reviews: [],
    featuredNote: "1 seul"
  },
  {
    id: "frip-haut-femme-noir",
    reference: "Top-208",
    name: "Pull Maille Douce Ivoire",
    brand: "Chic Frip",
    shopId: "shop-chic-frip",
    shopName: "Chic Frip",
    condition: "frip",
    segment: "Femme",
    priceFcfa: 1500,
    material: "Maille coton peign\xE9 respirante",
    origin: "Friperie 1er choix \xB7 Cotonou",
    sizes: ["M"],
    stockCount: 1,
    isUniquePiece: true,
    isNewArrival: true,
    isBestSeller: false,
    images: ["/src/assets/images/product_pull_ivoire_1795342524421.jpg"],
    description: "Maille ivoire souple et a\xE9rienne, facile \xE0 associer avec un jean taille haute ou un pantalon pliss\xE9 pour le bureau.",
    geoCity: "Cotonou",
    paymentMethods: ["mtn_money", "moov_money", "cod"],
    reviews: [],
    featuredNote: "1 seul"
  },
  {
    id: "frip-jean-femme-2000",
    reference: "Jean-219",
    name: "Jean Taille Haute Femme",
    brand: "Chic Frip",
    shopId: "shop-chic-frip",
    shopName: "Chic Frip",
    condition: "frip",
    segment: "Femme",
    priceFcfa: 2e3,
    material: "Denim stretch souple",
    origin: "Friperie 1er choix \xB7 Cotonou",
    sizes: ["L"],
    stockCount: 1,
    isUniquePiece: true,
    isNewArrival: false,
    isBestSeller: true,
    images: ["/src/assets/images/prod_jean_femme_haut_1795442302969.jpg"],
    description: "Jean femme taille haute bleu profond sans d\xE9faut, id\xE9al pour la saison s\xE8che comme pour les soir\xE9es fra\xEEches.",
    geoCity: "Cotonou \xB7 Porto-Novo",
    paymentMethods: ["mtn_money", "moov_money", "cod", "card"],
    reviews: [
      {
        id: "rev-2",
        author: "Nad\xE8ge A.",
        rating: 5,
        comment: "Tr\xE8s belle coupe et taille conforme.",
        date: "La semaine derni\xE8re"
      }
    ],
    featuredNote: "1 seul"
  },
  {
    id: "frip-jean-epuise",
    reference: "Jean-092",
    name: "Jeans Selvedge Classique",
    brand: "Atelier Calavi",
    shopId: "shop-atelier-calavi",
    shopName: "Atelier Calavi",
    condition: "frip",
    segment: "Homme",
    priceFcfa: 1770,
    material: "Denim brut lav\xE9",
    origin: "Friperie \xB7 Calavi",
    sizes: ["M"],
    stockCount: 0,
    isUniquePiece: true,
    isNewArrival: false,
    isBestSeller: true,
    images: ["/src/assets/images/prod_jean_selvedge_brut_1795442303742.jpg"],
    description: "Pi\xE8ce tr\xE8s demand\xE9e de la s\xE9lection homme Atelier Calavi en denim selvedge brut. Prochain arrivage pr\xE9vu cette semaine.",
    geoCity: "Abomey-Calavi",
    paymentMethods: ["mtn_money", "moov_money", "cod"],
    reviews: [],
    featuredNote: "Rupture de stock"
  },
  {
    id: "neuf-robe-lin-moutarde",
    reference: "DLN-019",
    name: "Robe Midi Lin Moutarde",
    brand: "Delano Collection",
    shopId: "shop-delano-cotonou",
    shopName: "Delano Cotonou",
    condition: "neuf",
    segment: "Femme",
    priceFcfa: 21500,
    material: "100% Lin & coton biologique",
    origin: "Atelier Delano \xB7 Cotonou",
    sizes: ["S", "M", "L"],
    stockCount: 9,
    isUniquePiece: false,
    isNewArrival: true,
    isBestSeller: true,
    images: ["/src/assets/images/product_robe_moutarde_1795348151011.jpg"],
    description: "Robe midi ceintur\xE9e \xE0 la taille, confectionn\xE9e dans un lin fluide moutarde dor\xE9e pens\xE9 pour le climat c\xF4tier du B\xE9nin.",
    geoCity: "Cotonou \xB7 Abomey-Calavi",
    paymentMethods: ["mtn_money", "moov_money", "cod", "card"],
    reviews: [
      {
        id: "rev-5",
        author: "Chantal M.",
        rating: 5,
        comment: "Tomb\xE9 sublime et couleur fid\xE8le aux photos.",
        date: "Il y a 2 jours"
      }
    ],
    featuredNote: "Neuf"
  },
  {
    id: "neuf-chemise-lin-argile",
    reference: "DLN-024",
    name: "Chemise Col Officier Lin Argile",
    brand: "Delano Collection",
    shopId: "shop-delano-cotonou",
    shopName: "Delano Cotonou",
    condition: "neuf",
    segment: "Homme",
    priceFcfa: 15500,
    material: "Lin lav\xE9 respirant",
    origin: "Atelier Delano \xB7 Cotonou",
    sizes: ["S", "M", "L", "XL"],
    stockCount: 11,
    isUniquePiece: false,
    isNewArrival: true,
    isBestSeller: true,
    images: ["/src/assets/images/product_chemise_lin_argile_1795348151429.jpg"],
    description: "Chemise col officier tiss\xE9e en lin naturel teinte argile br\xFBl\xE9e, l\xE9g\xE8re et \xE9l\xE9gante du bureau aux sorties du soir.",
    geoCity: "Cotonou \xB7 Porto-Novo",
    paymentMethods: ["mtn_money", "moov_money", "cod", "card"],
    reviews: [],
    featuredNote: "Neuf"
  },
  {
    id: "neuf-sneakers-sable",
    reference: "DLN-CH09",
    name: "Sneakers Su\xE8de Sable & Cognac",
    brand: "Atelier Calavi",
    shopId: "shop-atelier-calavi",
    shopName: "Atelier Calavi",
    condition: "neuf",
    segment: "Chaussure",
    priceFcfa: 22e3,
    material: "Su\xE8de souple & empi\xE8cements cuir",
    origin: "Atelier Calavi \xB7 B\xE9nin",
    sizes: ["40", "41", "42", "43", "44"],
    stockCount: 6,
    isUniquePiece: false,
    isNewArrival: true,
    isBestSeller: true,
    images: ["/src/assets/images/product_sneakers_sable_1795348151065.jpg"],
    description: "Baskets basses minimalistes en daim sable et cuir cognac pleine fleur, semelle gomme cousue confortable toute la journ\xE9e.",
    geoCity: "Abomey-Calavi \xB7 Cotonou",
    paymentMethods: ["mtn_money", "moov_money", "cod", "card"],
    reviews: [],
    featuredNote: "Neuf"
  },
  {
    id: "neuf-surchemise-moutarde",
    reference: "DLN-012",
    name: "Surchemise Atelier Moutarde",
    brand: "Delano Collection",
    shopId: "shop-delano-cotonou",
    shopName: "Delano Cotonou",
    condition: "neuf",
    segment: "Homme",
    priceFcfa: 18500,
    material: "Coton biologique 410g",
    origin: "\xC9dition Delano \xB7 Cotonou",
    sizes: ["S", "M", "L"],
    stockCount: 12,
    isUniquePiece: false,
    isNewArrival: true,
    isBestSeller: true,
    images: ["/src/assets/images/product_veste_moutarde_1795342522981.jpg"],
    description: "Toile de coton biologique respirante, teinture min\xE9rale moutarde dor\xE9e et boutons en corne naturelle. Pens\xE9e pour la ville \xE0 Cotonou.",
    geoCity: "Cotonou \xB7 Abomey-Calavi",
    paymentMethods: ["mtn_money", "moov_money", "cod", "card"],
    reviews: [
      {
        id: "rev-3",
        author: "K\xE9vin D.",
        rating: 5,
        comment: "Finitions impeccables, tr\xE8s confortable m\xEAme en apr\xE8s-midi.",
        date: "Il y a 5 jours"
      }
    ],
    featuredNote: "Neuf"
  },
  {
    id: "neuf-manteau-argile",
    reference: "DLN-001",
    name: "Veste Crois\xE9e Argile",
    brand: "Delano Collection",
    shopId: "shop-delano-cotonou",
    shopName: "Delano Cotonou",
    condition: "neuf",
    segment: "Femme",
    priceFcfa: 32e3,
    material: "Laine l\xE9g\xE8re & viscose respirante",
    origin: "Atelier Delano \xB7 Cotonou",
    sizes: ["S", "M", "L", "XL"],
    stockCount: 7,
    isUniquePiece: false,
    isNewArrival: false,
    isBestSeller: true,
    images: ["/src/assets/images/product_manteau_argile_1795342522861.jpg"],
    description: "Coupe structur\xE9e \xE0 double boutonnage teinte argile profonde avec doublure l\xE9g\xE8re adapt\xE9e aux bureaux climatis\xE9s et d\xE9placements.",
    geoCity: "Cotonou \xB7 Porto-Novo",
    paymentMethods: ["mtn_money", "moov_money", "cod", "card"],
    reviews: [],
    featuredNote: "Neuf"
  },
  {
    id: "neuf-mocassins-cuir",
    reference: "DLN-CH04",
    name: "Mocassins Cuir Cognac",
    brand: "Delano Collection",
    shopId: "shop-delano-cotonou",
    shopName: "Delano Cotonou",
    condition: "neuf",
    segment: "Chaussure",
    priceFcfa: 24500,
    material: "Cuir pleine fleur souple",
    origin: "Collection Delano \xB7 Cotonou",
    sizes: ["40", "41", "42", "43", "44"],
    stockCount: 8,
    isUniquePiece: false,
    isNewArrival: false,
    isBestSeller: true,
    images: ["/src/assets/images/product_mocassins_cuir_1795346537039.jpg"],
    description: "Mocassins cousus main en cuir cognac patin\xE9 avec semelle cuir et gomme antid\xE9rapante. Id\xE9als en tenue habill\xE9e ou d\xE9contract\xE9e.",
    geoCity: "Cotonou \xB7 Abomey-Calavi",
    paymentMethods: ["mtn_money", "moov_money", "cod", "card"],
    reviews: [
      {
        id: "rev-4",
        author: "Brice H.",
        rating: 5,
        comment: "Cuir tr\xE8s souple d\xE8s le premier port.",
        date: "Il y a 2 semaines"
      }
    ],
    featuredNote: "Neuf"
  },
  {
    id: "neuf-ensemble-enfant",
    reference: "DLN-EN02",
    name: "Ensemble Lin & Coton Enfant",
    brand: "Atelier Calavi",
    shopId: "shop-atelier-calavi",
    shopName: "Atelier Calavi",
    condition: "neuf",
    segment: "Enfant",
    priceFcfa: 8500,
    material: "100% Coton & lin biologique",
    origin: "Atelier Calavi",
    sizes: ["4 ans", "6 ans", "8 ans", "10 ans"],
    stockCount: 10,
    isUniquePiece: false,
    isNewArrival: true,
    isBestSeller: false,
    images: ["/src/assets/images/product_chemise_enfant_1795346537168.jpg"],
    description: "Chemise col officier teinte moutarde et short \xE9cru l\xE9ger, con\xE7u pour la fra\xEEcheur et la libert\xE9 de mouvement des enfants.",
    geoCity: "Abomey-Calavi \xB7 Cotonou",
    paymentMethods: ["mtn_money", "moov_money", "cod"],
    reviews: [],
    featuredNote: "Neuf"
  },
  {
    id: "neuf-cabas-cognac",
    reference: "DLN-SAC07",
    name: "Cabas Structur\xE9 Cuir Cognac",
    brand: "Delano Collection",
    shopId: "shop-delano-cotonou",
    shopName: "Delano Cotonou",
    condition: "neuf",
    segment: "Sacs",
    priceFcfa: 27e3,
    material: "Cuir tannage v\xE9g\xE9tal",
    origin: "Delano Collection \xB7 Cotonou",
    sizes: ["Unique"],
    stockCount: 4,
    isUniquePiece: false,
    isNewArrival: false,
    isBestSeller: true,
    images: ["/src/assets/images/product_sac_cuir_1795342521974.jpg"],
    description: "Cabas structur\xE9 en cuir cognac avec compartiment ordinateur 14 pouces, poche zipp\xE9e int\xE9rieure et bouclerie laiton bross\xE9.",
    geoCity: "Cotonou \xB7 Ouidah",
    paymentMethods: ["mtn_money", "moov_money", "cod", "card"],
    reviews: [],
    featuredNote: "Neuf"
  },
  {
    id: "neuf-pantalon-terre",
    reference: "DLN-031",
    name: "Pantalon Pliss\xE9 Terre Br\xFBl\xE9e",
    brand: "Delano Collection",
    shopId: "shop-delano-cotonou",
    shopName: "Delano Cotonou",
    condition: "neuf",
    segment: "Homme",
    priceFcfa: 16500,
    material: "Gabardine fluide l\xE9g\xE8re",
    origin: "Delano Collection \xB7 Cotonou",
    sizes: ["38", "40", "42", "44"],
    stockCount: 6,
    isUniquePiece: false,
    isNewArrival: false,
    isBestSeller: true,
    images: ["/src/assets/images/product_pantalon_terre_1795342523637.jpg"],
    description: "Pantalon \xE0 deux pinces taille mi-haute offrant un tomb\xE9 net et a\xE9r\xE9, pens\xE9 pour les journ\xE9es actives au climat c\xF4tier.",
    geoCity: "Cotonou \xB7 Abomey-Calavi",
    paymentMethods: ["mtn_money", "moov_money", "cod", "card"],
    reviews: [],
    featuredNote: "Neuf"
  },
  {
    id: "frip-lunettes-ambre",
    reference: "SOL-018",
    name: "Solaires Ac\xE9tate Ambre",
    brand: "Chic Frip",
    shopId: "shop-chic-frip",
    shopName: "Chic Frip",
    condition: "frip",
    segment: "Accessoires",
    priceFcfa: 3500,
    material: "Ac\xE9tate \xE9caille \xB7 Verres UV400",
    origin: "S\xE9lection vintage \xB7 Cotonou",
    sizes: ["Unique"],
    stockCount: 1,
    isUniquePiece: true,
    isNewArrival: true,
    isBestSeller: false,
    images: ["/src/assets/images/product_lunettes_ambre_1795342523617.jpg"],
    description: "Monture \xE9caille ambr\xE9e v\xE9rifi\xE9e, charni\xE8res serr\xE9es, verres teint\xE9s protection UV400 et \xE9tui souple inclus.",
    geoCity: "Cotonou \xB7 Ouidah",
    paymentMethods: ["mtn_money", "moov_money", "cod"],
    reviews: [],
    featuredNote: "1 seul"
  },
  // --- NOUVELLES GAMMES : CHAUSSURES, BIJOUX, SACS & PIÈCES COMPLÉMENTAIRES ---
  {
    id: "neuf-sandales-cuir-tresse",
    reference: "DLN-CH14",
    name: "Sandales Cuir Tress\xE9 Cotonou",
    brand: "Delano Collection",
    shopId: "shop-delano-cotonou",
    shopName: "Delano Cotonou",
    condition: "neuf",
    segment: "Chaussure",
    priceFcfa: 14500,
    material: "Cuir vachette tress\xE9 main",
    origin: "Artisanat b\xE9ninois \xB7 Cotonou",
    sizes: ["37", "38", "39", "40", "41", "42"],
    stockCount: 9,
    isUniquePiece: false,
    isNewArrival: true,
    isBestSeller: true,
    images: ["/src/assets/images/prod_sandales_cuir_benin_1795442301335.jpg"],
    description: "Sandales plates \xE0 brides tress\xE9es \xE0 la main en cuir cognac souple. Semelle ergonomique doubl\xE9e cuir, id\xE9ales pour la chaleur.",
    geoCity: "Cotonou \xB7 Ouidah \xB7 Abomey-Calavi",
    paymentMethods: ["mtn_money", "moov_money", "cod", "card"],
    reviews: [
      {
        id: "rev-6",
        author: "A\xEFcha B.",
        rating: 5,
        comment: "Tr\xE8s l\xE9g\xE8res et solides, le tressage ne blesse pas le pied.",
        date: "Il y a 4 jours"
      }
    ],
    featuredNote: "Neuf"
  },
  {
    id: "neuf-mules-talon-sable",
    reference: "DLN-CH18",
    name: "Mules \xE0 Talon Bloc Sable",
    brand: "Delano Collection",
    shopId: "shop-delano-cotonou",
    shopName: "Delano Cotonou",
    condition: "neuf",
    segment: "Chaussure",
    priceFcfa: 18e3,
    material: "Daim velours beige sable",
    origin: "Atelier Delano \xB7 Cotonou",
    sizes: ["37", "38", "39", "40", "41"],
    stockCount: 5,
    isUniquePiece: false,
    isNewArrival: true,
    isBestSeller: false,
    images: ["/src/assets/images/prod_escarpins_sable_1795442302025.jpg"],
    description: "Mules \xE9l\xE9gantes \xE0 bout carr\xE9 doux et talon bloc stable de 5 cm en daim sable. Confortables pour les c\xE9r\xE9monies ou le bureau.",
    geoCity: "Cotonou \xB7 Porto-Novo",
    paymentMethods: ["mtn_money", "moov_money", "cod", "card"],
    reviews: [],
    featuredNote: "Neuf"
  },
  {
    id: "frip-derbies-patinees",
    reference: "CH-409",
    name: "Derbies Cuir Patin\xE9 Marron",
    brand: "Atelier Calavi",
    shopId: "shop-atelier-calavi",
    shopName: "Atelier Calavi",
    condition: "frip",
    segment: "Chaussure",
    color: "Marron",
    priceFcfa: 6500,
    material: "Cuir v\xE9ritable patin\xE9 \xB7 Semelle cousue",
    origin: "Friperie 1er choix \xB7 Calavi",
    sizes: ["42"],
    stockCount: 1,
    isUniquePiece: true,
    isNewArrival: false,
    isBestSeller: true,
    images: ["/src/assets/images/prod_derbies_frip_marron_1795442364259.jpg"],
    description: "Paire unique de derbies classiques en cuir marron nourri au baume, semelle propre \xE0 tr\xE8s faible usure et lacets coton cir\xE9s neufs.",
    geoCity: "Abomey-Calavi \xB7 Cotonou",
    paymentMethods: ["mtn_money", "moov_money", "cod"],
    reviews: [],
    featuredNote: "1 seul"
  },
  {
    id: "frip-baskets-cuir-ecru",
    reference: "CH-415",
    name: "Baskets Basses Cuir \xC9cru",
    brand: "Chic Frip",
    shopId: "shop-chic-frip",
    shopName: "Chic Frip",
    condition: "frip",
    segment: "Chaussure",
    priceFcfa: 5500,
    material: "Cuir lisse \xE9cru & semelle gomme",
    origin: "Friperie 1er choix \xB7 Cotonou",
    sizes: ["41"],
    stockCount: 1,
    isUniquePiece: true,
    isNewArrival: true,
    isBestSeller: false,
    images: ["/src/assets/images/prod_baskets_blanches_frip_1795442302858.jpg"],
    description: "Baskets basses \xE9pur\xE9es en cuir blanc cass\xE9, int\xE9rieur propre et d\xE9sinfect\xE9, semelle gomme naturelle intacte.",
    geoCity: "Cotonou \xB7 Abomey-Calavi",
    paymentMethods: ["mtn_money", "moov_money", "cod"],
    reviews: [],
    featuredNote: "1 seul"
  },
  {
    id: "neuf-collier-laiton-benin",
    reference: "DLN-BJ01",
    name: "Collier Plastron Laiton Martel\xE9",
    brand: "Delano Collection",
    shopId: "shop-delano-cotonou",
    shopName: "Delano Cotonou",
    condition: "neuf",
    segment: "Bijoux",
    color: "Dor\xE9",
    priceFcfa: 9500,
    material: "Laiton dor\xE9 martel\xE9 \xE0 la main",
    origin: "Fonderie artisanale \xB7 Cotonou",
    sizes: ["Unique"],
    stockCount: 7,
    isUniquePiece: false,
    isNewArrival: true,
    isBestSeller: true,
    images: ["/src/assets/images/prod_collier_laiton_marte_1795442301646.jpg"],
    description: "Ras-de-cou rigide ouvert en laiton massif martel\xE9 \xE0 la main, trait\xE9 anti-ternissement. Sublime un col rond, un lin ou une robe d\u2019\xE9t\xE9.",
    geoCity: "Cotonou \xB7 Abomey-Calavi \xB7 Porto-Novo",
    paymentMethods: ["mtn_money", "moov_money", "cod", "card"],
    reviews: [
      {
        id: "rev-7",
        author: "Fabiola T.",
        rating: 5,
        comment: "Pi\xE8ce magnifique qui illumine imm\xE9diatement une tenue sobre.",
        date: "Il y a 6 jours"
      }
    ],
    featuredNote: "Neuf"
  },
  {
    id: "neuf-creoles-dorees-argile",
    reference: "DLN-BJ04",
    name: "Cr\xE9oles Dor\xE9es & Perles Argile",
    brand: "Delano Collection",
    shopId: "shop-delano-cotonou",
    shopName: "Delano Cotonou",
    condition: "neuf",
    segment: "Bijoux",
    color: "Dor\xE9",
    priceFcfa: 6500,
    material: "Laiton dor\xE9 mat & perles terre cuite",
    origin: "Atelier Delano \xB7 Cotonou",
    sizes: ["Unique"],
    stockCount: 10,
    isUniquePiece: false,
    isNewArrival: true,
    isBestSeller: false,
    images: ["/src/assets/images/prod_boucles_oreilles_or_1795442302184.jpg"],
    description: "Paire de cr\xE9oles l\xE9g\xE8res orn\xE9es de trois perles sculpt\xE9es en terre cuite argile et anneaux dor\xE9s bross\xE9s, fermoir s\xE9curis\xE9 sans nickel.",
    geoCity: "Cotonou \xB7 Abomey-Calavi",
    paymentMethods: ["mtn_money", "moov_money", "cod"],
    reviews: [],
    featuredNote: "Neuf"
  },
  {
    id: "neuf-jonc-laiton-grave",
    reference: "DLN-BJ07",
    name: "Jonc Ouvert Laiton Grav\xE9",
    brand: "Atelier Calavi",
    shopId: "shop-atelier-calavi",
    shopName: "Atelier Calavi",
    condition: "neuf",
    segment: "Bijoux",
    priceFcfa: 5e3,
    material: "Laiton & cuivre grav\xE9 main",
    origin: "Artisanat local \xB7 Abomey-Calavi",
    sizes: ["Unique"],
    stockCount: 8,
    isUniquePiece: false,
    isNewArrival: false,
    isBestSeller: true,
    images: ["/src/assets/images/prod_bracelet_jonc_cuivre_1795442364988.jpg"],
    description: "Bracelet jonc mixte ajust\xE9 \xE0 la main, finement cisel\xE9 de motifs g\xE9om\xE9triques traditionnels. L\xE9ger et confortable au poignet.",
    geoCity: "Abomey-Calavi \xB7 Cotonou",
    paymentMethods: ["mtn_money", "moov_money", "cod"],
    reviews: [],
    featuredNote: "Neuf"
  },
  {
    id: "frip-collier-perles-ambre",
    reference: "BJ-112",
    name: "Collier Vintage Perles Ambr\xE9es",
    brand: "Chic Frip",
    shopId: "shop-chic-frip",
    shopName: "Chic Frip",
    condition: "frip",
    segment: "Bijoux",
    priceFcfa: 2800,
    material: "Perles verre ambre & fermoir laiton",
    origin: "Chine vintage \xB7 Cotonou",
    sizes: ["Unique"],
    stockCount: 1,
    isUniquePiece: true,
    isNewArrival: true,
    isBestSeller: false,
    images: ["/src/assets/images/prod_parure_perles_verre_1795442302286.jpg"],
    description: "Collier vintage de perles facett\xE9es couleur miel et bois fonc\xE9 mont\xE9es sur fil r\xE9sistant avec fermoir mousqueton en laiton patin\xE9.",
    geoCity: "Cotonou \xB7 Ouidah",
    paymentMethods: ["mtn_money", "moov_money", "cod"],
    reviews: [],
    featuredNote: "1 seul"
  },
  {
    id: "neuf-trio-bagues-laiton",
    reference: "DLN-BJ11",
    name: "Trio de Bagues Ajustables Laiton",
    brand: "Delano Collection",
    shopId: "shop-delano-cotonou",
    shopName: "Delano Cotonou",
    condition: "neuf",
    segment: "Bijoux",
    color: "Dor\xE9",
    priceFcfa: 4500,
    material: "Laiton dor\xE9 bross\xE9 (lot de 3)",
    origin: "Atelier Delano \xB7 Cotonou",
    sizes: ["52", "54", "56"],
    stockCount: 12,
    isUniquePiece: false,
    isNewArrival: true,
    isBestSeller: false,
    images: ["/src/assets/images/prod_bagues_set_dore_1795442301492.jpg"],
    description: "Ensemble de trois bagues fines \xE0 porter en accumulation ou s\xE9par\xE9ment : anneau lisse, anneau martel\xE9 et solitaire discret.",
    geoCity: "Cotonou \xB7 Abomey-Calavi",
    paymentMethods: ["mtn_money", "moov_money", "cod"],
    reviews: [],
    featuredNote: "Neuf"
  },
  {
    id: "neuf-besace-cuir-argile",
    reference: "DLN-SAC12",
    name: "Besace Bandouli\xE8re Cuir Argile",
    brand: "Delano Collection",
    shopId: "shop-delano-cotonou",
    shopName: "Delano Cotonou",
    condition: "neuf",
    segment: "Sacs",
    priceFcfa: 19500,
    material: "Cuir pleine fleur tannage v\xE9g\xE9tal",
    origin: "Atelier Delano \xB7 Cotonou",
    sizes: ["Unique"],
    stockCount: 5,
    isUniquePiece: false,
    isNewArrival: true,
    isBestSeller: true,
    images: ["/src/assets/images/prod_sac_bandouliere_ivoire_1795442302858.jpg"],
    description: "Sac besace \xE0 rabat arrondi avec boucle en laiton vieilli, bandouli\xE8re r\xE9glable et deux compartiments int\xE9rieurs pour t\xE9l\xE9phone et essentiels.",
    geoCity: "Cotonou \xB7 Abomey-Calavi \xB7 Porto-Novo",
    paymentMethods: ["mtn_money", "moov_money", "cod", "card"],
    reviews: [],
    featuredNote: "Neuf"
  },
  {
    id: "neuf-panier-raphia-cuir",
    reference: "DLN-SAC15",
    name: "Panier Raphia Tress\xE9 & Cuir",
    brand: "Atelier Calavi",
    shopId: "shop-atelier-calavi",
    shopName: "Atelier Calavi",
    condition: "neuf",
    segment: "Sacs",
    color: "Sable",
    priceFcfa: 12500,
    material: "Raphia naturel & anses cuir cognac",
    origin: "Vannerie artisanale \xB7 B\xE9nin",
    sizes: ["Unique"],
    stockCount: 8,
    isUniquePiece: false,
    isNewArrival: true,
    isBestSeller: true,
    images: ["/src/assets/images/prod_panier_osier_cuir_1795442364642.jpg"],
    description: "Grand cabas en raphia tress\xE9 serr\xE9 avec coins renforc\xE9s et longues anses d\u2019\xE9paule en cuir rivet\xE9, doublure int\xE9rieure en coton \xE9cru.",
    geoCity: "Cotonou \xB7 Ouidah \xB7 Abomey-Calavi",
    paymentMethods: ["mtn_money", "moov_money", "cod"],
    reviews: [],
    featuredNote: "Neuf"
  },
  {
    id: "frip-pochette-tissu-wax",
    reference: "SAC-204",
    name: "Pochette Zipp\xE9e Coton Tiss\xE9",
    brand: "Chic Frip",
    shopId: "shop-chic-frip",
    shopName: "Chic Frip",
    condition: "frip",
    segment: "Sacs",
    color: "Multicolore",
    priceFcfa: 3e3,
    material: "Coton tiss\xE9 g\xE9om\xE9trique & zip laiton",
    origin: "Pi\xE8ce unique \xB7 Cotonou",
    sizes: ["Unique"],
    stockCount: 1,
    isUniquePiece: true,
    isNewArrival: true,
    isBestSeller: false,
    images: ["/src/assets/images/prod_pochette_soiree_doree_1795442301744.jpg"],
    description: "Pochette structur\xE9e en tissu jacquard ocre et terre cuite avec fermeture \xE9clair laiton robuste. Id\xE9ale en trousse ou pochette de sortie.",
    geoCity: "Cotonou \xB7 Abomey-Calavi",
    paymentMethods: ["mtn_money", "moov_money", "cod"],
    reviews: [],
    featuredNote: "1 seul"
  },
  {
    id: "frip-sac-dos-toile-kaki",
    reference: "SAC-218",
    name: "Sac \xE0 Dos Toile Canvas Vintage",
    brand: "Atelier Calavi",
    shopId: "shop-atelier-calavi",
    shopName: "Atelier Calavi",
    condition: "frip",
    segment: "Sacs",
    priceFcfa: 4800,
    material: "Toile canvas \xE9paisse & sangles cuir",
    origin: "Friperie 1er choix \xB7 Calavi",
    sizes: ["Unique"],
    stockCount: 1,
    isUniquePiece: true,
    isNewArrival: false,
    isBestSeller: true,
    images: ["/src/assets/images/prod_sac_dos_toile_frip_1795442365911.jpg"],
    description: "Sac \xE0 dos robuste format universit\xE9 ou voyage court en toile olive d\xE9perlante, poches lat\xE9rales et sangles cuir en tr\xE8s bon \xE9tat.",
    geoCity: "Abomey-Calavi \xB7 Cotonou \xB7 Parakou",
    paymentMethods: ["mtn_money", "moov_money", "cod"],
    reviews: [],
    featuredNote: "1 seul"
  },
  {
    id: "neuf-ensemble-palazzo-sable",
    reference: "DLN-042",
    name: "Ensemble Tunique & Palazzo Lin Sable",
    brand: "Delano Collection",
    shopId: "shop-delano-cotonou",
    shopName: "Delano Cotonou",
    condition: "neuf",
    segment: "Femme",
    priceFcfa: 24e3,
    material: "100% Lin lav\xE9 naturel",
    origin: "Atelier Delano \xB7 Cotonou",
    sizes: ["S", "M", "L", "XL"],
    stockCount: 6,
    isUniquePiece: false,
    isNewArrival: true,
    isBestSeller: true,
    images: ["/src/assets/images/prod_ensemble_lin_femme_1795442301727.jpg"],
    description: "Ensemble deux pi\xE8ces compos\xE9 d\u2019une tunique sans manches col V et d\u2019un pantalon fluide coupe large. Confort maximal sous forte chaleur.",
    geoCity: "Cotonou \xB7 Abomey-Calavi",
    paymentMethods: ["mtn_money", "moov_money", "cod", "card"],
    reviews: [],
    featuredNote: "Neuf"
  },
  {
    id: "frip-polo-pique-olive",
    reference: "HOM-127",
    name: "Polo Coton Piqu\xE9 Olive Doux",
    brand: "Chic Frip",
    shopId: "shop-chic-frip",
    shopName: "Chic Frip",
    condition: "frip",
    segment: "Homme",
    priceFcfa: 2500,
    material: "Maille piqu\xE9e 100% coton",
    origin: "Friperie 1er choix \xB7 Cotonou",
    sizes: ["L"],
    stockCount: 1,
    isUniquePiece: true,
    isNewArrival: true,
    isBestSeller: false,
    images: ["/src/assets/images/prod_polo_coton_frip_1795442301305.jpg"],
    description: "Polo vert sauge olive en maille piqu\xE9e respirante, col net et boutons effet bois. Aucune trace d\u2019usure.",
    geoCity: "Cotonou \xB7 Porto-Novo",
    paymentMethods: ["mtn_money", "moov_money", "cod"],
    reviews: [],
    featuredNote: "1 seul"
  },
  {
    id: "frip-robe-enfant-brodee",
    reference: "ENF-084",
    name: "Robe Coton Brod\xE9e Enfant",
    brand: "Chic Frip",
    shopId: "shop-chic-frip",
    shopName: "Chic Frip",
    condition: "frip",
    segment: "Enfant",
    priceFcfa: 1800,
    material: "100% Coton l\xE9ger brod\xE9",
    origin: "Friperie 1er choix \xB7 Cotonou",
    sizes: ["6 ans"],
    stockCount: 1,
    isUniquePiece: true,
    isNewArrival: true,
    isBestSeller: false,
    images: ["/src/assets/images/prod_robe_fillette_frip_1795442302981.jpg"],
    description: "Robe fillette coloris cr\xE8me avec plastron brod\xE9 de motifs floraux terracotta et moutarde, boutonnage dos pratique et tissu doux.",
    geoCity: "Cotonou \xB7 Abomey-Calavi",
    paymentMethods: ["mtn_money", "moov_money", "cod"],
    reviews: [],
    featuredNote: "1 seul"
  }
];
var INITIAL_PRODUCTS = RAW_INITIAL_PRODUCTS.map(normalizeProduct);

// src/utils/geoDistance.ts
var BENIN_RELAY_POINTS = [
  {
    id: "relay-delano-haie-vive",
    shopId: "shop-delano-cotonou",
    name: "Point Relais Delano \xB7 Haie Vive",
    city: "Cotonou",
    neighborhood: "Haie Vive",
    address: "Rue 308, R\xE9sidence Les Cocotiers, Haie Vive, Cotonou",
    hours: "Lun\u2013Sam \xB7 09h00 \u2013 20h00",
    phone: "+229 01 97 00 11 22",
    lat: 6.3563,
    lng: 2.3991
  },
  {
    id: "relay-chic-frip-akpakpa",
    shopId: "shop-chic-frip",
    name: "Point Relais Chic Frip \xB7 Akpakpa",
    city: "Cotonou",
    neighborhood: "Akpakpa",
    address: "Carrefour Cin\xE9 Concorde, Voie Pav\xE9e, Akpakpa, Cotonou",
    hours: "Lun\u2013Sam \xB7 08h30 \u2013 19h30",
    phone: "+229 01 96 44 20 10",
    lat: 6.3646,
    lng: 2.4559
  },
  {
    id: "relay-atelier-calavi",
    shopId: "shop-atelier-calavi",
    name: "Point Relais Atelier Calavi \xB7 UAC",
    city: "Abomey-Calavi",
    neighborhood: "Calavi Centre",
    address: "Face Carrefour IITA / Campus UAC, Abomey-Calavi",
    hours: "Lun\u2013Sam \xB7 09h00 \u2013 19h00",
    phone: "+229 01 95 22 40 15",
    lat: 6.4479,
    lng: 2.3549
  }
];
var EARTH_RADIUS_KM = 6371;
function toRadians(degrees) {
  return degrees * Math.PI / 180;
}
function haversineDistanceKm(a, b) {
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const lat1 = toRadians(a.lat);
  const lat2 = toRadians(b.lat);
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  return Math.round(EARTH_RADIUS_KM * c * 10) / 10;
}
function getShopCoordinates(shopId, shops = [], geoCityHint) {
  const matchedShop = shops.find((s) => s.id === shopId);
  if (matchedShop && typeof matchedShop.lat === "number" && typeof matchedShop.lng === "number") {
    return { lat: matchedShop.lat, lng: matchedShop.lng };
  }
  const relay = BENIN_RELAY_POINTS.find((r) => r.shopId === shopId);
  if (relay) {
    return { lat: relay.lat, lng: relay.lng };
  }
  const hint = (geoCityHint || "").toLowerCase();
  if (hint.includes("calavi")) {
    return { lat: 6.4479, lng: 2.3549 };
  }
  if (hint.includes("akpakpa")) {
    return { lat: 6.3646, lng: 2.4559 };
  }
  if (hint.includes("porto")) {
    return { lat: 6.4969, lng: 2.6289 };
  }
  if (hint.includes("ouidah")) {
    return { lat: 6.3631, lng: 2.0851 };
  }
  return { lat: 6.3563, lng: 2.3991 };
}
function computeProductDistanceKm(product, userCoords, shops = []) {
  const targetCoords = typeof product.lat === "number" && typeof product.lng === "number" ? { lat: product.lat, lng: product.lng } : getShopCoordinates(product.shopId, shops, product.geoCity);
  return haversineDistanceKm(userCoords, targetCoords);
}

// src/utils/marketplaceLogic.ts
var FREE_SHIPPING_THRESHOLD_FCFA = 25e3;
var STANDARD_SHIPPING_NOKOUE_FCFA = 1e3;
var STANDARD_SHIPPING_NATIONAL_FCFA = 2e3;
function formatPriceFcfa(amount) {
  const rounded = Math.max(0, Math.round(amount));
  const formatted = new Intl.NumberFormat("fr-FR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(rounded).replace(/\u202f|\u00a0/g, " ");
  return `${formatted} F`;
}
function checkDeliveryByCity(city, subtotalFcfa = 0, deliveryMode = "delivery") {
  if (deliveryMode === "pickup") {
    return {
      deliverable: true,
      city: city || "Cotonou",
      delay: "Pr\xEAt sous 24h en point relais",
      feeFcfa: 0,
      payOnDelivery: true,
      message: "Retrait gratuit (0 F) \xE0 Haie Vive, Akpakpa (Cotonou) ou Atelier Calavi \xB7 Pr\xEAt sous 24h."
    };
  }
  const normalized = city.trim().toLowerCase();
  if (!normalized) {
    return {
      deliverable: false,
      city: "",
      delay: "",
      feeFcfa: 0,
      payOnDelivery: false,
      message: "S\xE9lectionnez une ville pour v\xE9rifier la livraison."
    };
  }
  if (normalized === "cotonou" || normalized === "abomey-calavi") {
    const isFree = subtotalFcfa >= FREE_SHIPPING_THRESHOLD_FCFA;
    const fee = isFree ? 0 : STANDARD_SHIPPING_NOKOUE_FCFA;
    return {
      deliverable: true,
      city,
      delay: "Livraison en 24h \xE0 48h",
      feeFcfa: fee,
      payOnDelivery: true,
      message: isFree ? `Livraison offerte en 48h \xE0 ${city} (d\xE8s ${formatPriceFcfa(FREE_SHIPPING_THRESHOLD_FCFA)}) \xB7 Paiement \xE0 la livraison disponible.` : `Livraison en 48h \xE0 ${city} (${formatPriceFcfa(fee)}, offerte d\xE8s ${formatPriceFcfa(FREE_SHIPPING_THRESHOLD_FCFA)}) \xB7 Retrait gratuit en point relais disponible.`
    };
  }
  if (normalized === "s\xE8m\xE8-kpodji" || normalized === "seme-kpodji" || normalized === "ouidah" || normalized === "porto-novo") {
    const isFree = subtotalFcfa >= FREE_SHIPPING_THRESHOLD_FCFA;
    const fee = isFree ? 0 : STANDARD_SHIPPING_NOKOUE_FCFA;
    return {
      deliverable: true,
      city,
      delay: "Livraison en 48h",
      feeFcfa: fee,
      payOnDelivery: true,
      message: isFree ? `Livraison offerte en 48h \xE0 ${city} \xB7 Paiement \xE0 la livraison disponible.` : `Livraison en 48h \xE0 ${city} (${formatPriceFcfa(fee)}, offerte d\xE8s ${formatPriceFcfa(FREE_SHIPPING_THRESHOLD_FCFA)}) \xB7 Paiement \xE0 la livraison disponible.`
    };
  }
  if (normalized === "parakou") {
    const isFree = subtotalFcfa >= FREE_SHIPPING_THRESHOLD_FCFA * 2;
    const fee = isFree ? 0 : STANDARD_SHIPPING_NATIONAL_FCFA;
    return {
      deliverable: true,
      city,
      delay: "Exp\xE9dition 72h",
      feeFcfa: fee,
      payOnDelivery: false,
      message: `Exp\xE9dition vers ${city} en 72h (${formatPriceFcfa(fee)}) \xB7 Paiement MTN Money, Moov Money ou Carte.`
    };
  }
  return {
    deliverable: false,
    city,
    delay: "",
    feeFcfa: 0,
    payOnDelivery: false,
    message: "Si votre ville n\u2019est pas dans la liste desservie, choisissez le retrait gratuit en point relais \xE0 Cotonou ou Abomey-Calavi."
  };
}
function filterAndSortProducts(products, options) {
  const normalizedQuery = options.query.trim().toLowerCase();
  const nowMs = options.referenceNowMs ?? Date.now();
  const normalizedSizes = (options.sizes ?? []).map((s) => s.trim().toLowerCase()).filter(Boolean);
  const shops = options.shops ?? [];
  const filtered = products.map((raw) => normalizeProduct(raw)).filter((product) => {
    if (product.status === "archived" || product.status === "draft") {
      return false;
    }
    if (options.condition && options.condition !== "all" && product.condition !== options.condition) {
      return false;
    }
    if (options.shopId && product.shopId !== options.shopId) {
      return false;
    }
    if (options.filter === "nouveautes" && !isProductNewArrival(product, nowMs)) {
      return false;
    }
    const matchesSegment = options.segment === "Tous" || product.segment === options.segment;
    if (!matchesSegment) {
      return false;
    }
    if (options.inStockOnly && product.stockCount <= 0) {
      return false;
    }
    if (options.color && options.color !== "all") {
      const prodColor = product.color ?? deriveProductColor(product);
      if (prodColor !== options.color) {
        return false;
      }
    }
    if (typeof options.minPriceFcfa === "number" && Number.isFinite(options.minPriceFcfa) && product.priceFcfa < options.minPriceFcfa) {
      return false;
    }
    if (typeof options.maxPriceFcfa === "number" && Number.isFinite(options.maxPriceFcfa) && options.maxPriceFcfa > 0 && product.priceFcfa > options.maxPriceFcfa) {
      return false;
    }
    if (normalizedSizes.length > 0) {
      const productSizes = product.sizes.map((s) => s.trim().toLowerCase());
      const hasMatch = normalizedSizes.some(
        (wanted) => productSizes.includes(wanted)
      );
      if (!hasMatch) {
        return false;
      }
    }
    if (options.userCoords && typeof options.maxDistanceKm === "number" && Number.isFinite(options.maxDistanceKm) && options.maxDistanceKm > 0) {
      const distanceKm = computeProductDistanceKm(
        product,
        options.userCoords,
        shops
      );
      if (distanceKm > options.maxDistanceKm) {
        return false;
      }
    }
    if (!normalizedQuery) {
      return true;
    }
    const haystack = [
      product.name,
      product.reference,
      product.segment,
      product.condition,
      product.color ?? "",
      product.material,
      product.shopName,
      product.geoCity,
      product.description
    ].join(" ").toLowerCase();
    return haystack.includes(normalizedQuery);
  });
  if (options.sortBy === "price-asc") {
    return [...filtered].sort((a, b) => a.priceFcfa - b.priceFcfa);
  }
  if (options.sortBy === "price-desc") {
    return [...filtered].sort((a, b) => b.priceFcfa - a.priceFcfa);
  }
  if (options.sortBy === "recent") {
    return [...filtered].sort((a, b) => {
      const timeA = Date.parse(a.publishedAt ?? "") || 0;
      const timeB = Date.parse(b.publishedAt ?? "") || 0;
      return timeB - timeA;
    });
  }
  if (options.sortBy === "distance" && options.userCoords) {
    const coords = options.userCoords;
    return [...filtered].sort((a, b) => {
      const distA = computeProductDistanceKm(a, coords, shops);
      const distB = computeProductDistanceKm(b, coords, shops);
      return distA - distB || a.priceFcfa - b.priceFcfa;
    });
  }
  return filtered;
}
function calculateCartTotals(cart, city = "Cotonou", deliveryMode = "delivery") {
  const itemCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const subtotalFcfa = cart.reduce(
    (sum, item) => sum + item.priceFcfa * item.quantity,
    0
  );
  if (itemCount === 0) {
    return {
      itemCount: 0,
      subtotalFcfa: 0,
      shippingFcfa: 0,
      freeShippingRemainingFcfa: FREE_SHIPPING_THRESHOLD_FCFA,
      totalFcfa: 0
    };
  }
  const delivery = checkDeliveryByCity(city, subtotalFcfa, deliveryMode);
  const shippingFcfa = delivery.deliverable ? delivery.feeFcfa : STANDARD_SHIPPING_NOKOUE_FCFA;
  const freeShippingRemainingFcfa = Math.max(
    0,
    FREE_SHIPPING_THRESHOLD_FCFA - subtotalFcfa
  );
  return {
    itemCount,
    subtotalFcfa,
    shippingFcfa,
    freeShippingRemainingFcfa,
    totalFcfa: subtotalFcfa + shippingFcfa
  };
}
function mergeWishlistOnAuth(accountWishlist, guestWishlist) {
  if (guestWishlist.length === 0) {
    return { merged: [...accountWishlist], syncedCount: 0 };
  }
  const existingSet = new Set(accountWishlist);
  let syncedCount = 0;
  const newlyAdded = [];
  for (const id of guestWishlist) {
    if (!existingSet.has(id)) {
      existingSet.add(id);
      newlyAdded.push(id);
      syncedCount += 1;
    }
  }
  return {
    merged: [...newlyAdded, ...accountWishlist],
    syncedCount
  };
}

// src/utils/ogMeta.ts
function clampSeoText(text, maxLength) {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= maxLength) return clean;
  const sliced = clean.slice(0, Math.max(1, maxLength - 1)).trimEnd();
  const lastSpace = sliced.lastIndexOf(" ");
  const base = lastSpace > Math.floor(maxLength * 0.55) ? sliced.slice(0, lastSpace) : sliced;
  return `${base}\u2026`;
}
function toShareImagePath(rawImagePath) {
  if (!rawImagePath) {
    return "/og-image.jpg";
  }
  if (rawImagePath.startsWith("/src/assets/images/") && rawImagePath.endsWith(".jpg")) {
    const filename = rawImagePath.slice("/src/assets/images/".length);
    return `/og/images/${filename}`;
  }
  return rawImagePath;
}
function toAbsoluteShareImageUrl(rawImagePath, baseUrl) {
  const cleanBase = baseUrl.replace(/\/+$/, "");
  if (rawImagePath.startsWith("http://") || rawImagePath.startsWith("https://") || rawImagePath.startsWith("data:")) {
    return rawImagePath;
  }
  const normalizedPath = toShareImagePath(rawImagePath);
  return `${cleanBase}${normalizedPath.startsWith("/") ? "" : "/"}${normalizedPath}`;
}
function normalizeBaseUrl(protoHeader, hostHeader) {
  const rawHost = Array.isArray(hostHeader) ? hostHeader[0] : hostHeader;
  const rawProto = Array.isArray(protoHeader) ? protoHeader[0] : protoHeader;
  const host = (rawHost || "localhost:3000").split(",")[0].trim();
  const defaultProto = host.startsWith("localhost") || host.startsWith("127.0.0.1") ? "http" : "https";
  const proto = (rawProto || defaultProto).split(",")[0].trim();
  return `${proto}://${host}`;
}
function resolveOgMeta(options) {
  const cleanBase = options.baseUrl.replace(/\/+$/, "");
  const products = options.products ?? INITIAL_PRODUCTS;
  let parsedUrl;
  try {
    parsedUrl = new URL(
      options.requestPath.startsWith("http") ? options.requestPath : `${cleanBase}${options.requestPath.startsWith("/") ? "" : "/"}${options.requestPath}`
    );
  } catch {
    parsedUrl = new URL(`${cleanBase}/`);
  }
  const pathname = parsedUrl.pathname;
  const search = parsedUrl.searchParams;
  const fullUrl = `${cleanBase}${pathname}${parsedUrl.search}`;
  let title = "Goma \u2014 Delano Collection | Mode Neuf & Friperie au B\xE9nin";
  let description = "DELANO COLLECTION, votre marketplace de v\xEAtements et accessoires neufs et friperie 1er choix au B\xE9nin avec retrait point relais et Mobile Money.";
  let imageUrl = `${cleanBase}/og-image.jpg`;
  const imageType = "image/jpeg";
  let imageWidth = "1200";
  let imageHeight = "630";
  let imageAlt = "Aper\xE7u officiel de la marketplace Goma \u2014 Delano Collection B\xE9nin";
  let ogType = "website";
  if (pathname === "/" || pathname === "") {
    title = "Goma \u2014 Delano Collection \xB7 Vitrine \xE9ditoriale";
    description = "D\xE9couvrez l\u2019univers de la maison Goma, ses collections Delano Collection et la marketplace au B\xE9nin.";
  } else if (pathname === "/market" || pathname === "/market/") {
    const etat = search.get("etat");
    title = etat === "neuf" ? "Marketplace Goma (Neuf) \xB7 Delano Collection" : "Marketplace Goma (Friperie) \xB7 Delano Collection";
    description = "Achetez et vendez des v\xEAtements neufs et friperie 1er choix au B\xE9nin avec paiement Mobile Money.";
  } else if (pathname === "/market/meilleures-ventes") {
    title = "Meilleures ventes \u2014 Marketplace Goma";
    description = "Classement officiel des meilleures ventes sur Goma B\xE9nin : pi\xE8ces pl\xE9biscit\xE9es, quantit\xE9s et chiffre d\u2019affaires FCFA.";
  } else if (pathname === "/market/catalogue" || pathname.startsWith("/market/shop/")) {
    const segmentParam = search.get("segment");
    if (segmentParam && segmentParam in SEGMENT_VISUALS) {
      const segVisual = SEGMENT_VISUALS[segmentParam];
      title = `Catalogue ${segmentParam} \u2014 Marketplace Goma`;
      description = `${segVisual.subtitle} sur Goma \u2014 Delano Collection au B\xE9nin. Paiement Mobile Money & livraison locale.`;
      imageUrl = toAbsoluteShareImageUrl(segVisual.imageUrl, cleanBase);
      imageWidth = "960";
      imageHeight = "720";
      imageAlt = `${segmentParam} \u2014 Goma Marketplace B\xE9nin`;
    } else if (search.get("filter") === "nouveautes") {
      title = "Nouveaut\xE9s (14 derniers jours) \u2014 Marketplace Goma";
      description = "D\xE9couvrez les pi\xE8ces publi\xE9es ces 14 derniers jours sur Goma \u2014 Delano Collection au B\xE9nin.";
    } else {
      title = "Catalogue complet \u2014 Marketplace Goma";
      description = "Parcourez notre s\xE9lection rigoureuse de pi\xE8ces neuves et friperie valid\xE9es \xE0 Cotonou et Abomey-Calavi.";
    }
  } else if (pathname === "/market/vendor") {
    title = "Espace Vendeur \u2014 Marketplace Goma";
    description = "G\xE9rez votre boutique partenaire, votre stock, vos exp\xE9ditions et vos retraits Mobile Money sur Goma.";
  } else if (pathname === "/admin") {
    title = "Administration \u2014 Marketplace Goma";
    description = "Pilotage marketplace Goma : validation des boutiques, mod\xE9ration, commandes et retraits.";
  } else if (pathname === "/market/account") {
    title = "Mon Dressing & Favoris \u2014 Marketplace Goma";
    description = "Suivez vos favoris, tailles pr\xE9f\xE9r\xE9es, alertes stock, factures PDF et commandes sur Goma B\xE9nin.";
  } else if (pathname === "/market/login") {
    title = "Connexion \u2014 Marketplace Goma";
    description = "Connectez-vous \xE0 votre espace Goma \u2014 Delano Collection.";
  } else if (pathname === "/market/cart") {
    title = "Panier & livraison \u2014 Marketplace Goma";
    description = "Finalisez votre commande Goma par MTN Money, Moov Money ou \xE0 la livraison.";
  } else if (pathname.startsWith("/market/product/")) {
    const productId = decodeURIComponent(pathname.slice("/market/product/".length));
    const product = products.find((p) => p.id === productId);
    const imgParam = Number.parseInt(search.get("img") ?? "0", 10);
    const imgIdx = Number.isFinite(imgParam) && imgParam >= 0 ? imgParam : 0;
    if (product) {
      const activeImg = product.images[imgIdx] ?? product.images[0];
      const suffix = ` \u2014 ${formatPriceFcfa(product.priceFcfa)} | Goma`;
      const maxNameLen = Math.max(12, 60 - suffix.length);
      const safeName = clampSeoText(product.name, maxNameLen);
      title = `${safeName}${suffix}`;
      description = `${product.description} \xB7 ${product.material} \xB7 Tailles : ${product.sizes.join(", ")} \xB7 Livraison B\xE9nin.`;
      imageUrl = toAbsoluteShareImageUrl(activeImg, cleanBase);
      imageWidth = "960";
      imageHeight = "720";
      imageAlt = `${product.name} (${formatPriceFcfa(product.priceFcfa)}) \u2014 ${product.shopName}`;
      ogType = "product";
    } else {
      const customTitle = search.get("title");
      const customImg = search.get("imgUrl");
      if (customTitle) {
        title = `${clampSeoText(customTitle, 52)} | Goma`;
      } else {
        title = "Article introuvable \u2014 Marketplace Goma";
        description = "Cette pi\xE8ce n\u2019est plus disponible ou le lien est incorrect. Explorez le catalogue Goma au B\xE9nin.";
      }
      if (customImg && (customImg.startsWith("/src/assets/images/") || customImg.startsWith("/og/images/")) && !customImg.includes("..")) {
        imageUrl = toAbsoluteShareImageUrl(customImg, cleanBase);
        imageWidth = "960";
        imageHeight = "720";
        imageAlt = title;
        ogType = "product";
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
    ogType
  };
}
function buildRouteJsonLd(options) {
  const cleanBase = options.baseUrl.replace(/\/+$/, "");
  const products = options.products ?? INITIAL_PRODUCTS;
  const shops = options.shops ?? INITIAL_SHOPS;
  let pathname = "/";
  try {
    const parsed2 = new URL(
      options.requestPath.startsWith("http") ? options.requestPath : `${cleanBase}${options.requestPath.startsWith("/") ? "" : "/"}${options.requestPath}`
    );
    pathname = parsed2.pathname;
  } catch {
    pathname = "/";
  }
  const breadcrumbs = [
    { name: "Accueil", item: `${cleanBase}/` }
  ];
  if (pathname !== "/" && pathname !== "") {
    breadcrumbs.push({ name: "Marketplace", item: `${cleanBase}/market` });
  }
  if (pathname === "/market/catalogue") {
    breadcrumbs.push({ name: "Catalogue", item: `${cleanBase}/market/catalogue` });
  } else if (pathname.startsWith("/market/shop/")) {
    const shopId = decodeURIComponent(pathname.slice("/market/shop/".length));
    const shop = shops.find((s) => s.id === shopId);
    breadcrumbs.push({ name: "Catalogue", item: `${cleanBase}/market/catalogue` });
    breadcrumbs.push({
      name: shop?.name || "Boutique partenaire",
      item: `${cleanBase}${pathname}`
    });
  } else if (pathname === "/market/meilleures-ventes") {
    breadcrumbs.push({
      name: "Meilleures ventes",
      item: `${cleanBase}/market/meilleures-ventes`
    });
  } else if (pathname === "/market/cart") {
    breadcrumbs.push({ name: "Panier", item: `${cleanBase}/market/cart` });
  } else if (pathname === "/market/account") {
    breadcrumbs.push({ name: "Mon Dressing", item: `${cleanBase}/market/account` });
  } else if (pathname === "/market/login") {
    breadcrumbs.push({ name: "Connexion", item: `${cleanBase}/market/login` });
  } else if (pathname === "/market/vendor") {
    breadcrumbs.push({ name: "Espace Vendeur", item: `${cleanBase}/market/vendor` });
  } else if (pathname === "/admin") {
    breadcrumbs.push({ name: "Administration", item: `${cleanBase}/admin` });
  }
  const graph = [];
  if (pathname.startsWith("/market/product/")) {
    const productId = decodeURIComponent(pathname.slice("/market/product/".length));
    const product = products.find((p) => p.id === productId);
    breadcrumbs.push({ name: "Catalogue", item: `${cleanBase}/market/catalogue` });
    breadcrumbs.push({
      name: product ? product.name : "Article introuvable",
      item: `${cleanBase}${pathname}`
    });
    if (product) {
      graph.push({
        "@type": "Product",
        name: product.name,
        description: product.description,
        sku: product.reference,
        image: product.images.map((img) => toAbsoluteShareImageUrl(img, cleanBase)),
        brand: {
          "@type": "Brand",
          name: product.brand || product.shopName
        },
        offers: {
          "@type": "Offer",
          url: `${cleanBase}${pathname}`,
          priceCurrency: "XOF",
          price: product.priceFcfa,
          availability: product.stockCount > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
          itemCondition: product.condition === "neuf" ? "https://schema.org/NewCondition" : "https://schema.org/UsedCondition"
        }
      });
    }
  }
  graph.unshift({
    "@type": "BreadcrumbList",
    itemListElement: breadcrumbs.map((crumb, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: crumb.name,
      item: crumb.item
    }))
  });
  return {
    "@context": "https://schema.org",
    "@graph": graph
  };
}
function escapeHtmlAttr(value) {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function upsertMetaTag(html, attrKey, attrVal, content) {
  const safeContent = escapeHtmlAttr(content);
  const regex = new RegExp(
    `<meta\\s+[^>]*${attrKey}=["']${attrVal.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}["'][^>]*>`,
    "i"
  );
  const replacement = `<meta ${attrKey}="${attrVal}" content="${safeContent}" />`;
  if (regex.test(html)) {
    return html.replace(regex, replacement);
  }
  return html.replace("</head>", `  ${replacement}
  </head>`);
}
function injectOgIntoHtml(html, meta, baseUrl) {
  const cleanBase = baseUrl.replace(/\/+$/, "");
  let next = html.replace(/https:\/\/goma-nine\.vercel\.app/g, cleanBase);
  next = next.replace(
    /<title>[\s\S]*?<\/title>/i,
    `<title>${escapeHtmlAttr(meta.title)}</title>`
  );
  next = next.replace(
    /<link\s+rel=["']canonical["'][^>]*>/i,
    `<link rel="canonical" href="${escapeHtmlAttr(meta.canonicalUrl)}" />`
  );
  next = upsertMetaTag(next, "name", "description", meta.description);
  next = upsertMetaTag(next, "property", "og:type", meta.ogType);
  next = upsertMetaTag(next, "property", "og:title", meta.title);
  next = upsertMetaTag(next, "property", "og:description", meta.description);
  next = upsertMetaTag(next, "property", "og:url", meta.url);
  next = upsertMetaTag(next, "property", "og:image", meta.imageUrl);
  next = upsertMetaTag(next, "property", "og:image:secure_url", meta.imageUrl);
  next = upsertMetaTag(next, "property", "og:image:type", meta.imageType);
  next = upsertMetaTag(next, "property", "og:image:width", meta.imageWidth);
  next = upsertMetaTag(next, "property", "og:image:height", meta.imageHeight);
  next = upsertMetaTag(next, "property", "og:image:alt", meta.imageAlt);
  next = upsertMetaTag(next, "name", "twitter:title", meta.title);
  next = upsertMetaTag(next, "name", "twitter:description", meta.description);
  next = upsertMetaTag(next, "name", "twitter:image", meta.imageUrl);
  const dynamicJsonLd = JSON.stringify(
    buildRouteJsonLd({ requestPath: meta.url, baseUrl: cleanBase })
  ).replace(/</g, "\\u003c");
  const scriptTag = `<script id="goma-dynamic-jsonld" type="application/ld+json">${dynamicJsonLd}</script>`;
  if (/<script\s+id=["']goma-dynamic-jsonld["'][^>]*>[\s\S]*?<\/script>/i.test(next)) {
    next = next.replace(
      /<script\s+id=["']goma-dynamic-jsonld["'][^>]*>[\s\S]*?<\/script>/i,
      scriptTag
    );
  } else {
    next = next.replace("</head>", `    ${scriptTag}
  </head>`);
  }
  return next;
}

// api/_firebaseAuth.ts
import fs from "node:fs";
import path from "node:path";
import { getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
function readProjectId() {
  if (process.env.FIREBASE_PROJECT_ID) {
    return process.env.FIREBASE_PROJECT_ID;
  }
  const configPath = path.resolve(process.cwd(), "firebase-applet-config.json");
  if (fs.existsSync(configPath)) {
    try {
      const parsed2 = JSON.parse(fs.readFileSync(configPath, "utf-8"));
      if (parsed2.projectId) return parsed2.projectId;
    } catch {
    }
  }
  return "gen-lang-client-0415070795";
}
function getFirebaseAdminAuth() {
  if (getApps().length === 0) {
    initializeApp({
      projectId: readProjectId()
    });
  }
  return getAuth();
}
async function verifyFirebaseBearerToken(authHeader) {
  const raw = Array.isArray(authHeader) ? authHeader[0] : authHeader;
  if (!raw || !raw.startsWith("Bearer ")) {
    return null;
  }
  const token = raw.slice("Bearer ".length).trim();
  if (!token) {
    return null;
  }
  try {
    return await getFirebaseAdminAuth().verifyIdToken(token);
  } catch {
    return null;
  }
}

// api/uploads/product-image.ts
import crypto from "node:crypto";
import fs2 from "node:fs";
import path2 from "node:path";
var MAX_BYTES = 512 * 1024;
function detectMimeByMagicBytes(buf) {
  if (buf.length < 12) return null;
  if (buf[0] === 255 && buf[1] === 216 && buf[2] === 255) {
    return "jpg";
  }
  if (buf[0] === 137 && buf[1] === 80 && buf[2] === 78 && buf[3] === 71) {
    return "png";
  }
  if (buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP") {
    return "webp";
  }
  return null;
}
async function processProductImageUpload(params) {
  const match = params.dataUrl.trim().match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    throw new Error("Format image invalide. Formats autoris\xE9s : JPG, PNG, WebP.");
  }
  const buffer = Buffer.from(match[2], "base64");
  if (buffer.length === 0 || buffer.length > MAX_BYTES) {
    throw new Error("Image trop volumineuse (maximum 512 Ko apr\xE8s compression).");
  }
  const ext = detectMimeByMagicBytes(buffer);
  if (!ext) {
    throw new Error("En-t\xEAte binaire image non reconnu ou corrompu.");
  }
  const safeUidPrefix = params.uid.replace(/[^a-z0-9]/gi, "").slice(0, 10) || "usr";
  const safeFilename = `${safeUidPrefix}-${crypto.randomUUID()}.${ext}`;
  const uploadsDir = path2.resolve(
    params.publicRoot ?? path2.resolve(process.cwd(), "public"),
    "uploads",
    "products"
  );
  const destinationPath = path2.resolve(uploadsDir, safeFilename);
  if (!destinationPath.startsWith(uploadsDir + path2.sep)) {
    throw new Error("Chemin de destination invalide.");
  }
  try {
    fs2.mkdirSync(uploadsDir, { recursive: true });
    fs2.writeFileSync(destinationPath, buffer);
    return {
      url: `/uploads/products/${safeFilename}`,
      storage: "disk"
    };
  } catch {
    return {
      url: params.dataUrl.trim(),
      storage: "inline-compressed"
    };
  }
}

// api/fedapay/checkout.ts
function getFedaPayApiBase() {
  return process.env.FEDAPAY_ENV === "live" ? "https://api.fedapay.com/v1" : "https://sandbox-api.fedapay.com/v1";
}
async function createFedaPayCheckoutSession(params) {
  const secretKey = process.env.FEDAPAY_SECRET_KEY;
  if (!secretKey || secretKey.startsWith("MY_")) {
    return {
      mode: "preview_pending",
      message: "Passerelle FedaPay en attente de cl\xE9 serveur (FEDAPAY_SECRET_KEY). Commande enregistr\xE9e au statut pending."
    };
  }
  const base = getFedaPayApiBase();
  const txRes = await fetch(`${base}/transactions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secretKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      description: `Commande Goma ${params.orderNumber}`,
      amount: Math.max(100, Math.round(params.amountFcfa)),
      currency: { iso: "XOF" },
      callback_url: params.callbackUrl,
      customer: {
        firstname: params.customerName.split(" ")[0] || "Client",
        lastname: params.customerName.split(" ").slice(1).join(" ") || "Goma",
        email: params.customerEmail || "client@goma.bj",
        phone_number: {
          number: params.phone,
          country: "bj"
        }
      },
      custom_metadata: {
        orderNumber: params.orderNumber
      }
    })
  });
  const txJson = await txRes.json();
  const txId = String(txJson.v1?.transaction?.id ?? txJson.id ?? "");
  if (!txRes.ok || !txId) {
    throw new Error(txJson.message || "Cr\xE9ation de transaction FedaPay refus\xE9e.");
  }
  const tokenRes = await fetch(`${base}/transactions/${encodeURIComponent(txId)}/token`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secretKey}`,
      "Content-Type": "application/json"
    }
  });
  const tokenJson = await tokenRes.json();
  if (!tokenRes.ok || !tokenJson.url) {
    throw new Error("Impossible d\u2019obtenir le lien de paiement FedaPay.");
  }
  return {
    mode: "fedapay",
    transactionId: txId,
    checkoutUrl: tokenJson.url
  };
}

// api/orders/verify.ts
async function verifyFedaPayTransaction(transactionId) {
  const secretKey = process.env.FEDAPAY_SECRET_KEY;
  if (!secretKey || secretKey.startsWith("MY_")) {
    return {
      verified: false,
      status: "unconfigured",
      transactionId,
      message: "FEDAPAY_SECRET_KEY non configur\xE9e c\xF4t\xE9 serveur."
    };
  }
  const base = process.env.FEDAPAY_ENV === "live" ? "https://api.fedapay.com/v1" : "https://sandbox-api.fedapay.com/v1";
  const res = await fetch(`${base}/transactions/${encodeURIComponent(transactionId)}`, {
    headers: {
      Authorization: `Bearer ${secretKey}`
    }
  });
  if (!res.ok) {
    return {
      verified: false,
      status: "error",
      transactionId,
      message: "Transaction introuvable aupr\xE8s de FedaPay."
    };
  }
  const data = await res.json();
  const status = String(data.v1?.transaction?.status ?? data.status ?? "unknown");
  return {
    verified: status === "approved" || status === "transferred",
    status,
    transactionId
  };
}

// api/webhooks/fedapay.ts
import crypto2 from "node:crypto";
function verifyFedaPayWebhookSignature(rawBody, signatureHeader, secret) {
  if (!secret || secret.startsWith("MY_")) {
    return false;
  }
  const rawSig = Array.isArray(signatureHeader) ? signatureHeader[0] : signatureHeader;
  if (!rawSig) return false;
  let providedHex = rawSig.trim();
  let signedPayload = rawBody;
  if (rawSig.includes("s=")) {
    const parts = Object.fromEntries(
      rawSig.split(",").map((p) => {
        const [k, v] = p.split("=");
        return [k?.trim(), v?.trim()];
      })
    );
    if (!parts.s) return false;
    providedHex = parts.s;
    if (parts.t) {
      signedPayload = `${parts.t}.${Buffer.isBuffer(rawBody) ? rawBody.toString("utf-8") : rawBody}`;
    }
  }
  const expectedHex = crypto2.createHmac("sha256", secret).update(signedPayload).digest("hex");
  const a = Buffer.from(providedHex, "hex");
  const b = Buffer.from(expectedHex, "hex");
  if (a.length === 0 || a.length !== b.length) return false;
  return crypto2.timingSafeEqual(a, b);
}

// api/notifications/order-confirmation.ts
function escapeHtml(value) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
async function sendOrderConfirmationEmail(params) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey || apiKey.startsWith("MY_")) {
    return { sent: false, skipped: true };
  }
  const fromEmail = process.env.RESEND_FROM_EMAIL || "Goma Delano Collection <commandes@goma.bj>";
  const modeLabel = params.deliveryMode === "pickup" ? "Retrait gratuit en boutique (Cotonou Haie Vive / Atelier Calavi)" : `Livraison \xE0 ${params.city}`;
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      from: fromEmail,
      to: [params.toEmail],
      subject: `Confirmation de commande ${params.orderNumber} \u2014 Goma`,
      html: `<div style="font-family:sans-serif;color:#201F1C;line-height:1.5">
        <h2>Merci ${escapeHtml(params.customerName)},</h2>
        <p>Votre commande <strong>${escapeHtml(params.orderNumber)}</strong> d'un montant total de <strong>${Math.round(params.totalFcfa)} FCFA</strong> a bien \xE9t\xE9 enregistr\xE9e.</p>
        <p>Mode choisi : ${escapeHtml(modeLabel)}.</p>
        <p>Suivez l'avancement depuis votre Espace Client sur Goma \u2014 Delano Collection.</p>
      </div>`
    })
  });
  if (!res.ok) {
    return { sent: false, error: "Resend API refused request" };
  }
  return { sent: true };
}

// backend/config/env.ts
import crypto3 from "node:crypto";
import { z } from "zod";
var ServerEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3e3),
  APP_URL: z.string().optional().default(""),
  CORS_ORIGIN: z.string().optional().default(""),
  DATABASE_URL: z.string().optional().default(""),
  DATABASE_SSL: z.string().optional().default("true"),
  SUPABASE_URL: z.string().optional().default(""),
  SUPABASE_ANON_KEY: z.string().optional().default(""),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional().default(""),
  SUPABASE_JWT_SECRET: z.string().optional().default(""),
  JWT_SECRET: z.string().optional().default(""),
  JWT_ISSUER: z.string().optional().default("goma-delano-api"),
  UPSTASH_REDIS_REST_URL: z.string().optional().default(""),
  UPSTASH_REDIS_REST_TOKEN: z.string().optional().default(""),
  FEDAPAY_ENV: z.enum(["sandbox", "live"]).default("sandbox"),
  FEDAPAY_SECRET_KEY: z.string().optional().default(""),
  FEDAPAY_WEBHOOK_SECRET: z.string().optional().default(""),
  RESEND_API_KEY: z.string().optional().default(""),
  RESEND_FROM_EMAIL: z.string().optional().default("commandes@goma.bj"),
  AFRICASTALKING_API_KEY: z.string().optional().default(""),
  AFRICASTALKING_USERNAME: z.string().optional().default(""),
  AFRICASTALKING_SENDER_ID: z.string().optional().default("GOMA")
});
var parsed = ServerEnvSchema.safeParse(process.env);
var rawEnv = parsed.success ? parsed.data : ServerEnvSchema.parse({});
var runtimeEphemeralSecret = crypto3.randomBytes(32).toString("hex");
var BOOTSTRAP_SUPER_ADMIN_EMAIL = "gil412615@gmail.com";
var serverEnv = {
  ...rawEnv,
  effectiveJwtSecret: rawEnv.JWT_SECRET.trim().length >= 16 ? rawEnv.JWT_SECRET.trim() : runtimeEphemeralSecret,
  hasDatabaseUrl: Boolean(rawEnv.DATABASE_URL.trim()),
  hasUpstashRedis: Boolean(
    rawEnv.UPSTASH_REDIS_REST_URL.trim() && rawEnv.UPSTASH_REDIS_REST_TOKEN.trim()
  ),
  hasSupabase: Boolean(rawEnv.SUPABASE_URL.trim()),
  allowedCorsOrigins: rawEnv.CORS_ORIGIN.split(",").map((s) => s.trim()).filter(Boolean)
};

// backend/middleware/auth.ts
import crypto5 from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { SignJWT, jwtVerify } from "jose";

// backend/services/db.ts
import { Pool } from "pg";
var pgPool = null;
function hasPostgresConfigured() {
  return serverEnv.hasDatabaseUrl;
}
function getPgPool() {
  if (!serverEnv.hasDatabaseUrl) {
    throw new Error("DATABASE_URL non configur\xE9e.");
  }
  if (!pgPool) {
    const useSsl = serverEnv.DATABASE_SSL !== "false";
    pgPool = new Pool({
      connectionString: serverEnv.DATABASE_URL,
      max: 12,
      idleTimeoutMillis: 3e4,
      connectionTimeoutMillis: 1e4,
      ...useSsl ? { ssl: { rejectUnauthorized: false } } : {}
    });
  }
  return pgPool;
}
async function withPgTransaction(fn) {
  const pool = getPgPool();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}
async function checkDatabaseHealth() {
  if (!hasPostgresConfigured()) {
    return {
      connected: true,
      engine: "preview-memory"
    };
  }
  try {
    const pool = getPgPool();
    const res = await pool.query(
      "SELECT PostGIS_Version() AS version"
    );
    return {
      connected: true,
      engine: "postgresql-postgis",
      postgisVersion: res.rows[0]?.version
    };
  } catch {
    return {
      connected: false,
      engine: "postgresql-postgis"
    };
  }
}
function buildNearbyRelayPointsQuery(params) {
  const radiusMeters = Math.max(500, Math.round(params.radiusKm * 1e3));
  return {
    text: `
      SELECT
        id,
        shop_id AS "shopId",
        name,
        city,
        neighborhood,
        address,
        hours,
        phone,
        lat,
        lng,
        ROUND((ST_Distance(location, ST_SetSRID(ST_MakePoint($2, $1), 4326)::geography) / 1000.0)::numeric, 2)::float8 AS "distanceKm"
      FROM relay_points
      WHERE ST_DWithin(
        location,
        ST_SetSRID(ST_MakePoint($2, $1), 4326)::geography,
        $3
      )
      ORDER BY distanceKm ASC
    `.trim(),
    values: [params.lat, params.lng, radiusMeters]
  };
}
function buildProductsFilterQuery(filters) {
  const values = [];
  const clauses = [`p.status = 'published'`];
  if (filters.condition && filters.condition !== "all") {
    values.push(filters.condition);
    clauses.push(`p.condition = $${values.length}`);
  }
  if (filters.segment && filters.segment !== "Tous") {
    values.push(filters.segment);
    clauses.push(`p.segment = $${values.length}`);
  }
  if (filters.filter === "nouveautes") {
    clauses.push(`p.is_new_arrival = TRUE`);
  }
  if (filters.shopId) {
    values.push(filters.shopId);
    clauses.push(`p.shop_id = $${values.length}`);
  }
  if (filters.color && filters.color !== "all") {
    values.push(filters.color);
    clauses.push(`p.color = $${values.length}`);
  }
  if (typeof filters.pmin === "number") {
    values.push(filters.pmin);
    clauses.push(`p.price_fcfa >= $${values.length}`);
  }
  if (typeof filters.pmax === "number") {
    values.push(filters.pmax);
    clauses.push(`p.price_fcfa <= $${values.length}`);
  }
  if (filters.inStockOnly) {
    clauses.push(`p.stock_count > 0`);
  }
  if (filters.q && filters.q.trim()) {
    values.push(`%${filters.q.trim()}%`);
    clauses.push(
      `(p.name ILIKE $${values.length} OR p.brand ILIKE $${values.length} OR p.material ILIKE $${values.length} OR p.shop_name ILIKE $${values.length})`
    );
  }
  let distanceSelect = 'NULL::float8 AS "distanceKm"';
  if (typeof filters.lat === "number" && typeof filters.lng === "number") {
    values.push(filters.lat, filters.lng);
    const latIdx = values.length - 1;
    const lngIdx = values.length;
    distanceSelect = `ROUND((ST_Distance(p.location, ST_SetSRID(ST_MakePoint($${lngIdx}, $${latIdx}), 4326)::geography) / 1000.0)::numeric, 2)::float8 AS "distanceKm"`;
    if (typeof filters.radiusKm === "number") {
      values.push(Math.round(filters.radiusKm * 1e3));
      clauses.push(
        `p.location IS NOT NULL AND ST_DWithin(p.location, ST_SetSRID(ST_MakePoint($${lngIdx}, $${latIdx}), 4326)::geography, $${values.length})`
      );
    }
  }
  let orderBy = "p.is_best_seller DESC, p.published_at DESC";
  if (filters.sort === "price-asc") orderBy = "p.price_fcfa ASC";
  else if (filters.sort === "price-desc") orderBy = "p.price_fcfa DESC";
  else if (filters.sort === "recent") orderBy = "p.published_at DESC";
  else if (filters.sort === "distance" && typeof filters.lat === "number" && typeof filters.lng === "number") {
    orderBy = '"distanceKm" ASC NULLS LAST';
  }
  const text = `
    SELECT
      p.id,
      p.reference,
      p.name,
      p.brand,
      p.shop_id AS "shopId",
      p.shop_name AS "shopName",
      p.owner_uid AS "ownerUid",
      p.condition,
      p.segment,
      p.color,
      p.price_fcfa AS "priceFcfa",
      p.material,
      p.origin,
      p.sizes,
      p.stock_count AS "stockCount",
      p.is_unique_piece AS "isUniquePiece",
      p.is_new_arrival AS "isNewArrival",
      p.is_best_seller AS "isBestSeller",
      p.is_early_access AS "isEarlyAccess",
      p.premium_discount_pct AS "premiumDiscountPct",
      p.status,
      p.images,
      p.image_blur_map AS "imageBlurMap",
      p.description,
      p.geo_city AS "geoCity",
      p.pickup_point_id AS "pickupPointId",
      p.lat,
      p.lng,
      p.payment_methods AS "paymentMethods",
      p.featured_note AS "featuredNote",
      p.published_at AS "publishedAt",
      p.created_at AS "createdAt",
      p.updated_at AS "updatedAt",
      ${distanceSelect}
    FROM products p
    WHERE ${clauses.join(" AND ")}
    ORDER BY ${orderBy}
    LIMIT 200
  `.trim();
  return { text, values };
}

// backend/services/rbac.ts
import crypto4 from "node:crypto";
var DEFAULT_ADMIN_PERMISSIONS = [
  {
    actionKey: "VIEW_ADMIN_OVERVIEW",
    label: "Consulter la console admin",
    description: "Acc\xE8s en lecture aux indicateurs globaux, commandes et boutiques.",
    requiredLevel: 5
  },
  {
    actionKey: "MODERATE_REVIEWS",
    label: "Mod\xE9rer les avis clients",
    description: "Masquer ou r\xE9afficher des avis non conformes.",
    requiredLevel: 4
  },
  {
    actionKey: "MODERATE_PRODUCTS",
    label: "Mod\xE9rer les fiches produits",
    description: "Archiver ou suspendre une fiche produit non conforme.",
    requiredLevel: 3
  },
  {
    actionKey: "APPROVE_VENDOR",
    label: "Valider / Refuser les vendeurs",
    description: "Approuver ou suspendre les demandes d\u2019ouverture de boutique.",
    requiredLevel: 2
  },
  {
    actionKey: "RESOLVE_DISPUTES",
    label: "R\xE9soudre les litiges commandes",
    description: "Mettre \xE0 jour le statut ou rembourser une commande en litige.",
    requiredLevel: 2
  },
  {
    actionKey: "MANAGE_RELAY_POINTS",
    label: "G\xE9rer les points relais",
    description: "Cr\xE9er, modifier ou d\xE9sactiver un point relais partenaire.",
    requiredLevel: 2
  },
  {
    actionKey: "MANAGE_BANNERS",
    label: "G\xE9rer les banni\xE8res d\u2019accueil",
    description: "Publier ou retirer les banni\xE8res promotionnelles publiques.",
    requiredLevel: 2
  },
  {
    actionKey: "SUSPEND_USER",
    label: "Suspendre / R\xE9activer un compte",
    description: "Suspension logique temporaire d\u2019un compte utilisateur.",
    requiredLevel: 2
  },
  {
    actionKey: "MODERATE_PAYOUTS",
    label: "Valider les d\xE9caissements",
    description: "Approuver, marquer vers\xE9 ou rejeter les retraits Mobile Money.",
    requiredLevel: 1
  },
  {
    actionKey: "EXPORT_AUDIT_LOGS",
    label: "Exporter le journal d\u2019audit",
    description: "T\xE9l\xE9chargement du journal immuable WORM pour audit.",
    requiredLevel: 1
  },
  {
    actionKey: "ANONYMIZE_USER",
    label: "Anonymiser un compte (APDP)",
    description: "Effacement des donn\xE9es personnelles avec conservation comptable l\xE9gale.",
    requiredLevel: 1
  },
  {
    actionKey: "CHANGE_USER_ROLE",
    label: "Attribuer les r\xF4les et niveaux",
    description: "Promotion ou r\xE9trogradation des r\xF4les et niveaux 0-5.",
    requiredLevel: 0
  },
  {
    actionKey: "UPDATE_PERMISSION_MATRIX",
    label: "Modifier la matrice de permissions",
    description: "R\xE9attribution du niveau requis (r\xE9serv\xE9 exclusivement au niveau 0).",
    requiredLevel: 0
  }
];
var PERMISSION_MATRIX_CACHE_KEY = "rbac:admin-permissions:v1";
function resolvePermissionLevel(role, explicitLevel, email) {
  if (email && email.trim().toLowerCase() === BOOTSTRAP_SUPER_ADMIN_EMAIL) {
    return 0;
  }
  if (role === "super_admin") return 0;
  if (role === "admin") {
    if (typeof explicitLevel === "number" && Number.isInteger(explicitLevel) && explicitLevel >= 0 && explicitLevel <= 5) {
      return explicitLevel;
    }
    return 2;
  }
  return 5;
}
function canExecuteAdminAction(params) {
  if (params.role !== "admin" && params.role !== "super_admin") {
    return false;
  }
  if (params.actionKey === "UPDATE_PERMISSION_MATRIX" || params.actionKey === "CHANGE_USER_ROLE") {
    return params.permissionLevel === 0;
  }
  const matched = params.permissions.find(
    (p) => p.actionKey === params.actionKey
  );
  const fallback = DEFAULT_ADMIN_PERMISSIONS.find(
    (p) => p.actionKey === params.actionKey
  );
  const requiredLevel = matched?.requiredLevel ?? fallback?.requiredLevel ?? 0;
  return params.permissionLevel <= requiredLevel;
}
function canTransitionOrderFulfillment(params) {
  const {
    currentStatus,
    paymentStatus,
    deliveryMode,
    nextStatus,
    isBuyer,
    isSeller,
    isAdmin,
    isRelayOperator
  } = params;
  if (isAdmin) {
    return { allowed: true };
  }
  if (isBuyer && !isSeller && !isRelayOperator) {
    if (nextStatus === "cancelled") {
      if (paymentStatus !== "pending" || currentStatus !== "pending") {
        return {
          allowed: false,
          reason: "L\u2019annulation directe par le client est uniquement autoris\xE9e avant confirmation du paiement."
        };
      }
      return { allowed: true };
    }
    if (nextStatus === "disputed") {
      if (currentStatus === "shipped" || currentStatus === "delivered") {
        return { allowed: true };
      }
      return {
        allowed: false,
        reason: "Un litige ne peut \xEAtre ouvert qu\u2019apr\xE8s exp\xE9dition ou remise de la commande."
      };
    }
    return {
      allowed: false,
      reason: "Action non autoris\xE9e pour le compte acheteur."
    };
  }
  if (isSeller) {
    if (currentStatus === "cancelled") {
      return {
        allowed: false,
        reason: "Une commande annul\xE9e ne peut plus \xEAtre modifi\xE9e par le vendeur."
      };
    }
    if (nextStatus === "preparing" || nextStatus === "shipped") {
      return { allowed: true };
    }
    if (nextStatus === "delivered") {
      if (deliveryMode === "pickup") {
        return {
          allowed: false,
          reason: "Le retrait en point relais doit \xEAtre valid\xE9 par scan du QR code client."
        };
      }
      return { allowed: true };
    }
    return {
      allowed: false,
      reason: "Transition de commande r\xE9serv\xE9e \xE0 l\u2019administration."
    };
  }
  if (isRelayOperator) {
    if (nextStatus === "delivered" && deliveryMode === "pickup") {
      if (paymentStatus === "paid" || paymentStatus === "cod_confirmed") {
        return { allowed: true };
      }
      return {
        allowed: false,
        reason: "La commande doit \xEAtre pay\xE9e ou confirm\xE9e avant remise au relais."
      };
    }
    return {
      allowed: false,
      reason: "L\u2019op\xE9rateur relais ne peut que valider le retrait effectif."
    };
  }
  return { allowed: false, reason: "Acc\xE8s refus\xE9 \xE0 cette commande." };
}
function canManageProduct(params) {
  if (params.actorRole === "admin" || params.actorRole === "super_admin") {
    return { allowed: true };
  }
  if (params.actorRole !== "vendor") {
    return {
      allowed: false,
      reason: "Seul un vendeur valid\xE9 peut g\xE9rer des articles."
    };
  }
  if (params.existingProduct) {
    const ownsProduct = params.existingProduct.ownerUid === params.actorUid || params.targetShop && params.existingProduct.shopId === params.targetShop.id && params.targetShop.ownerUid === params.actorUid;
    if (!ownsProduct) {
      return {
        allowed: false,
        reason: "Acc\xE8s refus\xE9 : vous ne pouvez pas modifier un article appartenant \xE0 une autre boutique."
      };
    }
  }
  if (!params.targetShop) {
    return {
      allowed: false,
      reason: "Boutique introuvable pour cet article."
    };
  }
  if (params.targetShop.ownerUid !== params.actorUid) {
    return {
      allowed: false,
      reason: "Acc\xE8s refus\xE9 : cette boutique appartient \xE0 un autre partenaire."
    };
  }
  if (params.targetShop.status !== "active") {
    return {
      allowed: false,
      reason: "Votre boutique doit \xEAtre valid\xE9e et active pour publier ou modifier des articles."
    };
  }
  return { allowed: true };
}
function maskPhoneNumber(phone) {
  const digits = phone.replace(/\s+/g, "");
  if (digits.length <= 4) return "\u2022\u2022\u2022\u2022";
  return `\u2022\u2022\u2022\u2022 ${digits.slice(-4)}`;
}
function minimizeOrderForVendor(order) {
  const isPickup = order.deliveryMode === "pickup";
  const firstName = order.customerName.trim().split(/\s+/)[0] || "Client";
  return {
    ...order,
    buyerUid: void 0,
    fedapayTransactionId: void 0,
    qrToken: void 0,
    customerName: isPickup ? firstName : order.customerName,
    phone: maskPhoneNumber(order.phone),
    address: isPickup ? "Retrait Point Relais (adresse masqu\xE9e)" : order.address
  };
}
function minimizeOrderForRelay(order) {
  const firstName = order.customerName.trim().split(/\s+/)[0] || "Client";
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    pickupPointId: order.pickupPointId,
    customerFirstName: firstName,
    phoneLast4: maskPhoneNumber(order.phone),
    paymentStatus: order.paymentStatus,
    fulfillmentStatus: order.fulfillmentStatus,
    itemCount: order.itemCount,
    qrUsedAt: order.qrUsedAt,
    items: (order.items ?? []).map((item) => ({
      productId: item.productId,
      name: item.name,
      selectedSize: item.selectedSize,
      quantity: item.quantity
    })),
    createdAt: order.createdAt
  };
}
function createSignedQrToken(orderNumber) {
  const hmac = crypto4.createHmac("sha256", serverEnv.effectiveJwtSecret).update(orderNumber).digest("hex").slice(0, 10).toUpperCase();
  return `GOMA-QR-${orderNumber}.${hmac}`;
}
function verifyQrTokenMatchesOrder(submittedToken, storedQrToken, orderNumber) {
  const cleanSubmitted = submittedToken.trim();
  if (!cleanSubmitted) return false;
  if (cleanSubmitted === storedQrToken) return true;
  return cleanSubmitted === `GOMA-QR-${orderNumber}` && storedQrToken.startsWith(`GOMA-QR-${orderNumber}`);
}
function computeBruteForceLockSeconds(failureCount) {
  if (failureCount >= 5) return 3600;
  if (failureCount >= 3) return 900;
  return 0;
}
function computeVendorStats(params) {
  const publishedProducts = params.products.filter(
    (p) => (p.status ?? "published") === "published"
  );
  const lowStockProducts = publishedProducts.filter(
    (p) => p.stockCount > 0 && p.stockCount < 5
  ).length;
  const outOfStockProducts = publishedProducts.filter(
    (p) => p.stockCount <= 0
  ).length;
  const validOrders = params.orders.filter(
    (o) => o.fulfillmentStatus !== "cancelled"
  );
  const grossRevenueFcfa = validOrders.reduce(
    (sum, o) => sum + o.totalFcfa,
    0
  );
  const deliveredRevenueFcfa = validOrders.filter(
    (o) => o.paymentStatus === "paid" || o.fulfillmentStatus === "delivered"
  ).reduce((sum, o) => sum + o.totalFcfa, 0);
  const pendingOrPaidPayoutsFcfa = params.payouts.filter((p) => p.status !== "rejected").reduce((sum, p) => sum + p.amountFcfa, 0);
  const pendingPayoutsFcfa = params.payouts.filter((p) => p.status === "requested" || p.status === "approved").reduce((sum, p) => sum + p.amountFcfa, 0);
  const availableBalanceFcfa = Math.max(
    0,
    deliveredRevenueFcfa - pendingOrPaidPayoutsFcfa
  );
  return {
    totalProducts: params.products.length,
    publishedProducts: publishedProducts.length,
    lowStockProducts,
    outOfStockProducts,
    totalOrders: validOrders.length,
    grossRevenueFcfa,
    deliveredRevenueFcfa,
    pendingPayoutsFcfa,
    availableBalanceFcfa,
    openReportsCount: params.openReportsCount
  };
}
function computeAuditEntryHash(params) {
  return crypto4.createHash("sha256").update(
    `${params.prevHash}|${params.actorUid}|${params.action}|${params.targetId}|${params.createdAt}`
  ).digest("hex");
}
function applyPremiumProductDiscount(unitPriceFcfa, isPremium, discountPct = 0) {
  if (!isPremium || discountPct <= 0) {
    return { finalPriceFcfa: unitPriceFcfa, discountFcfa: 0 };
  }
  const safePct = Math.min(80, Math.max(0, discountPct));
  const discountFcfa = Math.round(unitPriceFcfa * safePct / 100);
  return {
    finalPriceFcfa: Math.max(100, unitPriceFcfa - discountFcfa),
    discountFcfa
  };
}

// backend/services/previewStore.ts
var InMemoryPreviewStore = class {
  constructor() {
    this.users = /* @__PURE__ */ new Map();
    this.shops = /* @__PURE__ */ new Map();
    this.relayPoints = [];
    this.products = /* @__PURE__ */ new Map();
    this.reviews = /* @__PURE__ */ new Map();
    this.wishlists = /* @__PURE__ */ new Map();
    this.dressingProfiles = /* @__PURE__ */ new Map();
    this.orders = /* @__PURE__ */ new Map();
    this.payouts = /* @__PURE__ */ new Map();
    this.auditLogs = [];
    this.adminPermissions = DEFAULT_ADMIN_PERMISSIONS.map((r) => ({
      ...r
    }));
    this.permissionMatrixChanges = [];
    this.confusionReports = [];
    this.subscriptions = /* @__PURE__ */ new Map();
    this.loyaltyLedger = [];
    this.banners = [
      {
        id: "bnr-argile-cotonou",
        title: "Nouveaut\xE9s Atelier Delano \xB7 Cotonou & Calavi",
        subtitle: "Livraison 48h ou retrait s\xE9curis\xE9 par QR code en point relais.",
        ctaLabel: "Explorer le catalogue",
        targetUrl: "/market/catalogue",
        active: true,
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      }
    ];
    this.seed();
  }
  seed() {
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const superAdminId = "usr-superadmin-goma";
    if (!this.users.has(superAdminId)) {
      this.users.set(superAdminId, {
        id: superAdminId,
        email: "gil412615@gmail.com",
        fullName: "Super Admin Goma",
        phone: "+229 01 97 00 11 22",
        city: "Cotonou",
        address: "Haie Vive, Cotonou",
        provider: "email",
        role: "super_admin",
        permissionLevel: 0,
        status: "active",
        isPremium: true,
        loyaltyPoints: 0,
        createdAt: nowIso,
        updatedAt: nowIso
      });
    }
    for (const shop of INITIAL_SHOPS) {
      if (!this.shops.has(shop.id)) {
        const coords = typeof shop.lat === "number" && typeof shop.lng === "number" ? { lat: shop.lat, lng: shop.lng } : getShopCoordinates(shop.id, INITIAL_SHOPS, shop.city);
        this.shops.set(shop.id, {
          ...shop,
          status: shop.status ?? "active",
          lat: coords.lat,
          lng: coords.lng,
          createdAt: nowIso,
          updatedAt: nowIso
        });
      }
    }
    if (this.relayPoints.length === 0) {
      this.relayPoints = [...BENIN_RELAY_POINTS];
    }
    for (const rawProd of INITIAL_PRODUCTS) {
      if (!this.products.has(rawProd.id)) {
        const normalized = normalizeProduct(rawProd);
        const coords = typeof normalized.lat === "number" && typeof normalized.lng === "number" ? { lat: normalized.lat, lng: normalized.lng } : getShopCoordinates(normalized.shopId, INITIAL_SHOPS, normalized.geoCity);
        this.products.set(normalized.id, {
          ...normalized,
          status: normalized.status ?? "published",
          isEarlyAccess: Boolean(normalized.isEarlyAccess),
          premiumDiscountPct: normalized.premiumDiscountPct ?? 0,
          lat: coords.lat,
          lng: coords.lng
        });
        if (normalized.reviews.length > 0) {
          this.reviews.set(normalized.id, [...normalized.reviews]);
        }
      }
    }
  }
  toUserSession(record, rememberMe = true) {
    return {
      id: record.id,
      fullName: record.fullName,
      phone: record.phone,
      email: record.email,
      city: record.city,
      address: record.address,
      provider: record.provider,
      role: record.role,
      permissionLevel: resolvePermissionLevel(
        record.role,
        record.permissionLevel,
        record.email
      ),
      status: record.status,
      shopId: record.shopId,
      isPremium: Boolean(record.isPremium),
      loyaltyPoints: record.loyaltyPoints ?? 0,
      relayPointId: record.relayPointId,
      rememberMe,
      createdAt: record.createdAt
    };
  }
  findUserByEmail(email) {
    const normalized = email.trim().toLowerCase();
    for (const u of this.users.values()) {
      if (u.email.toLowerCase() === normalized) return u;
    }
    return void 0;
  }
  getNearbyRelays(lat, lng, radiusKm) {
    return this.relayPoints.map((r) => ({
      ...r,
      distanceKm: haversineDistanceKm({ lat, lng }, { lat: r.lat, lng: r.lng })
    })).filter((r) => r.distanceKm <= radiusKm).sort((a, b) => a.distanceKm - b.distanceKm);
  }
  appendAudit(entry) {
    const createdAt = (/* @__PURE__ */ new Date()).toISOString();
    const prevHash = this.auditLogs[0]?.entryHash ?? "GENESIS";
    const entryHash = computeAuditEntryHash({
      prevHash,
      actorUid: entry.actorUid,
      action: entry.action,
      targetId: entry.targetId ?? "",
      createdAt
    });
    this.auditLogs.unshift({
      ...entry,
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      prevHash,
      entryHash,
      createdAt
    });
    if (this.auditLogs.length > 500) {
      this.auditLogs.length = 500;
    }
  }
};
var previewStore = new InMemoryPreviewStore();

// backend/services/redis.ts
import { Redis } from "@upstash/redis";
var memoryCache = /* @__PURE__ */ new Map();
var memoryRate = /* @__PURE__ */ new Map();
var redisClient = null;
function getUpstashClient() {
  if (!serverEnv.hasUpstashRedis) return null;
  if (!redisClient) {
    redisClient = new Redis({
      url: serverEnv.UPSTASH_REDIS_REST_URL,
      token: serverEnv.UPSTASH_REDIS_REST_TOKEN
    });
  }
  return redisClient;
}
function cleanupExpiredMemory() {
  const now = Date.now();
  if (memoryCache.size > 400) {
    for (const [k, v] of memoryCache.entries()) {
      if (v.expiresAt <= now) memoryCache.delete(k);
    }
  }
  if (memoryRate.size > 1e3) {
    for (const [k, v] of memoryRate.entries()) {
      if (v.resetAt <= now) memoryRate.delete(k);
    }
  }
}
var redisService = {
  isConfigured() {
    return serverEnv.hasUpstashRedis;
  },
  async getJson(key) {
    const client = getUpstashClient();
    if (client) {
      try {
        const val = await client.get(key);
        return val ?? null;
      } catch {
      }
    }
    const entry = memoryCache.get(key);
    if (!entry) return null;
    if (entry.expiresAt <= Date.now()) {
      memoryCache.delete(key);
      return null;
    }
    try {
      return JSON.parse(entry.value);
    } catch {
      return null;
    }
  },
  async setJson(key, value, ttlSeconds = 60) {
    const client = getUpstashClient();
    if (client) {
      try {
        await client.set(key, value, { ex: ttlSeconds });
        return;
      } catch {
      }
    }
    cleanupExpiredMemory();
    memoryCache.set(key, {
      value: JSON.stringify(value),
      expiresAt: Date.now() + ttlSeconds * 1e3
    });
  },
  async del(key) {
    const client = getUpstashClient();
    if (client) {
      try {
        await client.del(key);
      } catch {
      }
    }
    memoryCache.delete(key);
  },
  async checkRateLimit(params) {
    const key = `ratelimit:${params.identifier}`;
    const client = getUpstashClient();
    if (client) {
      try {
        const count = await client.incr(key);
        if (count === 1) {
          await client.expire(key, params.windowSeconds);
        }
        const remaining = Math.max(0, params.maxRequests - count);
        return {
          allowed: count <= params.maxRequests,
          remaining,
          resetInSeconds: params.windowSeconds
        };
      } catch {
      }
    }
    cleanupExpiredMemory();
    const now = Date.now();
    const existing = memoryRate.get(key);
    if (!existing || existing.resetAt <= now) {
      memoryRate.set(key, {
        count: 1,
        resetAt: now + params.windowSeconds * 1e3
      });
      return {
        allowed: true,
        remaining: Math.max(0, params.maxRequests - 1),
        resetInSeconds: params.windowSeconds
      };
    }
    existing.count += 1;
    const resetInSeconds = Math.max(
      1,
      Math.ceil((existing.resetAt - now) / 1e3)
    );
    return {
      allowed: existing.count <= params.maxRequests,
      remaining: Math.max(0, params.maxRequests - existing.count),
      resetInSeconds
    };
  },
  async acquireIdempotencyLock(key, ttlSeconds = 300) {
    const fullKey = `idempotency:${key}`;
    const client = getUpstashClient();
    if (client) {
      try {
        const res = await client.set(fullKey, "1", {
          nx: true,
          ex: ttlSeconds
        });
        return res === "OK";
      } catch {
      }
    }
    cleanupExpiredMemory();
    const now = Date.now();
    const existing = memoryCache.get(fullKey);
    if (existing && existing.expiresAt > now) {
      return false;
    }
    memoryCache.set(fullKey, {
      value: "1",
      expiresAt: now + ttlSeconds * 1e3
    });
    return true;
  },
  async getLoginLockRemainingSeconds(emailKey) {
    const lockKey = `auth:lock:${emailKey.toLowerCase()}`;
    const entry = await this.getJson(lockKey);
    if (!entry) return 0;
    const remaining = Math.ceil((entry.until - Date.now()) / 1e3);
    return remaining > 0 ? remaining : 0;
  },
  async recordLoginFailure(emailKey, computeLockSec) {
    const clean = emailKey.toLowerCase();
    const failKey = `auth:fail:${clean}`;
    const existing = await this.getJson(failKey);
    const failureCount = (existing?.count ?? 0) + 1;
    await this.setJson(failKey, { count: failureCount }, 3600);
    const lockSeconds = computeLockSec(failureCount);
    if (lockSeconds > 0) {
      await this.setJson(
        `auth:lock:${clean}`,
        { until: Date.now() + lockSeconds * 1e3 },
        lockSeconds
      );
    }
    return { failureCount, lockSeconds };
  },
  async clearLoginFailures(emailKey) {
    const clean = emailKey.toLowerCase();
    await Promise.all([
      this.del(`auth:fail:${clean}`),
      this.del(`auth:lock:${clean}`)
    ]);
  },
  async revokeTokenJti(jti, ttlSeconds = 1209600) {
    if (!jti) return;
    await this.setJson(`auth:revoked:${jti}`, { revokedAt: Date.now() }, ttlSeconds);
  },
  async isTokenRevoked(jti) {
    if (!jti) return false;
    const entry = await this.getJson(`auth:revoked:${jti}`);
    return Boolean(entry);
  },
  async registerUserSessionJti(params) {
    const maxConcurrent = params.maxConcurrent ?? 2;
    const ttlSeconds = params.ttlSeconds ?? 1209600;
    const sessionsKey = `auth:sessions:${params.uid}`;
    const existing = await this.getJson(sessionsKey) ?? [];
    const nextList = [...existing.filter((x) => x !== params.jti), params.jti];
    let revokedOldCount = 0;
    while (nextList.length > maxConcurrent) {
      const oldest = nextList.shift();
      if (oldest) {
        await this.revokeTokenJti(oldest, ttlSeconds);
        revokedOldCount += 1;
      }
    }
    await this.setJson(sessionsKey, nextList, ttlSeconds);
    return { revokedOldCount };
  }
};

// backend/middleware/auth.ts
var textEncoder = new TextEncoder();
var supabaseAdminClient = null;
function getSupabaseAdmin() {
  if (!serverEnv.SUPABASE_URL) return null;
  const key = serverEnv.SUPABASE_SERVICE_ROLE_KEY || serverEnv.SUPABASE_ANON_KEY;
  if (!key) return null;
  if (!supabaseAdminClient) {
    supabaseAdminClient = createClient(serverEnv.SUPABASE_URL, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false
      }
    });
  }
  return supabaseAdminClient;
}
function hashPassword(password) {
  const salt = crypto5.randomBytes(16).toString("hex");
  const derived = crypto5.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}
function verifyPassword(password, storedHash) {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  const actualBuf = crypto5.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHex, "hex");
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto5.timingSafeEqual(actualBuf, expectedBuf);
}
async function signAutonomousJwt(payload) {
  const key = textEncoder.encode(serverEnv.effectiveJwtSecret);
  const expiresIn = payload.rememberMe === false ? "12h" : "14d";
  const jti = crypto5.randomUUID();
  const level = resolvePermissionLevel(
    payload.role,
    payload.permissionLevel,
    payload.email
  );
  const token = await new SignJWT({
    email: payload.email,
    role: payload.role,
    permissionLevel: level,
    fullName: payload.fullName,
    isPremium: Boolean(payload.isPremium),
    ...payload.relayPointId ? { relayPointId: payload.relayPointId } : {}
  }).setProtectedHeader({ alg: "HS256" }).setJti(jti).setSubject(payload.sub).setIssuer(serverEnv.JWT_ISSUER).setIssuedAt().setExpirationTime(expiresIn).sign(key);
  return { token, jti };
}
async function getAdminPermissionsMatrix() {
  const cached = await redisService.getJson(
    PERMISSION_MATRIX_CACHE_KEY
  );
  if (cached && cached.length > 0) {
    return cached;
  }
  if (hasPostgresConfigured()) {
    try {
      const res = await getPgPool().query(
        `SELECT action_key AS "actionKey", label, description,
                required_level AS "requiredLevel",
                updated_by AS "updatedBy", updated_at AS "updatedAt"
         FROM admin_action_permissions
         ORDER BY required_level ASC, action_key ASC`
      );
      if (res.rows.length > 0) {
        await redisService.setJson(PERMISSION_MATRIX_CACHE_KEY, res.rows, 120);
        return res.rows;
      }
    } catch {
    }
    return DEFAULT_ADMIN_PERMISSIONS;
  }
  await redisService.setJson(
    PERMISSION_MATRIX_CACHE_KEY,
    previewStore.adminPermissions,
    120
  );
  return previewStore.adminPermissions;
}
async function invalidatePermissionMatrixCache() {
  await redisService.del(PERMISSION_MATRIX_CACHE_KEY);
}
async function resolveActorFromStore(params) {
  const normalizedEmail = params.email?.trim().toLowerCase();
  const isBootstrapSuper = Boolean(normalizedEmail) && normalizedEmail === BOOTSTRAP_SUPER_ADMIN_EMAIL && params.emailVerified !== false;
  if (hasPostgresConfigured()) {
    const pool = getPgPool();
    const existing = await pool.query(
      `SELECT id, email, full_name, role, permission_level, status, shop_id,
              is_premium, loyalty_points, relay_point_id, provider
       FROM users WHERE id = $1 LIMIT 1`,
      [params.uid]
    );
    if (existing.rows[0]) {
      const row = existing.rows[0];
      const finalRole2 = isBootstrapSuper ? "super_admin" : row.role;
      return {
        uid: row.id,
        jti: params.jti,
        email: row.email ?? params.email,
        fullName: row.full_name || params.fullName || "Membre Goma",
        role: finalRole2,
        permissionLevel: resolvePermissionLevel(
          finalRole2,
          row.permission_level,
          row.email ?? params.email
        ),
        status: row.status,
        shopId: row.shop_id ?? void 0,
        isPremium: Boolean(row.is_premium),
        loyaltyPoints: row.loyalty_points ?? 0,
        relayPointId: row.relay_point_id ?? void 0,
        provider: row.provider,
        tokenSource: params.tokenSource
      };
    }
    const assignedRole = isBootstrapSuper ? "super_admin" : "buyer";
    const assignedLevel = resolvePermissionLevel(
      assignedRole,
      isBootstrapSuper ? 0 : 5,
      normalizedEmail
    );
    const assignedName = params.fullName?.trim() || "Membre Goma";
    const provider = params.provider ?? "email";
    await pool.query(
      `INSERT INTO users (id, email, full_name, provider, role, permission_level, status)
       VALUES ($1, $2, $3, $4, $5, $6, 'active')
       ON CONFLICT (id) DO NOTHING`,
      [
        params.uid,
        normalizedEmail || null,
        assignedName,
        provider,
        assignedRole,
        assignedLevel
      ]
    );
    return {
      uid: params.uid,
      jti: params.jti,
      email: normalizedEmail,
      fullName: assignedName,
      role: assignedRole,
      permissionLevel: assignedLevel,
      status: "active",
      isPremium: false,
      loyaltyPoints: 0,
      provider,
      tokenSource: params.tokenSource
    };
  }
  let stored = previewStore.users.get(params.uid);
  if (!stored && normalizedEmail) {
    stored = previewStore.findUserByEmail(normalizedEmail);
  }
  if (!stored) {
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const role = isBootstrapSuper ? "super_admin" : "buyer";
    const record = {
      id: params.uid,
      email: normalizedEmail || "",
      fullName: params.fullName?.trim() || "Membre Goma",
      phone: "",
      city: "Cotonou",
      address: "",
      provider: params.provider ?? "email",
      role,
      permissionLevel: resolvePermissionLevel(
        role,
        isBootstrapSuper ? 0 : 5,
        normalizedEmail
      ),
      status: "active",
      isPremium: false,
      loyaltyPoints: 0,
      createdAt: nowIso,
      updatedAt: nowIso
    };
    previewStore.users.set(record.id, record);
    stored = record;
  }
  const finalRole = isBootstrapSuper ? "super_admin" : stored.role;
  return {
    uid: stored.id,
    jti: params.jti,
    email: stored.email || params.email,
    fullName: stored.fullName,
    role: finalRole,
    permissionLevel: resolvePermissionLevel(
      finalRole,
      stored.permissionLevel,
      stored.email || params.email
    ),
    status: stored.status,
    shopId: stored.shopId,
    isPremium: Boolean(stored.isPremium),
    loyaltyPoints: stored.loyaltyPoints ?? 0,
    relayPointId: stored.relayPointId,
    provider: stored.provider,
    tokenSource: params.tokenSource
  };
}
async function verifyBearerToken(authHeader) {
  const raw = Array.isArray(authHeader) ? authHeader[0] : authHeader;
  if (!raw || !raw.startsWith("Bearer ")) return null;
  const token = raw.slice("Bearer ".length).trim();
  if (!token) return null;
  try {
    const key = textEncoder.encode(serverEnv.effectiveJwtSecret);
    const { payload } = await jwtVerify(token, key, {
      issuer: serverEnv.JWT_ISSUER
    });
    if (payload.sub) {
      const jti = typeof payload.jti === "string" ? payload.jti : void 0;
      if (jti && await redisService.isTokenRevoked(jti)) {
        return null;
      }
      return await resolveActorFromStore({
        uid: payload.sub,
        jti,
        email: typeof payload.email === "string" ? payload.email : void 0,
        fullName: typeof payload.fullName === "string" ? payload.fullName : void 0,
        emailVerified: true,
        tokenSource: "autonomous_jwt"
      });
    }
  } catch {
  }
  if (serverEnv.SUPABASE_JWT_SECRET.trim()) {
    try {
      const sbKey = textEncoder.encode(serverEnv.SUPABASE_JWT_SECRET.trim());
      const { payload } = await jwtVerify(token, sbKey);
      if (payload.sub) {
        const meta = payload.user_metadata ?? {};
        const appMeta = payload.app_metadata ?? {};
        const providerRaw = String(appMeta.provider ?? "email");
        return await resolveActorFromStore({
          uid: payload.sub,
          email: typeof payload.email === "string" ? payload.email : void 0,
          fullName: typeof meta.full_name === "string" ? meta.full_name : typeof meta.name === "string" ? meta.name : void 0,
          provider: providerRaw === "google" ? "google" : "email",
          emailVerified: Boolean(
            payload.email_confirmed_at ?? true
          ),
          tokenSource: "supabase_jwt"
        });
      }
    } catch {
    }
  }
  const sbAdmin = getSupabaseAdmin();
  if (sbAdmin) {
    try {
      const { data, error } = await sbAdmin.auth.getUser(token);
      if (!error && data.user) {
        const u = data.user;
        const meta = u.user_metadata ?? {};
        const providerRaw = String(u.app_metadata?.provider ?? "email");
        return await resolveActorFromStore({
          uid: u.id,
          email: u.email,
          fullName: typeof meta.full_name === "string" ? meta.full_name : typeof meta.name === "string" ? meta.name : void 0,
          provider: providerRaw === "google" ? "google" : "email",
          emailVerified: Boolean(u.email_confirmed_at),
          tokenSource: "supabase_jwt"
        });
      }
    } catch {
    }
  }
  return null;
}
async function optionalAuthMiddleware(req, _res, next) {
  req.actor = await verifyBearerToken(req.headers.authorization) ?? void 0;
  next();
}
async function requireAuth(req, res, next) {
  const actor = await verifyBearerToken(req.headers.authorization);
  if (!actor) {
    res.status(401).json({
      error: "Authentification requise ou session expir\xE9e. Connectez-vous pour poursuivre."
    });
    return;
  }
  if (actor.status === "suspended") {
    res.status(403).json({
      error: "Votre compte est actuellement suspendu par la mod\xE9ration."
    });
    return;
  }
  if (actor.status === "anonymized") {
    res.status(403).json({
      error: "Ce compte a \xE9t\xE9 anonymis\xE9 et n\u2019est plus accessible."
    });
    return;
  }
  req.actor = actor;
  next();
}
function requireRole(allowedRoles) {
  return (req, res, next) => {
    if (!req.actor) {
      res.status(401).json({ error: "Authentification requise." });
      return;
    }
    if (!allowedRoles.includes(req.actor.role)) {
      res.status(403).json({
        error: "Permissions insuffisantes pour effectuer cette action."
      });
      return;
    }
    next();
  };
}
function requireAdminAction(actionKey) {
  return async (req, res, next) => {
    if (!req.actor) {
      res.status(401).json({ error: "Authentification requise." });
      return;
    }
    const permissions = await getAdminPermissionsMatrix();
    const allowed = canExecuteAdminAction({
      role: req.actor.role,
      permissionLevel: req.actor.permissionLevel,
      actionKey,
      permissions
    });
    if (!allowed) {
      const rule = permissions.find((p) => p.actionKey === actionKey);
      res.status(403).json({
        error: `Acc\xE8s refus\xE9 : niveau d\u2019habilitation ${rule?.requiredLevel ?? 0} ou sup\xE9rieur requis (${actionKey}).`
      });
      return;
    }
    next();
  };
}

// backend/middleware/rateLimit.ts
function createRateLimiter(options) {
  return async (req, res, next) => {
    const ip = (typeof req.headers["x-forwarded-for"] === "string" ? req.headers["x-forwarded-for"].split(",")[0]?.trim() : void 0) || req.ip || "unknown";
    const result = await redisService.checkRateLimit({
      identifier: `${options.bucket}:${ip}`,
      maxRequests: options.maxRequests,
      windowSeconds: options.windowSeconds
    });
    res.setHeader("X-RateLimit-Remaining", String(result.remaining));
    if (!result.allowed) {
      res.setHeader("Retry-After", String(result.resetInSeconds));
      res.status(429).json({
        error: "Trop de requ\xEAtes effectu\xE9es en un court instant. R\xE9essayez dans quelques secondes."
      });
      return;
    }
    next();
  };
}

// backend/routes/marketplace.ts
import crypto6 from "node:crypto";
import { Router } from "express";
import { z as z3 } from "zod";

// backend/schemas/apiSchemas.ts
import { z as z2 } from "zod";
var PRODUCT_SEGMENTS_ZOD = [
  "Homme",
  "Femme",
  "Chaussure",
  "Sacs",
  "Bijoux",
  "Enfant",
  "Accessoires"
];
var PRODUCT_COLORS_ZOD = [
  "Noir",
  "Blanc",
  "Ivoire",
  "Gris",
  "Beige",
  "Sable",
  "Marron",
  "Cognac",
  "Argile",
  "Bleu",
  "Indigo",
  "Vert",
  "Olive",
  "Jaune",
  "Moutarde",
  "Orange",
  "Rouge",
  "Bordeaux",
  "Rose",
  "Violet",
  "Dor\xE9",
  "Argent\xE9",
  "Multicolore"
];
var AuthRegisterSchema = z2.object({
  email: z2.string().trim().email("Adresse e-mail invalide.").max(180),
  password: z2.string().min(8, "Le mot de passe doit contenir au moins 8 caract\xE8res.").max(128),
  fullName: z2.string().trim().min(2, "Nom complet requis.").max(100),
  phone: z2.string().trim().max(32).optional().default(""),
  city: z2.string().trim().max(64).optional().default("Cotonou"),
  rememberMe: z2.boolean().optional().default(true)
});
var AuthLoginSchema = z2.object({
  email: z2.string().trim().email("Adresse e-mail invalide.").max(180),
  password: z2.string().min(1, "Mot de passe requis.").max(128),
  rememberMe: z2.boolean().optional().default(true)
});
var UpdateProfileSchema = z2.object({
  fullName: z2.string().trim().min(2, "Nom complet requis.").max(100),
  phone: z2.string().trim().max(32).default(""),
  city: z2.string().trim().min(2).max(64).default("Cotonou"),
  address: z2.string().trim().max(240).default("")
});
var ProductFilterQuerySchema = z2.object({
  condition: z2.enum(["neuf", "frip", "all"]).optional(),
  segment: z2.enum(["Tous", ...PRODUCT_SEGMENTS_ZOD]).optional(),
  filter: z2.enum(["all", "nouveautes"]).optional(),
  q: z2.string().trim().max(120).optional(),
  shopId: z2.string().trim().max(80).optional(),
  color: z2.enum(["all", ...PRODUCT_COLORS_ZOD]).optional(),
  pmin: z2.coerce.number().int().min(0).optional(),
  pmax: z2.coerce.number().int().min(0).optional(),
  stock: z2.union([z2.boolean(), z2.enum(["true", "false", "1", "0"])]).optional(),
  lat: z2.coerce.number().min(-90).max(90).optional(),
  lng: z2.coerce.number().min(-180).max(180).optional(),
  radiusKm: z2.coerce.number().min(0.5).max(500).optional(),
  sort: z2.enum(["featured", "price-asc", "price-desc", "recent", "distance"]).optional()
});
var NearbyQuerySchema = z2.object({
  lat: z2.coerce.number().min(-90).max(90),
  lng: z2.coerce.number().min(-180).max(180),
  radiusKm: z2.coerce.number().min(0.5).max(300).default(50)
});
var SafeImageUrlSchema = z2.string().trim().min(1).max(2048).refine(
  (url) => url.startsWith("/") || url.startsWith("https://") || url.startsWith("http://"),
  "URL d\u2019image non autoris\xE9e."
);
var SaveProductSchema = z2.object({
  id: z2.string().trim().min(2).max(90),
  reference: z2.string().trim().min(2).max(60),
  name: z2.string().trim().min(2, "Nom du produit requis.").max(140),
  brand: z2.string().trim().min(1).max(100).default("Delano Collection"),
  shopId: z2.string().trim().min(2).max(90),
  shopName: z2.string().trim().min(2).max(120),
  condition: z2.enum(["neuf", "frip"]),
  segment: z2.enum(PRODUCT_SEGMENTS_ZOD),
  color: z2.enum(PRODUCT_COLORS_ZOD).optional(),
  priceFcfa: z2.coerce.number().int().min(100, "Prix minimum 100 FCFA.").max(5e7),
  material: z2.string().trim().min(1).max(120),
  origin: z2.string().trim().max(120).default("Cotonou, B\xE9nin"),
  sizes: z2.array(z2.string().trim().min(1).max(24)).min(1).max(20),
  stockCount: z2.coerce.number().int().min(0).max(1e4),
  isUniquePiece: z2.boolean().default(false),
  isNewArrival: z2.boolean().default(false),
  isBestSeller: z2.boolean().default(false),
  isEarlyAccess: z2.boolean().optional().default(false),
  premiumDiscountPct: z2.coerce.number().int().min(0).max(80).optional().default(0),
  status: z2.enum(["draft", "published", "archived"]).default("published"),
  images: z2.array(SafeImageUrlSchema).min(1).max(8),
  imageBlurMap: z2.record(z2.string(), z2.string()).optional(),
  description: z2.string().trim().min(10).max(3e3),
  geoCity: z2.string().trim().min(2).max(80),
  pickupPointId: z2.string().trim().max(90).optional(),
  lat: z2.coerce.number().min(-90).max(90).optional(),
  lng: z2.coerce.number().min(-180).max(180).optional(),
  paymentMethods: z2.array(z2.enum(["mtn_money", "moov_money", "cod", "card"])).min(1).default(["mtn_money", "moov_money", "cod", "card"]),
  featuredNote: z2.string().trim().max(240).optional()
});
var CartItemSchema = z2.object({
  productId: z2.string().trim().min(1).max(90),
  name: z2.string().trim().min(1).max(140),
  priceFcfa: z2.coerce.number().int().min(100),
  imageUrl: z2.string().trim().max(2048).default(""),
  selectedSize: z2.string().trim().min(1).max(24),
  quantity: z2.coerce.number().int().min(1).max(50),
  isUniquePiece: z2.boolean().default(false),
  shopId: z2.string().trim().max(90).optional(),
  shopName: z2.string().trim().min(1).max(120),
  ownerUid: z2.string().trim().max(90).optional(),
  maxStock: z2.coerce.number().int().min(0).default(1)
});
var PlaceOrderSchema = z2.object({
  orderNumber: z2.string().trim().min(3).max(40),
  cart: z2.array(CartItemSchema).min(1, "Panier vide.").max(40),
  values: z2.object({
    fullName: z2.string().trim().min(2, "Nom requis.").max(120),
    phone: z2.string().trim().min(6, "T\xE9l\xE9phone b\xE9ninois requis.").max(32),
    city: z2.string().trim().min(2).max(64),
    address: z2.string().trim().min(3, "Adresse ou quartier requis.").max(260),
    deliveryMode: z2.enum(["delivery", "pickup"]).default("delivery"),
    pickupPointId: z2.string().trim().max(90).optional(),
    paymentMethod: z2.enum(["mtn_money", "moov_money", "cod", "card"])
  }),
  fedapayTransactionId: z2.string().trim().max(120).optional()
});
var UpdateOrderFulfillmentSchema = z2.object({
  status: z2.enum([
    "pending",
    "preparing",
    "shipped",
    "delivered",
    "cancelled",
    "disputed"
  ])
});
var SubmitReviewSchema = z2.object({
  rating: z2.coerce.number().int().min(1).max(5),
  comment: z2.string().trim().min(3, "Votre avis est trop court.").max(1200)
});
var WishlistSaveSchema = z2.object({
  productIds: z2.array(z2.string().trim().min(1).max(90)).max(100)
});
var DressingSaveSchema = z2.object({
  preferredSizes: z2.array(z2.string().trim().min(1).max(24)).max(30),
  preferredNeighborhoodId: z2.string().trim().max(64).optional(),
  recentlyViewedIds: z2.array(z2.string().trim().min(1).max(90)).max(40),
  restockAlertProductIds: z2.array(z2.string().trim().min(1).max(90)).max(100)
});
var VendorApplySchema = z2.object({
  name: z2.string().trim().min(2, "Nom boutique requis.").max(100),
  city: z2.string().trim().min(2).max(64),
  specialty: z2.string().trim().min(2).max(120),
  description: z2.string().trim().min(10).max(1200),
  phone: z2.string().trim().min(6).max(32)
});
var PayoutRequestSchema = z2.object({
  shopId: z2.string().trim().min(2).max(90),
  amountFcfa: z2.coerce.number().int().min(1e3, "Minimum 1 000 FCFA.").max(5e7),
  mobileMoneyNumber: z2.string().trim().min(6).max(32),
  provider: z2.enum(["mtn_money", "moov_money"])
});
var AdminShopStatusSchema = z2.object({
  status: z2.enum(["pending_verification", "active", "suspended", "rejected"])
});
var AdminPayoutStatusSchema = z2.object({
  status: z2.enum(["approved", "paid", "rejected"])
});
var AdminUserStatusSchema = z2.object({
  status: z2.enum(["active", "suspended", "anonymized"])
});
var AdminUserRoleSchema = z2.object({
  role: z2.enum(["buyer", "vendor", "relay_operator", "admin", "super_admin"]),
  permissionLevel: z2.coerce.number().int().min(0).max(5).optional(),
  relayPointId: z2.string().trim().max(90).optional()
});
var UpdatePermissionLevelSchema = z2.object({
  requiredLevel: z2.coerce.number().int().min(0).max(5),
  reason: z2.string().trim().max(300).optional()
});
var CreateConfusionReportSchema = z2.object({
  productId: z2.string().trim().min(2).max(90),
  message: z2.string().trim().min(5, "D\xE9crivez la confusion constat\xE9e (5 caract\xE8res min.).").max(1200)
});
var ReplyConfusionReportSchema = z2.object({
  reply: z2.string().trim().min(2, "R\xE9ponse requise.").max(1200),
  status: z2.enum(["acknowledged", "resolved"]).default("resolved")
});
var RelayScanSchema = z2.object({
  orderId: z2.string().trim().max(90).optional(),
  orderNumber: z2.string().trim().max(40).optional(),
  qrToken: z2.string().trim().min(4, "Code QR requis.").max(140)
});
var BannerCreateSchema = z2.object({
  title: z2.string().trim().min(3).max(140),
  subtitle: z2.string().trim().max(240).optional().default(""),
  ctaLabel: z2.string().trim().max(60).optional().default("D\xE9couvrir"),
  targetUrl: z2.string().trim().max(300).optional().default("/market/catalogue"),
  active: z2.boolean().optional().default(true)
});
var SubscriptionCreateSchema = z2.object({
  planName: z2.string().trim().min(2).max(80).default("Goma Privil\xE8ge"),
  paymentMethod: z2.enum(["mtn_money", "moov_money", "card"]).default("mtn_money")
});
var AdminOrderUpdateSchema = z2.object({
  paymentStatus: z2.enum(["pending", "paid", "cod_confirmed", "failed", "refunded"]).optional(),
  fulfillmentStatus: z2.enum([
    "pending",
    "preparing",
    "shipped",
    "delivered",
    "cancelled",
    "disputed"
  ]).optional()
});
var AdminReviewModerationSchema = z2.object({
  status: z2.enum(["visible", "hidden"])
});
var FedaPayCheckoutBodySchema = z2.object({
  orderId: z2.string().trim().max(90).optional(),
  orderNumber: z2.string().trim().min(2).max(50),
  amountFcfa: z2.coerce.number().int().min(100, "Montant minimum 100 FCFA."),
  customerName: z2.string().trim().min(1).max(120).default("Client Goma"),
  customerEmail: z2.string().trim().email().optional(),
  phone: z2.string().trim().max(32).optional(),
  customerPhone: z2.string().trim().max(32).optional(),
  callbackUrl: z2.string().trim().url().optional()
});
var FedaPayVerifyBodySchema = z2.object({
  transactionId: z2.string().trim().min(1).max(120)
});
var OrderConfirmationEmailBodySchema = z2.object({
  toEmail: z2.string().trim().email().optional(),
  customerEmail: z2.string().trim().email().optional(),
  orderNumber: z2.string().trim().min(2).max(50),
  customerName: z2.string().trim().min(1).max(120).default("Client Goma"),
  totalFcfa: z2.coerce.number().min(0).default(0),
  city: z2.string().trim().max(64).default("Cotonou"),
  deliveryMode: z2.enum(["delivery", "pickup"]).default("delivery")
});
var OrderSmsBodySchema = z2.object({
  phone: z2.string().trim().min(6).max(32),
  orderNumber: z2.string().trim().min(2).max(50),
  totalFcfa: z2.coerce.number().min(0).default(0),
  qrToken: z2.string().trim().max(80).optional(),
  deliveryMode: z2.enum(["delivery", "pickup"]).default("delivery")
});
var ProductImageUploadBodySchema = z2.object({
  dataUrl: z2.string().min(32).max(12e6)
});

// backend/routes/marketplace.ts
var PRODUCTS_CACHE_KEY = "catalog:products:published:v1";
var SHOPS_CACHE_KEY = "catalog:shops:active:v1";
function sendZodError(res, error) {
  const firstIssue = error.issues[0];
  res.status(400).json({
    error: firstIssue?.message || "Donn\xE9es de requ\xEAte invalides.",
    issues: error.issues.map((i) => ({
      path: i.path.join("."),
      message: i.message
    }))
  });
}
async function invalidateCatalogCaches() {
  await Promise.all([
    redisService.del(PRODUCTS_CACHE_KEY),
    redisService.del(SHOPS_CACHE_KEY)
  ]);
}
async function recordAuditLog(params) {
  if (hasPostgresConfigured()) {
    try {
      const pool = getPgPool();
      const prevRes = await pool.query(
        `SELECT entry_hash FROM audit_logs ORDER BY created_at DESC LIMIT 1`
      );
      const prevHash = prevRes.rows[0]?.entry_hash || "GENESIS";
      const createdAt = (/* @__PURE__ */ new Date()).toISOString();
      const entryHash = computeAuditEntryHash({
        prevHash,
        actorUid: params.actorUid,
        action: params.action,
        targetId: params.targetId,
        createdAt
      });
      const id = `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      await pool.query(
        `INSERT INTO audit_logs (
           id, actor_uid, actor_role, actor_ip, action, target_collection,
           target_id, details, prev_hash, entry_hash, created_at
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
        [
          id,
          params.actorUid,
          params.actorRole,
          params.actorIp || "",
          params.action,
          params.targetCollection,
          params.targetId,
          params.details || "",
          prevHash,
          entryHash,
          createdAt
        ]
      );
    } catch {
    }
    return;
  }
  previewStore.appendAudit(params);
}
async function grantDeliveryLoyaltyPoints(params) {
  if (!params.buyerUid || params.totalFcfa <= 0) return;
  const pointsEarned = Math.max(5, Math.floor(params.totalFcfa / 1e3));
  const entryId = `loy-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const reason = `Commande livr\xE9e ${params.orderNumber}`;
  if (hasPostgresConfigured()) {
    try {
      const pool = getPgPool();
      const already = await pool.query(
        `SELECT loyalty_points_earned FROM orders WHERE id = $1 LIMIT 1`,
        [params.orderId]
      );
      if ((already.rows[0]?.loyalty_points_earned ?? 0) > 0) return;
      await pool.query(
        `UPDATE orders SET loyalty_points_earned = $2 WHERE id = $1`,
        [params.orderId, pointsEarned]
      );
      await pool.query(
        `UPDATE users SET loyalty_points = loyalty_points + $2 WHERE id = $1`,
        [params.buyerUid, pointsEarned]
      );
      await pool.query(
        `INSERT INTO loyalty_ledger (id, uid, order_id, points_delta, reason)
         VALUES ($1, $2, $3, $4, $5)`,
        [entryId, params.buyerUid, params.orderId, pointsEarned, reason]
      );
    } catch {
    }
    return;
  }
  const order = previewStore.orders.get(params.orderId);
  if (order && (order.loyaltyPointsEarned ?? 0) > 0) return;
  if (order) {
    previewStore.orders.set(params.orderId, {
      ...order,
      loyaltyPointsEarned: pointsEarned
    });
  }
  const buyer = previewStore.users.get(params.buyerUid);
  if (buyer) {
    previewStore.users.set(params.buyerUid, {
      ...buyer,
      loyaltyPoints: (buyer.loyaltyPoints ?? 0) + pointsEarned
    });
  }
  previewStore.loyaltyLedger.unshift({
    id: entryId,
    uid: params.buyerUid,
    orderId: params.orderId,
    pointsDelta: pointsEarned,
    reason,
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  });
}
async function performUserAnonymization(params) {
  const shortHash = crypto6.createHash("sha256").update(params.targetUid).digest("hex").slice(0, 10);
  const anonymizedEmail = `anonymized-${shortHash}@anonymized.goma.local`;
  if (hasPostgresConfigured()) {
    const pool = getPgPool();
    const res = await pool.query(
      `SELECT email, role FROM users WHERE id = $1 LIMIT 1`,
      [params.targetUid]
    );
    const row = res.rows[0];
    if (!row) {
      return { ok: false, status: 404, error: "Compte introuvable." };
    }
    if (row.email?.toLowerCase() === BOOTSTRAP_SUPER_ADMIN_EMAIL) {
      return {
        ok: false,
        status: 403,
        error: "Le compte Super Admin principal ne peut pas \xEAtre anonymis\xE9."
      };
    }
    await pool.query(
      `UPDATE users
       SET email = $2,
           password_hash = NULL,
           full_name = 'Compte anonymis\xE9',
           phone = '',
           address = '',
           status = 'anonymized',
           is_premium = FALSE,
           updated_at = NOW()
       WHERE id = $1`,
      [params.targetUid, anonymizedEmail]
    );
    await pool.query(
      `UPDATE orders
       SET customer_name = 'Client anonymis\xE9',
           phone = '\u2022\u2022\u2022\u2022',
           address = 'Donn\xE9es effac\xE9es (APDP)'
       WHERE buyer_uid = $1`,
      [params.targetUid]
    );
    await pool.query(`DELETE FROM wishlists WHERE uid = $1`, [params.targetUid]);
    await pool.query(`DELETE FROM dressing_profiles WHERE uid = $1`, [
      params.targetUid
    ]);
  } else {
    const target = previewStore.users.get(params.targetUid);
    if (!target) {
      return { ok: false, status: 404, error: "Compte introuvable." };
    }
    if (target.email.toLowerCase() === BOOTSTRAP_SUPER_ADMIN_EMAIL) {
      return {
        ok: false,
        status: 403,
        error: "Le compte Super Admin principal ne peut pas \xEAtre anonymis\xE9."
      };
    }
    previewStore.users.set(params.targetUid, {
      ...target,
      email: anonymizedEmail,
      passwordHash: void 0,
      fullName: "Compte anonymis\xE9",
      phone: "",
      address: "",
      status: "anonymized",
      isPremium: false,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    });
    for (const [id, order] of previewStore.orders.entries()) {
      if (order.buyerUid === params.targetUid) {
        previewStore.orders.set(id, {
          ...order,
          customerName: "Client anonymis\xE9",
          phone: "\u2022\u2022\u2022\u2022",
          address: "Donn\xE9es effac\xE9es (APDP)"
        });
      }
    }
    previewStore.wishlists.delete(params.targetUid);
    previewStore.dressingProfiles.delete(params.targetUid);
  }
  await recordAuditLog({
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    actorIp: params.actorIp,
    action: "gdpr_account_anonymized",
    targetCollection: "users",
    targetId: params.targetUid,
    details: "Anonymisation APDP / conservation l\xE9gale commandes"
  });
  return { ok: true };
}
function createMarketplaceRouter() {
  const router = Router();
  const authLimiter = createRateLimiter({
    bucket: "auth",
    maxRequests: 25,
    windowSeconds: 60
  });
  const writeLimiter = createRateLimiter({
    bucket: "writes",
    maxRequests: 45,
    windowSeconds: 60
  });
  router.post("/auth/register", authLimiter, async (req, res) => {
    const parsed2 = AuthRegisterSchema.safeParse(req.body);
    if (!parsed2.success) {
      sendZodError(res, parsed2.error);
      return;
    }
    const { email, password, fullName, phone, city, rememberMe } = parsed2.data;
    const normalizedEmail = email.toLowerCase();
    const isBootstrapSuper = normalizedEmail === BOOTSTRAP_SUPER_ADMIN_EMAIL;
    const role = isBootstrapSuper ? "super_admin" : "buyer";
    const permissionLevel = isBootstrapSuper ? 0 : 5;
    const passwordHash = hashPassword(password);
    const uid = `usr-${crypto6.randomUUID()}`;
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    if (hasPostgresConfigured()) {
      const pool = getPgPool();
      const existing = await pool.query(
        "SELECT id FROM users WHERE LOWER(email) = $1 LIMIT 1",
        [normalizedEmail]
      );
      if (existing.rows.length > 0) {
        res.status(409).json({
          error: "Un compte existe d\xE9j\xE0 avec cette adresse e-mail."
        });
        return;
      }
      await pool.query(
        `INSERT INTO users (
           id, email, password_hash, full_name, phone, city,
           provider, role, permission_level, status, is_premium, loyalty_points
         ) VALUES ($1, $2, $3, $4, $5, $6, 'email', $7, $8, 'active', $9, 0)`,
        [
          uid,
          normalizedEmail,
          passwordHash,
          fullName,
          phone,
          city,
          role,
          permissionLevel,
          isBootstrapSuper
        ]
      );
    } else {
      if (previewStore.findUserByEmail(normalizedEmail)) {
        res.status(409).json({
          error: "Un compte existe d\xE9j\xE0 avec cette adresse e-mail."
        });
        return;
      }
      const record = {
        id: uid,
        email: normalizedEmail,
        passwordHash,
        fullName,
        phone,
        city,
        address: "",
        provider: "email",
        role,
        permissionLevel,
        status: "active",
        isPremium: isBootstrapSuper,
        loyaltyPoints: 0,
        createdAt: nowIso,
        updatedAt: nowIso
      };
      previewStore.users.set(uid, record);
    }
    const { token } = await signAutonomousJwt({
      sub: uid,
      email: normalizedEmail,
      role,
      permissionLevel,
      fullName,
      isPremium: isBootstrapSuper,
      rememberMe
    });
    await recordAuditLog({
      actorUid: uid,
      actorRole: role,
      actorIp: req.ip,
      action: "auth_registered",
      targetCollection: "users",
      targetId: uid
    });
    res.status(201).json({
      token,
      user: {
        id: uid,
        fullName,
        phone,
        email: normalizedEmail,
        city,
        address: "",
        provider: "email",
        role,
        permissionLevel,
        status: "active",
        isPremium: isBootstrapSuper,
        loyaltyPoints: 0,
        rememberMe,
        createdAt: nowIso
      }
    });
  });
  router.post("/auth/login", authLimiter, async (req, res) => {
    const parsed2 = AuthLoginSchema.safeParse(req.body);
    if (!parsed2.success) {
      sendZodError(res, parsed2.error);
      return;
    }
    const { email, password, rememberMe } = parsed2.data;
    const normalizedEmail = email.toLowerCase();
    const lockRemaining = await redisService.getLoginLockRemainingSeconds(
      normalizedEmail
    );
    if (lockRemaining > 0) {
      const minutes = Math.max(1, Math.ceil(lockRemaining / 60));
      res.status(423).json({
        error: `Compte temporairement verrouill\xE9 suite \xE0 plusieurs \xE9checs. R\xE9essayez dans ${minutes} min.`,
        lockRemainingSeconds: lockRemaining
      });
      return;
    }
    if (hasPostgresConfigured()) {
      const pool = getPgPool();
      const rowRes = await pool.query(
        `SELECT id, email, password_hash, full_name, phone, city, address, provider,
                role, permission_level, status, shop_id, is_premium, loyalty_points,
                relay_point_id, created_at
         FROM users WHERE LOWER(email) = $1 LIMIT 1`,
        [normalizedEmail]
      );
      const user = rowRes.rows[0];
      if (!user || !user.password_hash || !verifyPassword(password, user.password_hash)) {
        const failInfo = await redisService.recordLoginFailure(
          normalizedEmail,
          computeBruteForceLockSeconds
        );
        if (failInfo.lockSeconds > 0) {
          res.status(423).json({
            error: `Trop de tentatives infructueuses. Compte verrouill\xE9 pendant ${Math.round(failInfo.lockSeconds / 60)} min.`,
            lockRemainingSeconds: failInfo.lockSeconds
          });
          return;
        }
        res.status(401).json({ error: "E-mail ou mot de passe incorrect." });
        return;
      }
      if (user.status === "suspended") {
        res.status(403).json({ error: "Ce compte est suspendu." });
        return;
      }
      if (user.status === "anonymized") {
        res.status(403).json({ error: "Ce compte a \xE9t\xE9 anonymis\xE9." });
        return;
      }
      await redisService.clearLoginFailures(normalizedEmail);
      const finalRole2 = normalizedEmail === BOOTSTRAP_SUPER_ADMIN_EMAIL ? "super_admin" : user.role;
      const permissionLevel2 = resolvePermissionLevel(
        finalRole2,
        user.permission_level,
        user.email
      );
      const isPremium = Boolean(user.is_premium);
      const ttlSeconds2 = rememberMe === false ? 43200 : 1209600;
      const { token: token2, jti: jti2 } = await signAutonomousJwt({
        sub: user.id,
        email: user.email,
        role: finalRole2,
        permissionLevel: permissionLevel2,
        fullName: user.full_name,
        isPremium,
        relayPointId: user.relay_point_id ?? void 0,
        rememberMe
      });
      let sessionNotice2;
      if (finalRole2 === "vendor" || finalRole2 === "relay_operator") {
        const sess = await redisService.registerUserSessionJti({
          uid: user.id,
          jti: jti2,
          maxConcurrent: 2,
          ttlSeconds: ttlSeconds2
        });
        if (sess.revokedOldCount > 0) {
          sessionNotice2 = "Une session ant\xE9rieure a \xE9t\xE9 d\xE9connect\xE9e (limite de 2 sessions simultan\xE9es).";
        }
      }
      res.json({
        token: token2,
        ...sessionNotice2 ? { sessionNotice: sessionNotice2 } : {},
        user: {
          id: user.id,
          fullName: user.full_name,
          phone: user.phone || "",
          email: user.email,
          city: user.city || "Cotonou",
          address: user.address || "",
          provider: user.provider,
          role: finalRole2,
          permissionLevel: permissionLevel2,
          status: user.status,
          shopId: user.shop_id ?? void 0,
          isPremium,
          loyaltyPoints: user.loyalty_points ?? 0,
          relayPointId: user.relay_point_id ?? void 0,
          rememberMe,
          createdAt: user.created_at
        }
      });
      return;
    }
    const stored = previewStore.findUserByEmail(normalizedEmail);
    if (!stored || !stored.passwordHash || !verifyPassword(password, stored.passwordHash)) {
      const failInfo = await redisService.recordLoginFailure(
        normalizedEmail,
        computeBruteForceLockSeconds
      );
      if (failInfo.lockSeconds > 0) {
        res.status(423).json({
          error: `Trop de tentatives infructueuses. Compte verrouill\xE9 pendant ${Math.round(failInfo.lockSeconds / 60)} min.`,
          lockRemainingSeconds: failInfo.lockSeconds
        });
        return;
      }
      res.status(401).json({ error: "E-mail ou mot de passe incorrect." });
      return;
    }
    if (stored.status === "suspended") {
      res.status(403).json({ error: "Ce compte est suspendu." });
      return;
    }
    if (stored.status === "anonymized") {
      res.status(403).json({ error: "Ce compte a \xE9t\xE9 anonymis\xE9." });
      return;
    }
    await redisService.clearLoginFailures(normalizedEmail);
    const ttlSeconds = rememberMe === false ? 43200 : 1209600;
    const finalRole = normalizedEmail === BOOTSTRAP_SUPER_ADMIN_EMAIL ? "super_admin" : stored.role;
    const permissionLevel = resolvePermissionLevel(
      finalRole,
      stored.permissionLevel,
      stored.email
    );
    const { token, jti } = await signAutonomousJwt({
      sub: stored.id,
      email: stored.email,
      role: finalRole,
      permissionLevel,
      fullName: stored.fullName,
      isPremium: stored.isPremium,
      relayPointId: stored.relayPointId,
      rememberMe
    });
    let sessionNotice;
    if (finalRole === "vendor" || finalRole === "relay_operator") {
      const sess = await redisService.registerUserSessionJti({
        uid: stored.id,
        jti,
        maxConcurrent: 2,
        ttlSeconds
      });
      if (sess.revokedOldCount > 0) {
        sessionNotice = "Une session ant\xE9rieure a \xE9t\xE9 d\xE9connect\xE9e (limite de 2 sessions simultan\xE9es).";
      }
    }
    res.json({
      token,
      ...sessionNotice ? { sessionNotice } : {},
      user: previewStore.toUserSession(stored, rememberMe)
    });
  });
  router.post("/auth/logout", requireAuth, async (req, res) => {
    const actor = req.actor;
    if (actor.jti) {
      await redisService.revokeTokenJti(actor.jti);
    }
    await recordAuditLog({
      actorUid: actor.uid,
      actorRole: actor.role,
      actorIp: req.ip,
      action: "auth_logout",
      targetCollection: "users",
      targetId: actor.uid
    });
    res.json({ ok: true });
  });
  const handleGetMe = async (req, res) => {
    const actor = req.actor;
    if (hasPostgresConfigured()) {
      const pool = getPgPool();
      const rowRes = await pool.query(
        `SELECT id, full_name, phone, email, city, address, provider, role,
                permission_level, status, shop_id, is_premium, loyalty_points,
                relay_point_id, created_at
         FROM users WHERE id = $1 LIMIT 1`,
        [actor.uid]
      );
      const row = rowRes.rows[0];
      if (!row) {
        res.status(404).json({ error: "Profil utilisateur introuvable." });
        return;
      }
      res.json({
        user: {
          id: row.id,
          fullName: row.full_name,
          phone: row.phone,
          email: row.email ?? actor.email,
          city: row.city,
          address: row.address,
          provider: row.provider,
          role: actor.role,
          permissionLevel: actor.permissionLevel,
          status: row.status,
          shopId: row.shop_id ?? void 0,
          isPremium: Boolean(row.is_premium),
          loyaltyPoints: row.loyalty_points ?? 0,
          relayPointId: row.relay_point_id ?? void 0,
          rememberMe: true,
          createdAt: row.created_at
        }
      });
      return;
    }
    const stored = previewStore.users.get(actor.uid);
    if (!stored) {
      res.status(404).json({ error: "Profil introuvable." });
      return;
    }
    res.json({ user: previewStore.toUserSession(stored, true) });
  };
  router.get("/auth/me", requireAuth, handleGetMe);
  router.get("/users/me", requireAuth, handleGetMe);
  const handleUpdateProfile = async (req, res) => {
    const parsed2 = UpdateProfileSchema.safeParse(req.body);
    if (!parsed2.success) {
      sendZodError(res, parsed2.error);
      return;
    }
    const actor = req.actor;
    const { fullName, phone, city, address } = parsed2.data;
    if (hasPostgresConfigured()) {
      await getPgPool().query(
        `UPDATE users SET full_name = $2, phone = $3, city = $4, address = $5, updated_at = NOW()
         WHERE id = $1`,
        [actor.uid, fullName, phone, city, address]
      );
    } else {
      const existing = previewStore.users.get(actor.uid);
      if (existing) {
        previewStore.users.set(actor.uid, {
          ...existing,
          fullName,
          phone,
          city,
          address,
          updatedAt: (/* @__PURE__ */ new Date()).toISOString()
        });
      }
    }
    res.json({ ok: true });
  };
  router.put("/auth/profile", requireAuth, handleUpdateProfile);
  router.put("/users/me", requireAuth, handleUpdateProfile);
  router.get("/users/me/export", requireAuth, async (req, res) => {
    const actor = req.actor;
    let payload = {};
    if (hasPostgresConfigured()) {
      const pool = getPgPool();
      const [userR, dressR, wishR, ordR, revR, repR, subR, loyR] = await Promise.all([
        pool.query(
          `SELECT id, email, full_name AS "fullName", phone, city, address,
                    provider, role, permission_level AS "permissionLevel",
                    status, is_premium AS "isPremium", loyalty_points AS "loyaltyPoints",
                    created_at AS "createdAt"
             FROM users WHERE id = $1 LIMIT 1`,
          [actor.uid]
        ),
        pool.query(`SELECT * FROM dressing_profiles WHERE uid = $1 LIMIT 1`, [
          actor.uid
        ]),
        pool.query(`SELECT product_ids FROM wishlists WHERE uid = $1 LIMIT 1`, [
          actor.uid
        ]),
        pool.query(
          `SELECT id, order_number AS "orderNumber", total_fcfa AS "totalFcfa",
                    payment_status AS "paymentStatus", fulfillment_status AS "fulfillmentStatus",
                    delivery_mode AS "deliveryMode", created_at AS "createdAt"
             FROM orders WHERE buyer_uid = $1 ORDER BY created_at DESC`,
          [actor.uid]
        ),
        pool.query(
          `SELECT id, product_id AS "productId", rating, comment, created_at AS "createdAt"
             FROM product_reviews WHERE buyer_uid = $1 ORDER BY created_at DESC`,
          [actor.uid]
        ),
        pool.query(
          `SELECT id, order_id AS "orderId", product_id AS "productId", message, status,
                    vendor_reply AS "vendorReply", created_at AS "createdAt"
             FROM confusion_reports WHERE buyer_uid = $1 ORDER BY created_at DESC`,
          [actor.uid]
        ),
        pool.query(`SELECT * FROM subscriptions WHERE uid = $1 LIMIT 1`, [
          actor.uid
        ]),
        pool.query(
          `SELECT id, order_id AS "orderId", points_delta AS "pointsDelta", reason,
                    created_at AS "createdAt"
             FROM loyalty_ledger WHERE uid = $1 ORDER BY created_at DESC`,
          [actor.uid]
        )
      ]);
      payload = {
        exportedAt: (/* @__PURE__ */ new Date()).toISOString(),
        regulation: "Loi N\xB02017-20 / APDP B\xE9nin & RGPD",
        profile: userR.rows[0] ?? null,
        dressingProfile: dressR.rows[0] ?? null,
        wishlistProductIds: wishR.rows[0]?.product_ids ?? [],
        orders: ordR.rows,
        reviews: revR.rows,
        confusionReports: repR.rows,
        subscription: subR.rows[0] ?? null,
        loyaltyLedger: loyR.rows
      };
    } else {
      const user = previewStore.users.get(actor.uid);
      payload = {
        exportedAt: (/* @__PURE__ */ new Date()).toISOString(),
        regulation: "Loi N\xB02017-20 / APDP B\xE9nin & RGPD",
        profile: user ? previewStore.toUserSession(user, true) : null,
        dressingProfile: previewStore.dressingProfiles.get(actor.uid) ?? null,
        wishlistProductIds: previewStore.wishlists.get(actor.uid) ?? [],
        orders: Array.from(previewStore.orders.values()).filter(
          (o) => o.buyerUid === actor.uid
        ),
        reviews: Array.from(previewStore.reviews.values()).flat().filter((r) => r.buyerUid === actor.uid),
        confusionReports: previewStore.confusionReports.filter(
          (r) => r.buyerUid === actor.uid
        ),
        subscription: previewStore.subscriptions.get(actor.uid) ?? null,
        loyaltyLedger: previewStore.loyaltyLedger.filter(
          (l) => l.uid === actor.uid
        )
      };
    }
    await recordAuditLog({
      actorUid: actor.uid,
      actorRole: actor.role,
      actorIp: req.ip,
      action: "gdpr_data_exported",
      targetCollection: "users",
      targetId: actor.uid
    });
    res.json(payload);
  });
  router.post(
    "/users/me/anonymize",
    requireAuth,
    writeLimiter,
    async (req, res) => {
      const actor = req.actor;
      const result = await performUserAnonymization({
        targetUid: actor.uid,
        actorUid: actor.uid,
        actorRole: actor.role,
        actorIp: req.ip
      });
      if (!result.ok) {
        res.status(result.status ?? 400).json({ error: result.error });
        return;
      }
      if (actor.jti) {
        await redisService.revokeTokenJti(actor.jti);
      }
      res.json({
        ok: true,
        message: "Votre compte a \xE9t\xE9 anonymis\xE9 conform\xE9ment aux r\xE8gles APDP."
      });
    }
  );
  router.get("/banners", async (_req, res) => {
    if (hasPostgresConfigured()) {
      try {
        const result = await getPgPool().query(
          `SELECT id, title, subtitle, cta_label AS "ctaLabel",
                  target_url AS "targetUrl", active, created_at AS "createdAt"
           FROM banners WHERE active = TRUE ORDER BY created_at DESC LIMIT 12`
        );
        res.json({ banners: result.rows });
        return;
      } catch {
      }
    }
    res.json({
      banners: previewStore.banners.filter((b) => b.active)
    });
  });
  router.get("/products", optionalAuthMiddleware, async (req, res) => {
    const parsed2 = ProductFilterQuerySchema.safeParse(req.query);
    if (!parsed2.success) {
      sendZodError(res, parsed2.error);
      return;
    }
    const q = parsed2.data;
    const actor = req.actor;
    const canSeeEarlyAccess = Boolean(
      actor && (actor.isPremium || actor.role === "admin" || actor.role === "super_admin" || actor.role === "vendor")
    );
    const isUnfiltered = !q.condition && !q.segment && !q.filter && !q.q && !q.shopId && !q.color && q.pmin === void 0 && q.pmax === void 0 && q.stock === void 0 && q.lat === void 0 && q.lng === void 0 && !q.sort;
    if (isUnfiltered && !canSeeEarlyAccess) {
      const cached = await redisService.getJson(PRODUCTS_CACHE_KEY);
      if (cached) {
        res.json({ products: cached.filter((p) => !p.isEarlyAccess), cached: true });
        return;
      }
    }
    if (hasPostgresConfigured()) {
      const sql = buildProductsFilterQuery({
        condition: q.condition,
        segment: q.segment,
        filter: q.filter,
        q: q.q,
        shopId: q.shopId,
        color: q.color,
        pmin: q.pmin,
        pmax: q.pmax,
        inStockOnly: q.stock === true || q.stock === "true" || q.stock === "1",
        lat: q.lat,
        lng: q.lng,
        radiusKm: q.radiusKm,
        sort: q.sort
      });
      const result = await getPgPool().query(sql.text, sql.values);
      const products = result.rows.map((row) => normalizeProduct({ ...row, reviews: [] })).filter((p) => !p.isEarlyAccess || canSeeEarlyAccess);
      if (isUnfiltered && !canSeeEarlyAccess) {
        await redisService.setJson(PRODUCTS_CACHE_KEY, products, 60);
      }
      res.json({ products, cached: false });
      return;
    }
    const allPublished = Array.from(previewStore.products.values()).filter(
      (p) => (p.status ?? "published") === "published" && (!p.isEarlyAccess || canSeeEarlyAccess || actor && p.ownerUid === actor.uid)
    );
    const shops = Array.from(previewStore.shops.values());
    const filtered = isUnfiltered ? allPublished : filterAndSortProducts(allPublished, {
      condition: q.condition ?? "all",
      segment: q.segment ?? "Tous",
      filter: q.filter ?? "all",
      query: q.q ?? "",
      shopId: q.shopId,
      color: q.color ?? "all",
      minPriceFcfa: q.pmin,
      maxPriceFcfa: q.pmax,
      inStockOnly: q.stock === true || q.stock === "true" || q.stock === "1",
      userCoords: typeof q.lat === "number" && typeof q.lng === "number" ? { lat: q.lat, lng: q.lng } : null,
      maxDistanceKm: q.radiusKm,
      shops,
      sortBy: q.sort ?? "featured"
    });
    if (isUnfiltered && !canSeeEarlyAccess) {
      await redisService.setJson(PRODUCTS_CACHE_KEY, filtered, 60);
    }
    res.json({ products: filtered, cached: false });
  });
  router.get("/products/early-access", requireAuth, async (req, res) => {
    const actor = req.actor;
    if (!actor.isPremium && actor.role !== "admin" && actor.role !== "super_admin") {
      res.status(403).json({
        error: "L\u2019acc\xE8s anticip\xE9 et les ventes priv\xE9es sont r\xE9serv\xE9s aux membres Goma Privil\xE8ge."
      });
      return;
    }
    if (hasPostgresConfigured()) {
      const result = await getPgPool().query(
        `SELECT id, reference, name, brand, shop_id AS "shopId", shop_name AS "shopName",
                owner_uid AS "ownerUid", condition, segment, color,
                price_fcfa AS "priceFcfa", material, origin, sizes,
                stock_count AS "stockCount", is_unique_piece AS "isUniquePiece",
                is_new_arrival AS "isNewArrival", is_best_seller AS "isBestSeller",
                is_early_access AS "isEarlyAccess",
                premium_discount_pct AS "premiumDiscountPct",
                status, images, description, geo_city AS "geoCity",
                created_at AS "createdAt", updated_at AS "updatedAt"
         FROM products
         WHERE status = 'published' AND is_early_access = TRUE
         ORDER BY published_at DESC LIMIT 80`
      );
      res.json({
        products: result.rows.map(
          (row) => normalizeProduct({ ...row, reviews: [] })
        )
      });
      return;
    }
    const earlyProducts = Array.from(previewStore.products.values()).filter(
      (p) => (p.status ?? "published") === "published" && p.isEarlyAccess
    );
    res.json({ products: earlyProducts });
  });
  router.get("/shops", async (_req, res) => {
    const cached = await redisService.getJson(SHOPS_CACHE_KEY);
    if (cached) {
      res.json({ shops: cached, cached: true });
      return;
    }
    if (hasPostgresConfigured()) {
      const result = await getPgPool().query(
        `SELECT id, owner_uid AS "ownerUid", name, city, rating::float8, review_count AS "reviewCount",
                specialty, description, phone, verified, status, lat, lng,
                pickup_address AS "pickupAddress", pickup_hours AS "pickupHours",
                created_at AS "createdAt", updated_at AS "updatedAt"
         FROM shops WHERE status = 'active' ORDER BY rating DESC, name ASC`
      );
      await redisService.setJson(SHOPS_CACHE_KEY, result.rows, 120);
      res.json({ shops: result.rows, cached: false });
      return;
    }
    const shops = Array.from(previewStore.shops.values()).filter(
      (s) => (s.status ?? "active") === "active"
    );
    await redisService.setJson(SHOPS_CACHE_KEY, shops, 120);
    res.json({ shops, cached: false });
  });
  router.get("/relay-points/nearby", async (req, res) => {
    const parsed2 = NearbyQuerySchema.safeParse(req.query);
    if (!parsed2.success) {
      sendZodError(res, parsed2.error);
      return;
    }
    const { lat, lng, radiusKm } = parsed2.data;
    if (hasPostgresConfigured()) {
      const q = buildNearbyRelayPointsQuery({ lat, lng, radiusKm });
      const result = await getPgPool().query(q.text, q.values);
      res.json({ relayPoints: result.rows, engine: "postgis" });
      return;
    }
    res.json({
      relayPoints: previewStore.getNearbyRelays(lat, lng, radiusKm),
      engine: "preview-haversine"
    });
  });
  router.get("/products/:productId/reviews", async (req, res) => {
    const productId = req.params.productId;
    if (hasPostgresConfigured()) {
      const result = await getPgPool().query(
        `SELECT id, product_id AS "productId", buyer_uid AS "buyerUid", author,
                rating, comment, date_label AS "date", status,
                verified_purchase AS "verifiedPurchase", created_at AS "createdAt"
         FROM product_reviews
         WHERE product_id = $1 AND status = 'visible'
         ORDER BY created_at DESC`,
        [productId]
      );
      res.json({ reviews: result.rows });
      return;
    }
    const list = (previewStore.reviews.get(productId) ?? []).filter(
      (r) => (r.status ?? "visible") === "visible"
    );
    res.json({ reviews: list });
  });
  router.post(
    "/products/:productId/reviews",
    requireAuth,
    writeLimiter,
    async (req, res) => {
      const parsed2 = SubmitReviewSchema.safeParse(req.body);
      if (!parsed2.success) {
        sendZodError(res, parsed2.error);
        return;
      }
      const actor = req.actor;
      const productId = req.params.productId;
      const id = `rev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      if (hasPostgresConfigured()) {
        const pool = getPgPool();
        const deliveredRes = await pool.query(
          `SELECT o.id
           FROM orders o
           JOIN order_items oi ON oi.order_id = o.id
           WHERE o.buyer_uid = $1
             AND o.fulfillment_status = 'delivered'
             AND oi.product_id = $2
           LIMIT 1`,
          [actor.uid, productId]
        );
        if (deliveredRes.rows.length === 0) {
          res.status(403).json({
            error: "Seuls les clients ayant re\xE7u ou retir\xE9 cet article peuvent publier un avis v\xE9rifi\xE9."
          });
          return;
        }
        const dupRes = await pool.query(
          `SELECT id FROM product_reviews WHERE product_id = $1 AND buyer_uid = $2 LIMIT 1`,
          [productId, actor.uid]
        );
        if (dupRes.rows.length > 0) {
          res.status(409).json({
            error: "Vous avez d\xE9j\xE0 publi\xE9 un avis v\xE9rifi\xE9 pour cet article."
          });
          return;
        }
        const review2 = {
          id,
          productId,
          buyerUid: actor.uid,
          author: actor.fullName,
          rating: parsed2.data.rating,
          comment: parsed2.data.comment,
          date: "\xC0 l'instant",
          status: "visible",
          verifiedPurchase: true,
          createdAt: nowIso
        };
        await pool.query(
          `INSERT INTO product_reviews (
             id, product_id, buyer_uid, author, rating, comment, date_label, status, verified_purchase
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, 'visible', TRUE)`,
          [id, productId, actor.uid, actor.fullName, review2.rating, review2.comment, review2.date]
        );
        res.status(201).json({ review: review2 });
        return;
      }
      const hasDeliveredPurchase = Array.from(previewStore.orders.values()).some(
        (o) => o.buyerUid === actor.uid && o.fulfillmentStatus === "delivered" && (o.items ?? []).some((item) => item.productId === productId)
      );
      if (!hasDeliveredPurchase) {
        res.status(403).json({
          error: "Seuls les clients ayant re\xE7u ou retir\xE9 cet article peuvent publier un avis v\xE9rifi\xE9."
        });
        return;
      }
      const existingReviews = previewStore.reviews.get(productId) ?? [];
      if (existingReviews.some((r) => r.buyerUid === actor.uid)) {
        res.status(409).json({
          error: "Vous avez d\xE9j\xE0 publi\xE9 un avis v\xE9rifi\xE9 pour cet article."
        });
        return;
      }
      const review = {
        id,
        productId,
        buyerUid: actor.uid,
        author: actor.fullName,
        rating: parsed2.data.rating,
        comment: parsed2.data.comment,
        date: "\xC0 l'instant",
        status: "visible",
        verifiedPurchase: true,
        createdAt: nowIso
      };
      previewStore.reviews.set(productId, [review, ...existingReviews]);
      res.status(201).json({ review });
    }
  );
  router.post("/wishlist/sync", requireAuth, async (req, res) => {
    const parsed2 = z3.object({ guestIds: z3.array(z3.string().trim()).max(100).default([]) }).safeParse(req.body);
    if (!parsed2.success) {
      sendZodError(res, parsed2.error);
      return;
    }
    const actor = req.actor;
    let existing = [];
    if (hasPostgresConfigured()) {
      const rowRes = await getPgPool().query(
        "SELECT product_ids FROM wishlists WHERE uid = $1 LIMIT 1",
        [actor.uid]
      );
      existing = rowRes.rows[0]?.product_ids ?? [];
    } else {
      existing = previewStore.wishlists.get(actor.uid) ?? [];
    }
    const { merged, syncedCount } = mergeWishlistOnAuth(
      existing,
      parsed2.data.guestIds
    );
    const trimmed = merged.slice(0, 100);
    if (hasPostgresConfigured()) {
      await getPgPool().query(
        `INSERT INTO wishlists (uid, product_ids, updated_at)
         VALUES ($1, $2::jsonb, NOW())
         ON CONFLICT (uid) DO UPDATE SET product_ids = EXCLUDED.product_ids, updated_at = NOW()`,
        [actor.uid, JSON.stringify(trimmed)]
      );
    } else {
      previewStore.wishlists.set(actor.uid, trimmed);
    }
    res.json({ accountIds: trimmed, syncedCount });
  });
  router.put("/wishlist", requireAuth, async (req, res) => {
    const parsed2 = WishlistSaveSchema.safeParse(req.body);
    if (!parsed2.success) {
      sendZodError(res, parsed2.error);
      return;
    }
    const actor = req.actor;
    const trimmed = parsed2.data.productIds.slice(0, 100);
    if (hasPostgresConfigured()) {
      await getPgPool().query(
        `INSERT INTO wishlists (uid, product_ids, updated_at)
         VALUES ($1, $2::jsonb, NOW())
         ON CONFLICT (uid) DO UPDATE SET product_ids = EXCLUDED.product_ids, updated_at = NOW()`,
        [actor.uid, JSON.stringify(trimmed)]
      );
    } else {
      previewStore.wishlists.set(actor.uid, trimmed);
    }
    res.json({ ok: true, productIds: trimmed });
  });
  router.put("/dressing", requireAuth, async (req, res) => {
    const parsed2 = DressingSaveSchema.safeParse(req.body);
    if (!parsed2.success) {
      sendZodError(res, parsed2.error);
      return;
    }
    const actor = req.actor;
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const profile = {
      uid: actor.uid,
      preferredSizes: parsed2.data.preferredSizes,
      preferredNeighborhoodId: parsed2.data.preferredNeighborhoodId || "haie-vive",
      recentlyViewedIds: parsed2.data.recentlyViewedIds,
      restockAlertProductIds: parsed2.data.restockAlertProductIds,
      updatedAt: nowIso
    };
    if (hasPostgresConfigured()) {
      await getPgPool().query(
        `INSERT INTO dressing_profiles (
           uid, preferred_sizes, preferred_neighborhood_id, recently_viewed_ids, restock_alert_product_ids, updated_at
         ) VALUES ($1, $2::jsonb, $3, $4::jsonb, $5::jsonb, NOW())
         ON CONFLICT (uid) DO UPDATE SET
           preferred_sizes = EXCLUDED.preferred_sizes,
           preferred_neighborhood_id = EXCLUDED.preferred_neighborhood_id,
           recently_viewed_ids = EXCLUDED.recently_viewed_ids,
           restock_alert_product_ids = EXCLUDED.restock_alert_product_ids,
           updated_at = NOW()`,
        [
          actor.uid,
          JSON.stringify(profile.preferredSizes),
          profile.preferredNeighborhoodId,
          JSON.stringify(profile.recentlyViewedIds),
          JSON.stringify(profile.restockAlertProductIds)
        ]
      );
    } else {
      previewStore.dressingProfiles.set(actor.uid, profile);
    }
    res.json({ dressing: profile });
  });
  router.post("/dressing/sync", requireAuth, async (req, res) => {
    const parsed2 = DressingSaveSchema.safeParse(req.body);
    if (!parsed2.success) {
      sendZodError(res, parsed2.error);
      return;
    }
    const actor = req.actor;
    let remote = {};
    if (hasPostgresConfigured()) {
      const rowRes = await getPgPool().query(
        `SELECT preferred_sizes, preferred_neighborhood_id, recently_viewed_ids, restock_alert_product_ids
         FROM dressing_profiles WHERE uid = $1 LIMIT 1`,
        [actor.uid]
      );
      if (rowRes.rows[0]) {
        remote = {
          preferredSizes: rowRes.rows[0].preferred_sizes,
          preferredNeighborhoodId: rowRes.rows[0].preferred_neighborhood_id ?? void 0,
          recentlyViewedIds: rowRes.rows[0].recently_viewed_ids,
          restockAlertProductIds: rowRes.rows[0].restock_alert_product_ids
        };
      }
    } else {
      remote = previewStore.dressingProfiles.get(actor.uid) ?? {};
    }
    const mergeIds = (a = [], b = [], maxLen) => Array.from(/* @__PURE__ */ new Set([...a, ...b])).slice(0, maxLen);
    const merged = {
      uid: actor.uid,
      preferredSizes: mergeIds(
        remote.preferredSizes,
        parsed2.data.preferredSizes,
        30
      ),
      preferredNeighborhoodId: remote.preferredNeighborhoodId || parsed2.data.preferredNeighborhoodId || "haie-vive",
      recentlyViewedIds: mergeIds(
        parsed2.data.recentlyViewedIds,
        remote.recentlyViewedIds,
        40
      ),
      restockAlertProductIds: mergeIds(
        remote.restockAlertProductIds,
        parsed2.data.restockAlertProductIds,
        100
      ),
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    if (hasPostgresConfigured()) {
      await getPgPool().query(
        `INSERT INTO dressing_profiles (
           uid, preferred_sizes, preferred_neighborhood_id, recently_viewed_ids, restock_alert_product_ids, updated_at
         ) VALUES ($1, $2::jsonb, $3, $4::jsonb, $5::jsonb, NOW())
         ON CONFLICT (uid) DO UPDATE SET
           preferred_sizes = EXCLUDED.preferred_sizes,
           preferred_neighborhood_id = EXCLUDED.preferred_neighborhood_id,
           recently_viewed_ids = EXCLUDED.recently_viewed_ids,
           restock_alert_product_ids = EXCLUDED.restock_alert_product_ids,
           updated_at = NOW()`,
        [
          actor.uid,
          JSON.stringify(merged.preferredSizes),
          merged.preferredNeighborhoodId,
          JSON.stringify(merged.recentlyViewedIds),
          JSON.stringify(merged.restockAlertProductIds)
        ]
      );
    } else {
      previewStore.dressingProfiles.set(actor.uid, merged);
    }
    res.json({ dressing: merged });
  });
  router.get("/subscriptions/me", requireAuth, async (req, res) => {
    const actor = req.actor;
    if (hasPostgresConfigured()) {
      const result = await getPgPool().query(
        `SELECT uid, (status = 'active') AS "active", status,
                plan_name AS "planName", price_fcfa AS "priceFcfa",
                started_at AS "startedAt", expires_at AS "expiresAt",
                cancelled_at AS "cancelledAt"
         FROM subscriptions WHERE uid = $1 LIMIT 1`,
        [actor.uid]
      );
      res.json({
        subscription: result.rows[0] ?? null,
        isPremium: actor.isPremium
      });
      return;
    }
    res.json({
      subscription: previewStore.subscriptions.get(actor.uid) ?? null,
      isPremium: actor.isPremium
    });
  });
  router.post(
    "/subscriptions",
    requireAuth,
    writeLimiter,
    async (req, res) => {
      const parsed2 = SubscriptionCreateSchema.safeParse(req.body ?? {});
      if (!parsed2.success) {
        sendZodError(res, parsed2.error);
        return;
      }
      const actor = req.actor;
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      const expiresAt = new Date(
        Date.now() + 30 * 24 * 60 * 60 * 1e3
      ).toISOString();
      const subscription = {
        uid: actor.uid,
        active: true,
        planName: parsed2.data.planName,
        priceFcfa: 3500,
        status: "active",
        startedAt: nowIso,
        expiresAt
      };
      if (hasPostgresConfigured()) {
        const pool = getPgPool();
        await pool.query(
          `INSERT INTO subscriptions (uid, plan_name, price_fcfa, status, started_at, expires_at, cancelled_at)
           VALUES ($1, $2, 3500, 'active', NOW(), NOW() + INTERVAL '30 days', NULL)
           ON CONFLICT (uid) DO UPDATE SET
             plan_name = EXCLUDED.plan_name,
             status = 'active',
             started_at = NOW(),
             expires_at = NOW() + INTERVAL '30 days',
             cancelled_at = NULL`,
          [actor.uid, subscription.planName]
        );
        await pool.query(
          `UPDATE users SET is_premium = TRUE, updated_at = NOW() WHERE id = $1`,
          [actor.uid]
        );
      } else {
        previewStore.subscriptions.set(actor.uid, subscription);
        const user = previewStore.users.get(actor.uid);
        if (user) {
          previewStore.users.set(actor.uid, {
            ...user,
            isPremium: true,
            updatedAt: nowIso
          });
        }
      }
      await recordAuditLog({
        actorUid: actor.uid,
        actorRole: actor.role,
        actorIp: req.ip,
        action: "premium_subscribed",
        targetCollection: "subscriptions",
        targetId: actor.uid,
        details: `${subscription.planName} via ${parsed2.data.paymentMethod}`
      });
      res.status(201).json({ subscription, isPremium: true });
    }
  );
  router.delete(
    "/subscriptions",
    requireAuth,
    async (req, res) => {
      const actor = req.actor;
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      if (hasPostgresConfigured()) {
        const pool = getPgPool();
        await pool.query(
          `UPDATE subscriptions SET status = 'cancelled', cancelled_at = NOW() WHERE uid = $1`,
          [actor.uid]
        );
        await pool.query(
          `UPDATE users SET is_premium = FALSE, updated_at = NOW() WHERE id = $1`,
          [actor.uid]
        );
      } else {
        const existing = previewStore.subscriptions.get(actor.uid);
        if (existing) {
          previewStore.subscriptions.set(actor.uid, {
            ...existing,
            active: false,
            status: "cancelled",
            cancelledAt: nowIso
          });
        }
        const user = previewStore.users.get(actor.uid);
        if (user) {
          previewStore.users.set(actor.uid, {
            ...user,
            isPremium: false,
            updatedAt: nowIso
          });
        }
      }
      await recordAuditLog({
        actorUid: actor.uid,
        actorRole: actor.role,
        actorIp: req.ip,
        action: "premium_cancelled",
        targetCollection: "subscriptions",
        targetId: actor.uid
      });
      res.json({ ok: true, isPremium: false });
    }
  );
  router.get("/loyalty/me", requireAuth, async (req, res) => {
    const actor = req.actor;
    if (hasPostgresConfigured()) {
      const pool = getPgPool();
      const [userR, ledgerR] = await Promise.all([
        pool.query(
          `SELECT loyalty_points FROM users WHERE id = $1 LIMIT 1`,
          [actor.uid]
        ),
        pool.query(
          `SELECT id, uid, order_id AS "orderId", points_delta AS "pointsDelta",
                  reason, created_at AS "createdAt"
           FROM loyalty_ledger WHERE uid = $1 ORDER BY created_at DESC LIMIT 50`,
          [actor.uid]
        )
      ]);
      res.json({
        points: userR.rows[0]?.loyalty_points ?? actor.loyaltyPoints,
        entries: ledgerR.rows
      });
      return;
    }
    const user = previewStore.users.get(actor.uid);
    res.json({
      points: user?.loyaltyPoints ?? actor.loyaltyPoints,
      entries: previewStore.loyaltyLedger.filter((l) => l.uid === actor.uid)
    });
  });
  router.get("/orders/mine", requireAuth, async (req, res) => {
    const actor = req.actor;
    if (hasPostgresConfigured()) {
      const result = await getPgPool().query(
        `SELECT id, order_number AS "orderNumber", buyer_uid AS "buyerUid",
                seller_uids AS "sellerUids", shop_ids AS "shopIds",
                customer_name AS "customerName", phone, city, address,
                delivery_mode AS "deliveryMode", pickup_point_id AS "pickupPointId",
                payment_method AS "paymentMethod", payment_status AS "paymentStatus",
                fulfillment_status AS "fulfillmentStatus",
                fedapay_transaction_id AS "fedapayTransactionId",
                qr_token AS "qrToken", qr_used_at AS "qrUsedAt",
                premium_discount_fcfa AS "premiumDiscountFcfa",
                loyalty_points_earned AS "loyaltyPointsEarned",
                subtotal_fcfa AS "subtotalFcfa", shipping_fcfa AS "shippingFcfa",
                total_fcfa AS "totalFcfa", item_count AS "itemCount",
                estimated_delivery AS "estimatedDelivery", items,
                created_at AS "createdAt", updated_at AS "updatedAt"
         FROM orders WHERE buyer_uid = $1 ORDER BY created_at DESC LIMIT 100`,
        [actor.uid]
      );
      res.json({ orders: result.rows });
      return;
    }
    const orders = Array.from(previewStore.orders.values()).filter((o) => o.buyerUid === actor.uid).sort((a, b) => b.createdAt > a.createdAt ? 1 : -1);
    res.json({ orders });
  });
  router.post(
    "/orders",
    requireAuth,
    writeLimiter,
    async (req, res) => {
      const parsed2 = PlaceOrderSchema.safeParse(req.body);
      if (!parsed2.success) {
        sendZodError(res, parsed2.error);
        return;
      }
      const actor = req.actor;
      const { cart: rawCart, values, orderNumber, fedapayTransactionId } = parsed2.data;
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      const orderId = `ord-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const qrToken = createSignedQrToken(orderNumber);
      const paymentStatus = values.paymentMethod === "cod" ? "cod_confirmed" : "pending";
      const estimatedDelivery = values.deliveryMode === "pickup" ? "Retrait sous 24h en point relais" : values.city === "Parakou" ? "72h ouvr\xE9es" : "24 \xE0 48h ouvr\xE9es";
      if (hasPostgresConfigured()) {
        try {
          const confirmed = await withPgTransaction(async (client) => {
            const shopIdsSet2 = /* @__PURE__ */ new Set();
            const sellerUidsSet2 = /* @__PURE__ */ new Set();
            const pricedCart2 = [];
            let premiumDiscountFcfa2 = 0;
            for (const item of rawCart) {
              const pRes = await client.query(
                `SELECT id, name, price_fcfa, stock_count, status, shop_id,
                        owner_uid, is_early_access, premium_discount_pct
                 FROM products WHERE id = $1 FOR UPDATE`,
                [item.productId]
              );
              const prod = pRes.rows[0];
              if (!prod || prod.status !== "published") {
                throw new Error(
                  `L'article \xAB ${item.name} \xBB n'est plus disponible.`
                );
              }
              if (prod.is_early_access && !actor.isPremium && actor.role !== "admin" && actor.role !== "super_admin") {
                throw new Error(
                  `L'article \xAB ${item.name} \xBB est r\xE9serv\xE9 aux membres Privil\xE8ge.`
                );
              }
              if (prod.stock_count < item.quantity) {
                throw new Error(
                  `Stock insuffisant pour \xAB ${item.name} \xBB (restant : ${prod.stock_count}).`
                );
              }
              await client.query(
                `UPDATE products
                 SET stock_count = stock_count - $1, updated_at = NOW()
                 WHERE id = $2`,
                [item.quantity, item.productId]
              );
              if (prod.shop_id) shopIdsSet2.add(prod.shop_id);
              if (prod.owner_uid) sellerUidsSet2.add(prod.owner_uid);
              const disc = applyPremiumProductDiscount(
                prod.price_fcfa,
                actor.isPremium,
                prod.premium_discount_pct ?? 0
              );
              premiumDiscountFcfa2 += disc.discountFcfa * item.quantity;
              pricedCart2.push({
                ...item,
                priceFcfa: disc.finalPriceFcfa,
                shopId: prod.shop_id,
                ownerUid: prod.owner_uid ?? item.ownerUid
              });
            }
            const totals2 = calculateCartTotals(
              pricedCart2,
              values.city,
              values.deliveryMode
            );
            const shopIds = Array.from(shopIdsSet2);
            const sellerUids = Array.from(sellerUidsSet2);
            await client.query(
              `INSERT INTO orders (
                id, order_number, buyer_uid, seller_uids, shop_ids,
                customer_name, phone, city, address, delivery_mode, pickup_point_id,
                payment_method, payment_status, fulfillment_status,
                fedapay_transaction_id, qr_token, premium_discount_fcfa,
                subtotal_fcfa, shipping_fcfa, total_fcfa, item_count, estimated_delivery, items
              ) VALUES (
                $1, $2, $3, $4::jsonb, $5::jsonb,
                $6, $7, $8, $9, $10, $11,
                $12, $13, 'pending',
                $14, $15, $16,
                $17, $18, $19, $20, $21, $22::jsonb
              )`,
              [
                orderId,
                orderNumber,
                actor.uid,
                JSON.stringify(sellerUids),
                JSON.stringify(shopIds),
                values.fullName,
                values.phone,
                values.city,
                values.address,
                values.deliveryMode,
                values.pickupPointId ?? null,
                values.paymentMethod,
                paymentStatus,
                fedapayTransactionId ?? null,
                qrToken,
                premiumDiscountFcfa2,
                totals2.subtotalFcfa,
                totals2.shippingFcfa,
                totals2.totalFcfa,
                totals2.itemCount,
                estimatedDelivery,
                JSON.stringify(pricedCart2)
              ]
            );
            for (const item of pricedCart2) {
              await client.query(
                `INSERT INTO order_items (
                  order_id, product_id, shop_id, product_name,
                  selected_size, unit_price_fcfa, quantity, is_unique_piece
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
                [
                  orderId,
                  item.productId,
                  item.shopId ?? null,
                  item.name,
                  item.selectedSize,
                  item.priceFcfa,
                  item.quantity,
                  item.isUniquePiece
                ]
              );
            }
            const payload = {
              id: orderId,
              orderNumber,
              buyerUid: actor.uid,
              sellerUids,
              shopIds,
              customerName: values.fullName,
              phone: values.phone,
              city: values.city,
              address: values.address,
              deliveryMode: values.deliveryMode,
              pickupPointId: values.pickupPointId,
              paymentMethod: values.paymentMethod,
              paymentStatus,
              fulfillmentStatus: "pending",
              ...fedapayTransactionId ? { fedapayTransactionId } : {},
              qrToken,
              premiumDiscountFcfa: premiumDiscountFcfa2,
              loyaltyPointsEarned: 0,
              subtotalFcfa: totals2.subtotalFcfa,
              shippingFcfa: totals2.shippingFcfa,
              totalFcfa: totals2.totalFcfa,
              itemCount: totals2.itemCount,
              estimatedDelivery,
              createdAt: nowIso,
              updatedAt: nowIso,
              items: pricedCart2
            };
            return payload;
          });
          await invalidateCatalogCaches();
          await recordAuditLog({
            actorUid: actor.uid,
            actorRole: actor.role,
            actorIp: req.ip,
            action: "order_created",
            targetCollection: "orders",
            targetId: orderId,
            details: `${orderNumber} \xB7 ${confirmed.totalFcfa} F`
          });
          res.status(201).json({ order: confirmed });
          return;
        } catch (err) {
          res.status(400).json({
            error: err instanceof Error ? err.message : "Impossible de finaliser la commande."
          });
          return;
        }
      }
      const pricedCart = [];
      let premiumDiscountFcfa = 0;
      const shopIdsSet = /* @__PURE__ */ new Set();
      const sellerUidsSet = /* @__PURE__ */ new Set();
      for (const item of rawCart) {
        const prod = previewStore.products.get(item.productId);
        if (!prod || prod.status !== "published") {
          res.status(400).json({
            error: `L'article \xAB ${item.name} \xBB n'est plus disponible.`
          });
          return;
        }
        if (prod.isEarlyAccess && !actor.isPremium && actor.role !== "admin" && actor.role !== "super_admin") {
          res.status(403).json({
            error: `L'article \xAB ${item.name} \xBB est r\xE9serv\xE9 aux membres Privil\xE8ge.`
          });
          return;
        }
        if (prod.stockCount < item.quantity) {
          res.status(400).json({
            error: `Stock insuffisant pour \xAB ${item.name} \xBB (restant : ${prod.stockCount}).`
          });
          return;
        }
        const disc = applyPremiumProductDiscount(
          prod.priceFcfa,
          actor.isPremium,
          prod.premiumDiscountPct ?? 0
        );
        premiumDiscountFcfa += disc.discountFcfa * item.quantity;
        if (prod.shopId) shopIdsSet.add(prod.shopId);
        if (prod.ownerUid) sellerUidsSet.add(prod.ownerUid);
        pricedCart.push({
          ...item,
          priceFcfa: disc.finalPriceFcfa,
          shopId: prod.shopId,
          ownerUid: prod.ownerUid ?? item.ownerUid
        });
      }
      for (const item of pricedCart) {
        const prod = previewStore.products.get(item.productId);
        previewStore.products.set(item.productId, {
          ...prod,
          stockCount: prod.stockCount - item.quantity,
          updatedAt: nowIso
        });
      }
      const totals = calculateCartTotals(
        pricedCart,
        values.city,
        values.deliveryMode
      );
      const order = {
        id: orderId,
        orderNumber,
        buyerUid: actor.uid,
        sellerUids: Array.from(sellerUidsSet),
        shopIds: Array.from(shopIdsSet),
        customerName: values.fullName,
        phone: values.phone,
        city: values.city,
        address: values.address,
        deliveryMode: values.deliveryMode,
        pickupPointId: values.pickupPointId,
        paymentMethod: values.paymentMethod,
        paymentStatus,
        fulfillmentStatus: "pending",
        ...fedapayTransactionId ? { fedapayTransactionId } : {},
        qrToken,
        premiumDiscountFcfa,
        loyaltyPointsEarned: 0,
        subtotalFcfa: totals.subtotalFcfa,
        shippingFcfa: totals.shippingFcfa,
        totalFcfa: totals.totalFcfa,
        itemCount: totals.itemCount,
        estimatedDelivery,
        createdAt: nowIso,
        updatedAt: nowIso,
        items: pricedCart
      };
      previewStore.orders.set(orderId, order);
      await invalidateCatalogCaches();
      await recordAuditLog({
        actorUid: actor.uid,
        actorRole: actor.role,
        actorIp: req.ip,
        action: "order_created",
        targetCollection: "orders",
        targetId: orderId,
        details: `${orderNumber} \xB7 ${totals.totalFcfa} F`
      });
      res.status(201).json({ order });
    }
  );
  router.patch(
    "/orders/:orderId/fulfillment",
    requireAuth,
    async (req, res) => {
      const parsed2 = UpdateOrderFulfillmentSchema.safeParse(req.body);
      if (!parsed2.success) {
        sendZodError(res, parsed2.error);
        return;
      }
      const actor = req.actor;
      const orderId = req.params.orderId;
      const nextStatus = parsed2.data.status;
      const isAdmin = actor.role === "admin" || actor.role === "super_admin";
      const isRelayOperator = actor.role === "relay_operator";
      if (hasPostgresConfigured()) {
        const pool = getPgPool();
        const check = await pool.query(
          `SELECT order_number, buyer_uid, seller_uids, fulfillment_status,
                  payment_status, delivery_mode, total_fcfa, items
           FROM orders WHERE id = $1 LIMIT 1`,
          [orderId]
        );
        const row = check.rows[0];
        if (!row) {
          res.status(404).json({ error: "Commande introuvable." });
          return;
        }
        const isBuyer = row.buyer_uid === actor.uid;
        const isSeller = (row.seller_uids ?? []).includes(actor.uid);
        const decision = canTransitionOrderFulfillment({
          currentStatus: row.fulfillment_status ?? "pending",
          paymentStatus: row.payment_status ?? "pending",
          deliveryMode: row.delivery_mode ?? "delivery",
          nextStatus,
          isBuyer,
          isSeller,
          isAdmin,
          isRelayOperator
        });
        if (!decision.allowed) {
          res.status(403).json({ error: decision.reason || "Acc\xE8s refus\xE9." });
          return;
        }
        await pool.query(
          "UPDATE orders SET fulfillment_status = $2, updated_at = NOW() WHERE id = $1",
          [orderId, nextStatus]
        );
        if (nextStatus === "cancelled" && row.fulfillment_status !== "cancelled" && Array.isArray(row.items)) {
          for (const item of row.items) {
            await pool.query(
              `UPDATE products SET stock_count = stock_count + $1, updated_at = NOW() WHERE id = $2`,
              [item.quantity, item.productId]
            );
          }
          await invalidateCatalogCaches();
        }
        if (nextStatus === "delivered" && row.buyer_uid) {
          await grantDeliveryLoyaltyPoints({
            buyerUid: row.buyer_uid,
            orderId,
            orderNumber: row.order_number,
            totalFcfa: row.total_fcfa
          });
        }
      } else {
        const existing = previewStore.orders.get(orderId);
        if (!existing) {
          res.status(404).json({ error: "Commande introuvable." });
          return;
        }
        const isBuyer = existing.buyerUid === actor.uid;
        const isSeller = (existing.sellerUids ?? []).includes(actor.uid);
        const decision = canTransitionOrderFulfillment({
          currentStatus: existing.fulfillmentStatus ?? "pending",
          paymentStatus: existing.paymentStatus ?? "pending",
          deliveryMode: existing.deliveryMode ?? "delivery",
          nextStatus,
          isBuyer,
          isSeller,
          isAdmin,
          isRelayOperator
        });
        if (!decision.allowed) {
          res.status(403).json({ error: decision.reason || "Acc\xE8s refus\xE9." });
          return;
        }
        previewStore.orders.set(orderId, {
          ...existing,
          fulfillmentStatus: nextStatus,
          updatedAt: (/* @__PURE__ */ new Date()).toISOString()
        });
        if (nextStatus === "cancelled" && existing.fulfillmentStatus !== "cancelled") {
          for (const item of existing.items ?? []) {
            const p = previewStore.products.get(item.productId);
            if (p) {
              previewStore.products.set(item.productId, {
                ...p,
                stockCount: p.stockCount + item.quantity,
                updatedAt: (/* @__PURE__ */ new Date()).toISOString()
              });
            }
          }
          await invalidateCatalogCaches();
        }
        if (nextStatus === "delivered" && existing.buyerUid) {
          await grantDeliveryLoyaltyPoints({
            buyerUid: existing.buyerUid,
            orderId,
            orderNumber: existing.orderNumber,
            totalFcfa: existing.totalFcfa
          });
        }
      }
      await recordAuditLog({
        actorUid: actor.uid,
        actorRole: actor.role,
        actorIp: req.ip,
        action: `order_status_${nextStatus}`,
        targetCollection: "orders",
        targetId: orderId
      });
      res.json({ ok: true });
    }
  );
  router.post(
    "/orders/:orderId/reports",
    requireAuth,
    writeLimiter,
    async (req, res) => {
      const parsed2 = CreateConfusionReportSchema.safeParse(req.body);
      if (!parsed2.success) {
        sendZodError(res, parsed2.error);
        return;
      }
      const actor = req.actor;
      const orderId = req.params.orderId;
      const { productId, message } = parsed2.data;
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      const reportId = `rep-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      let order;
      if (hasPostgresConfigured()) {
        const resOrd = await getPgPool().query(
          `SELECT id, order_number AS "orderNumber", buyer_uid AS "buyerUid",
                  fulfillment_status AS "fulfillmentStatus", items
           FROM orders WHERE id = $1 LIMIT 1`,
          [orderId]
        );
        order = resOrd.rows[0];
      } else {
        order = previewStore.orders.get(orderId);
      }
      if (!order) {
        res.status(404).json({ error: "Commande introuvable." });
        return;
      }
      if (order.buyerUid !== actor.uid) {
        res.status(403).json({
          error: "Seul l\u2019acheteur de cette commande peut signaler un article."
        });
        return;
      }
      if (order.fulfillmentStatus !== "delivered") {
        res.status(400).json({
          error: "Un signalement de confusion ne peut \xEAtre d\xE9pos\xE9 qu\u2019apr\xE8s livraison ou retrait."
        });
        return;
      }
      const matchedItem = (order.items ?? []).find(
        (i) => i.productId === productId
      );
      if (!matchedItem) {
        res.status(400).json({
          error: "Cet article ne figure pas dans la commande s\xE9lectionn\xE9e."
        });
        return;
      }
      if (hasPostgresConfigured()) {
        const pool = getPgPool();
        const dup = await pool.query(
          `SELECT id FROM confusion_reports
           WHERE order_id = $1 AND product_id = $2 AND buyer_uid = $3 LIMIT 1`,
          [orderId, productId, actor.uid]
        );
        if (dup.rows.length > 0) {
          res.status(409).json({
            error: "Un signalement a d\xE9j\xE0 \xE9t\xE9 enregistr\xE9 pour cet article."
          });
          return;
        }
        await pool.query(
          `INSERT INTO confusion_reports (
             id, order_id, order_number, product_id, product_name,
             buyer_uid, shop_id, message, status
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'open')`,
          [
            reportId,
            orderId,
            order.orderNumber,
            productId,
            matchedItem.name,
            actor.uid,
            matchedItem.shopId ?? null,
            message
          ]
        );
      } else {
        const dup = previewStore.confusionReports.find(
          (r) => r.orderId === orderId && r.productId === productId && r.buyerUid === actor.uid
        );
        if (dup) {
          res.status(409).json({
            error: "Un signalement a d\xE9j\xE0 \xE9t\xE9 enregistr\xE9 pour cet article."
          });
          return;
        }
        const created = {
          id: reportId,
          orderId,
          orderNumber: order.orderNumber,
          productId,
          productName: matchedItem.name,
          buyerUid: actor.uid,
          shopId: matchedItem.shopId,
          message,
          status: "open",
          createdAt: nowIso,
          updatedAt: nowIso
        };
        previewStore.confusionReports.unshift(created);
      }
      await recordAuditLog({
        actorUid: actor.uid,
        actorRole: actor.role,
        actorIp: req.ip,
        action: "confusion_report_created",
        targetCollection: "confusion_reports",
        targetId: reportId,
        details: `${order.orderNumber} / ${matchedItem.name}`
      });
      res.status(201).json({
        report: {
          id: reportId,
          orderId,
          orderNumber: order.orderNumber,
          productId,
          productName: matchedItem.name,
          buyerUid: actor.uid,
          shopId: matchedItem.shopId,
          message,
          status: "open",
          createdAt: nowIso,
          updatedAt: nowIso
        }
      });
    }
  );
  router.get(
    "/orders/:orderId/reports",
    requireAuth,
    async (req, res) => {
      const actor = req.actor;
      const orderId = req.params.orderId;
      const isAdmin = actor.role === "admin" || actor.role === "super_admin";
      if (hasPostgresConfigured()) {
        const pool = getPgPool();
        const ordRes = await pool.query(
          `SELECT buyer_uid, seller_uids FROM orders WHERE id = $1 LIMIT 1`,
          [orderId]
        );
        const ord2 = ordRes.rows[0];
        if (!ord2) {
          res.status(404).json({ error: "Commande introuvable." });
          return;
        }
        if (ord2.buyer_uid !== actor.uid && !(ord2.seller_uids ?? []).includes(actor.uid) && !isAdmin) {
          res.status(403).json({ error: "Acc\xE8s refus\xE9." });
          return;
        }
        const repRes = await pool.query(
          `SELECT id, order_id AS "orderId", order_number AS "orderNumber",
                  product_id AS "productId", product_name AS "productName",
                  buyer_uid AS "buyerUid", shop_id AS "shopId", message, status,
                  vendor_reply AS "vendorReply", created_at AS "createdAt",
                  updated_at AS "updatedAt"
           FROM confusion_reports WHERE order_id = $1 ORDER BY created_at DESC`,
          [orderId]
        );
        res.json({ reports: repRes.rows });
        return;
      }
      const ord = previewStore.orders.get(orderId);
      if (!ord) {
        res.status(404).json({ error: "Commande introuvable." });
        return;
      }
      if (ord.buyerUid !== actor.uid && !(ord.sellerUids ?? []).includes(actor.uid) && !isAdmin) {
        res.status(403).json({ error: "Acc\xE8s refus\xE9." });
        return;
      }
      res.json({
        reports: previewStore.confusionReports.filter(
          (r) => r.orderId === orderId
        )
      });
    }
  );
  router.post(
    "/vendor/apply",
    requireAuth,
    writeLimiter,
    async (req, res) => {
      const parsed2 = VendorApplySchema.safeParse(req.body);
      if (!parsed2.success) {
        sendZodError(res, parsed2.error);
        return;
      }
      const actor = req.actor;
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      const shopId = `shop-${actor.uid.slice(0, 12).toLowerCase()}`;
      const coords = getShopCoordinates(shopId, [], parsed2.data.city);
      const shop = {
        id: shopId,
        ownerUid: actor.uid,
        name: parsed2.data.name,
        city: parsed2.data.city,
        specialty: parsed2.data.specialty,
        description: parsed2.data.description,
        phone: parsed2.data.phone,
        verified: false,
        status: "pending_verification",
        rating: 5,
        reviewCount: 0,
        lat: coords.lat,
        lng: coords.lng,
        createdAt: nowIso,
        updatedAt: nowIso
      };
      if (hasPostgresConfigured()) {
        await getPgPool().query(
          `INSERT INTO shops (
            id, owner_uid, name, city, specialty, description, phone,
            verified, status, rating, review_count, lat, lng, location
          ) VALUES (
            $1, $2, $3, $4, $5, $6, $7,
            FALSE, 'pending_verification', 5.0, 0, $8, $9,
            ST_SetSRID(ST_MakePoint($9, $8), 4326)::geography
          )
          ON CONFLICT (id) DO UPDATE SET
            name = EXCLUDED.name,
            city = EXCLUDED.city,
            specialty = EXCLUDED.specialty,
            description = EXCLUDED.description,
            phone = EXCLUDED.phone,
            updated_at = NOW()`,
          [
            shopId,
            actor.uid,
            shop.name,
            shop.city,
            shop.specialty,
            shop.description,
            shop.phone,
            coords.lat,
            coords.lng
          ]
        );
      } else {
        previewStore.shops.set(shopId, shop);
      }
      await recordAuditLog({
        actorUid: actor.uid,
        actorRole: actor.role,
        actorIp: req.ip,
        action: "vendor_shop_applied",
        targetCollection: "shops",
        targetId: shopId,
        details: shop.name
      });
      res.status(201).json({ shop });
    }
  );
  router.get(
    "/vendor/products",
    requireAuth,
    requireRole(["vendor", "admin", "super_admin"]),
    async (req, res) => {
      const actor = req.actor;
      const isAdmin = actor.role === "admin" || actor.role === "super_admin";
      if (hasPostgresConfigured()) {
        const result = await getPgPool().query(
          isAdmin ? `SELECT id, reference, name, brand, shop_id AS "shopId", shop_name AS "shopName",
                      owner_uid AS "ownerUid", condition, segment, color,
                      price_fcfa AS "priceFcfa", material, origin, sizes,
                      stock_count AS "stockCount", is_unique_piece AS "isUniquePiece",
                      is_new_arrival AS "isNewArrival", is_best_seller AS "isBestSeller",
                      is_early_access AS "isEarlyAccess", premium_discount_pct AS "premiumDiscountPct",
                      status, images, description, geo_city AS "geoCity",
                      created_at AS "createdAt", updated_at AS "updatedAt"
               FROM products ORDER BY created_at DESC LIMIT 200` : `SELECT p.id, p.reference, p.name, p.brand, p.shop_id AS "shopId",
                      p.shop_name AS "shopName", p.owner_uid AS "ownerUid", p.condition,
                      p.segment, p.color, p.price_fcfa AS "priceFcfa", p.material, p.origin,
                      p.sizes, p.stock_count AS "stockCount", p.is_unique_piece AS "isUniquePiece",
                      p.is_new_arrival AS "isNewArrival", p.is_best_seller AS "isBestSeller",
                      p.is_early_access AS "isEarlyAccess", p.premium_discount_pct AS "premiumDiscountPct",
                      p.status, p.images, p.description, p.geo_city AS "geoCity",
                      p.created_at AS "createdAt", p.updated_at AS "updatedAt"
               FROM products p
               LEFT JOIN shops s ON s.id = p.shop_id
               WHERE p.owner_uid = $1 OR s.owner_uid = $1
               ORDER BY p.created_at DESC LIMIT 200`,
          isAdmin ? [] : [actor.uid]
        );
        res.json({
          products: result.rows.map(
            (p) => normalizeProduct({ ...p, reviews: [] })
          )
        });
        return;
      }
      const actorShopIds = new Set(
        Array.from(previewStore.shops.values()).filter((s) => s.ownerUid === actor.uid).map((s) => s.id)
      );
      const products = Array.from(previewStore.products.values()).filter(
        (p) => isAdmin || p.ownerUid === actor.uid || actorShopIds.has(p.shopId)
      );
      res.json({ products });
    }
  );
  router.get(
    "/vendor/orders",
    requireAuth,
    requireRole(["vendor", "admin", "super_admin"]),
    async (req, res) => {
      const actor = req.actor;
      const shouldMinimize = actor.role === "vendor";
      if (hasPostgresConfigured()) {
        const result = await getPgPool().query(
          `SELECT id, order_number AS "orderNumber", buyer_uid AS "buyerUid",
                  seller_uids AS "sellerUids", shop_ids AS "shopIds",
                  customer_name AS "customerName", phone, city, address,
                  delivery_mode AS "deliveryMode", pickup_point_id AS "pickupPointId",
                  payment_method AS "paymentMethod", payment_status AS "paymentStatus",
                  fulfillment_status AS "fulfillmentStatus",
                  subtotal_fcfa AS "subtotalFcfa", shipping_fcfa AS "shippingFcfa",
                  total_fcfa AS "totalFcfa", item_count AS "itemCount",
                  estimated_delivery AS "estimatedDelivery", items,
                  created_at AS "createdAt", updated_at AS "updatedAt"
           FROM orders WHERE seller_uids ? $1 ORDER BY created_at DESC LIMIT 100`,
          [actor.uid]
        );
        res.json({
          orders: shouldMinimize ? result.rows.map(minimizeOrderForVendor) : result.rows
        });
        return;
      }
      const orders = Array.from(previewStore.orders.values()).filter(
        (o) => o.sellerUids?.includes(actor.uid)
      );
      res.json({
        orders: shouldMinimize ? orders.map(minimizeOrderForVendor) : orders
      });
    }
  );
  router.get(
    "/vendor/stats",
    requireAuth,
    requireRole(["vendor", "admin", "super_admin"]),
    async (req, res) => {
      const actor = req.actor;
      if (hasPostgresConfigured()) {
        const pool = getPgPool();
        const [prodsR, ordersR, payoutsR, reportsR] = await Promise.all([
          pool.query(
            `SELECT p.id, p.status, p.stock_count AS "stockCount"
             FROM products p
             LEFT JOIN shops s ON s.id = p.shop_id
             WHERE p.owner_uid = $1 OR s.owner_uid = $1`,
            [actor.uid]
          ),
          pool.query(
            `SELECT id, total_fcfa AS "totalFcfa", payment_status AS "paymentStatus",
                    fulfillment_status AS "fulfillmentStatus"
             FROM orders WHERE seller_uids ? $1`,
            [actor.uid]
          ),
          pool.query(
            `SELECT id, amount_fcfa AS "amountFcfa", status
             FROM payout_requests WHERE owner_uid = $1`,
            [actor.uid]
          ),
          pool.query(
            `SELECT COUNT(*)::text AS count
             FROM confusion_reports r
             JOIN shops s ON s.id = r.shop_id
             WHERE s.owner_uid = $1 AND r.status = 'open'`,
            [actor.uid]
          )
        ]);
        const stats = computeVendorStats({
          products: prodsR.rows,
          orders: ordersR.rows,
          payouts: payoutsR.rows,
          openReportsCount: Number(reportsR.rows[0]?.count ?? 0)
        });
        res.json({ stats });
        return;
      }
      const actorShopIds = new Set(
        Array.from(previewStore.shops.values()).filter((s) => s.ownerUid === actor.uid).map((s) => s.id)
      );
      const products = Array.from(previewStore.products.values()).filter(
        (p) => p.ownerUid === actor.uid || actorShopIds.has(p.shopId)
      );
      const orders = Array.from(previewStore.orders.values()).filter(
        (o) => o.sellerUids?.includes(actor.uid)
      );
      const payouts = Array.from(previewStore.payouts.values()).filter(
        (p) => p.ownerUid === actor.uid
      );
      const openReportsCount = previewStore.confusionReports.filter(
        (r) => r.status === "open" && r.shopId && actorShopIds.has(r.shopId)
      ).length;
      res.json({
        stats: computeVendorStats({
          products,
          orders,
          payouts,
          openReportsCount
        })
      });
    }
  );
  router.get(
    "/vendor/reports",
    requireAuth,
    requireRole(["vendor", "admin", "super_admin"]),
    async (req, res) => {
      const actor = req.actor;
      const isAdmin = actor.role === "admin" || actor.role === "super_admin";
      if (hasPostgresConfigured()) {
        const result = await getPgPool().query(
          isAdmin ? `SELECT id, order_id AS "orderId", order_number AS "orderNumber",
                      product_id AS "productId", product_name AS "productName",
                      buyer_uid AS "buyerUid", shop_id AS "shopId", message, status,
                      vendor_reply AS "vendorReply", created_at AS "createdAt",
                      updated_at AS "updatedAt"
               FROM confusion_reports ORDER BY created_at DESC LIMIT 100` : `SELECT r.id, r.order_id AS "orderId", r.order_number AS "orderNumber",
                      r.product_id AS "productId", r.product_name AS "productName",
                      r.buyer_uid AS "buyerUid", r.shop_id AS "shopId", r.message, r.status,
                      r.vendor_reply AS "vendorReply", r.created_at AS "createdAt",
                      r.updated_at AS "updatedAt"
               FROM confusion_reports r
               JOIN shops s ON s.id = r.shop_id
               WHERE s.owner_uid = $1
               ORDER BY r.created_at DESC LIMIT 100`,
          isAdmin ? [] : [actor.uid]
        );
        res.json({ reports: result.rows });
        return;
      }
      const actorShopIds = new Set(
        Array.from(previewStore.shops.values()).filter((s) => s.ownerUid === actor.uid).map((s) => s.id)
      );
      const reports = previewStore.confusionReports.filter(
        (r) => isAdmin || r.shopId && actorShopIds.has(r.shopId)
      );
      res.json({ reports });
    }
  );
  router.patch(
    "/reports/:reportId/reply",
    requireAuth,
    requireRole(["vendor", "admin", "super_admin"]),
    async (req, res) => {
      const parsed2 = ReplyConfusionReportSchema.safeParse(req.body);
      if (!parsed2.success) {
        sendZodError(res, parsed2.error);
        return;
      }
      const actor = req.actor;
      const reportId = req.params.reportId;
      const isAdmin = actor.role === "admin" || actor.role === "super_admin";
      if (hasPostgresConfigured()) {
        const pool = getPgPool();
        const found = await pool.query(
          `SELECT r.id, r.shop_id, s.owner_uid
           FROM confusion_reports r
           LEFT JOIN shops s ON s.id = r.shop_id
           WHERE r.id = $1 LIMIT 1`,
          [reportId]
        );
        const row = found.rows[0];
        if (!row) {
          res.status(404).json({ error: "Signalement introuvable." });
          return;
        }
        if (!isAdmin && row.owner_uid !== actor.uid) {
          res.status(403).json({ error: "Acc\xE8s refus\xE9 \xE0 ce signalement." });
          return;
        }
        await pool.query(
          `UPDATE confusion_reports
           SET vendor_reply = $2, status = $3, updated_at = NOW()
           WHERE id = $1`,
          [reportId, parsed2.data.reply, parsed2.data.status]
        );
      } else {
        const idx = previewStore.confusionReports.findIndex(
          (r) => r.id === reportId
        );
        if (idx === -1) {
          res.status(404).json({ error: "Signalement introuvable." });
          return;
        }
        const rep = previewStore.confusionReports[idx];
        const shop = rep.shopId ? previewStore.shops.get(rep.shopId) : void 0;
        if (!isAdmin && shop?.ownerUid !== actor.uid) {
          res.status(403).json({ error: "Acc\xE8s refus\xE9 \xE0 ce signalement." });
          return;
        }
        previewStore.confusionReports[idx] = {
          ...rep,
          vendorReply: parsed2.data.reply,
          status: parsed2.data.status,
          updatedAt: (/* @__PURE__ */ new Date()).toISOString()
        };
      }
      await recordAuditLog({
        actorUid: actor.uid,
        actorRole: actor.role,
        actorIp: req.ip,
        action: `confusion_report_${parsed2.data.status}`,
        targetCollection: "confusion_reports",
        targetId: reportId
      });
      res.json({ ok: true });
    }
  );
  router.post(
    "/vendor/products",
    requireAuth,
    requireRole(["vendor", "admin", "super_admin"]),
    writeLimiter,
    async (req, res) => {
      const parsed2 = SaveProductSchema.safeParse(req.body);
      if (!parsed2.success) {
        sendZodError(res, parsed2.error);
        return;
      }
      const actor = req.actor;
      const p = parsed2.data;
      const coords = typeof p.lat === "number" && typeof p.lng === "number" ? { lat: p.lat, lng: p.lng } : getShopCoordinates(p.shopId, [], p.geoCity);
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      if (hasPostgresConfigured()) {
        const pool = getPgPool();
        const [shopR, prodR] = await Promise.all([
          pool.query(
            `SELECT id, owner_uid AS "ownerUid", status FROM shops WHERE id = $1 LIMIT 1`,
            [p.shopId]
          ),
          pool.query(
            `SELECT id, owner_uid AS "ownerUid", shop_id AS "shopId" FROM products WHERE id = $1 LIMIT 1`,
            [p.id]
          )
        ]);
        const decision = canManageProduct({
          actorUid: actor.uid,
          actorRole: actor.role,
          targetShop: shopR.rows[0] ?? null,
          existingProduct: prodR.rows[0] ?? null
        });
        if (!decision.allowed) {
          res.status(403).json({ error: decision.reason || "Acc\xE8s refus\xE9." });
          return;
        }
        const effectiveOwnerUid = prodR.rows[0]?.ownerUid || actor.uid;
        await pool.query(
          `INSERT INTO products (
            id, reference, name, brand, shop_id, shop_name, owner_uid, condition,
            segment, color, price_fcfa, material, origin, sizes, stock_count,
            is_unique_piece, is_new_arrival, is_best_seller, is_early_access,
            premium_discount_pct, status, images, image_blur_map, description,
            geo_city, pickup_point_id, lat, lng, location, payment_methods,
            featured_note, published_at, updated_at
          ) VALUES (
            $1, $2, $3, $4, $5, $6, $7, $8,
            $9, $10, $11, $12, $13, $14::jsonb, $15,
            $16, $17, $18, $19,
            $20, $21, $22::jsonb, $23::jsonb, $24,
            $25, $26, $27, $28, ST_SetSRID(ST_MakePoint($28, $27), 4326)::geography,
            $29::jsonb, $30, NOW(), NOW()
          )
          ON CONFLICT (id) DO UPDATE SET
            name = EXCLUDED.name,
            condition = EXCLUDED.condition,
            segment = EXCLUDED.segment,
            color = EXCLUDED.color,
            price_fcfa = EXCLUDED.price_fcfa,
            material = EXCLUDED.material,
            sizes = EXCLUDED.sizes,
            stock_count = EXCLUDED.stock_count,
            is_unique_piece = EXCLUDED.is_unique_piece,
            is_early_access = EXCLUDED.is_early_access,
            premium_discount_pct = EXCLUDED.premium_discount_pct,
            images = EXCLUDED.images,
            image_blur_map = EXCLUDED.image_blur_map,
            description = EXCLUDED.description,
            geo_city = EXCLUDED.geo_city,
            status = EXCLUDED.status,
            updated_at = NOW()`,
          [
            p.id,
            p.reference,
            p.name,
            p.brand,
            p.shopId,
            p.shopName,
            effectiveOwnerUid,
            p.condition,
            p.segment,
            p.color ?? null,
            p.priceFcfa,
            p.material,
            p.origin,
            JSON.stringify(p.sizes),
            p.stockCount,
            p.isUniquePiece,
            p.isNewArrival,
            p.isBestSeller,
            p.isEarlyAccess ?? false,
            p.premiumDiscountPct ?? 0,
            p.status,
            JSON.stringify(p.images),
            JSON.stringify(p.imageBlurMap ?? {}),
            p.description,
            p.geoCity,
            p.pickupPointId ?? null,
            coords.lat,
            coords.lng,
            JSON.stringify(p.paymentMethods),
            p.featuredNote ?? null
          ]
        );
      } else {
        const targetShop = previewStore.shops.get(p.shopId) ?? null;
        const existingProduct = previewStore.products.get(p.id) ?? null;
        const decision = canManageProduct({
          actorUid: actor.uid,
          actorRole: actor.role,
          targetShop,
          existingProduct
        });
        if (!decision.allowed) {
          res.status(403).json({ error: decision.reason || "Acc\xE8s refus\xE9." });
          return;
        }
        const normalized = normalizeProduct({
          ...p,
          ownerUid: existingProduct?.ownerUid || actor.uid,
          lat: coords.lat,
          lng: coords.lng,
          reviews: existingProduct?.reviews ?? [],
          publishedAt: existingProduct?.publishedAt ?? nowIso,
          updatedAt: nowIso
        });
        previewStore.products.set(normalized.id, normalized);
      }
      await invalidateCatalogCaches();
      await recordAuditLog({
        actorUid: actor.uid,
        actorRole: actor.role,
        actorIp: req.ip,
        action: "product_saved",
        targetCollection: "products",
        targetId: p.id,
        details: `${p.name} (${p.priceFcfa} F)`
      });
      res.status(201).json({ ok: true, id: p.id });
    }
  );
  router.patch(
    "/vendor/products/:productId/archive",
    requireAuth,
    requireRole(["vendor", "admin", "super_admin"]),
    async (req, res) => {
      const actor = req.actor;
      const productId = req.params.productId;
      if (hasPostgresConfigured()) {
        const pool = getPgPool();
        const prodR = await pool.query(
          `SELECT id, owner_uid AS "ownerUid", shop_id AS "shopId" FROM products WHERE id = $1 LIMIT 1`,
          [productId]
        );
        const existingProduct = prodR.rows[0];
        if (!existingProduct) {
          res.status(404).json({ error: "Article introuvable." });
          return;
        }
        const shopR = await pool.query(
          `SELECT id, owner_uid AS "ownerUid", status FROM shops WHERE id = $1 LIMIT 1`,
          [existingProduct.shopId]
        );
        const decision = canManageProduct({
          actorUid: actor.uid,
          actorRole: actor.role,
          targetShop: shopR.rows[0] ?? null,
          existingProduct
        });
        if (!decision.allowed) {
          res.status(403).json({ error: decision.reason || "Acc\xE8s refus\xE9." });
          return;
        }
        await pool.query(
          `UPDATE products SET status = 'archived', updated_at = NOW() WHERE id = $1`,
          [productId]
        );
      } else {
        const existingProduct = previewStore.products.get(productId);
        if (!existingProduct) {
          res.status(404).json({ error: "Article introuvable." });
          return;
        }
        const targetShop = previewStore.shops.get(existingProduct.shopId) ?? null;
        const decision = canManageProduct({
          actorUid: actor.uid,
          actorRole: actor.role,
          targetShop,
          existingProduct
        });
        if (!decision.allowed) {
          res.status(403).json({ error: decision.reason || "Acc\xE8s refus\xE9." });
          return;
        }
        previewStore.products.set(productId, {
          ...existingProduct,
          status: "archived",
          updatedAt: (/* @__PURE__ */ new Date()).toISOString()
        });
      }
      await invalidateCatalogCaches();
      await recordAuditLog({
        actorUid: actor.uid,
        actorRole: actor.role,
        actorIp: req.ip,
        action: "product_archived",
        targetCollection: "products",
        targetId: productId
      });
      res.json({ ok: true });
    }
  );
  router.get(
    "/vendor/payouts",
    requireAuth,
    requireRole(["vendor", "admin", "super_admin"]),
    async (req, res) => {
      const actor = req.actor;
      if (hasPostgresConfigured()) {
        const result = await getPgPool().query(
          `SELECT id, shop_id AS "shopId", owner_uid AS "ownerUid",
                  amount_fcfa AS "amountFcfa", mobile_money_number AS "mobileMoneyNumber",
                  provider, status, note, created_at AS "createdAt", updated_at AS "updatedAt"
           FROM payout_requests WHERE owner_uid = $1 ORDER BY created_at DESC`,
          [actor.uid]
        );
        res.json({ payouts: result.rows });
        return;
      }
      const payouts = Array.from(previewStore.payouts.values()).filter(
        (p) => p.ownerUid === actor.uid
      );
      res.json({ payouts });
    }
  );
  router.post(
    "/vendor/payouts",
    requireAuth,
    requireRole(["vendor", "admin", "super_admin"]),
    writeLimiter,
    async (req, res) => {
      const parsed2 = PayoutRequestSchema.safeParse(req.body);
      if (!parsed2.success) {
        sendZodError(res, parsed2.error);
        return;
      }
      const actor = req.actor;
      const isAdmin = actor.role === "admin" || actor.role === "super_admin";
      const id = `pay-${Date.now()}`;
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      if (hasPostgresConfigured()) {
        const pool = getPgPool();
        const shopR = await pool.query(
          `SELECT id, owner_uid, status FROM shops WHERE id = $1 LIMIT 1`,
          [parsed2.data.shopId]
        );
        const shop = shopR.rows[0];
        if (!shop) {
          res.status(404).json({ error: "Boutique introuvable." });
          return;
        }
        if (!isAdmin && shop.owner_uid !== actor.uid) {
          res.status(403).json({
            error: "Acc\xE8s refus\xE9 : vous ne pouvez demander un retrait que pour votre propre boutique."
          });
          return;
        }
        if (!isAdmin) {
          const [ordersR, payoutsR] = await Promise.all([
            pool.query(
              `SELECT id, total_fcfa AS "totalFcfa", payment_status AS "paymentStatus",
                      fulfillment_status AS "fulfillmentStatus"
               FROM orders WHERE seller_uids ? $1`,
              [actor.uid]
            ),
            pool.query(
              `SELECT id, amount_fcfa AS "amountFcfa", status
               FROM payout_requests WHERE owner_uid = $1`,
              [actor.uid]
            )
          ]);
          const stats = computeVendorStats({
            products: [],
            orders: ordersR.rows,
            payouts: payoutsR.rows,
            openReportsCount: 0
          });
          if (parsed2.data.amountFcfa > stats.availableBalanceFcfa) {
            res.status(400).json({
              error: `Montant sup\xE9rieur au solde disponible (${stats.availableBalanceFcfa.toLocaleString("fr-FR")} F).`
            });
            return;
          }
        }
        await pool.query(
          `INSERT INTO payout_requests (id, shop_id, owner_uid, amount_fcfa, mobile_money_number, provider, status)
           VALUES ($1, $2, $3, $4, $5, $6, 'requested')`,
          [
            id,
            parsed2.data.shopId,
            shop.owner_uid || actor.uid,
            parsed2.data.amountFcfa,
            parsed2.data.mobileMoneyNumber,
            parsed2.data.provider
          ]
        );
      } else {
        const shop = previewStore.shops.get(parsed2.data.shopId);
        if (!shop) {
          res.status(404).json({ error: "Boutique introuvable." });
          return;
        }
        if (!isAdmin && shop.ownerUid !== actor.uid) {
          res.status(403).json({
            error: "Acc\xE8s refus\xE9 : vous ne pouvez demander un retrait que pour votre propre boutique."
          });
          return;
        }
        if (!isAdmin) {
          const stats = computeVendorStats({
            products: [],
            orders: Array.from(previewStore.orders.values()).filter(
              (o) => o.sellerUids?.includes(actor.uid)
            ),
            payouts: Array.from(previewStore.payouts.values()).filter(
              (p) => p.ownerUid === actor.uid
            ),
            openReportsCount: 0
          });
          if (parsed2.data.amountFcfa > stats.availableBalanceFcfa) {
            res.status(400).json({
              error: `Montant sup\xE9rieur au solde disponible (${stats.availableBalanceFcfa.toLocaleString("fr-FR")} F).`
            });
            return;
          }
        }
        previewStore.payouts.set(id, {
          id,
          shopId: parsed2.data.shopId,
          ownerUid: shop.ownerUid || actor.uid,
          amountFcfa: parsed2.data.amountFcfa,
          mobileMoneyNumber: parsed2.data.mobileMoneyNumber,
          provider: parsed2.data.provider,
          status: "requested",
          createdAt: nowIso,
          updatedAt: nowIso
        });
      }
      const payout = {
        id,
        shopId: parsed2.data.shopId,
        ownerUid: actor.uid,
        amountFcfa: parsed2.data.amountFcfa,
        mobileMoneyNumber: parsed2.data.mobileMoneyNumber,
        provider: parsed2.data.provider,
        status: "requested",
        createdAt: nowIso,
        updatedAt: nowIso
      };
      await recordAuditLog({
        actorUid: actor.uid,
        actorRole: actor.role,
        actorIp: req.ip,
        action: "payout_requested",
        targetCollection: "payout_requests",
        targetId: id,
        details: `${payout.amountFcfa} F via ${payout.provider}`
      });
      res.status(201).json({ payout });
    }
  );
  router.get(
    "/relay/orders",
    requireAuth,
    requireRole(["relay_operator", "admin", "super_admin"]),
    async (req, res) => {
      const actor = req.actor;
      if (hasPostgresConfigured()) {
        const result = await getPgPool().query(
          `SELECT id, order_number AS "orderNumber", customer_name AS "customerName",
                  phone, delivery_mode AS "deliveryMode", pickup_point_id AS "pickupPointId",
                  payment_status AS "paymentStatus", fulfillment_status AS "fulfillmentStatus",
                  qr_used_at AS "qrUsedAt", item_count AS "itemCount", items,
                  created_at AS "createdAt"
           FROM orders
           WHERE delivery_mode = 'pickup'
           ORDER BY created_at DESC LIMIT 120`
        );
        const scoped = result.rows.filter(
          (o) => actor.role !== "relay_operator" || !actor.relayPointId || !o.pickupPointId || o.pickupPointId === actor.relayPointId
        );
        res.json({ orders: scoped.map(minimizeOrderForRelay) });
        return;
      }
      const orders = Array.from(previewStore.orders.values()).filter(
        (o) => o.deliveryMode === "pickup" && (actor.role !== "relay_operator" || !actor.relayPointId || !o.pickupPointId || o.pickupPointId === actor.relayPointId)
      ).map(minimizeOrderForRelay);
      res.json({ orders });
    }
  );
  router.post(
    "/relay/scan",
    requireAuth,
    requireRole(["relay_operator", "admin", "super_admin"]),
    writeLimiter,
    async (req, res) => {
      const parsed2 = RelayScanSchema.safeParse(req.body);
      if (!parsed2.success) {
        sendZodError(res, parsed2.error);
        return;
      }
      const actor = req.actor;
      const { orderId, orderNumber, qrToken } = parsed2.data;
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      let order;
      if (hasPostgresConfigured()) {
        const pool = getPgPool();
        const resOrd = await pool.query(
          orderId ? `SELECT id, order_number AS "orderNumber", buyer_uid AS "buyerUid",
                      customer_name AS "customerName", phone, city, address,
                      delivery_mode AS "deliveryMode", pickup_point_id AS "pickupPointId",
                      payment_status AS "paymentStatus", fulfillment_status AS "fulfillmentStatus",
                      qr_token AS "qrToken", qr_used_at AS "qrUsedAt",
                      total_fcfa AS "totalFcfa", item_count AS "itemCount", items,
                      created_at AS "createdAt"
               FROM orders WHERE id = $1 LIMIT 1` : `SELECT id, order_number AS "orderNumber", buyer_uid AS "buyerUid",
                      customer_name AS "customerName", phone, city, address,
                      delivery_mode AS "deliveryMode", pickup_point_id AS "pickupPointId",
                      payment_status AS "paymentStatus", fulfillment_status AS "fulfillmentStatus",
                      qr_token AS "qrToken", qr_used_at AS "qrUsedAt",
                      total_fcfa AS "totalFcfa", item_count AS "itemCount", items,
                      created_at AS "createdAt"
               FROM orders WHERE order_number = $1 OR qr_token = $2 LIMIT 1`,
          orderId ? [orderId] : [orderNumber || "", qrToken]
        );
        order = resOrd.rows[0];
      } else {
        if (orderId) {
          order = previewStore.orders.get(orderId);
        } else {
          order = Array.from(previewStore.orders.values()).find(
            (o) => orderNumber && o.orderNumber === orderNumber || o.qrToken === qrToken
          );
        }
      }
      if (!order) {
        res.status(404).json({ error: "Commande introuvable pour ce code QR." });
        return;
      }
      if (order.deliveryMode !== "pickup") {
        res.status(400).json({
          error: "Cette commande est pr\xE9vue en livraison \xE0 domicile, pas en retrait relais."
        });
        return;
      }
      if (actor.role === "relay_operator" && actor.relayPointId && order.pickupPointId && order.pickupPointId !== actor.relayPointId) {
        res.status(403).json({
          error: "Ce colis est rattach\xE9 \xE0 un autre point relais."
        });
        return;
      }
      if (order.qrUsedAt || order.fulfillmentStatus === "delivered") {
        res.status(409).json({
          error: "Ce code QR a d\xE9j\xE0 \xE9t\xE9 utilis\xE9 pour valider la remise du colis."
        });
        return;
      }
      if (order.paymentStatus !== "paid" && order.paymentStatus !== "cod_confirmed") {
        res.status(400).json({
          error: "Le paiement de cette commande doit \xEAtre valid\xE9 avant remise."
        });
        return;
      }
      if (!verifyQrTokenMatchesOrder(
        qrToken,
        order.qrToken || "",
        order.orderNumber
      )) {
        res.status(403).json({ error: "Code QR invalide ou falsifi\xE9." });
        return;
      }
      const targetOrderId = order.id || order.orderNumber;
      if (hasPostgresConfigured()) {
        await getPgPool().query(
          `UPDATE orders
           SET fulfillment_status = 'delivered', qr_used_at = NOW(), updated_at = NOW()
           WHERE id = $1`,
          [targetOrderId]
        );
      } else {
        previewStore.orders.set(targetOrderId, {
          ...order,
          id: targetOrderId,
          fulfillmentStatus: "delivered",
          qrUsedAt: nowIso,
          updatedAt: nowIso
        });
      }
      if (order.buyerUid) {
        await grantDeliveryLoyaltyPoints({
          buyerUid: order.buyerUid,
          orderId: targetOrderId,
          orderNumber: order.orderNumber,
          totalFcfa: order.totalFcfa
        });
      }
      await recordAuditLog({
        actorUid: actor.uid,
        actorRole: actor.role,
        actorIp: req.ip,
        action: "relay_qr_validated",
        targetCollection: "orders",
        targetId: targetOrderId,
        details: `${order.orderNumber}`
      });
      res.json({
        ok: true,
        order: minimizeOrderForRelay({
          ...order,
          fulfillmentStatus: "delivered",
          qrUsedAt: nowIso
        })
      });
    }
  );
  router.get(
    "/admin/overview",
    requireAuth,
    requireRole(["admin", "super_admin"]),
    requireAdminAction("VIEW_ADMIN_OVERVIEW"),
    async (_req, res) => {
      const permissions = await getAdminPermissionsMatrix();
      if (hasPostgresConfigured()) {
        const pool = getPgPool();
        const [usersR, shopsR, prodsR, ordersR, payoutsR, logsR, reportsR, bannersR] = await Promise.all([
          pool.query(
            `SELECT id, email, full_name AS "fullName", phone, provider, role,
                      permission_level AS "permissionLevel", status,
                      shop_id AS "shopId", is_premium AS "isPremium",
                      loyalty_points AS "loyaltyPoints", relay_point_id AS "relayPointId",
                      created_at AS "createdAt"
               FROM users ORDER BY created_at DESC LIMIT 200`
          ),
          pool.query(
            `SELECT id, owner_uid AS "ownerUid", name, city, rating::float8, review_count AS "reviewCount",
                      specialty, description, phone, verified, status, lat, lng,
                      created_at AS "createdAt", updated_at AS "updatedAt"
               FROM shops ORDER BY created_at DESC`
          ),
          pool.query(
            `SELECT id, reference, name, brand, shop_id AS "shopId", shop_name AS "shopName",
                      owner_uid AS "ownerUid", condition, segment, color,
                      price_fcfa AS "priceFcfa", material, origin, sizes,
                      stock_count AS "stockCount", is_unique_piece AS "isUniquePiece",
                      is_new_arrival AS "isNewArrival", is_best_seller AS "isBestSeller",
                      is_early_access AS "isEarlyAccess", premium_discount_pct AS "premiumDiscountPct",
                      status, images, description, geo_city AS "geoCity",
                      created_at AS "createdAt", updated_at AS "updatedAt"
               FROM products ORDER BY created_at DESC LIMIT 200`
          ),
          pool.query(
            `SELECT id, order_number AS "orderNumber", buyer_uid AS "buyerUid",
                      customer_name AS "customerName", phone, city, address,
                      delivery_mode AS "deliveryMode", pickup_point_id AS "pickupPointId",
                      payment_method AS "paymentMethod", payment_status AS "paymentStatus",
                      fulfillment_status AS "fulfillmentStatus", total_fcfa AS "totalFcfa",
                      item_count AS "itemCount", items, qr_used_at AS "qrUsedAt",
                      created_at AS "createdAt"
               FROM orders ORDER BY created_at DESC LIMIT 100`
          ),
          pool.query(
            `SELECT id, shop_id AS "shopId", owner_uid AS "ownerUid",
                      amount_fcfa AS "amountFcfa", mobile_money_number AS "mobileMoneyNumber",
                      provider, status, created_at AS "createdAt"
               FROM payout_requests ORDER BY created_at DESC LIMIT 100`
          ),
          pool.query(
            `SELECT id, actor_uid AS "actorUid", actor_role AS "actorRole",
                      actor_ip AS "actorIp", action, target_collection AS "targetCollection",
                      target_id AS "targetId", details, prev_hash AS "prevHash",
                      entry_hash AS "entryHash", created_at AS "createdAt"
               FROM audit_logs ORDER BY created_at DESC LIMIT 60`
          ),
          pool.query(
            `SELECT id, order_id AS "orderId", order_number AS "orderNumber",
                      product_id AS "productId", product_name AS "productName",
                      buyer_uid AS "buyerUid", shop_id AS "shopId", message, status,
                      vendor_reply AS "vendorReply", created_at AS "createdAt",
                      updated_at AS "updatedAt"
               FROM confusion_reports ORDER BY created_at DESC LIMIT 100`
          ),
          pool.query(
            `SELECT id, title, subtitle, cta_label AS "ctaLabel",
                      target_url AS "targetUrl", active, created_at AS "createdAt"
               FROM banners ORDER BY created_at DESC LIMIT 30`
          )
        ]);
        res.json({
          users: usersR.rows.map((u) => ({ ...u, rememberMe: true })),
          shops: shopsR.rows,
          products: prodsR.rows.map(
            (p) => normalizeProduct({ ...p, reviews: [] })
          ),
          orders: ordersR.rows,
          payouts: payoutsR.rows,
          auditLogs: logsR.rows,
          confusionReports: reportsR.rows,
          banners: bannersR.rows,
          permissions
        });
        return;
      }
      res.json({
        users: Array.from(previewStore.users.values()).map(
          (u) => previewStore.toUserSession(u, true)
        ),
        shops: Array.from(previewStore.shops.values()),
        products: Array.from(previewStore.products.values()),
        orders: Array.from(previewStore.orders.values()),
        payouts: Array.from(previewStore.payouts.values()),
        auditLogs: previewStore.auditLogs,
        confusionReports: previewStore.confusionReports,
        banners: previewStore.banners,
        permissions
      });
    }
  );
  router.patch(
    "/admin/shops/:shopId/status",
    requireAuth,
    requireRole(["admin", "super_admin"]),
    requireAdminAction("APPROVE_VENDOR"),
    async (req, res) => {
      const parsed2 = AdminShopStatusSchema.safeParse(req.body);
      if (!parsed2.success) {
        sendZodError(res, parsed2.error);
        return;
      }
      const actor = req.actor;
      const shopId = req.params.shopId;
      const status = parsed2.data.status;
      if (hasPostgresConfigured()) {
        const pool = getPgPool();
        const shopRes = await pool.query(
          "SELECT owner_uid, name FROM shops WHERE id = $1 LIMIT 1",
          [shopId]
        );
        await pool.query(
          "UPDATE shops SET status = $2, verified = $3, updated_at = NOW() WHERE id = $1",
          [shopId, status, status === "active"]
        );
        const ownerUid = shopRes.rows[0]?.owner_uid;
        if (ownerUid && status === "active") {
          await pool.query(
            `UPDATE users SET role = 'vendor', shop_id = $2, updated_at = NOW() WHERE id = $1 AND role = 'buyer'`,
            [ownerUid, shopId]
          );
        }
      } else {
        const shop = previewStore.shops.get(shopId);
        if (shop) {
          previewStore.shops.set(shopId, {
            ...shop,
            status,
            verified: status === "active",
            updatedAt: (/* @__PURE__ */ new Date()).toISOString()
          });
          if (shop.ownerUid && status === "active") {
            const owner = previewStore.users.get(shop.ownerUid);
            if (owner && owner.role === "buyer") {
              previewStore.users.set(shop.ownerUid, {
                ...owner,
                role: "vendor",
                shopId
              });
            }
          }
        }
      }
      await invalidateCatalogCaches();
      await recordAuditLog({
        actorUid: actor.uid,
        actorRole: actor.role,
        actorIp: req.ip,
        action: `shop_${status}`,
        targetCollection: "shops",
        targetId: shopId
      });
      res.json({ ok: true });
    }
  );
  router.patch(
    "/admin/payouts/:payoutId",
    requireAuth,
    requireRole(["admin", "super_admin"]),
    requireAdminAction("MODERATE_PAYOUTS"),
    async (req, res) => {
      const parsed2 = AdminPayoutStatusSchema.safeParse(req.body);
      if (!parsed2.success) {
        sendZodError(res, parsed2.error);
        return;
      }
      const actor = req.actor;
      const payoutId = req.params.payoutId;
      if (hasPostgresConfigured()) {
        await getPgPool().query(
          "UPDATE payout_requests SET status = $2, updated_at = NOW() WHERE id = $1",
          [payoutId, parsed2.data.status]
        );
      } else {
        const existing = previewStore.payouts.get(payoutId);
        if (existing) {
          previewStore.payouts.set(payoutId, {
            ...existing,
            status: parsed2.data.status,
            updatedAt: (/* @__PURE__ */ new Date()).toISOString()
          });
        }
      }
      await recordAuditLog({
        actorUid: actor.uid,
        actorRole: actor.role,
        actorIp: req.ip,
        action: `payout_${parsed2.data.status}`,
        targetCollection: "payout_requests",
        targetId: payoutId
      });
      res.json({ ok: true });
    }
  );
  router.patch(
    "/admin/users/:uid/status",
    requireAuth,
    requireRole(["admin", "super_admin"]),
    requireAdminAction("SUSPEND_USER"),
    async (req, res) => {
      const parsed2 = AdminUserStatusSchema.safeParse(req.body);
      if (!parsed2.success) {
        sendZodError(res, parsed2.error);
        return;
      }
      const actor = req.actor;
      const uid = req.params.uid;
      if (parsed2.data.status === "anonymized") {
        res.status(400).json({
          error: "Utilisez POST /api/admin/users/:uid/anonymize pour anonymiser un compte."
        });
        return;
      }
      if (hasPostgresConfigured()) {
        const pool = getPgPool();
        const target = await pool.query(
          "SELECT email, role FROM users WHERE id = $1 LIMIT 1",
          [uid]
        );
        if (target.rows[0]?.email?.toLowerCase() === BOOTSTRAP_SUPER_ADMIN_EMAIL && parsed2.data.status === "suspended") {
          res.status(403).json({
            error: "Le Super Admin principal ne peut pas \xEAtre suspendu."
          });
          return;
        }
        await pool.query(
          "UPDATE users SET status = $2, updated_at = NOW() WHERE id = $1",
          [uid, parsed2.data.status]
        );
      } else {
        const user = previewStore.users.get(uid);
        if (user?.email.toLowerCase() === BOOTSTRAP_SUPER_ADMIN_EMAIL && parsed2.data.status === "suspended") {
          res.status(403).json({
            error: "Le Super Admin principal ne peut pas \xEAtre suspendu."
          });
          return;
        }
        if (user) {
          previewStore.users.set(uid, { ...user, status: parsed2.data.status });
        }
      }
      await recordAuditLog({
        actorUid: actor.uid,
        actorRole: actor.role,
        actorIp: req.ip,
        action: `user_${parsed2.data.status}`,
        targetCollection: "users",
        targetId: uid
      });
      res.json({ ok: true });
    }
  );
  router.post(
    "/admin/users/:uid/anonymize",
    requireAuth,
    requireRole(["admin", "super_admin"]),
    requireAdminAction("ANONYMIZE_USER"),
    async (req, res) => {
      const actor = req.actor;
      const result = await performUserAnonymization({
        targetUid: req.params.uid,
        actorUid: actor.uid,
        actorRole: actor.role,
        actorIp: req.ip
      });
      if (!result.ok) {
        res.status(result.status ?? 400).json({ error: result.error });
        return;
      }
      res.json({ ok: true });
    }
  );
  router.patch(
    "/admin/users/:uid/role",
    requireAuth,
    requireRole(["admin", "super_admin"]),
    requireAdminAction("CHANGE_USER_ROLE"),
    async (req, res) => {
      const parsed2 = AdminUserRoleSchema.safeParse(req.body);
      if (!parsed2.success) {
        sendZodError(res, parsed2.error);
        return;
      }
      const actor = req.actor;
      const uid = req.params.uid;
      const nextRole = parsed2.data.role;
      const nextLevel = resolvePermissionLevel(
        nextRole,
        parsed2.data.permissionLevel
      );
      if (hasPostgresConfigured()) {
        const pool = getPgPool();
        const target = await pool.query(
          "SELECT email FROM users WHERE id = $1 LIMIT 1",
          [uid]
        );
        if (target.rows[0]?.email?.toLowerCase() === BOOTSTRAP_SUPER_ADMIN_EMAIL && nextRole !== "super_admin") {
          res.status(403).json({
            error: "Le r\xF4le du Super Admin principal est prot\xE9g\xE9."
          });
          return;
        }
        await pool.query(
          `UPDATE users
           SET role = $2,
               permission_level = $3,
               relay_point_id = COALESCE($4, relay_point_id),
               updated_at = NOW()
           WHERE id = $1`,
          [uid, nextRole, nextLevel, parsed2.data.relayPointId ?? null]
        );
      } else {
        const user = previewStore.users.get(uid);
        if (user?.email.toLowerCase() === BOOTSTRAP_SUPER_ADMIN_EMAIL && nextRole !== "super_admin") {
          res.status(403).json({
            error: "Le r\xF4le du Super Admin principal est prot\xE9g\xE9."
          });
          return;
        }
        if (user) {
          previewStore.users.set(uid, {
            ...user,
            role: nextRole,
            permissionLevel: nextLevel,
            ...parsed2.data.relayPointId ? { relayPointId: parsed2.data.relayPointId } : {},
            updatedAt: (/* @__PURE__ */ new Date()).toISOString()
          });
        }
      }
      await recordAuditLog({
        actorUid: actor.uid,
        actorRole: actor.role,
        actorIp: req.ip,
        action: `user_role_${nextRole}_lvl${nextLevel}`,
        targetCollection: "users",
        targetId: uid
      });
      res.json({ ok: true, role: nextRole, permissionLevel: nextLevel });
    }
  );
  router.patch(
    "/admin/orders/:orderId",
    requireAuth,
    requireRole(["admin", "super_admin"]),
    requireAdminAction("RESOLVE_DISPUTES"),
    async (req, res) => {
      const parsed2 = AdminOrderUpdateSchema.safeParse(req.body);
      if (!parsed2.success) {
        sendZodError(res, parsed2.error);
        return;
      }
      const actor = req.actor;
      const orderId = req.params.orderId;
      if (hasPostgresConfigured()) {
        await getPgPool().query(
          `UPDATE orders
           SET payment_status = COALESCE($2, payment_status),
               fulfillment_status = COALESCE($3, fulfillment_status),
               updated_at = NOW()
           WHERE id = $1`,
          [
            orderId,
            parsed2.data.paymentStatus ?? null,
            parsed2.data.fulfillmentStatus ?? null
          ]
        );
      } else {
        const order = previewStore.orders.get(orderId);
        if (order) {
          previewStore.orders.set(orderId, {
            ...order,
            ...parsed2.data.paymentStatus ? { paymentStatus: parsed2.data.paymentStatus } : {},
            ...parsed2.data.fulfillmentStatus ? { fulfillmentStatus: parsed2.data.fulfillmentStatus } : {},
            updatedAt: (/* @__PURE__ */ new Date()).toISOString()
          });
        }
      }
      await recordAuditLog({
        actorUid: actor.uid,
        actorRole: actor.role,
        actorIp: req.ip,
        action: "order_admin_updated",
        targetCollection: "orders",
        targetId: orderId
      });
      res.json({ ok: true });
    }
  );
  router.patch(
    "/admin/products/:productId/reviews/:reviewId",
    requireAuth,
    requireRole(["admin", "super_admin"]),
    requireAdminAction("MODERATE_REVIEWS"),
    async (req, res) => {
      const parsed2 = AdminReviewModerationSchema.safeParse(req.body);
      if (!parsed2.success) {
        sendZodError(res, parsed2.error);
        return;
      }
      const actor = req.actor;
      const { productId, reviewId } = req.params;
      if (hasPostgresConfigured()) {
        await getPgPool().query(
          "UPDATE product_reviews SET status = $3 WHERE product_id = $1 AND id = $2",
          [productId, reviewId, parsed2.data.status]
        );
      } else {
        const list = previewStore.reviews.get(productId) ?? [];
        previewStore.reviews.set(
          productId,
          list.map(
            (r) => r.id === reviewId ? { ...r, status: parsed2.data.status } : r
          )
        );
      }
      await recordAuditLog({
        actorUid: actor.uid,
        actorRole: actor.role,
        actorIp: req.ip,
        action: `review_${parsed2.data.status}`,
        targetCollection: "product_reviews",
        targetId: `${productId}/${reviewId}`
      });
      res.json({ ok: true });
    }
  );
  router.post(
    "/admin/banners",
    requireAuth,
    requireRole(["admin", "super_admin"]),
    requireAdminAction("MANAGE_BANNERS"),
    async (req, res) => {
      const parsed2 = BannerCreateSchema.safeParse(req.body);
      if (!parsed2.success) {
        sendZodError(res, parsed2.error);
        return;
      }
      const actor = req.actor;
      const banner = {
        id: `bnr-${Date.now()}`,
        title: parsed2.data.title,
        subtitle: parsed2.data.subtitle,
        ctaLabel: parsed2.data.ctaLabel,
        targetUrl: parsed2.data.targetUrl,
        active: parsed2.data.active,
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      if (hasPostgresConfigured()) {
        await getPgPool().query(
          `INSERT INTO banners (id, title, subtitle, cta_label, target_url, active)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [
            banner.id,
            banner.title,
            banner.subtitle,
            banner.ctaLabel,
            banner.targetUrl,
            banner.active
          ]
        );
      } else {
        previewStore.banners.unshift(banner);
      }
      await recordAuditLog({
        actorUid: actor.uid,
        actorRole: actor.role,
        actorIp: req.ip,
        action: "banner_created",
        targetCollection: "banners",
        targetId: banner.id,
        details: banner.title
      });
      res.status(201).json({ banner });
    }
  );
  router.delete(
    "/admin/banners/:bannerId",
    requireAuth,
    requireRole(["admin", "super_admin"]),
    requireAdminAction("MANAGE_BANNERS"),
    async (req, res) => {
      const actor = req.actor;
      const bannerId = req.params.bannerId;
      if (hasPostgresConfigured()) {
        await getPgPool().query(`DELETE FROM banners WHERE id = $1`, [bannerId]);
      } else {
        previewStore.banners = previewStore.banners.filter(
          (b) => b.id !== bannerId
        );
      }
      await recordAuditLog({
        actorUid: actor.uid,
        actorRole: actor.role,
        actorIp: req.ip,
        action: "banner_deleted",
        targetCollection: "banners",
        targetId: bannerId
      });
      res.json({ ok: true });
    }
  );
  router.get(
    "/admin/permissions",
    requireAuth,
    requireRole(["admin", "super_admin"]),
    requireAdminAction("VIEW_ADMIN_OVERVIEW"),
    async (_req, res) => {
      const permissions = await getAdminPermissionsMatrix();
      res.json({ permissions });
    }
  );
  router.patch(
    "/admin/permissions/:actionKey",
    requireAuth,
    requireRole(["admin", "super_admin"]),
    requireAdminAction("UPDATE_PERMISSION_MATRIX"),
    async (req, res) => {
      const parsed2 = UpdatePermissionLevelSchema.safeParse(req.body);
      if (!parsed2.success) {
        sendZodError(res, parsed2.error);
        return;
      }
      const actor = req.actor;
      const actionKey = req.params.actionKey;
      const newLevel = parsed2.data.requiredLevel;
      if ((actionKey === "UPDATE_PERMISSION_MATRIX" || actionKey === "CHANGE_USER_ROLE") && newLevel !== 0) {
        res.status(400).json({
          error: "Cette permission critique reste verrouill\xE9e exclusivement au niveau 0 (Super Admin)."
        });
        return;
      }
      if (hasPostgresConfigured()) {
        const pool = getPgPool();
        const existing = await pool.query(
          `SELECT required_level FROM admin_action_permissions WHERE action_key = $1 LIMIT 1`,
          [actionKey]
        );
        if (!existing.rows[0]) {
          res.status(404).json({ error: "Cl\xE9 de permission inconnue." });
          return;
        }
        const prevLevel = existing.rows[0].required_level;
        await pool.query(
          `UPDATE admin_action_permissions
           SET required_level = $2, updated_by = $3, updated_at = NOW()
           WHERE action_key = $1`,
          [actionKey, newLevel, actor.uid]
        );
        await pool.query(
          `INSERT INTO permission_matrix_changes (id, action_key, previous_level, new_level, changed_by, reason)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [
            `pmc-${Date.now()}`,
            actionKey,
            prevLevel,
            newLevel,
            actor.uid,
            parsed2.data.reason || ""
          ]
        );
      } else {
        const idx = previewStore.adminPermissions.findIndex(
          (p) => p.actionKey === actionKey
        );
        if (idx === -1) {
          res.status(404).json({ error: "Cl\xE9 de permission inconnue." });
          return;
        }
        const prevLevel = previewStore.adminPermissions[idx].requiredLevel;
        previewStore.adminPermissions[idx] = {
          ...previewStore.adminPermissions[idx],
          requiredLevel: newLevel,
          updatedBy: actor.uid,
          updatedAt: (/* @__PURE__ */ new Date()).toISOString()
        };
        previewStore.permissionMatrixChanges.unshift({
          id: `pmc-${Date.now()}`,
          actionKey,
          oldLevel: prevLevel,
          newLevel,
          changedByUid: actor.uid,
          reason: parsed2.data.reason || "",
          changedAt: (/* @__PURE__ */ new Date()).toISOString()
        });
      }
      await invalidatePermissionMatrixCache();
      await recordAuditLog({
        actorUid: actor.uid,
        actorRole: actor.role,
        actorIp: req.ip,
        action: `permission_matrix_${actionKey}_lvl${newLevel}`,
        targetCollection: "admin_action_permissions",
        targetId: actionKey,
        details: parsed2.data.reason || `Niveau requis -> ${newLevel}`
      });
      const updated = await getAdminPermissionsMatrix();
      res.json({ ok: true, permissions: updated });
    }
  );
  router.get(
    "/admin/audit-logs/export",
    requireAuth,
    requireRole(["admin", "super_admin"]),
    requireAdminAction("EXPORT_AUDIT_LOGS"),
    async (req, res) => {
      const actor = req.actor;
      await recordAuditLog({
        actorUid: actor.uid,
        actorRole: actor.role,
        actorIp: req.ip,
        action: "audit_logs_exported",
        targetCollection: "audit_logs",
        targetId: "export"
      });
      if (hasPostgresConfigured()) {
        const result = await getPgPool().query(
          `SELECT id, actor_uid AS "actorUid", actor_role AS "actorRole",
                  actor_ip AS "actorIp", action, target_collection AS "targetCollection",
                  target_id AS "targetId", details, prev_hash AS "prevHash",
                  entry_hash AS "entryHash", created_at AS "createdAt"
           FROM audit_logs ORDER BY created_at DESC LIMIT 500`
        );
        res.json({ exportedAt: (/* @__PURE__ */ new Date()).toISOString(), entries: result.rows });
        return;
      }
      res.json({
        exportedAt: (/* @__PURE__ */ new Date()).toISOString(),
        entries: previewStore.auditLogs
      });
    }
  );
  return router;
}

// server.ts
var __filename = fileURLToPath(import.meta.url);
var __dirname = path3.dirname(__filename);
var PORT = Number(process.env.PORT || 3e3);
function buildDynamicSitemapXml(baseUrl) {
  const today = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  const staticUrls = [
    { loc: `${baseUrl}/`, changefreq: "daily", priority: "1.0" },
    { loc: `${baseUrl}/market`, changefreq: "daily", priority: "0.9" },
    { loc: `${baseUrl}/market/catalogue`, changefreq: "daily", priority: "0.9" },
    { loc: `${baseUrl}/market/meilleures-ventes`, changefreq: "daily", priority: "0.9" },
    { loc: `${baseUrl}/market/cart`, changefreq: "weekly", priority: "0.6" }
  ];
  const shopUrls = INITIAL_SHOPS.map((s) => ({
    loc: `${baseUrl}/market/shop/${encodeURIComponent(s.id)}`,
    changefreq: "weekly",
    priority: "0.8"
  }));
  const productUrls = INITIAL_PRODUCTS.map((p) => ({
    loc: `${baseUrl}/market/product/${encodeURIComponent(p.id)}`,
    changefreq: "weekly",
    priority: "0.7"
  }));
  const entries = [...staticUrls, ...shopUrls, ...productUrls].map(
    (u) => `  <url>
    <loc>${u.loc}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`
  ).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries}
</urlset>
`;
}
async function authenticateAnyBearer(authHeader) {
  const actor = await verifyBearerToken(authHeader);
  if (actor) {
    return { uid: actor.uid, email: actor.email };
  }
  const fb = await verifyFirebaseBearerToken(authHeader);
  if (fb) {
    return { uid: fb.uid, email: fb.email };
  }
  return null;
}
async function startServer() {
  const app = express();
  app.set("trust proxy", true);
  app.use(
    helmet({
      contentSecurityPolicy: false,
      frameguard: false,
      crossOriginEmbedderPolicy: false,
      crossOriginResourcePolicy: { policy: "cross-origin" }
    })
  );
  const allowedOrigins = /* @__PURE__ */ new Set([
    ...serverEnv.allowedCorsOrigins,
    ...serverEnv.APP_URL && !serverEnv.APP_URL.startsWith("MY_") ? [serverEnv.APP_URL.replace(/\/$/, "")] : [],
    "http://localhost:3000",
    "http://127.0.0.1:3000"
  ]);
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) {
          callback(null, true);
          return;
        }
        const normalized = origin.replace(/\/$/, "");
        if (allowedOrigins.has(normalized) || serverEnv.NODE_ENV !== "production" && (normalized.startsWith("http://localhost:") || normalized.startsWith("http://127.0.0.1:"))) {
          callback(null, true);
          return;
        }
        callback(new Error("Origine CORS non autoris\xE9e."));
      },
      credentials: true,
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization"]
    })
  );
  app.post(
    "/api/webhooks/fedapay",
    express.raw({ type: "application/json", limit: "1mb" }),
    async (req, res) => {
      const secret = process.env.FEDAPAY_WEBHOOK_SECRET;
      if (!secret || secret.startsWith("MY_")) {
        res.status(503).json({
          error: "FEDAPAY_WEBHOOK_SECRET non configur\xE9e sur le serveur."
        });
        return;
      }
      const rawBuf = Buffer.isBuffer(req.body) ? req.body : Buffer.from(JSON.stringify(req.body ?? {}));
      const valid = verifyFedaPayWebhookSignature(
        rawBuf,
        req.headers["x-fedapay-signature"],
        secret
      );
      if (!valid) {
        res.status(401).json({ error: "Signature webhook FedaPay invalide." });
        return;
      }
      try {
        const event = JSON.parse(rawBuf.toString("utf-8"));
        const txId = event.entity?.id ? String(event.entity.id) : "";
        const lockKey = `fedapay-webhook:${event.id || txId || "evt"}:${event.name || "unknown"}`;
        const firstProcess = await redisService.acquireIdempotencyLock(lockKey, 600);
        if (firstProcess && txId && event.entity?.status === "approved") {
          if (hasPostgresConfigured()) {
            await getPgPool().query(
              `UPDATE orders SET payment_status = 'paid', updated_at = NOW()
               WHERE fedapay_transaction_id = $1`,
              [txId]
            );
          } else {
            for (const [id, ord] of previewStore.orders.entries()) {
              if (ord.fedapayTransactionId === txId) {
                previewStore.orders.set(id, {
                  ...ord,
                  paymentStatus: "paid",
                  updatedAt: (/* @__PURE__ */ new Date()).toISOString()
                });
              }
            }
          }
        }
        res.status(200).json({
          received: true,
          deduplicated: !firstProcess,
          event: event.name ?? "unknown",
          transactionId: event.entity?.id ?? null,
          status: event.entity?.status ?? null
        });
      } catch {
        res.status(400).json({ error: "Payload webhook JSON invalide." });
      }
    }
  );
  app.use(express.json({ limit: "10mb" }));
  const getBaseUrl = (req) => normalizeBaseUrl(
    req.headers["x-forwarded-proto"] ?? req.protocol,
    req.headers["x-forwarded-host"] ?? req.get("host")
  );
  const paymentLimiter = createRateLimiter({
    bucket: "payments",
    maxRequests: 25,
    windowSeconds: 60
  });
  app.get("/api/health", async (_req, res) => {
    const dbHealth = await checkDatabaseHealth();
    res.json({
      ok: dbHealth.connected,
      service: "goma-delano-collection",
      runtime: `node-${process.version}`,
      database: dbHealth,
      redis: redisService.isConfigured() ? "upstash" : "memory-fallback",
      auth: serverEnv.hasSupabase ? "supabase-jwt-hybrid" : "autonomous-jwt"
    });
  });
  app.use("/api", createMarketplaceRouter());
  app.post("/api/uploads/product-image", paymentLimiter, async (req, res) => {
    const decoded = await authenticateAnyBearer(req.headers.authorization);
    if (!decoded) {
      res.status(401).json({
        error: "Authentification requise pour t\xE9l\xE9verser une image produit."
      });
      return;
    }
    const parsed2 = ProductImageUploadBodySchema.safeParse(req.body);
    if (!parsed2.success) {
      res.status(400).json({
        error: parsed2.error.issues[0]?.message || "Donn\xE9es image manquantes."
      });
      return;
    }
    try {
      const result = await processProductImageUpload({
        dataUrl: parsed2.data.dataUrl,
        uid: decoded.uid,
        publicRoot: path3.resolve(__dirname, "public")
      });
      res.status(200).json(result);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : "\xC9chec de validation image."
      });
    }
  });
  app.post("/api/fedapay/checkout", paymentLimiter, async (req, res) => {
    const decoded = await authenticateAnyBearer(req.headers.authorization);
    if (!decoded) {
      res.status(401).json({ error: "Authentification requise." });
      return;
    }
    const parsed2 = FedaPayCheckoutBodySchema.safeParse(req.body);
    if (!parsed2.success) {
      res.status(400).json({
        error: parsed2.error.issues[0]?.message || "Param\xE8tres de paiement invalides."
      });
      return;
    }
    const { amountFcfa, orderNumber, customerName, callbackUrl } = parsed2.data;
    const phone = parsed2.data.phone || parsed2.data.customerPhone || "";
    const idemOk = await redisService.acquireIdempotencyLock(
      `checkout:${decoded.uid}:${orderNumber}`,
      120
    );
    if (!idemOk) {
      res.status(409).json({
        error: "Session de paiement d\xE9j\xE0 initi\xE9e pour cette commande."
      });
      return;
    }
    try {
      const result = await createFedaPayCheckoutSession({
        amountFcfa,
        orderNumber,
        customerEmail: parsed2.data.customerEmail || decoded.email,
        customerName,
        phone,
        callbackUrl
      });
      res.status(200).json(result);
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : "Erreur passerelle FedaPay."
      });
    }
  });
  app.post("/api/orders/verify", paymentLimiter, async (req, res) => {
    const decoded = await authenticateAnyBearer(req.headers.authorization);
    if (!decoded) {
      res.status(401).json({ error: "Authentification requise." });
      return;
    }
    const parsed2 = FedaPayVerifyBodySchema.safeParse(req.body);
    if (!parsed2.success) {
      res.status(400).json({ error: "Identifiant transactionId requis." });
      return;
    }
    try {
      const result = await verifyFedaPayTransaction(parsed2.data.transactionId);
      res.status(200).json(result);
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : "Erreur lors de la v\xE9rification FedaPay."
      });
    }
  });
  app.post(
    "/api/orders/:orderId/mark-paid",
    requireAuth,
    async (req, res) => {
      const parsed2 = FedaPayVerifyBodySchema.safeParse(req.body);
      if (!parsed2.success) {
        res.status(400).json({ error: "transactionId requis." });
        return;
      }
      const orderId = req.params.orderId;
      if (hasPostgresConfigured()) {
        await getPgPool().query(
          `UPDATE orders SET payment_status = 'paid', fedapay_transaction_id = $2, updated_at = NOW()
           WHERE id = $1 AND buyer_uid = $3`,
          [orderId, parsed2.data.transactionId, req.actor.uid]
        );
      } else {
        const order = previewStore.orders.get(orderId);
        if (order && order.buyerUid === req.actor.uid) {
          previewStore.orders.set(orderId, {
            ...order,
            paymentStatus: "paid",
            fedapayTransactionId: parsed2.data.transactionId,
            updatedAt: (/* @__PURE__ */ new Date()).toISOString()
          });
        }
      }
      res.json({ ok: true });
    }
  );
  app.post("/api/notifications/order-confirmation", async (req, res) => {
    const decoded = await authenticateAnyBearer(req.headers.authorization);
    if (!decoded) {
      res.status(401).json({ error: "Authentification requise." });
      return;
    }
    const parsed2 = OrderConfirmationEmailBodySchema.safeParse(req.body);
    if (!parsed2.success) {
      res.status(200).json({ sent: false, skipped: true });
      return;
    }
    const toEmail = parsed2.data.toEmail || parsed2.data.customerEmail || decoded.email || "";
    if (!toEmail) {
      res.status(200).json({ sent: false, skipped: true });
      return;
    }
    try {
      const result = await sendOrderConfirmationEmail({
        toEmail,
        orderNumber: parsed2.data.orderNumber,
        customerName: parsed2.data.customerName,
        totalFcfa: parsed2.data.totalFcfa,
        city: parsed2.data.city,
        deliveryMode: parsed2.data.deliveryMode
      });
      res.status(200).json(result);
    } catch {
      res.status(200).json({ sent: false });
    }
  });
  app.post("/api/notifications/order-sms", async (req, res) => {
    const decoded = await authenticateAnyBearer(req.headers.authorization);
    if (!decoded) {
      res.status(401).json({ error: "Authentification requise." });
      return;
    }
    const parsed2 = OrderSmsBodySchema.safeParse(req.body);
    if (!parsed2.success) {
      res.status(400).json({ error: "Num\xE9ro de t\xE9l\xE9phone et num\xE9ro de commande requis." });
      return;
    }
    const { phone, orderNumber, totalFcfa } = parsed2.data;
    const qrToken = parsed2.data.qrToken || `GOMA-QR-${orderNumber}`;
    const deliveryMode = parsed2.data.deliveryMode === "pickup" ? "Retrait point relais" : "Livraison 48h";
    const formattedTotal = `${Math.max(0, Math.round(totalFcfa)).toLocaleString("fr-FR")} F`;
    const smsBody = `Goma Delano: Commande ${orderNumber} confirmee (${formattedTotal}). ${deliveryMode}. Code QR: ${qrToken}.`;
    const apiKey = process.env.AFRICASTALKING_API_KEY?.trim();
    const username = process.env.AFRICASTALKING_USERNAME?.trim();
    if (!apiKey || !username) {
      res.status(200).json({
        sent: false,
        mode: "preview",
        phone,
        smsBody,
        providerHint: "Passerelle SMS AfricaTalking non configur\xE9e"
      });
      return;
    }
    try {
      const normalizedTo = phone.startsWith("+") ? phone.replace(/\s+/g, "") : `+229${phone.replace(/\D+/g, "")}`;
      const bodyParams = new URLSearchParams({
        username,
        to: normalizedTo,
        message: smsBody
      });
      if (process.env.AFRICASTALKING_SENDER_ID?.trim()) {
        bodyParams.set("from", process.env.AFRICASTALKING_SENDER_ID.trim());
      }
      const smsRes = await fetch(
        "https://api.africastalking.com/version1/messaging",
        {
          method: "POST",
          headers: {
            apiKey,
            Accept: "application/json",
            "Content-Type": "application/x-www-form-urlencoded"
          },
          body: bodyParams.toString()
        }
      );
      if (!smsRes.ok) {
        res.status(200).json({
          sent: false,
          mode: "preview",
          phone: normalizedTo,
          smsBody,
          providerHint: `Passerelle SMS indisponible (${smsRes.status})`
        });
        return;
      }
      res.status(200).json({
        sent: true,
        mode: "live",
        phone: normalizedTo,
        smsBody
      });
    } catch {
      res.status(200).json({
        sent: false,
        mode: "preview",
        phone,
        smsBody,
        providerHint: "Envoi SMS diff\xE9r\xE9 (mode aper\xE7u)"
      });
    }
  });
  app.post("/api/assistant", (_req, res) => {
    res.status(410).json({
      error: "Assistant IA exclu de la V1 (pr\xE9vu en v2)."
    });
  });
  const publicPath = path3.resolve(__dirname, "public");
  app.get("/sitemap.xml", (req, res) => {
    const baseUrl = getBaseUrl(req);
    res.setHeader("Content-Type", "application/xml; charset=utf-8");
    res.send(buildDynamicSitemapXml(baseUrl));
  });
  app.get("/robots.txt", (req, res) => {
    const filePath = path3.join(publicPath, "robots.txt");
    if (fs3.existsSync(filePath)) {
      let content = fs3.readFileSync(filePath, "utf-8");
      const baseUrl = getBaseUrl(req);
      content = content.replace(/https:\/\/[^\s<>"]+/g, (match) => {
        if (match.includes("sitemaps.org") || match.includes("schema.org"))
          return match;
        return baseUrl;
      });
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      res.send(content);
    } else {
      res.status(404).send("Not found");
    }
  });
  app.get("/llms.txt", (req, res) => {
    const filePath = path3.join(publicPath, "llms.txt");
    if (fs3.existsSync(filePath)) {
      let content = fs3.readFileSync(filePath, "utf-8");
      const baseUrl = getBaseUrl(req);
      content = content.replace(/https:\/\/[^\s<>"]+/g, (match) => {
        if (match.includes("schema.org")) return match;
        return baseUrl;
      });
      res.setHeader("Content-Type", "text/markdown; charset=utf-8");
      res.send(content);
    } else {
      res.status(404).send("Not found");
    }
  });
  app.get("/llms-full.txt", (req, res) => {
    const filePath = path3.join(publicPath, "llms-full.txt");
    if (fs3.existsSync(filePath)) {
      let content = fs3.readFileSync(filePath, "utf-8");
      const baseUrl = getBaseUrl(req);
      content = content.replace(/https:\/\/[^\s<>"]+/g, (match) => {
        if (match.includes("schema.org")) return match;
        return baseUrl;
      });
      res.setHeader("Content-Type", "text/markdown; charset=utf-8");
      res.send(content);
    } else {
      res.status(404).send("Not found");
    }
  });
  const setMediaCacheHeaders = (res, filePath) => {
    const normalized = filePath.replace(/\\/g, "/");
    if (normalized.endsWith("/sw.js") || normalized.endsWith("/dev-sw.js")) {
      res.setHeader("Cache-Control", "public, max-age=0, must-revalidate");
      res.setHeader("Service-Worker-Allowed", "/");
    } else if (normalized.endsWith(".webmanifest") || normalized.endsWith("/manifest.json")) {
      res.setHeader("Content-Type", "application/manifest+json; charset=utf-8");
      res.setHeader("Cache-Control", "public, max-age=0, must-revalidate");
    } else if (normalized.includes("/optimized/images/") || normalized.includes("/uploads/products/") || normalized.includes("/assets/images/")) {
      res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    } else if (normalized.includes("/og/images/")) {
      res.setHeader("Cache-Control", "public, max-age=86400");
    }
  };
  app.use(express.static(publicPath, { setHeaders: setMediaCacheHeaders }));
  const httpServer = createServer(app);
  const disableHmr = process.env.DISABLE_HMR === "true";
  if (process.env.NODE_ENV !== "production") {
    const devSrcImagesPath = path3.resolve(__dirname, "src/assets/images");
    const devSrcImagesStatic = express.static(devSrcImagesPath, {
      setHeaders: (res) => {
        res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      }
    });
    app.use("/src/assets/images", (req, res, next) => {
      if (Object.keys(req.query).length > 0) {
        next();
        return;
      }
      devSrcImagesStatic(req, res, next);
    });
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ...disableHmr ? { hmr: false, ws: false } : { ws: { server: httpServer } }
      },
      appType: "spa"
    });
    if (disableHmr) {
      app.get("/@vite/client", async (_req, res, next) => {
        try {
          const result = await vite.transformRequest("/@vite/client");
          if (!result) {
            next();
            return;
          }
          const patched = result.code.replaceAll("await wsTransport.connect(handlers);", "return;").replaceAll("await wsTransport.disconnect();", "return;").replaceAll("wsTransport.send(data);", "return;");
          res.status(200).set({
            "Content-Type": "application/javascript; charset=utf-8",
            "Cache-Control": "no-cache"
          }).end(patched);
        } catch (err) {
          next(err);
        }
      });
    }
    app.use(async (req, res, next) => {
      if (req.method !== "GET" && req.method !== "HEAD") {
        next();
        return;
      }
      const reqPath = req.path || "/";
      if (reqPath.startsWith("/@") || reqPath.startsWith("/src/") || reqPath.startsWith("/node_modules/") || reqPath.startsWith("/api/") || /\.[a-z0-9]{1,16}$/i.test(reqPath)) {
        next();
        return;
      }
      const accept = req.headers.accept || "";
      if (accept && !accept.includes("text/html") && !accept.includes("*/*")) {
        next();
        return;
      }
      try {
        const indexPath = path3.resolve(__dirname, "index.html");
        const rawTemplate = fs3.readFileSync(indexPath, "utf-8");
        const transformed = await vite.transformIndexHtml(
          req.originalUrl,
          rawTemplate
        );
        const baseUrl = getBaseUrl(req);
        const meta = resolveOgMeta({ requestPath: req.originalUrl, baseUrl });
        const finalHtml = injectOgIntoHtml(transformed, meta, baseUrl);
        res.status(200).set({ "Content-Type": "text/html; charset=utf-8" }).end(finalHtml);
      } catch (err) {
        next(err);
      }
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path3.resolve(__dirname, "dist");
    app.use(
      express.static(distPath, {
        index: false,
        setHeaders: setMediaCacheHeaders
      })
    );
    app.get("*", (req, res) => {
      const htmlPath = path3.join(distPath, "index.html");
      const rawHtml = fs3.readFileSync(htmlPath, "utf-8");
      const baseUrl = getBaseUrl(req);
      const meta = resolveOgMeta({ requestPath: req.originalUrl, baseUrl });
      const finalHtml = injectOgIntoHtml(rawHtml, meta, baseUrl);
      res.status(200).set({ "Content-Type": "text/html; charset=utf-8" }).send(finalHtml);
    });
  }
  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(
      `Serveur Goma \u2014 Delano Collection d\xE9marr\xE9 sur http://0.0.0.0:${PORT}`
    );
  });
}
startServer();
