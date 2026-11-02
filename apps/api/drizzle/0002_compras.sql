CREATE TYPE "public"."document_type" AS ENUM('nfce', 'nfe', 'nfse', 'cupom', 'recibo', 'sem_documento');--> statement-breakpoint
CREATE TYPE "public"."tax_source" AS ENUM('nota', 'consulta_usuario', 'desconhecido');--> statement-breakpoint
CREATE TABLE "purchases" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"household_id" uuid NOT NULL,
	"paid_by_user_id" uuid,
	"paid_by_joint" boolean DEFAULT false NOT NULL,
	"created_by_user_id" uuid NOT NULL,
	"purchase_date" date NOT NULL,
	"merchant_name" text NOT NULL,
	"merchant_cnpj" char(14),
	"document_type" "document_type" NOT NULL,
	"access_key" char(44),
	"total_cents" integer NOT NULL,
	"tax_total_cents" integer,
	"tax_federal_cents" integer,
	"tax_state_cents" integer,
	"tax_municipal_cents" integer,
	"tax_source" "tax_source" NOT NULL,
	"category_id" uuid NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "purchases_paid_by_check" CHECK (("purchases"."paid_by_joint" and "purchases"."paid_by_user_id" is null) or (not "purchases"."paid_by_joint" and "purchases"."paid_by_user_id" is not null)),
	CONSTRAINT "purchases_total_positive" CHECK ("purchases"."total_cents" > 0),
	CONSTRAINT "purchases_tax_within_total" CHECK ("purchases"."tax_total_cents" is null or ("purchases"."tax_total_cents" >= 0 and "purchases"."tax_total_cents" <= "purchases"."total_cents")),
	CONSTRAINT "purchases_spheres_non_negative" CHECK (coalesce("purchases"."tax_federal_cents", 0) >= 0 and coalesce("purchases"."tax_state_cents", 0) >= 0 and coalesce("purchases"."tax_municipal_cents", 0) >= 0),
	CONSTRAINT "purchases_untaxed_source" CHECK ("purchases"."tax_total_cents" is not null or "purchases"."tax_source" = 'desconhecido'),
	CONSTRAINT "purchases_merchant_not_blank" CHECK (btrim("purchases"."merchant_name") <> ''),
	CONSTRAINT "purchases_cnpj_format" CHECK ("purchases"."merchant_cnpj" is null or "purchases"."merchant_cnpj" ~ '^[0-9A-Z]{12}[0-9]{2}$'),
	CONSTRAINT "purchases_access_key_format" CHECK ("purchases"."access_key" is null or "purchases"."access_key" ~ '^[0-9]{6}[0-9A-Z]{12}[0-9]{26}$')
);
--> statement-breakpoint
ALTER TABLE "purchases" ADD CONSTRAINT "purchases_household_id_households_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."households"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchases" ADD CONSTRAINT "purchases_paid_by_user_id_users_id_fk" FOREIGN KEY ("paid_by_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchases" ADD CONSTRAINT "purchases_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchases" ADD CONSTRAINT "purchases_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "purchases_household_date_idx" ON "purchases" USING btree ("household_id","purchase_date") WHERE "purchases"."deleted_at" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "purchases_household_access_key_unique" ON "purchases" USING btree ("household_id","access_key") WHERE "purchases"."access_key" is not null and "purchases"."deleted_at" is null;