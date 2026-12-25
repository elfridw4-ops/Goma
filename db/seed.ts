import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Pool } from 'pg';
import { INITIAL_PRODUCTS, INITIAL_SHOPS } from '../src/data/catalog';
import { BENIN_RELAY_POINTS, getShopCoordinates } from '../src/utils/geoDistance';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export async function runMigrationsAndSeed(pool: Pool, adminUid = 'usr-superadmin-goma'): Promise<{
  shopsSeeded: number;
  relaysSeeded: number;
  productsSeeded: number;
}> {
  const migrationsDir = path.resolve(__dirname, 'migrations');
  const migrationFiles = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort();
  for (const file of migrationFiles) {
    const migrationSql = fs.readFileSync(path.join(migrationsDir, file), 'utf-8');
    await pool.query(migrationSql);
  }

  await pool.query(
    `INSERT INTO users (id, email, full_name, city, provider, role, permission_level, status)
     VALUES ($1, $2, $3, 'Cotonou', 'google', 'super_admin', 0, 'active')
     ON CONFLICT (id) DO UPDATE SET permission_level = 0`,
    [adminUid, 'gil412615@gmail.com', 'Super Admin Goma'],
  );

  let shopsSeeded = 0;
  for (const shop of INITIAL_SHOPS) {
    const coords =
      typeof shop.lat === 'number' && typeof shop.lng === 'number'
        ? { lat: shop.lat, lng: shop.lng }
        : getShopCoordinates(shop.id, INITIAL_SHOPS, shop.city);

    const res = await pool.query(
      `INSERT INTO shops (
        id, owner_uid, name, city, rating, review_count, specialty, description,
        phone, verified, status, lat, lng, location, pickup_address, pickup_hours,
        delivery_fee_fcfa, free_shipping_threshold_fcfa
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8,
        $9, $10, 'active', $11, $12,
        ST_SetSRID(ST_MakePoint($12, $11), 4326)::geography,
        $13, $14, $15, $16
      )
      ON CONFLICT (id) DO NOTHING`,
      [
        shop.id,
        adminUid,
        shop.name,
        shop.city,
        shop.rating,
        shop.reviewCount,
        shop.specialty,
        shop.description,
        shop.phone || '',
        shop.verified,
        coords.lat,
        coords.lng,
        shop.pickupAddress || '',
        shop.pickupHours || '',
        shop.deliveryFeeFcfa ?? 1000,
        shop.freeShippingThresholdFcfa === undefined
          ? 25000
          : shop.freeShippingThresholdFcfa,
      ],
    );
    shopsSeeded += res.rowCount ?? 0;
  }

  let relaysSeeded = 0;
  for (const relay of BENIN_RELAY_POINTS) {
    const res = await pool.query(
      `INSERT INTO relay_points (
        id, shop_id, name, city, neighborhood, address, hours, phone, lat, lng
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      ON CONFLICT (id) DO NOTHING`,
      [
        relay.id,
        relay.shopId,
        relay.name,
        relay.city,
        relay.neighborhood,
        relay.address,
        relay.hours,
        relay.phone,
        relay.lat,
        relay.lng,
      ],
    );
    relaysSeeded += res.rowCount ?? 0;
  }

  const recentPublished = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString();
  const olderPublished = new Date(Date.now() - 25 * 24 * 60 * 60 * 1000).toISOString();

  let productsSeeded = 0;
  for (const prod of INITIAL_PRODUCTS) {
    const coords =
      typeof prod.lat === 'number' && typeof prod.lng === 'number'
        ? { lat: prod.lat, lng: prod.lng }
        : getShopCoordinates(prod.shopId, INITIAL_SHOPS, prod.geoCity);
    const pubAt = prod.isNewArrival ? recentPublished : olderPublished;

    const res = await pool.query(
      `INSERT INTO products (
        id, reference, name, brand, shop_id, shop_name, owner_uid, condition,
        segment, color, price_fcfa, material, origin, sizes, stock_count,
        is_unique_piece, is_new_arrival, is_best_seller, status, images,
        image_blur_map, description, geo_city, pickup_point_id, lat, lng,
        location, payment_methods, featured_note, published_at, created_at, updated_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8,
        $9, $10, $11, $12, $13, $14::jsonb, $15,
        $16, $17, $18, 'published', $19::jsonb,
        $20::jsonb, $21, $22, $23, $24, $25,
        ST_SetSRID(ST_MakePoint($25, $24), 4326)::geography,
        $26::jsonb, $27, $28::timestamptz, $28::timestamptz, $28::timestamptz
      )
      ON CONFLICT (id) DO NOTHING`,
      [
        prod.id,
        prod.reference,
        prod.name,
        prod.brand,
        prod.shopId,
        prod.shopName,
        adminUid,
        prod.condition,
        prod.segment,
        prod.color ?? null,
        prod.priceFcfa,
        prod.material,
        prod.origin,
        JSON.stringify(prod.sizes),
        prod.stockCount,
        prod.isUniquePiece,
        prod.isNewArrival,
        prod.isBestSeller,
        JSON.stringify(prod.images),
        JSON.stringify(prod.imageBlurMap ?? {}),
        prod.description,
        prod.geoCity,
        prod.pickupPointId ?? null,
        coords.lat,
        coords.lng,
        JSON.stringify(prod.paymentMethods),
        prod.featuredNote ?? null,
        pubAt,
      ],
    );
    productsSeeded += res.rowCount ?? 0;
  }

  return { shopsSeeded, relaysSeeded, productsSeeded };
}

const isCli =
  typeof process !== 'undefined' &&
  process.argv[1] &&
  path.resolve(process.argv[1]) === __filename;

if (isCli) {
  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!databaseUrl) {
    console.error('Erreur : DATABASE_URL doit être définie pour exécuter db/seed.ts.');
    process.exit(1);
  }
  const useSsl = process.env.DATABASE_SSL !== 'false';
  const pool = new Pool({
    connectionString: databaseUrl,
    ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
  });

  runMigrationsAndSeed(pool)
    .then((summary) => {
      console.log('Seed PostgreSQL + PostGIS terminé :', summary);
      return pool.end();
    })
    .catch((err) => {
      console.error('Échec seed PostgreSQL :', err);
      void pool.end();
      process.exit(1);
    });
}
