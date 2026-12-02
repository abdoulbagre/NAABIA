import { defineRelations, sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import {
  categoryStatuses,
  productMediaTypes,
  productSources,
  productStatuses,
  type JsonObject,
} from '@naabia/shared';

const timestamps = () => ({
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const categoryStatusEnum = pgEnum('category_status', categoryStatuses);
export const productSourceEnum = pgEnum('product_source', productSources);
export const productStatusEnum = pgEnum('product_status', productStatuses);
export const productMediaTypeEnum = pgEnum('product_media_type', productMediaTypes);

export const categories = pgTable(
  'categories',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: text('name').notNull(),
    slug: text('slug').notNull(),
    description: text('description'),
    status: categoryStatusEnum('status').notNull().default('active'),
    displayOrder: integer('display_order').notNull().default(0),
    ...timestamps(),
  },
  (table) => [
    uniqueIndex('categories_slug_uidx').on(table.slug),
    index('categories_status_idx').on(table.status),
    index('categories_display_order_idx').on(table.displayOrder),
    check('categories_name_nonempty_check', sql`length(trim(${table.name})) > 0`),
    check('categories_slug_format_check', sql`${table.slug} ~ '^[a-z0-9]+(-[a-z0-9]+)*$'`),
    check('categories_display_order_nonnegative_check', sql`${table.displayOrder} >= 0`),
  ],
);

export const products = pgTable(
  'products',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    source: productSourceEnum('source').notNull(),
    sourceId: text('source_id').notNull(),
    title: text('title').notNull(),
    slug: text('slug').notNull(),
    description: text('description'),
    creator: text('creator'),
    format: text('format'),
    status: productStatusEnum('status').notNull().default('draft'),
    categoryId: uuid('category_id').references(() => categories.id, { onDelete: 'set null' }),
    displayPrice: numeric('display_price', { precision: 14, scale: 4 }),
    currency: varchar('currency', { length: 3 }),
    displayOrder: integer('display_order').notNull().default(0),
    ...timestamps(),
  },
  (table) => [
    uniqueIndex('products_source_source_id_uidx').on(table.source, table.sourceId),
    uniqueIndex('products_slug_uidx').on(table.slug),
    index('products_source_id_idx').on(table.sourceId),
    index('products_category_id_idx').on(table.categoryId),
    index('products_status_idx').on(table.status),
    index('products_display_order_idx').on(table.displayOrder),
    check('products_source_id_nonempty_check', sql`length(trim(${table.sourceId})) > 0`),
    check(
      'products_chariow_source_id_check',
      sql`${table.source} <> 'chariow' OR ${table.sourceId} ~ '^prd_.+'`,
    ),
    check('products_title_nonempty_check', sql`length(trim(${table.title})) > 0`),
    check('products_slug_format_check', sql`${table.slug} ~ '^[a-z0-9]+(-[a-z0-9]+)*$'`),
    check('products_display_order_nonnegative_check', sql`${table.displayOrder} >= 0`),
    check(
      'products_price_currency_pair_check',
      sql`(${table.displayPrice} IS NULL AND ${table.currency} IS NULL) OR (${table.displayPrice} IS NOT NULL AND ${table.currency} IS NOT NULL)`,
    ),
    check(
      'products_display_price_nonnegative_check',
      sql`${table.displayPrice} IS NULL OR ${table.displayPrice} >= 0`,
    ),
    check(
      'products_currency_format_check',
      sql`${table.currency} IS NULL OR ${table.currency} ~ '^[A-Z]{3}$'`,
    ),
  ],
);

export const productMedia = pgTable(
  'product_media',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    mediaUrl: text('media_url').notNull(),
    mediaType: productMediaTypeEnum('media_type').notNull(),
    altText: text('alt_text'),
    displayOrder: integer('display_order').notNull().default(0),
    isPrimary: boolean('is_primary').notNull().default(false),
    ...timestamps(),
  },
  (table) => [
    index('product_media_product_id_idx').on(table.productId),
    index('product_media_display_order_idx').on(table.displayOrder),
    uniqueIndex('product_media_one_primary_per_product_uidx')
      .on(table.productId)
      .where(sql`${table.isPrimary}`),
    check('product_media_url_nonempty_check', sql`length(trim(${table.mediaUrl})) > 0`),
    check('product_media_display_order_nonnegative_check', sql`${table.displayOrder} >= 0`),
  ],
);

export const analyticsEvents = pgTable(
  'analytics_events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    eventType: text('event_type').notNull(),
    productId: uuid('product_id').references(() => products.id, { onDelete: 'set null' }),
    eventData: jsonb('event_data').$type<JsonObject>(),
    occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('analytics_events_event_type_idx').on(table.eventType),
    index('analytics_events_product_id_idx').on(table.productId),
    index('analytics_events_occurred_at_idx').on(table.occurredAt),
    check('analytics_events_event_type_nonempty_check', sql`length(trim(${table.eventType})) > 0`),
  ],
);

export const siteSettings = pgTable(
  'site_settings',
  {
    key: text('key').primaryKey(),
    value: jsonb('value').notNull(),
    ...timestamps(),
  },
  (table) => [check('site_settings_key_nonempty_check', sql`length(trim(${table.key})) > 0`)],
);

export const databaseSchema = {
  categories,
  products,
  productMedia,
  analyticsEvents,
  siteSettings,
};

export const databaseRelations = defineRelations(
  databaseSchema,
  ({
    one,
    many,
    categories: categoryTable,
    products: productTable,
    productMedia: mediaTable,
    analyticsEvents: eventTable,
  }) => ({
    categories: {
      products: many.products({
        from: categoryTable.id,
        to: productTable.categoryId,
      }),
    },
    products: {
      category: one.categories({
        from: productTable.categoryId,
        to: categoryTable.id,
      }),
      media: many.productMedia({
        from: productTable.id,
        to: mediaTable.productId,
      }),
      analyticsEvents: many.analyticsEvents({
        from: productTable.id,
        to: eventTable.productId,
      }),
    },
    productMedia: {
      product: one.products({
        from: mediaTable.productId,
        to: productTable.id,
        optional: false,
      }),
    },
    analyticsEvents: {
      product: one.products({
        from: eventTable.productId,
        to: productTable.id,
      }),
    },
  }),
);
