import { z } from 'zod';
import {
  categoryStatuses,
  productMediaTypes,
  productSources,
  productStatuses,
} from '@naabia/shared';

const nameSchema = z.string().trim().min(1);
const slugSchema = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const identityEmailSchema = z
  .string()
  .trim()
  .email({ error: 'Saisissez une adresse courriel valide.' })
  .max(254, { error: 'Cette adresse courriel est trop longue.' });
const identityPasswordSchema = z
  .string()
  .min(8, { error: 'Le mot de passe doit contenir au moins 8 caractères.' })
  .max(256, { error: 'Le mot de passe est trop long.' });

export const identityLoginSchema = z
  .object({
    email: identityEmailSchema,
    password: z
      .string()
      .min(1, { error: 'Saisissez votre mot de passe.' })
      .max(256, { error: 'Le mot de passe est trop long.' }),
  })
  .strict();

export const identityRecoverySchema = z
  .object({
    email: identityEmailSchema,
  })
  .strict();

export const identityNewPasswordSchema = z
  .object({
    password: identityPasswordSchema,
    confirmation: identityPasswordSchema,
  })
  .strict()
  .refine(({ password, confirmation }) => password === confirmation, {
    path: ['confirmation'],
    message: 'Les mots de passe ne correspondent pas.',
  });

export const categoryInsertSchema = z.object({
  name: nameSchema,
  slug: slugSchema,
  description: z.string().nullable().optional(),
  status: z.enum(categoryStatuses).optional(),
  displayOrder: z.number().int().min(0).optional(),
});

const displayPriceSchema = z.string().regex(/^(?:0|[1-9]\d{0,9})(?:\.\d{1,4})?$/);
const currencySchema = z.string().regex(/^[A-Z]{3}$/);

export const productInsertSchema = z
  .object({
    source: z.enum(productSources),
    sourceId: nameSchema,
    title: nameSchema,
    slug: slugSchema,
    description: z.string().nullable().optional(),
    creator: z.string().nullable().optional(),
    format: z.string().nullable().optional(),
    status: z.enum(productStatuses).optional(),
    categoryId: z.string().uuid().nullable().optional(),
    displayPrice: displayPriceSchema.nullable().optional(),
    currency: currencySchema.nullable().optional(),
    displayOrder: z.number().int().min(0).optional(),
  })
  .refine(({ source, sourceId }) => source !== 'chariow' || /^prd_.+/.test(sourceId), {
    path: ['sourceId'],
    message: 'Chariow source IDs must start with "prd_".',
  })
  .refine(({ displayPrice, currency }) => (displayPrice == null) === (currency == null), {
    path: ['currency'],
    message: 'Currency and display price must be provided together.',
  });

export const productMediaInsertSchema = z.object({
  productId: z.string().uuid(),
  mediaUrl: nameSchema,
  mediaType: z.enum(productMediaTypes),
  altText: z.string().nullable().optional(),
  displayOrder: z.number().int().min(0).optional(),
  isPrimary: z.boolean().optional(),
});

export const analyticsEventInsertSchema = z.object({
  eventType: nameSchema,
  productId: z.string().uuid().nullable().optional(),
  eventData: z.record(z.string(), z.json()).nullable().optional(),
});

export const siteSettingInsertSchema = z.object({
  key: nameSchema,
  value: z.json(),
});

export const publicCatalogQuerySchema = z.object({}).strict();

const chariowPriceSchema = z.object({
  value: z.number().finite().nonnegative(),
  formatted: z.string().min(1),
  currency: currencySchema,
});

const httpsUrlSchema = z
  .string()
  .url()
  .refine((value) => new URL(value).protocol === 'https:');

export const chariowApiProductSchema = z.object({
  id: z.string().regex(/^prd_.+/),
  name: z.string().min(1),
  slug: z.string().min(1),
  description: z.string().nullable().optional(),
  type: z.string().min(1).nullable().optional(),
  status: z.enum(['draft', 'published', 'suspended']),
  category: z
    .object({
      value: z.string().min(1),
      label: z.string().min(1),
    })
    .nullable()
    .optional(),
  pictures: z
    .object({
      thumbnail: httpsUrlSchema.nullable().optional(),
      cover: httpsUrlSchema.nullable().optional(),
    })
    .nullable()
    .optional(),
  pricing: z
    .object({
      price: chariowPriceSchema.nullable().optional(),
      current_price: chariowPriceSchema.nullable().optional(),
      price_off: z.string().nullable().optional(),
    })
    .nullable()
    .optional(),
});

export const chariowProductsPageSchema = z.object({
  data: z.array(chariowApiProductSchema),
  pagination: z.object({
    next_cursor: z.string().max(2048).nullable(),
    has_more_pages: z.boolean(),
  }),
});

const chariowPublicProductSchema = z
  .object({
    source: z.literal('chariow'),
    productId: z.string().regex(/^prd_.+/),
    slug: z.string().min(1),
    title: z.string().min(1),
    description: z.string().optional(),
    productType: z.string().optional(),
    category: z
      .object({
        slug: z.string().min(1),
        name: z.string().min(1),
      })
      .optional(),
    cover: z
      .object({
        src: httpsUrlSchema,
        alt: z.string(),
      })
      .optional(),
    price: chariowPriceSchema.optional(),
    previousPrice: chariowPriceSchema.optional(),
    discountPercent: z.number().int().min(1).max(99).optional(),
  })
  .strict();

export const chariowPublicCatalogResponseSchema = z.object({
  data: z.object({
    categories: z.array(
      z.object({
        slug: z.string().min(1),
        name: z.string().min(1),
      }),
    ),
    products: z.array(chariowPublicProductSchema),
  }),
});

export type ChariowApiProduct = z.infer<typeof chariowApiProductSchema>;
export type ChariowProductsPage = z.infer<typeof chariowProductsPageSchema>;

export const adminCatalogQuerySchema = z
  .object({
    source: z.enum(productSources).optional(),
    status: z.enum(productStatuses).optional(),
  })
  .strict();

export type AdminCatalogQuery = z.infer<typeof adminCatalogQuerySchema>;

export { z };
