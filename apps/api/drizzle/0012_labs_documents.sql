CREATE TABLE "medical_documents" (
	"id" uuid PRIMARY KEY NOT NULL,
	"patient_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"mime" text NOT NULL,
	"size" integer NOT NULL,
	"object_key" text NOT NULL,
	"uploaded_by" text NOT NULL,
	"uploader_id" uuid NOT NULL,
	"idempotency_key" uuid NOT NULL,
	"scan_status" text DEFAULT 'pending' NOT NULL,
	"ai" text DEFAULT 'none' NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"uploaded_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "medical_documents_object_key_unique" UNIQUE("object_key"),
	CONSTRAINT "medical_documents_scan_status_check" CHECK ("medical_documents"."scan_status" in ('pending', 'clean', 'infected', 'failed')),
	CONSTRAINT "medical_documents_ai_check" CHECK ("medical_documents"."ai" in ('none', 'reading', 'extracted', 'approved', 'rejected', 'failed')),
	CONSTRAINT "medical_documents_ai_after_clean_check" CHECK ("medical_documents"."ai" = 'none' or "medical_documents"."scan_status" = 'clean'),
	CONSTRAINT "medical_documents_uploaded_by_check" CHECK ("medical_documents"."uploaded_by" in ('caregiver', 'staff'))
);
--> statement-breakpoint
ALTER TABLE "medical_documents" ADD CONSTRAINT "medical_documents_patient_id_patients_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."patients"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "medical_documents_patient_idx" ON "medical_documents" USING btree ("patient_id","uploaded_at");