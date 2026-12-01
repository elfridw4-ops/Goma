import { useMemo, useState } from 'react';
import {
  Clock,
  Compass,
  Footprints,
  Loader2,
  MapPin,
  Navigation,
  Phone,
} from 'lucide-react';
import {
  APIProvider,
  AdvancedMarker,
  Map as GoogleMap,
} from '@vis.gl/react-google-maps';
import type {
  GeoCoordinates,
  Product,
  RelayPoint,
  Shop,
} from '../../types/marketplace';
import {
  BENIN_DISTRICTS,
  BENIN_RELAY_POINTS,
  computeWalkingRouteSummary,
  getProductRelayPoint,
} from '../../utils/geoDistance';

interface RelayPointMapProps {
  product: Product;
  shop: Shop | null;
  shops: Shop[];
  selectedOriginId: string;
  userCoords: GeoCoordinates | null;
  onSelectOrigin: (neighborhoodId: string, coords: GeoCoordinates) => void;
  onUseGeolocation: () => void;
  geoPending?: boolean;
  geoError?: string | null;
}

const SVG_BOUNDS = {
  minLng: 2.06,
  maxLng: 2.66,
  minLat: 6.33,
  maxLat: 6.52,
  width: 600,
  height: 280,
};

function projectToSvg(coords: GeoCoordinates): { x: number; y: number } {
  const xRatio =
    (coords.lng - SVG_BOUNDS.minLng) / (SVG_BOUNDS.maxLng - SVG_BOUNDS.minLng);
  const yRatio =
    (SVG_BOUNDS.maxLat - coords.lat) / (SVG_BOUNDS.maxLat - SVG_BOUNDS.minLat);

  return {
    x: Math.round(
      Math.max(28, Math.min(SVG_BOUNDS.width - 28, xRatio * SVG_BOUNDS.width)),
    ),
    y: Math.round(
      Math.max(28, Math.min(SVG_BOUNDS.height - 28, yRatio * SVG_BOUNDS.height)),
    ),
  };
}

