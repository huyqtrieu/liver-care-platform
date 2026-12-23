CREATE TABLE "patients" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"dob" date NOT NULL,
	"sex" text NOT NULL,
	"diagnosis" text NOT NULL,
	"team_id" uuid NOT NULL,
	"doctor_id" uuid,
	"blood_group" text,
	"address_enc" text,
	"insurance_no_enc" text,
	"emergency_contact_enc" text,
	"kasai_date" date,
	"weight_kg" double precision,
	"height_cm" double precision,
	"growth_z" double precision,
	"transplanted_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "patients_code_unique" UNIQUE("code"),
	CONSTRAINT "patients_sex_check" CHECK ("patients"."sex" in ('nam', 'nu')),
	CONSTRAINT "patients_measures_check" CHECK (coalesce("patients"."weight_kg", 1) > 0 and coalesce("patients"."height_cm", 1) > 0)
);
--> statement-breakpoint
ALTER TABLE "patients" ADD CONSTRAINT "patients_team_id_care_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."care_teams"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "patients" ADD CONSTRAINT "patients_doctor_id_staff_users_id_fk" FOREIGN KEY ("doctor_id") REFERENCES "public"."staff_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "patients_team_id_idx" ON "patients" USING btree ("team_id");--> statement-breakpoint
ALTER TABLE "access_grants" ADD CONSTRAINT "access_grants_patient_id_patients_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."patients"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE VIEW "public"."access_patient_scope_v" AS (
  select tm.staff_id, p.id as patient_id, null::timestamptz as valid_until
  from team_members tm join patients p on p.team_id = tm.team_id
  union all
  select g.staff_id, g.patient_id, g.expires_at
  from access_grants g
  where g.kind = 'breakGlass' and g.revoked_at is null
);