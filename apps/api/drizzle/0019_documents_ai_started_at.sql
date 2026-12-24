ALTER TABLE "medical_documents" ADD COLUMN "ai_started_at" timestamp with time zone;--> statement-breakpoint
-- Documents already being read (or stuck) get the usual hour, counted from this migration.
UPDATE "medical_documents" SET "ai_started_at" = now() WHERE "ai" = 'reading';