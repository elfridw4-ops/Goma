import type {
  BeninNeighborhood,
  GeoCoordinates,
  Product,
  RelayPoint,
  Shop,
} from '../types/marketplace';

export const BENIN_DISTRICTS: BeninNeighborhood[] = [
  {
    id: 'haie-vive',
    label: 'Haie Vive · Cotonou',
    city: 'Cotonou',
    lat: 6.3556,
    lng: 2.3982,
  },
  {
    id: 'akpakpa',
    label: 'Akpakpa · Cotonou',
    city: 'Cotonou',
    lat: 6.3642,
    lng: 2.4567,
  },
  {
    id: 'cadjehoun',
    label: 'Cadjèhoun · Cotonou',
    city: 'Cotonou',
    lat: 6.3578,
    lng: 2.3879,
  },
  {
    id: 'fidjrosse',
    label: 'Fidjrossè · Cotonou',
    city: 'Cotonou',
    lat: 6.3519,
    lng: 2.3574,
  },
  {
    id: 'etoile-rouge',
    label: 'Étoile Rouge · Cotonou',
    city: 'Cotonou',
    lat: 6.3702,
    lng: 2.4058,
  },
  {
    id: 'abomey-calavi',
    label: 'Calavi Centre · Abomey-Calavi',
    city: 'Abomey-Calavi',
    lat: 6.4485,
    lng: 2.3557,
  },
  {
    id: 'godomey',
    label: 'Godomey · Abomey-Calavi',
    city: 'Abomey-Calavi',
    lat: 6.3911,
    lng: 2.3422,
  },
  {
    id: 'seme-kpodji',
    label: 'Sèmè-Kpodji',
    city: 'Sèmè-Kpodji',
    lat: 6.3688,
    lng: 2.6177,
  },
  {
    id: 'porto-novo',
    label: 'Porto-Novo Centre',
    city: 'Porto-Novo',
    lat: 6.4969,
    lng: 2.6289,
  },
  {
    id: 'ouidah',
    label: 'Ouidah Centre',
    city: 'Ouidah',
    lat: 6.3631,
    lng: 2.0851,
  },
];

export const BENIN_RELAY_POINTS: RelayPoint[] = [
  {
    id: 'relay-goma-haie-vive',
    shopId: 'shop-atelier-haie-vive',
    name: 'Point Relais Goma · Haie Vive',
    city: 'Cotonou',
    neighborhood: 'Haie Vive',
    address: 'Rue 308, Résidence Les Cocotiers, Haie Vive, Cotonou',
    hours: 'Lun–Sam · 09h00 – 20h00',
    phone: '+229 01 97 00 11 22',
    lat: 6.3563,
    lng: 2.3991,
  },
  {
    id: 'relay-chic-frip-akpakpa',
    shopId: 'shop-chic-frip',
    name: 'Point Relais Chic Frip · Akpakpa',
    city: 'Cotonou',
    neighborhood: 'Akpakpa',
    address: 'Carrefour Ciné Concorde, Voie Pavée, Akpakpa, Cotonou',
    hours: 'Lun–Sam · 08h30 – 19h30',
    phone: '+229 01 96 44 20 10',
    lat: 6.3646,
    lng: 2.4559,
  },
  {
    id: 'relay-atelier-calavi',
    shopId: 'shop-atelier-calavi',
    name: 'Point Relais Atelier Calavi · UAC',
    city: 'Abomey-Calavi',
    neighborhood: 'Calavi Centre',
    address: 'Face Carrefour IITA / Campus UAC, Abomey-Calavi',
    hours: 'Lun–Sam · 09h00 – 19h00',
    phone: '+229 01 95 22 40 15',
    lat: 6.4479,
    lng: 2.3549,
  },
  {
    id: 'relay-comptoir-cotonou',
    shopId: 'shop-comptoir-cotonou',
    name: 'Point Relais Comptoir · Cadjèhoun',
    city: 'Cotonou',
    neighborhood: 'Cadjèhoun',
    address: 'Boulevard de la Marina, Immeuble Le Comptoir, Cadjèhoun, Cotonou',
    hours: 'Lun–Sam · 09h00 – 20h00',
    phone: '+229 01 97 33 48 90',
    lat: 6.3578,
    lng: 2.3879,
  },
];

const EARTH_RADIUS_KM = 6371;
const AVERAGE_WALKING_SPEED_KMH = 4.8;

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/**
 * Calcule la distance orthodromique réelle (formule de Haversine) en kilomètres.
 */
export function haversineDistanceKm(
  a: GeoCoordinates,
  b: GeoCoordinates,
): number {
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const lat1 = toRadians(a.lat);
  const lat2 = toRadians(b.lat);

  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);

  const h =
    sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  return Math.round(EARTH_RADIUS_KM * c * 10) / 10;
}

/**
 * Estime le temps de trajet à pied en minutes (vitesse moyenne 4,8 km/h en zone urbaine).
 */
