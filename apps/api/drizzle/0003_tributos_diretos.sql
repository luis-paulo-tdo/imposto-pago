CREATE TYPE "public"."direct_tax_type" AS ENUM('irpf', 'irpf_carne_leao', 'ir_ganho_capital', 'ir_renda_variavel', 'irrf', 'inss', 'irpj', 'csll', 'pis', 'cofins', 'das', 'ipva', 'iptu', 'itbi', 'itcmd', 'iss', 'taxas_licenciamento', 'outro');--> statement-breakpoint
CREATE TYPE "public"."payment_document" AS ENUM('darf', 'das', 'gps', 'dae', 'dam', 'boleto', 'carne', 'debito_automatico', 'retido_na_fonte', 'outro');--> statement-breakpoint
CREATE TYPE "public"."tax_sphere" AS ENUM('federal', 'estadual', 'municipal');--> statement-breakpoint
CREATE TABLE "direct_taxes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"household_id" uuid NOT NULL,
	"paid_by_user_id" uuid,
	"paid_by_joint" boolean DEFAULT false NOT NULL,
	"created_by_user_id" uuid NOT NULL,
	"tax_type" "direct_tax_type" NOT NULL,
	"sphere" "tax_sphere" NOT NULL,
	"payment_document" "payment_document" NOT NULL,
	"revenue_code" text,
	"reference_period" date,
	"payment_date" date NOT NULL,
	"principal_cents" integer NOT NULL,
	"fine_cents" integer DEFAULT 0 NOT NULL,
	"interest_cents" integer DEFAULT 0 NOT NULL,
	"total_cents" integer GENERATED ALWAYS AS (principal_cents + fine_cents + interest_cents) STORED NOT NULL,
	"description" text,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "direct_taxes_paid_by_check" CHECK (("direct_taxes"."paid_by_joint" and "direct_taxes"."paid_by_user_id" is null) or (not "direct_taxes"."paid_by_joint" and "direct_taxes"."paid_by_user_id" is not null)),
	CONSTRAINT "direct_taxes_principal_positive" CHECK ("direct_taxes"."principal_cents" > 0),
	CONSTRAINT "direct_taxes_fine_non_negative" CHECK ("direct_taxes"."fine_cents" >= 0),
	CONSTRAINT "direct_taxes_interest_non_negative" CHECK ("direct_taxes"."interest_cents" >= 0),
	CONSTRAINT "direct_taxes_reference_period_first_day" CHECK ("direct_taxes"."reference_period" is null or extract(day from "direct_taxes"."reference_period") = 1)
);
--> statement-breakpoint
ALTER TABLE "direct_taxes" ADD CONSTRAINT "direct_taxes_household_id_households_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."households"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "direct_taxes" ADD CONSTRAINT "direct_taxes_paid_by_user_id_users_id_fk" FOREIGN KEY ("paid_by_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "direct_taxes" ADD CONSTRAINT "direct_taxes_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "direct_taxes_household_payment_date_idx" ON "direct_taxes" USING btree ("household_id","payment_date") WHERE "direct_taxes"."deleted_at" is null;