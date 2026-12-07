import assert from 'node:assert/strict';
import test from 'node:test';
import { INITIAL_PRODUCTS } from '../data/catalog.ts';
import { formatSubmitShortcutHint } from './uiHelpers.ts';
import { buildGomaWebMcpTools } from './webMcp.ts';

test('formatSubmitShortcutHint adapts modifier symbol to Apple vs Windows/Linux with nbsp', () => {
  assert.equal(
    formatSubmitShortcutHint('pour publier', 'MacIntel'),
    '⌘\u00A0+\u00A0Entrée pour publier',
  );
  assert.equal(
    formatSubmitShortcutHint('pour publier', 'iPhone'),
    '⌘\u00A0+\u00A0Entrée pour publier',
  );
  assert.equal(
    formatSubmitShortcutHint('pour publier', 'Win32'),
    'Ctrl\u00A0+\u00A0Entrée pour publier',
  );
  assert.equal(
    formatSubmitShortcutHint('pour envoyer', 'Linux x86_64'),
    'Ctrl\u00A0+\u00A0Entrée pour envoyer',
  );
});

test('buildGomaWebMcpTools exposes executable catalog search and delivery tools without AI', async () => {
  let searchedParams: unknown = null;

  const tools = buildGomaWebMcpTools({
    getProducts: () => INITIAL_PRODUCTS,
    onNavigateCatalogue: (params) => {
      searchedParams = params;
    },
  });

  assert.deepEqual(
    tools.map((t) => t.name),
    ['goma_search_catalog', 'goma_check_delivery'],
  );

  const searchRes = (await tools[0].execute({
    query: 'lin',
    segment: 'Femme',
    condition: 'all',
    size: 'M',
    color: 'Moutarde',
    maxPriceFcfa: 25000,
    inStockOnly: true,
  })) as { totalMatches: number; items: Array<{ id: string }> };
  assert.ok(searchRes.totalMatches >= 0);
  assert.deepEqual(searchedParams, {
    query: 'lin',
    segment: 'Femme',
    condition: 'all',
    size: 'M',
    color: 'Moutarde',
    maxPriceFcfa: 25000,
    inStockOnly: true,
  });

  const deliveryRes = (await tools[1].execute({
    city: 'Cotonou',
    subtotalFcfa: 26000,
    deliveryMode: 'delivery',
  })) as { feeFcfa: number; deliverable: boolean };
  assert.equal(deliveryRes.deliverable, true);
  assert.equal(deliveryRes.feeFcfa, 0);
});
