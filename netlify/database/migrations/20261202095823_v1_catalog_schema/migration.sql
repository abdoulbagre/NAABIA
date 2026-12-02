CREATE TYPE "category_status" AS ENUM('active', 'inactive');--> statement-breakpoint
CREATE TYPE "product_media_type" AS ENUM('image', 'video', 'document');--> statement-breakpoint
CREATE TYPE "product_source" AS ENUM('internal', 'chariow');--> statement-breakpoint
CREATE TYPE "product_status" AS ENUM('draft', 'active', 'archived');--> statement-breakpoint
CREATE TABLE "analytics_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"event_type" text NOT NULL,
	"product_id" uuid,
	"event_data" jsonb,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "analytics_events_event_type_nonempty_check" CHECK (length(trim("event_type")) > 0)
);
--> statement-breakpoint
CREATE TABLE "categories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"description" text,
	"status" "category_status" DEFAULT 'active'::"category_status" NOT NULL,
	"display_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "categories_name_nonempty_check" CHECK (length(trim("name")) > 0),
	CONSTRAINT "categories_slug_format_check" CHECK ("slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
	CONSTRAINT "categories_display_order_nonnegative_check" CHECK ("display_order" >= 0)
);
--> statement-breakpoint
CREATE TABLE "product_media" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"product_id" uuid NOT NULL,
	"media_url" text NOT NULL,
	"media_type" "product_media_type" NOT NULL,
	"alt_text" text,
	"display_order" integer DEFAULT 0 NOT NULL,
	"is_primary" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "product_media_url_nonempty_check" CHECK (length(trim("media_url")) > 0),
	CONSTRAINT "product_media_display_order_nonnegative_check" CHECK ("display_order" >= 0)
);
--> statement-breakpoint
CREATE TABLE "products" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"source" "product_source" NOT NULL,
	"source_id" text NOT NULL,
	"title" text NOT NULL,
	"slug" text NOT NULL,
	"description" text,
	"creator" text,
	"format" text,
	"status" "product_status" DEFAULT 'draft'::"product_status" NOT NULL,
	"category_id" uuid,
	"display_price" numeric(14,4),
	"currency" varchar(3),
	"display_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "products_source_id_nonempty_check" CHECK (length(trim("source_id")) > 0),
	CONSTRAINT "products_chariow_source_id_check" CHECK ("source" <> 'chariow' OR "source_id" ~ '^prd_.+'),
	CONSTRAINT "products_title_nonempty_check" CHECK (length(trim("title")) > 0),
	CONSTRAINT "products_slug_format_check" CHECK ("slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
	CONSTRAINT "products_display_order_nonnegative_check" CHECK ("display_order" >= 0),
	CONSTRAINT "products_price_currency_pair_check" CHECK (("display_price" IS NULL AND "currency" IS NULL) OR ("display_price" IS NOT NULL AND "currency" IS NOT NULL)),
	CONSTRAINT "products_display_price_nonnegative_check" CHECK ("display_price" IS NULL OR "display_price" >= 0),
	CONSTRAINT "products_currency_format_check" CHECK ("currency" IS NULL OR "currency" ~ '^[A-Z]{3}$')
);
--> statement-breakpoint
CREATE TABLE "site_settings" (
	"key" text PRIMARY KEY,
	"value" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "site_settings_key_nonempty_check" CHECK (length(trim("key")) > 0)
);
--> statement-breakpoint
CREATE INDEX "analytics_events_event_type_idx" ON "analytics_events" ("event_type");--> statement-breakpoint
CREATE INDEX "analytics_events_product_id_idx" ON "analytics_events" ("product_id");--> statement-breakpoint
CREATE INDEX "analytics_events_occurred_at_idx" ON "analytics_events" ("occurred_at");--> statement-breakpoint
CREATE UNIQUE INDEX "categories_slug_uidx" ON "categories" ("slug");--> statement-breakpoint
CREATE INDEX "categories_status_idx" ON "categories" ("status");--> statement-breakpoint
CREATE INDEX "categories_display_order_idx" ON "categories" ("display_order");--> statement-breakpoint
CREATE INDEX "product_media_product_id_idx" ON "product_media" ("product_id");--> statement-breakpoint
CREATE INDEX "product_media_display_order_idx" ON "product_media" ("display_order");--> statement-breakpoint
CREATE UNIQUE INDEX "product_media_one_primary_per_product_uidx" ON "product_media" ("product_id") WHERE "is_primary";--> statement-breakpoint
CREATE UNIQUE INDEX "products_source_source_id_uidx" ON "products" ("source","source_id");--> statement-breakpoint
CREATE UNIQUE INDEX "products_slug_uidx" ON "products" ("slug");--> statement-breakpoint
CREATE INDEX "products_source_id_idx" ON "products" ("source_id");--> statement-breakpoint
CREATE INDEX "products_category_id_idx" ON "products" ("category_id");--> statement-breakpoint
CREATE INDEX "products_status_idx" ON "products" ("status");--> statement-breakpoint
CREATE INDEX "products_display_order_idx" ON "products" ("display_order");--> statement-breakpoint
ALTER TABLE "analytics_events" ADD CONSTRAINT "analytics_events_product_id_products_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "product_media" ADD CONSTRAINT "product_media_product_id_products_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "products_category_id_categories_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE SET NULL;