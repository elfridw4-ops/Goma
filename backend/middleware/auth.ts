import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { SignJWT, jwtVerify } from 'jose';
import type {
  AccountStatus,
  AdminPermissionLevel,
  AdminPermissionRule,
  UserRole,
} from '../../src/types/marketplace';
import { BOOTSTRAP_SUPER_ADMIN_EMAIL, serverEnv } from '../config/env';
import { getPgPool, hasPostgresConfigured } from '../services/db';
import { previewStore, type StoredUserRecord } from '../services/previewStore';
import {
  DEFAULT_ADMIN_PERMISSIONS,
  PERMISSION_MATRIX_CACHE_KEY,
  canExecuteAdminAction,
  resolvePermissionLevel,
  type AdminActionKey,
} from '../services/rbac';
import { redisService } from '../services/redis';

export interface AuthenticatedActor {
  uid: string;
  jti?: string;
  email?: string;
  fullName: string;
  role: Exclude<UserRole, 'visitor'>;
  permissionLevel: AdminPermissionLevel;
  status: AccountStatus;
  shopId?: string;
  isPremium: boolean;
  loyaltyPoints: number;
  relayPointId?: string;
  provider: 'google' | 'email' | 'phone';
  tokenSource: 'autonomous_jwt' | 'supabase_jwt' | 'firebase_legacy';
}

export interface AuthenticatedRequest extends Request {
  actor?: AuthenticatedActor;
}

const textEncoder = new TextEncoder();

