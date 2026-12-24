DROP INDEX "symptom_reports_status_received_idx";--> statement-breakpoint
ALTER TABLE "symptom_reports" ALTER COLUMN "at" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "danger_alerts" ADD COLUMN "reported_at" timestamp with time zone;--> statement-breakpoint
CREATE INDEX "symptom_reports_waiting_idx" ON "symptom_reports" USING btree ("received_at") WHERE "symptom_reports"."status" = 'new' and not "symptom_reports"."no_symptoms";