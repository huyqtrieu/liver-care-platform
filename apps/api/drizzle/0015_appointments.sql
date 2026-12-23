CREATE TABLE "appointments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"patient_id" uuid NOT NULL,
	"at" timestamp with time zone NOT NULL,
	"kind" text NOT NULL,
	"mode" text NOT NULL,
	"status" text DEFAULT 'choXacNhan' NOT NULL,
	"with" text,
	"reason" text,
	"created_by" uuid NOT NULL,
	"cancelled_by" uuid,
	"cancel_reason" text,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "appointments_kind_check" CHECK ("appointments"."kind" in ('taiKham', 'tuVanGhep', 'bilan', 'xetNghiem')),
	CONSTRAINT "appointments_mode_check" CHECK ("appointments"."mode" in ('trucTiep', 'video')),
	CONSTRAINT "appointments_status_check" CHECK ("appointments"."status" in ('choXacNhan', 'daXacNhan', 'hoanTat', 'huy')),
	CONSTRAINT "appointments_version_check" CHECK ("appointments"."version" >= 1)
);
--> statement-breakpoint
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_patient_id_patients_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."patients"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "appointments_patient_at_idx" ON "appointments" USING btree ("patient_id","at");--> statement-breakpoint
CREATE INDEX "appointments_at_idx" ON "appointments" USING btree ("at");