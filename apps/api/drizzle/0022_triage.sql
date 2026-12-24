CREATE TABLE "symptom_reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"patient_id" uuid NOT NULL,
	"submitted_by" uuid NOT NULL,
	"at" timestamp with time zone NOT NULL,
	"received_at" timestamp with time zone NOT NULL,
	"symptoms" text[] NOT NULL,
	"no_symptoms" boolean DEFAULT false NOT NULL,
	"temperature" double precision,
	"stool_color" integer,
	"urine" text,
	"appetite" text,
	"note" text,
	"photo_count" integer NOT NULL,
	"severity" text,
	"reasons" text[] NOT NULL,
	"call_now" boolean NOT NULL,
	"ruleset_version" text,
	"status" text DEFAULT 'new' NOT NULL,
	"reviewed_by" uuid,
	"reviewed_at" timestamp with time zone,
	"idempotency_key" uuid NOT NULL,
	"body_hash" text NOT NULL,
	CONSTRAINT "symptom_reports_severity_check" CHECK ("symptom_reports"."severity" in ('danger', 'caution', 'stable')),
	CONSTRAINT "symptom_reports_ruleset_check" CHECK (("symptom_reports"."severity" is null) = ("symptom_reports"."ruleset_version" is null)),
	CONSTRAINT "symptom_reports_status_check" CHECK ("symptom_reports"."status" in ('new', 'reviewed')),
	CONSTRAINT "symptom_reports_reviewed_check" CHECK (("symptom_reports"."status" = 'reviewed') = ("symptom_reports"."reviewed_at" is not null) and ("symptom_reports"."reviewed_by" is null) = ("symptom_reports"."reviewed_at" is null))
);
--> statement-breakpoint
CREATE TABLE "symptom_reviews" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"report_id" uuid NOT NULL,
	"by" uuid NOT NULL,
	"at" timestamp with time zone NOT NULL,
	"outcome" text,
	CONSTRAINT "symptom_reviews_outcome_check" CHECK ("symptom_reviews"."outcome" in ('daGoiGiaDinh', 'huongDanDenVien', 'khongLienLacDuoc'))
);
--> statement-breakpoint
CREATE TABLE "triage_rulesets" (
	"version" text PRIMARY KEY NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"rules" jsonb,
	"approved_by" uuid,
	"approved_at" timestamp with time zone,
	"activated_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "triage_rulesets_status_check" CHECK ("triage_rulesets"."status" in ('draft', 'active', 'retired')),
	CONSTRAINT "triage_rulesets_approved_check" CHECK ("triage_rulesets"."status" <> 'active' or ("triage_rulesets"."approved_by" is not null and "triage_rulesets"."approved_at" is not null and "triage_rulesets"."activated_at" is not null))
);
--> statement-breakpoint
ALTER TABLE "symptom_reports" ADD CONSTRAINT "symptom_reports_patient_id_patients_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."patients"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "symptom_reports" ADD CONSTRAINT "symptom_reports_submitted_by_patient_users_id_fk" FOREIGN KEY ("submitted_by") REFERENCES "public"."patient_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "symptom_reports" ADD CONSTRAINT "symptom_reports_ruleset_version_triage_rulesets_version_fk" FOREIGN KEY ("ruleset_version") REFERENCES "public"."triage_rulesets"("version") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "symptom_reports" ADD CONSTRAINT "symptom_reports_reviewed_by_staff_users_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."staff_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "symptom_reviews" ADD CONSTRAINT "symptom_reviews_report_id_symptom_reports_id_fk" FOREIGN KEY ("report_id") REFERENCES "public"."symptom_reports"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "symptom_reviews" ADD CONSTRAINT "symptom_reviews_by_staff_users_id_fk" FOREIGN KEY ("by") REFERENCES "public"."staff_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "triage_rulesets" ADD CONSTRAINT "triage_rulesets_approved_by_staff_users_id_fk" FOREIGN KEY ("approved_by") REFERENCES "public"."staff_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "symptom_reports_resend_unique" ON "symptom_reports" USING btree ("submitted_by","patient_id","idempotency_key","body_hash");--> statement-breakpoint
CREATE INDEX "symptom_reports_patient_received_idx" ON "symptom_reports" USING btree ("patient_id","received_at");--> statement-breakpoint
CREATE INDEX "symptom_reports_status_received_idx" ON "symptom_reports" USING btree ("status","received_at");--> statement-breakpoint
CREATE INDEX "symptom_reviews_report_id_idx" ON "symptom_reviews" USING btree ("report_id","at");--> statement-breakpoint
CREATE UNIQUE INDEX "triage_rulesets_one_active" ON "triage_rulesets" USING btree ("status") WHERE "triage_rulesets"."status" = 'active';--> statement-breakpoint
-- The rules in packages/core/src/triage.ts, not signed yet (OQ-036, OQ-041): a draft never classifies in production.
INSERT INTO "triage_rulesets" ("version", "status") VALUES ('tam-1', 'draft');--> statement-breakpoint
-- What a family sent and how it was classified never changes afterwards (HZ-13): the runtime role may only add reports
-- and set the review columns. Rule sets are read-only for it until M6 brings the approval route.
REVOKE ALL ON "symptom_reports", "symptom_reviews", "triage_rulesets" FROM liver_care_app;--> statement-breakpoint
GRANT SELECT, INSERT ON "symptom_reports", "symptom_reviews" TO liver_care_app;--> statement-breakpoint
GRANT UPDATE ("status", "reviewed_by", "reviewed_at") ON "symptom_reports" TO liver_care_app;--> statement-breakpoint
GRANT SELECT ON "triage_rulesets" TO liver_care_app;
