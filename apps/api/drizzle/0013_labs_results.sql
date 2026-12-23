CREATE TABLE "lab_results" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"patient_id" uuid NOT NULL,
	"code" text NOT NULL,
	"value" double precision NOT NULL,
	"unit" text NOT NULL,
	"sampled_at" date NOT NULL,
	"source" text NOT NULL,
	"document_id" uuid,
	"dialysis" boolean,
	"status" text NOT NULL,
	"entered_by" uuid,
	"approved_by" uuid,
	"approved_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "lab_results_value_check" CHECK ("lab_results"."value" > 0),
	CONSTRAINT "lab_results_source_check" CHECK ("lab_results"."source" in ('ocr', 'manual')),
	CONSTRAINT "lab_results_status_check" CHECK ("lab_results"."status" in ('pending', 'approved')),
	CONSTRAINT "lab_results_ocr_document_check" CHECK ("lab_results"."source" = 'manual' or "lab_results"."document_id" is not null),
	CONSTRAINT "lab_results_approved_check" CHECK (("lab_results"."status" = 'approved') = ("lab_results"."approved_by" is not null and "lab_results"."approved_at" is not null))
);
--> statement-breakpoint
ALTER TABLE "lab_results" ADD CONSTRAINT "lab_results_patient_id_patients_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."patients"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lab_results" ADD CONSTRAINT "lab_results_document_id_medical_documents_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."medical_documents"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "lab_results_patient_idx" ON "lab_results" USING btree ("patient_id","code","sampled_at");