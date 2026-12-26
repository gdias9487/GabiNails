CREATE TABLE "service_categories" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "services" ADD COLUMN "category_id" text;--> statement-breakpoint
ALTER TABLE "services" ADD CONSTRAINT "services_category_id_service_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."service_categories"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
INSERT INTO "service_categories" ("id", "name", "sort_order") VALUES
  ('cat_gel', 'Gel', 0),
  ('cat_manutencao', 'Manutenção', 1),
  ('cat_nail_art', 'Nail art', 2);--> statement-breakpoint
UPDATE "services" SET "category_id" = 'cat_manutencao' WHERE "name" ILIKE '%manuten%';--> statement-breakpoint
UPDATE "services" SET "category_id" = 'cat_nail_art' WHERE "category_id" IS NULL AND "name" ILIKE '%nail art%';--> statement-breakpoint
UPDATE "services" SET "category_id" = 'cat_gel' WHERE "category_id" IS NULL AND ("name" ILIKE '%banho%' OR "name" ILIKE '%aplica%' OR "name" ILIKE '%esmalta%');