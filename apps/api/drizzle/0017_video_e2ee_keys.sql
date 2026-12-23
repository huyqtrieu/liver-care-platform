CREATE TABLE "video_e2ee_keys" (
	"appointment_id" uuid PRIMARY KEY NOT NULL,
	"key_enc" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "video_e2ee_keys" ADD CONSTRAINT "video_e2ee_keys_appointment_id_appointments_id_fk" FOREIGN KEY ("appointment_id") REFERENCES "public"."appointments"("id") ON DELETE no action ON UPDATE no action;