export function estimateWalkingMinutes(distanceKm: number): number {
  if (!Number.isFinite(distanceKm) || distanceKm <= 0) {
    return 1;
  }
  return Math.max(1, Math.round((distanceKm / AVERAGE_WALKING_SPEED_KMH) * 60));
}

export function formatDistanceKm(distanceKm: number): string {
  if (!Number.isFinite(distanceKm)) {
    return '—';
  }
  if (distanceKm < 1) {
    const meters = Math.max(50, Math.round(distanceKm * 1000));
    return `${meters}\u00a0m`;
  }
  return `${distanceKm.toFixed(1).replace('.', ',')}\u00a0km`;
}

export function formatWalkingDuration(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 1) {
    return '1\u00a0min à pied';
  }
  if (minutes < 60) {
    return `${minutes}\u00a0min à pied`;
  }
  const hours = Math.floor(minutes / 60);
  const remMinutes = minutes % 60;
  return remMinutes > 0
    ? `${hours}\u00a0h\u00a0${String(remMinutes).padStart(2, '0')} à pied`
    : `${hours}\u00a0h à pied`;
}

export function getShopCoordinates(
  shopId: string,
  shops: Shop[] = [],
  geoCityHint?: string,
): GeoCoordinates {
  const matchedShop = shops.find((s) => s.id === shopId);
  if (
    matchedShop &&
    typeof matchedShop.lat === 'number' &&
    typeof matchedShop.lng === 'number'
  ) {
    return { lat: matchedShop.lat, lng: matchedShop.lng };
  }
  const relay = BENIN_RELAY_POINTS.find((r) => r.shopId === shopId);
  if (relay) {
    return { lat: relay.lat, lng: relay.lng };
  }
  const hint = (geoCityHint || '').toLowerCase();
  if (hint.includes('calavi')) {
    return { lat: 6.4479, lng: 2.3549 };
  }
  if (hint.includes('akpakpa')) {
    return { lat: 6.3646, lng: 2.4559 };
  }
  if (hint.includes('porto')) {
    return { lat: 6.4969, lng: 2.6289 };
  }
  if (hint.includes('ouidah')) {
    return { lat: 6.3631, lng: 2.0851 };
  }
  // Par défaut : Haie Vive, Cotonou
  return { lat: 6.3563, lng: 2.3991 };
}

export function getProductRelayPoint(
  product: Product,
  shops: Shop[] = [],
): RelayPoint {
  if (product.pickupPointId) {
    const direct = BENIN_RELAY_POINTS.find((r) => r.id === product.pickupPointId);
    if (direct) return direct;
  }
  const byShop = BENIN_RELAY_POINTS.find((r) => r.shopId === product.shopId);
  if (byShop) return byShop;

  const shop = shops.find((s) => s.id === product.shopId);
  const coords =
    typeof product.lat === 'number' && typeof product.lng === 'number'
      ? { lat: product.lat, lng: product.lng }
      : getShopCoordinates(product.shopId, shops, product.geoCity);

  return {
    id: `relay-${product.shopId}`,
    shopId: product.shopId,
    name: `Point Relais ${product.shopName}`,
    city: shop?.city || product.geoCity || 'Cotonou',
    neighborhood: shop?.city || 'Cotonou',
    address:
      shop?.pickupAddress ||
      `${product.shopName} · ${shop?.city || product.geoCity || 'Cotonou'}`,
    hours: shop?.pickupHours || 'Lun–Sam · 09h00 – 19h30',
    phone: shop?.phone || '+229 01 97 00 11 22',
    lat: coords.lat,
    lng: coords.lng,
  };
}

export function computeProductDistanceKm(
  product: Product,
  userCoords: GeoCoordinates,
  shops: Shop[] = [],
): number {
  const targetCoords =
    typeof product.lat === 'number' && typeof product.lng === 'number'
      ? { lat: product.lat, lng: product.lng }
      : getShopCoordinates(product.shopId, shops, product.geoCity);
  return haversineDistanceKm(userCoords, targetCoords);
}

export function computeWalkingRouteSummary(
  origin: GeoCoordinates,
  relay: RelayPoint,
): {
  distanceKm: number;
  distanceLabel: string;
  walkingMinutes: number;
  walkingLabel: string;
  transitHint: string;
} {
  const distanceKm = haversineDistanceKm(origin, {
    lat: relay.lat,
    lng: relay.lng,
  });
  const walkingMinutes = estimateWalkingMinutes(distanceKm);
  const transitHint =
    walkingMinutes <= 25
      ? 'Trajet direct réalisable à pied.'
      : `Ou ~${Math.max(4, Math.round(distanceKm * 2.5))}\u00a0min en zémidjan / moto.`;

  return {
    distanceKm,
    distanceLabel: formatDistanceKm(distanceKm),
    walkingMinutes,
    walkingLabel: formatWalkingDuration(walkingMinutes),
    transitHint,
  };
}
