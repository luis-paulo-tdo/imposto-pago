DROP INDEX "categories_household_name_unique";--> statement-breakpoint
ALTER TABLE "categories" ADD COLUMN "deleted_at" timestamp with time zone;--> statement-breakpoint
CREATE UNIQUE INDEX "categories_household_name_unique" ON "categories" USING btree ("household_id",lower("name")) WHERE "categories"."deleted_at" is null;