export function RelayPointMap({
  product,
  shop,
  shops,
  selectedOriginId,
  userCoords,
  onSelectOrigin,
  onUseGeolocation,
  geoPending = false,
  geoError = null,
}: RelayPointMapProps) {
  const primaryRelay = useMemo(
    () => getProductRelayPoint(product, shops),
    [product, shops],
  );
  const [inspectedRelayId, setInspectedRelayId] = useState<string>(
    primaryRelay.id,
  );

  const mapsApiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();

  const relayList: RelayPoint[] = useMemo(() => {
    const exists = BENIN_RELAY_POINTS.some((r) => r.id === primaryRelay.id);
    return exists ? BENIN_RELAY_POINTS : [primaryRelay, ...BENIN_RELAY_POINTS];
  }, [primaryRelay]);

  const activeRelay =
    relayList.find((r) => r.id === inspectedRelayId) ?? primaryRelay;

  const activeOrigin = useMemo<GeoCoordinates>(() => {
    if (userCoords && selectedOriginId === 'gps') {
      return userCoords;
    }
    const found = BENIN_DISTRICTS.find((d) => d.id === selectedOriginId);
    if (found) return { lat: found.lat, lng: found.lng };
    return userCoords ?? { lat: BENIN_DISTRICTS[0].lat, lng: BENIN_DISTRICTS[0].lng };
  }, [selectedOriginId, userCoords]);

  const routeSummary = useMemo(
    () => computeWalkingRouteSummary(activeOrigin, activeRelay),
    [activeOrigin, activeRelay],
  );

  const originPoint = projectToSvg(activeOrigin);
  const activeRelayPoint = projectToSvg({
    lat: activeRelay.lat,
    lng: activeRelay.lng,
  });

  return (
    <section
      aria-labelledby="relay-map-heading"
      data-testid="relay-point-map"
      className="rounded-xl border border-[#E7E2D9] bg-white p-4 space-y-3.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MapPin className="w-4 h-4 text-[#8A5A36]" aria-hidden="true" />
          <h2
            id="relay-map-heading"
            className="font-display text-sm font-bold text-[#201F1C]"
          >
            Carte du point relais &amp; trajet à pied
          </h2>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-md bg-[#F2E9DA] px-2.5 py-1 font-mono-tabular text-xs font-bold text-[#2B211B]">
          <Footprints className="w-3.5 h-3.5 text-[#8A5A36]" aria-hidden="true" />
          <span>
            {routeSummary.walkingLabel} · {routeSummary.distanceLabel}
          </span>
        </span>
      </div>

      {/* Origin selector: neighborhood or live GPS */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="flex-1">
          <label htmlFor="relay-origin-select" className="sr-only">
            Votre quartier de départ au Bénin
          </label>
          <select
            id="relay-origin-select"
            name="originDistrict"
            value={selectedOriginId}
            onChange={(e) => {
              const id = e.target.value;
              const match = BENIN_DISTRICTS.find((d) => d.id === id);
              if (match) {
                onSelectOrigin(match.id, { lat: match.lat, lng: match.lng });
              }
            }}
            className="w-full rounded-[10px] border border-[#E7E2D9] bg-[#FDFCFB] px-3 py-2 text-base sm:text-xs font-display text-[#201F1C] focus:border-[#8A5A36] cursor-pointer"
          >
            {selectedOriginId === 'gps' && (
              <option value="gps">Position GPS actuelle</option>
            )}
            {BENIN_DISTRICTS.map((district) => (
              <option key={district.id} value={district.id}>
                Départ : {district.label}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={onUseGeolocation}
          disabled={geoPending}
          className="inline-flex items-center justify-center gap-1.5 rounded-[10px] border border-[#E7E2D9] bg-[#F5F3EF] px-3 py-2 min-h-[44px] sm:min-h-0 text-xs font-display font-semibold text-[#201F1C] hover:border-[#8A5A36] active:scale-[0.97] transition-[border-color,transform] duration-150 shrink-0 cursor-pointer"
        >
          {geoPending ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#8A5A36]" aria-hidden="true" />
          ) : (
            <Compass className="w-3.5 h-3.5 text-[#8A5A36]" aria-hidden="true" />
          )}
          <span>Ma position</span>
        </button>
      </div>

      {geoError && (
        <p role="status" aria-live="polite" className="font-body text-xs text-[#991B1B]">
          {geoError}
        </p>
      )}

      {/* Interactive Map Surface */}
      <div className="relative rounded-xl overflow-hidden border border-[#E7E2D9] bg-[#F5F0E8]">
        {mapsApiKey ? (
          <div className="h-[220px] w-full">
            <APIProvider apiKey={mapsApiKey} language="fr" region="BJ">
              <GoogleMap
                mapId="DEMO_MAP_ID"
                internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                defaultCenter={{ lat: activeRelay.lat, lng: activeRelay.lng }}
                center={{ lat: activeRelay.lat, lng: activeRelay.lng }}
                defaultZoom={13}
                gestureHandling="cooperative"
                disableDefaultUI={false}
                className="w-full h-full"
              >
                <AdvancedMarker
                  position={activeOrigin}
                  title="Votre point de départ"
                />
                {relayList.map((relay) => (
                  <AdvancedMarker
                    key={relay.id}
                    position={{ lat: relay.lat, lng: relay.lng }}
                    title={relay.name}
                    onClick={() => setInspectedRelayId(relay.id)}
                  />
                ))}
              </GoogleMap>
            </APIProvider>
          </div>
        ) : (
          <div className="relative">
            <svg
              viewBox={`0 0 ${SVG_BOUNDS.width} ${SVG_BOUNDS.height}`}
              role="img"
              aria-label={`Carte des points relais Goma autour de ${activeRelay.city}`}
              className="w-full h-[210px] sm:h-[220px] block select-none"
            >
              {/* Fond terre & Océan Atlantique / Lac Nokoué */}
              <rect width="600" height="280" fill="#F4EFE6" />
              <path
                d="M0 232 Q180 218 360 226 T600 220 L600 280 L0 280 Z"
                fill="#DCE8EC"
              />
              <path
                d="M275 0 Q330 62 420 75 Q520 82 600 40 L600 0 Z"
                fill="#E2ECEF"
              />

              {/* Axes routiers principaux Cotonou – Abomey-Calavi */}
              <path
                d="M35 205 L245 190 L385 182 L565 168"
                fill="none"
                stroke="#DFD5C5"
                strokeWidth="5"
                strokeLinecap="round"
              />
              <path
                d="M250 38 L272 135 L308 188 L322 225"
                fill="none"
                stroke="#DFD5C5"
                strokeWidth="4.5"
                strokeLinecap="round"
              />

              {/* Étiquettes géographiques */}
              <text
                x="44"
                y="260"
                fill="#5A727B"
                fontSize="11"
                fontFamily="system-ui, sans-serif"
                fontWeight="600"
              >
                Océan Atlantique
              </text>
              <text
                x="420"
                y="40"
                fill="#5A727B"
                fontSize="11"
                fontFamily="system-ui, sans-serif"
                fontWeight="600"
              >
                Lac Nokoué
              </text>
              <text
                x="212"
                y="165"
                fill="#78716C"
                fontSize="10"
                fontFamily="system-ui, sans-serif"
              >
                Cotonou
              </text>
              <text
                x="230"
                y="56"
                fill="#78716C"
                fontSize="10"
                fontFamily="system-ui, sans-serif"
              >
                Abomey-Calavi
              </text>

              {/* Tracé estimé à pied */}
              <line
                x1={originPoint.x}
                y1={originPoint.y}
                x2={activeRelayPoint.x}
                y2={activeRelayPoint.y}
                stroke="#B4533C"
                strokeWidth="2.5"
                strokeDasharray="6 4"
              />

              {/* Marqueur Position de départ */}
              <g transform={`translate(${originPoint.x}, ${originPoint.y})`}>
                <circle r="10" fill="#2B211B" fillOpacity="0.18" />
                <circle r="5.5" fill="#2B211B" stroke="#FDFCFB" strokeWidth="2" />
              </g>

              {/* Marqueurs Points Relais cliquables */}
              {relayList.map((relay) => {
                const pt = projectToSvg({ lat: relay.lat, lng: relay.lng });
                const isSelected = relay.id === activeRelay.id;
                const isProductPoint = relay.id === primaryRelay.id;
                return (
                  <g
                    key={relay.id}
                    transform={`translate(${pt.x}, ${pt.y})`}
                    role="button"
                    tabIndex={0}
                    aria-label={`Sélectionner ${relay.name}`}
                    onClick={() => setInspectedRelayId(relay.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setInspectedRelayId(relay.id);
                      }
                    }}
                    className="cursor-pointer focus:outline-none"
                  >
                    {isSelected && (
                      <circle r="15" fill="#C08A2E" fillOpacity="0.28" />
                    )}
                    <circle
                      r={isSelected ? 9 : 7}
                      fill={isProductPoint ? '#B4533C' : '#C08A2E'}
                      stroke="#FDFCFB"
                      strokeWidth="2"
                    />
                    <text
                      x="0"
                      y="-13"
                      textAnchor="middle"
                      fill="#201F1C"
                      fontSize="10"
                      fontWeight={isSelected ? '700' : '600'}
                      fontFamily="system-ui, sans-serif"
                    >
                      {relay.neighborhood}
                    </text>
                  </g>
                );
              })}
            </svg>

            <div className="px-3 py-1.5 bg-[#EFE9DF] border-t border-[#E7E2D9] flex items-center justify-between gap-2 text-[11px] font-mono-tabular text-[#5C4433]">
              <span>● Départ sélectionné</span>
              <span>● Point relais article ({primaryRelay.neighborhood})</span>
            </div>
          </div>
        )}
      </div>

      {/* Relay point selector pills */}
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Points relais disponibles">
        {relayList.map((relay) => {
          const active = relay.id === activeRelay.id;
          return (
            <button
              key={relay.id}
              type="button"
              aria-pressed={active}
              onClick={() => setInspectedRelayId(relay.id)}
              className={`rounded-lg border px-2.5 py-1.5 min-h-[40px] sm:min-h-0 text-[11px] font-display font-semibold cursor-pointer transition-colors ${
                active
                  ? 'border-[#C08A2E] bg-[#F2E9DA] text-[#2B211B]'
                  : 'border-[#E7E2D9] bg-[#FDFCFB] text-[#44403C] hover:border-[#8A5A36]'
              }`}
            >
              {relay.neighborhood}
              {relay.id === primaryRelay.id ? ' · Stock' : ''}
            </button>
          );
        })}
      </div>

      {/* Active Relay Card */}
      <div className="rounded-xl bg-[#F5F3EF] p-3.5 space-y-2 text-xs">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="font-display text-sm font-bold text-[#201F1C]">
              {activeRelay.name}
            </p>
            <p className="font-body text-[#44403C] mt-0.5">
              {activeRelay.address}
            </p>
          </div>
          {activeRelay.id === primaryRelay.id && (
            <span className="rounded-md bg-[#2B211B] px-2 py-0.5 font-mono-tabular text-[10px] font-semibold text-[#F2E9DA] shrink-0">
              {shop?.name ? 'Boutique d’origine' : 'Disponible ici'}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[#5C4433] font-mono-tabular">
          <span className="inline-flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-[#8A5A36]" aria-hidden="true" />
            <span>{activeRelay.hours}</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <Phone className="w-3.5 h-3.5 text-[#8A5A36]" aria-hidden="true" />
            <span>{activeRelay.phone}</span>
          </span>
        </div>

        <p className="inline-flex items-center gap-1.5 font-body text-[#2B211B] font-medium pt-0.5">
          <Navigation className="w-3.5 h-3.5 text-[#B4533C] shrink-0" aria-hidden="true" />
          <span>
            Retrait gratuit (0{'\u00a0'}F) · {routeSummary.walkingLabel} ({routeSummary.distanceLabel}) · {routeSummary.transitHint}
          </span>
        </p>
      </div>
    </section>
  );
}
