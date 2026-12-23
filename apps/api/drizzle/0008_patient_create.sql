CREATE SEQUENCE "public"."patient_code_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1;--> statement-breakpoint
ALTER TABLE "patients" ADD COLUMN "hospital_code" text;--> statement-breakpoint
CREATE UNIQUE INDEX "patients_hospital_code_unique" ON "patients" USING btree ("hospital_code") WHERE "patients"."hospital_code" is not null;