let supabaseAdminClient: SupabaseClient | null = null;
function getSupabaseAdmin(): SupabaseClient | null {
  if (!serverEnv.SUPABASE_URL) return null;
  const key =
    serverEnv.SUPABASE_SERVICE_ROLE_KEY || serverEnv.SUPABASE_ANON_KEY;
  if (!key) return null;
  if (!supabaseAdminClient) {
    supabaseAdminClient = createClient(serverEnv.SUPABASE_URL, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }
  return supabaseAdminClient;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  const actualBuf = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

export async function signAutonomousJwt(payload: {
  sub: string;
  email?: string;
  role: Exclude<UserRole, 'visitor'>;
  permissionLevel?: AdminPermissionLevel;
  fullName: string;
  isPremium?: boolean;
  relayPointId?: string;
  rememberMe?: boolean;
}): Promise<{ token: string; jti: string }> {
  const key = textEncoder.encode(serverEnv.effectiveJwtSecret);
  const expiresIn = payload.rememberMe === false ? '12h' : '14d';
  const jti = crypto.randomUUID();
  const level = resolvePermissionLevel(
    payload.role,
    payload.permissionLevel,
    payload.email,
  );
  const token = await new SignJWT({
    email: payload.email,
    role: payload.role,
    permissionLevel: level,
    fullName: payload.fullName,
    isPremium: Boolean(payload.isPremium),
    ...(payload.relayPointId ? { relayPointId: payload.relayPointId } : {}),
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setJti(jti)
    .setSubject(payload.sub)
    .setIssuer(serverEnv.JWT_ISSUER)
    .setIssuedAt()
    .setExpirationTime(expiresIn)
    .sign(key);

  return { token, jti };
}

export async function getAdminPermissionsMatrix(): Promise<AdminPermissionRule[]> {
  const cached = await redisService.getJson<AdminPermissionRule[]>(
    PERMISSION_MATRIX_CACHE_KEY,
  );
  if (cached && cached.length > 0) {
    return cached;
  }

  if (hasPostgresConfigured()) {
    try {
      const res = await getPgPool().query<AdminPermissionRule>(
        `SELECT action_key AS "actionKey", label, description,
                required_level AS "requiredLevel",
                updated_by AS "updatedBy", updated_at AS "updatedAt"
         FROM admin_action_permissions
         ORDER BY required_level ASC, action_key ASC`,
      );
      if (res.rows.length > 0) {
        await redisService.setJson(PERMISSION_MATRIX_CACHE_KEY, res.rows, 120);
        return res.rows;
      }
    } catch {
      // Fallback safely to defaults if migration not yet applied
    }
    return DEFAULT_ADMIN_PERMISSIONS;
  }

  await redisService.setJson(
    PERMISSION_MATRIX_CACHE_KEY,
    previewStore.adminPermissions,
    120,
  );
  return previewStore.adminPermissions;
}

export async function invalidatePermissionMatrixCache(): Promise<void> {
  await redisService.del(PERMISSION_MATRIX_CACHE_KEY);
}

async function resolveActorFromStore(params: {
  uid: string;
  jti?: string;
  email?: string;
  fullName?: string;
  provider?: 'google' | 'email' | 'phone';
  emailVerified?: boolean;
  tokenSource: AuthenticatedActor['tokenSource'];
}): Promise<AuthenticatedActor> {
  const normalizedEmail = params.email?.trim().toLowerCase();
  const isBootstrapSuper =
    Boolean(normalizedEmail) &&
    normalizedEmail === BOOTSTRAP_SUPER_ADMIN_EMAIL &&
    params.emailVerified !== false;

  if (hasPostgresConfigured()) {
    const pool = getPgPool();
    const existing = await pool.query<{
      id: string;
      email: string | null;
      full_name: string;
      role: Exclude<UserRole, 'visitor'>;
      permission_level: number | null;
      status: AccountStatus;
      shop_id: string | null;
      is_premium: boolean | null;
      loyalty_points: number | null;
      relay_point_id: string | null;
      provider: 'google' | 'email' | 'phone';
    }>(
      `SELECT id, email, full_name, role, permission_level, status, shop_id,
              is_premium, loyalty_points, relay_point_id, provider
       FROM users WHERE id = $1 LIMIT 1`,
      [params.uid],
    );

    if (existing.rows[0]) {
      const row = existing.rows[0];
      const finalRole = isBootstrapSuper ? 'super_admin' : row.role;
      return {
        uid: row.id,
        jti: params.jti,
        email: row.email ?? params.email,
        fullName: row.full_name || params.fullName || 'Membre Goma',
        role: finalRole,
        permissionLevel: resolvePermissionLevel(
          finalRole,
          row.permission_level,
          row.email ?? params.email,
        ),
        status: row.status,
        shopId: row.shop_id ?? undefined,
        isPremium: Boolean(row.is_premium),
        loyaltyPoints: row.loyalty_points ?? 0,
        relayPointId: row.relay_point_id ?? undefined,
        provider: row.provider,
        tokenSource: params.tokenSource,
      };
    }

    const assignedRole: Exclude<UserRole, 'visitor'> = isBootstrapSuper
      ? 'super_admin'
      : 'buyer';
    const assignedLevel = resolvePermissionLevel(
      assignedRole,
      isBootstrapSuper ? 0 : 5,
      normalizedEmail,
    );
    const assignedName = params.fullName?.trim() || 'Membre Goma';
    const provider = params.provider ?? 'email';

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
        assignedLevel,
      ],
    );

    return {
      uid: params.uid,
      jti: params.jti,
      email: normalizedEmail,
      fullName: assignedName,
      role: assignedRole,
      permissionLevel: assignedLevel,
      status: 'active',
      isPremium: false,
      loyaltyPoints: 0,
      provider,
      tokenSource: params.tokenSource,
    };
  }

  let stored = previewStore.users.get(params.uid);
  if (!stored && normalizedEmail) {
    stored = previewStore.findUserByEmail(normalizedEmail);
  }
  if (!stored) {
    const nowIso = new Date().toISOString();
    const role: Exclude<UserRole, 'visitor'> = isBootstrapSuper
      ? 'super_admin'
      : 'buyer';
    const record: StoredUserRecord = {
      id: params.uid,
      email: normalizedEmail || '',
      fullName: params.fullName?.trim() || 'Membre Goma',
      phone: '',
      city: 'Cotonou',
      address: '',
      provider: params.provider ?? 'email',
      role,
      permissionLevel: resolvePermissionLevel(
        role,
        isBootstrapSuper ? 0 : 5,
        normalizedEmail,
      ),
      status: 'active',
      isPremium: false,
      loyaltyPoints: 0,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    previewStore.users.set(record.id, record);
    stored = record;
  }

  const finalRole = isBootstrapSuper ? 'super_admin' : stored.role;
  return {
    uid: stored.id,
    jti: params.jti,
    email: stored.email || params.email,
    fullName: stored.fullName,
    role: finalRole,
    permissionLevel: resolvePermissionLevel(
      finalRole,
      stored.permissionLevel,
      stored.email || params.email,
    ),
    status: stored.status,
    shopId: stored.shopId,
    isPremium: Boolean(stored.isPremium),
    loyaltyPoints: stored.loyaltyPoints ?? 0,
    relayPointId: stored.relayPointId,
    provider: stored.provider,
    tokenSource: params.tokenSource,
  };
}

export async function verifyBearerToken(
  authHeader: string | string[] | undefined,
): Promise<AuthenticatedActor | null> {
  const raw = Array.isArray(authHeader) ? authHeader[0] : authHeader;
  if (!raw || !raw.startsWith('Bearer ')) return null;
  const token = raw.slice('Bearer '.length).trim();
  if (!token) return null;

  // 1. Try Autonomous Express JWT (HS256)
  try {
    const key = textEncoder.encode(serverEnv.effectiveJwtSecret);
    const { payload } = await jwtVerify(token, key, {
      issuer: serverEnv.JWT_ISSUER,
    });
    if (payload.sub) {
      const jti = typeof payload.jti === 'string' ? payload.jti : undefined;
      if (jti && (await redisService.isTokenRevoked(jti))) {
        return null;
      }
      return await resolveActorFromStore({
        uid: payload.sub,
        jti,
        email: typeof payload.email === 'string' ? payload.email : undefined,
        fullName:
          typeof payload.fullName === 'string' ? payload.fullName : undefined,
        emailVerified: true,
        tokenSource: 'autonomous_jwt',
      });
    }
  } catch {
    // Not an autonomous Express JWT, try Supabase Auth next
  }

  // 2. Try Supabase Auth JWT via SUPABASE_JWT_SECRET
  if (serverEnv.SUPABASE_JWT_SECRET.trim()) {
    try {
      const sbKey = textEncoder.encode(serverEnv.SUPABASE_JWT_SECRET.trim());
      const { payload } = await jwtVerify(token, sbKey);
      if (payload.sub) {
        const meta = (payload.user_metadata ?? {}) as Record<string, unknown>;
        const appMeta = (payload.app_metadata ?? {}) as Record<string, unknown>;
        const providerRaw = String(appMeta.provider ?? 'email');
        return await resolveActorFromStore({
          uid: payload.sub,
          email: typeof payload.email === 'string' ? payload.email : undefined,
          fullName:
            typeof meta.full_name === 'string'
              ? meta.full_name
              : typeof meta.name === 'string'
                ? meta.name
                : undefined,
          provider: providerRaw === 'google' ? 'google' : 'email',
          emailVerified: Boolean(
            (payload as Record<string, unknown>).email_confirmed_at ?? true,
          ),
          tokenSource: 'supabase_jwt',
        });
      }
    } catch {
      // Try Supabase REST auth.getUser fallback below
    }
  }

  // 3. Try Supabase Auth API verification
  const sbAdmin = getSupabaseAdmin();
  if (sbAdmin) {
    try {
      const { data, error } = await sbAdmin.auth.getUser(token);
      if (!error && data.user) {
        const u = data.user;
        const meta = (u.user_metadata ?? {}) as Record<string, unknown>;
        const providerRaw = String(u.app_metadata?.provider ?? 'email');
        return await resolveActorFromStore({
          uid: u.id,
          email: u.email,
          fullName:
            typeof meta.full_name === 'string'
              ? meta.full_name
              : typeof meta.name === 'string'
                ? meta.name
                : undefined,
          provider: providerRaw === 'google' ? 'google' : 'email',
          emailVerified: Boolean(u.email_confirmed_at),
          tokenSource: 'supabase_jwt',
        });
      }
    } catch {
      // Ignore error
    }
  }

  return null;
}

export async function optionalAuthMiddleware(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  req.actor = (await verifyBearerToken(req.headers.authorization)) ?? undefined;
  next();
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const actor = await verifyBearerToken(req.headers.authorization);
  if (!actor) {
    res.status(401).json({
      error: 'Authentification requise ou session expirée. Connectez-vous pour poursuivre.',
    });
    return;
  }
  if (actor.status === 'suspended') {
    res.status(403).json({
      error: 'Votre compte est actuellement suspendu par la modération.',
    });
    return;
  }
  if (actor.status === 'anonymized') {
    res.status(403).json({
      error: 'Ce compte a été anonymisé et n’est plus accessible.',
    });
    return;
  }
  req.actor = actor;
  next();
}

export function requireRole(allowedRoles: Exclude<UserRole, 'visitor'>[]) {
  return (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): void => {
    if (!req.actor) {
      res.status(401).json({ error: 'Authentification requise.' });
      return;
    }
    if (!allowedRoles.includes(req.actor.role)) {
      res.status(403).json({
        error: 'Permissions insuffisantes pour effectuer cette action.',
      });
      return;
    }
    next();
  };
}

export function requireAdminAction(actionKey: AdminActionKey) {
  return async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    if (!req.actor) {
      res.status(401).json({ error: 'Authentification requise.' });
      return;
    }
    const permissions = await getAdminPermissionsMatrix();
    const allowed = canExecuteAdminAction({
      role: req.actor.role,
      permissionLevel: req.actor.permissionLevel,
      actionKey,
      permissions,
    });
    if (!allowed) {
      const rule = permissions.find((p) => p.actionKey === actionKey);
      res.status(403).json({
        error: `Accès refusé : niveau d’habilitation ${rule?.requiredLevel ?? 0} ou supérieur requis (${actionKey}).`,
      });
      return;
    }
    next();
  };
}
