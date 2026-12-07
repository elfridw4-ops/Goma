import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

test('ProductDetailView restock alert banner is strictly conditional on user session', () => {
  const filePath = path.resolve(process.cwd(), 'src/components/market/ProductDetailView.tsx');
  const content = fs.readFileSync(filePath, 'utf-8');

  // Verify that the Restock Alert Banner section is wrapped in {session && ( ... )}
  assert.match(
    content,
    /\{session\s*&&\s*\(\s*<div[^>]*>[\s\S]*?data-testid="restock-alert-toggle"/,
    'Restock alert banner must be guarded by session check',
  );
});

test('MarketAccountView restock alerts section and badges are strictly conditional on user session', () => {
  const filePath = path.resolve(process.cwd(), 'src/components/market/MarketAccountView.tsx');
  const content = fs.readFileSync(filePath, 'utf-8');

  // Verify that visitor tab does NOT display Alertes
  assert.match(
    content,
    /label:\s*`Favoris\s*\(\$\{wishlistedProducts\.length\}\)`/,
    'Visitor tab label must be "Favoris (N)" without Alertes',
  );

  // Verify that the restock alerts section is guarded by session
  assert.match(
    content,
    /\{session\s*&&\s*\(\s*<section[^>]*aria-labelledby="restock-alerts-heading"/,
    'Restock alerts section must be guarded by session check',
  );

  // Verify restocked badge is guarded by session
  assert.match(
    content,
    /\{session\s*&&\s*restockedProductIds\.includes/,
    'Restocked badge in favorites must be guarded by session check',
  );
});

test('App.tsx handleToggleRestockAlert rejects unauthenticated visitors with login toast', () => {
  const filePath = path.resolve(process.cwd(), 'src/App.tsx');
  const content = fs.readFileSync(filePath, 'utf-8');

  assert.match(
    content,
    /const handleToggleRestockAlert = \([^)]*\) => \{\s*if \(!session\) \{/,
    'handleToggleRestockAlert must guard against missing session and show login toast',
  );
});

test('MarketCatalogueView filter panel is collapsed by default (filtersExpanded === false)', () => {
  const filePath = path.resolve(process.cwd(), 'src/components/market/MarketCatalogueView.tsx');
  const content = fs.readFileSync(filePath, 'utf-8');

  assert.match(
    content,
    /const\s*\[filtersExpanded,\s*setFiltersExpanded\]\s*=\s*useState\(false\);/,
    'filtersExpanded must be initialized to false by default',
  );
});
