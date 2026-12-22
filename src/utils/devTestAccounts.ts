import type { AdminPermissionLevel, UserRole } from '../types/marketplace';

export interface DevTestAccountDescriptor {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  city: string;
  address: string;
  role: Exclude<UserRole, 'visitor'>;
  roleLabel: string;
  permissionLevel: AdminPermissionLevel;
  shopId?: string;
  relayPointId?: string;
  isPremium: boolean;
  description: string;
}

export const DEV_TEST_ACCOUNT_SEEDS: readonly DevTestAccountDescriptor[] = [
  {
    id: 'dev-buyer',
    email: 'client.test@goma.bj',
    fullName: 'Adjoua Kouassi',
    phone: '+229 01 97 10 20 30',
    city: 'Cotonou',
    address: 'Haie Vive, Rue 308, Cotonou',
    role: 'buyer',
    roleLabel: 'Client',
    permissionLevel: 5,
    isPremium: false,
    description: 'Compte acheteur standard : favoris, panier 3 taps et suivi commandes.',
  },
  {
    id: 'dev-vendor',
    email: 'vendeur.test@goma.bj',
    fullName: 'Koffi Zongo',
    phone: '+229 01 97 00 11 22',
    city: 'Cotonou',
    address: 'Haie Vive, Résidence Les Cocotiers, Cotonou',
    role: 'vendor',
    roleLabel: 'Revendeur',
    permissionLevel: 5,
    shopId: 'shop-atelier-haie-vive',
    isPremium: false,
    description: 'Boutique vérifiée active : catalogue boutique, stock et retraits Mobile Money.',
  },
  {
    id: 'dev-relay',
    email: 'relais.test@goma.bj',
    fullName: 'Point Relais Haie Vive',
    phone: '+229 01 96 44 20 10',
    city: 'Cotonou',
    address: 'Point Relais Haie Vive, Cotonou',
    role: 'relay_operator',
    roleLabel: 'Opérateur Relais',
    permissionLevel: 5,
    relayPointId: 'relay-goma-haie-vive',
    isPremium: false,
    description: 'Validation des retraits en point relais et contrôle des QR codes.',
  },
  {
    id: 'dev-admin',
    email: 'admin.test@goma.bj',
    fullName: 'Sèna Mensah',
    phone: '+229 01 95 22 40 15',
    city: 'Cotonou',
    address: 'Cadjèhoun, Cotonou',
    role: 'admin',
    roleLabel: 'Admin',
    permissionLevel: 2,
    isPremium: true,
    description: 'Modération boutiques, annonces, commandes et demandes de retrait.',
  },
  {
    id: 'dev-superadmin',
    email: 'superadmin.test@goma.bj',
    fullName: 'Direction Goma',
    phone: '+229 01 97 88 77 66',
    city: 'Cotonou',
    address: 'Siège Delano Collection, Cotonou',
    role: 'super_admin',
    roleLabel: 'Super Admin',
    permissionLevel: 0,
    isPremium: true,
    description: 'Accès complet niveau 0 : gouvernance, rôles et matrice RBAC.',
  },
] as const;

export function isDevTestAccessAllowed(params: {
  nodeEnv: string | undefined;
  hasDatabase: boolean;
}): boolean {
  return params.nodeEnv !== 'production' && !params.hasDatabase;
}

export function findDevTestAccountById(
  id: string,
): DevTestAccountDescriptor | undefined {
  const normalized = id.trim();
  return DEV_TEST_ACCOUNT_SEEDS.find((acc) => acc.id === normalized);
}
