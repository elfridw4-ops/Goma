import { Pool, type PoolClient } from 'pg';
import { serverEnv } from '../config/env';

let pgPool: Pool | null = null;

export function hasPostgresConfigured(): boolean {
  return serverEnv.hasDatabaseUrl;
}

export function getPgPool(): Pool {
  if (!serverEnv.hasDatabaseUrl) {
    throw new Error('DATABASE_URL non configurée.');
  }
  if (!pgPool) {
    const useSsl = serverEnv.DATABASE_SSL !== 'false';
    pgPool = new Pool({
      connectionString: serverEnv.DATABASE_URL,
      max: 12,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
      ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
    });
  }
  return pgPool;
}

export async function withPgTransaction<T>(
  fn: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const pool = getPgPool();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function checkDatabaseHealth(): Promise<{
  connected: boolean;
  engine: 'postgresql-postgis' | 'preview-memory';
  postgisVersion?: string;
}> {
  if (!hasPostgresConfigured()) {
    return {
      connected: true,
      engine: 'preview-memory',
    };
  }
  try {
    const pool = getPgPool();
    const res = await pool.query<{ version: string }>(
      'SELECT PostGIS_Version() AS version',
    );
    return {
      connected: true,
      engine: 'postgresql-postgis',
      postgisVersion: res.rows[0]?.version,
    };
  } catch {
    return {
      connected: false,
      engine: 'postgresql-postgis',
    };
  }
}

/**
 * Pure parameterized PostGIS SQL builder for nearby relay points using ST_DWithin & ST_Distance.
 */
export function buildNearbyRelayPointsQuery(params: {
  lat: number;
  lng: number;
  radiusKm: number;
}): { text: string; values: unknown[] } {
  const radiusMeters = Math.max(500, Math.round(params.radiusKm * 1000));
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
    values: [params.lat, params.lng, radiusMeters],
  };
}

/**
 * Pure parameterized PostGIS SQL builder for filtered product search.
 */
export function buildProductsFilterQuery(filters: {
  condition?: 'neuf' | 'frip' | 'all';
  segment?: string;
  filter?: 'all' | 'nouveautes';
  q?: string;
  shopId?: string;
  color?: string;
  pmin?: number;
  pmax?: number;
  inStockOnly?: boolean;
  lat?: number;
  lng?: number;
  radiusKm?: number;
  sort?: string;
}): { text: string; values: unknown[] } {
  const values: unknown[] = [];
  const clauses: string[] = [`p.status = 'published'`];

  if (filters.condition && filters.condition !== 'all') {
    values.push(filters.condition);
    clauses.push(`p.condition = $${values.length}`);
  }
  if (filters.segment && filters.segment !== 'Tous') {
    values.push(filters.segment);
    clauses.push(`p.segment = $${values.length}`);
  }
  if (filters.filter === 'nouveautes') {
    clauses.push(`p.is_new_arrival = TRUE`);
  }
  if (filters.shopId) {
    values.push(filters.shopId);
    clauses.push(`p.shop_id = $${values.length}`);
  }
  if (filters.color && filters.color !== 'all') {
    values.push(filters.color);
    clauses.push(`p.color = $${values.length}`);
  }
  if (typeof filters.pmin === 'number') {
    values.push(filters.pmin);
    clauses.push(`p.price_fcfa >= $${values.length}`);
  }
  if (typeof filters.pmax === 'number') {
    values.push(filters.pmax);
    clauses.push(`p.price_fcfa <= $${values.length}`);
  }
  if (filters.inStockOnly) {
    clauses.push(`p.stock_count > 0`);
  }
  if (filters.q && filters.q.trim()) {
    values.push(`%${filters.q.trim()}%`);
    clauses.push(
      `(p.name ILIKE $${values.length} OR p.brand ILIKE $${values.length} OR p.material ILIKE $${values.length} OR p.shop_name ILIKE $${values.length})`,
    );
  }

  let distanceSelect = 'NULL::float8 AS "distanceKm"';
  if (
    typeof filters.lat === 'number' &&
    typeof filters.lng === 'number'
  ) {
    values.push(filters.lat, filters.lng);
    const latIdx = values.length - 1;
    const lngIdx = values.length;
    distanceSelect = `ROUND((ST_Distance(p.location, ST_SetSRID(ST_MakePoint($${lngIdx}, $${latIdx}), 4326)::geography) / 1000.0)::numeric, 2)::float8 AS "distanceKm"`;

    if (typeof filters.radiusKm === 'number') {
      values.push(Math.round(filters.radiusKm * 1000));
      clauses.push(
        `p.location IS NOT NULL AND ST_DWithin(p.location, ST_SetSRID(ST_MakePoint($${lngIdx}, $${latIdx}), 4326)::geography, $${values.length})`,
      );
    }
  }

  let orderBy = 'p.is_best_seller DESC, p.published_at DESC';
  if (filters.sort === 'price-asc') orderBy = 'p.price_fcfa ASC';
  else if (filters.sort === 'price-desc') orderBy = 'p.price_fcfa DESC';
  else if (filters.sort === 'recent') orderBy = 'p.published_at DESC';
  else if (
    filters.sort === 'distance' &&
    typeof filters.lat === 'number' &&
    typeof filters.lng === 'number'
  ) {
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
    WHERE ${clauses.join(' AND ')}
    ORDER BY ${orderBy}
    LIMIT 200
  `.trim();

  return { text, values };
}
