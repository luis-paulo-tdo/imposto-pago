CREATE TABLE "schema_health" (
	"id" smallint PRIMARY KEY DEFAULT 1 NOT NULL,
	"applied_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
INSERT INTO "schema_health" ("id") VALUES (1) ON CONFLICT ("id") DO NOTHING;
