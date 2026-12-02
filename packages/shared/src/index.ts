export const productSources = ['internal', 'chariow'] as const;
export type ProductSource = (typeof productSources)[number];

export const categoryStatuses = ['active', 'inactive'] as const;
export type CategoryStatus = (typeof categoryStatuses)[number];

export const productStatuses = ['draft', 'active', 'archived'] as const;
export type ProductStatus = (typeof productStatuses)[number];

export const productMediaTypes = ['image', 'video', 'document'] as const;
export type ProductMediaType = (typeof productMediaTypes)[number];

export const adminRoles = ['super_admin', 'admin', 'editor'] as const;
export type AdminRole = (typeof adminRoles)[number];

export const adminPermissions = [
  'admin:access',
  'catalog:read',
  'catalog:write',
  'analytics:read',
  'settings:read',
  'settings:write',
  'users:manage',
] as const;
export type AdminPermission = (typeof adminPermissions)[number];

export const adminRolePermissions: Readonly<Record<AdminRole, readonly AdminPermission[]>> = {
  super_admin: adminPermissions,
  admin: [
    'admin:access',
    'catalog:read',
    'catalog:write',
    'analytics:read',
    'settings:read',
    'settings:write',
  ],
  editor: ['admin:access', 'catalog:read', 'catalog:write'],
};

export type JsonPrimitive = string | number | boolean | null;
export type JsonValue = JsonPrimitive | JsonObject | JsonValue[];
export type JsonObject = { [key: string]: JsonValue };

export interface PublicCatalogCategory {
  slug: string;
  name: string;
}

export interface PublicCatalogProduct {
  slug: string;
  title: string;
  createdAt: string;
  description?: string;
  creator?: string;
  format?: string;
  category?: PublicCatalogCategory;
  cover?: {
    src: string;
    alt: string;
  };
  price?: {
    amount: string;
    currency: string;
  };
}

export interface ChariowPrice {
  value: number;
  formatted: string;
  currency: string;
}

export interface ChariowCatalogProduct {
  source: 'chariow';
  productId: string;
  slug: string;
  title: string;
  description?: string;
  productType?: string;
  category?: PublicCatalogCategory;
  cover?: {
    src: string;
    alt: string;
  };
  price?: ChariowPrice;
  previousPrice?: ChariowPrice;
  discountPercent?: number;
}

export type CatalogProduct = PublicCatalogProduct | ChariowCatalogProduct;

export interface PublicCatalogData {
  categories: PublicCatalogCategory[];
  products: CatalogProduct[];
}

export type ApiErrorCode =
  | 'bad_request'
  | 'payload_too_large'
  | 'unsupported_media_type'
  | 'unauthenticated'
  | 'forbidden'
  | 'rate_limited'
  | 'not_found'
  | 'method_not_allowed'
  | 'service_unavailable'
  | 'internal_error';

export interface ApiErrorResponse {
  error: {
    code: ApiErrorCode;
    message: string;
  };
}
