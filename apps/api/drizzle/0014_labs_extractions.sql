CREATE TABLE "document_extractions" (
	"document_id" uuid PRIMARY KEY NOT NULL,
	"findings" text,
	"identity" jsonb,
	"sheet_date" date,
	"quality" text,
	"adapter_version" text,
	"extracted_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "extracted_values" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"document_id" uuid NOT NULL,
	"key" text NOT NULL,
	"value" double precision,
	"text" text,
	"unit" text,
	"source_text" text NOT NULL,
	"confidence" double precision NOT NULL,
	"ref" text,
	"flag" text,
	"page" integer,
	"flags" text[] NOT NULL,
	"decision" text DEFAULT 'pending' NOT NULL,
	CONSTRAINT "extracted_values_decision_check" CHECK ("extracted_values"."decision" in ('pending', 'approved', 'rejected'))
);
--> statement-breakpoint
ALTER TABLE "document_extractions" ADD CONSTRAINT "document_extractions_document_id_medical_documents_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."medical_documents"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "extracted_values" ADD CONSTRAINT "extracted_values_document_id_document_extractions_document_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."document_extractions"("document_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "extracted_values_document_idx" ON "extracted_values" USING btree ("document_id");