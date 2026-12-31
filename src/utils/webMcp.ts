import type {
  MarketSegment,
  Product,
  ProductColor,
  ProductCondition,
} from '../types/marketplace';
import type { WebMcpToolDefinition } from '../types/webmcp';
import { PRODUCT_COLORS } from './catalogHelpers';
import {
  checkDeliveryByCity,
  filterAndSortProducts,
  formatPriceFcfa,
} from './marketplaceLogic';

export interface GomaWebMcpHandlers {
  getProducts: () => Product[];
  onNavigateCatalogue: (params: {
    query: string;
    segment: MarketSegment;
    condition: ProductCondition | 'all';
    size?: string;
    color?: ProductColor | 'all';
    maxPriceFcfa?: number;
    inStockOnly?: boolean;
  }) => void;
}

const VALID_SEGMENTS: MarketSegment[] = [
  'Tous',
  'Homme',
  'Femme',
  'Chaussure',
  'Sacs',
  'Bijoux',
  'Enfant',
  'Accessoires',
  'Maison & Déco',
  'Beauté & Soin',
  'Électronique',
  'Sport & Loisirs',
];

export function buildGomaWebMcpTools(
  handlers: GomaWebMcpHandlers,
): WebMcpToolDefinition[] {
  return [
    {
      name: 'goma_search_catalog',
      description:
        'Rechercher et filtrer les vêtements et accessoires (Neuf ou Friperie 1er choix) par catégorie, taille, couleur, budget FCFA et stock sur la marketplace Goma au Bénin.',
      inputSchema: {
        type: 'object',
        properties: {
          query: {
            type: 'string',
            description: 'Mot-clé de recherche (article, matière ou ville au Bénin).',
          },
          segment: {
            type: 'string',
            description: 'Catégorie de pièces à filtrer.',
            enum: VALID_SEGMENTS,
          },
          condition: {
            type: 'string',
            description: 'État des pièces : tout, neuf ou frip.',
            enum: ['all', 'neuf', 'frip'],
          },
          size: {
            type: 'string',
            description: 'Taille souhaitée (ex. M, L, 42, Unique).',
          },
          color: {
            type: 'string',
            description: 'Couleur souhaitée.',
            enum: ['all', ...PRODUCT_COLORS],
          },
          maxPriceFcfa: {
            type: 'number',
            description: 'Budget maximum en FCFA.',
          },
          inStockOnly: {
            type: 'boolean',
            description: 'Exclure les articles en rupture de stock.',
          },
        },
      },
      execute: async (args) => {
        const query = typeof args.query === 'string' ? args.query.trim() : '';
        const rawSegment =
          typeof args.segment === 'string' ? args.segment : 'Tous';
        const segment = VALID_SEGMENTS.includes(rawSegment as MarketSegment)
          ? (rawSegment as MarketSegment)
          : 'Tous';
        const rawCondition =
          typeof args.condition === 'string' ? args.condition : 'all';
        const condition: ProductCondition | 'all' =
          rawCondition === 'neuf' || rawCondition === 'frip'
            ? rawCondition
            : 'all';
        const size = typeof args.size === 'string' ? args.size.trim() : '';
        const rawColor = typeof args.color === 'string' ? args.color : 'all';
        const color: ProductColor | 'all' = PRODUCT_COLORS.includes(
          rawColor as ProductColor,
        )
          ? (rawColor as ProductColor)
          : 'all';
        const maxPriceFcfa =
          typeof args.maxPriceFcfa === 'number' &&
          Number.isFinite(args.maxPriceFcfa) &&
          args.maxPriceFcfa > 0
            ? Math.round(args.maxPriceFcfa)
            : undefined;
        const inStockOnly = Boolean(args.inStockOnly);

        handlers.onNavigateCatalogue({
          query,
          segment,
          condition,
          size: size || undefined,
          color,
          maxPriceFcfa,
          inStockOnly,
        });

        const matches = filterAndSortProducts(handlers.getProducts(), {
          query,
          segment,
          condition,
          sizes: size ? [size] : undefined,
          color,
          maxPriceFcfa,
          inStockOnly,
          sortBy: 'featured',
        }).slice(0, 8);

        return {
          totalMatches: matches.length,
          items: matches.map((p) => ({
            id: p.id,
            name: p.name,
            priceFcfa: p.priceFcfa,
            priceLabel: formatPriceFcfa(p.priceFcfa),
            color: p.color,
            sizes: p.sizes,
            condition: p.condition,
            segment: p.segment,
            stockCount: p.stockCount,
            url: `/market/product/${encodeURIComponent(p.id)}`,
          })),
        };
      },
    },
    {
      name: 'goma_check_delivery',
      description:
        'Calculer le délai et les frais de livraison ou de retrait gratuit en point relais au Bénin en FCFA.',
      inputSchema: {
        type: 'object',
        properties: {
          city: {
            type: 'string',
            description:
              'Ville de livraison (Cotonou, Abomey-Calavi, Sèmè-Kpodji, Ouidah, Porto-Novo, Parakou).',
          },
          subtotalFcfa: {
            type: 'number',
            description: 'Montant du panier en FCFA pour évaluer le seuil de livraison offerte.',
          },
          deliveryMode: {
            type: 'string',
            description: 'Mode de remise : livraison ou retrait en point relais.',
            enum: ['delivery', 'pickup'],
          },
        },
        required: ['city'],
      },
      execute: async (args) => {
        const city = typeof args.city === 'string' ? args.city.trim() : 'Cotonou';
        const subtotal =
          typeof args.subtotalFcfa === 'number' && Number.isFinite(args.subtotalFcfa)
            ? args.subtotalFcfa
            : 0;
        const mode = args.deliveryMode === 'pickup' ? 'pickup' : 'delivery';
        return checkDeliveryByCity(city, subtotal, mode);
      },
    },
  ];
}

export function registerGomaWebMcpTools(
  handlers: GomaWebMcpHandlers,
): () => void {
  if (typeof navigator === 'undefined' || !navigator.modelContext) {
    return () => {};
  }

  const tools = buildGomaWebMcpTools(handlers);
  const modelContext = navigator.modelContext;

  if (typeof modelContext.registerTool === 'function') {
    for (const tool of tools) {
      try {
        modelContext.registerTool(tool);
      } catch {
        // Ignore duplicate registration across hot-mounts
      }
    }
    return () => {
      if (typeof modelContext.unregisterTool === 'function') {
        for (const tool of tools) {
          try {
            modelContext.unregisterTool(tool.name);
          } catch {
            // Ignore cleanup failure
          }
        }
      }
    };
  }

  if (typeof modelContext.provideContext === 'function') {
    try {
      modelContext.provideContext({ tools });
    } catch {
      // Ignore browser context rejection
    }
  }

  return () => {};
}
