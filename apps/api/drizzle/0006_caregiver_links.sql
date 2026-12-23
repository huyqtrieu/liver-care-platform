CREATE TABLE "consents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"patient_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"granted" boolean NOT NULL,
	"notice_version" text NOT NULL,
	"by_user_id" uuid,
	"by_basis" text NOT NULL,
	"child_agreed" boolean,
	"channel" text NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	"verified_by" uuid,
	"withdrawn_at" timestamp with time zone,
	"withdraw_reason" text,
	CONSTRAINT "consents_kind_check" CHECK ("consents"."kind" in ('care', 'aiReading', 'research')),
	CONSTRAINT "consents_by_basis_check" CHECK ("consents"."by_basis" in ('self', 'guardian', 'legalRep', 'authorised', 'staff')),
	CONSTRAINT "consents_channel_check" CHECK ("consents"."channel" in ('app', 'paper')),
	CONSTRAINT "consents_staff_verified_check" CHECK ("consents"."by_basis" <> 'staff' or "consents"."verified_by" is not null)
);
--> statement-breakpoint
CREATE TABLE "patient_links" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"patient_id" uuid NOT NULL,
	"relation" text NOT NULL,
	"basis" text NOT NULL,
	"level" text DEFAULT 'full' NOT NULL,
	"status" text DEFAULT 'invited' NOT NULL,
	"evidence" text,
	"verified_by" uuid,
	"verified_at" timestamp with time zone,
	"valid_until" timestamp with time zone,
	"revoked_at" timestamp with time zone,
	"revoke_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "patient_links_basis_check" CHECK ("patient_links"."basis" in ('self', 'guardian', 'authorised', 'legalRep')),
	CONSTRAINT "patient_links_level_check" CHECK ("patient_links"."level" in ('full', 'view')),
	CONSTRAINT "patient_links_status_check" CHECK ("patient_links"."status" in ('invited', 'pending', 'active', 'reconfirm', 'revoked', 'expired'))
);
--> statement-breakpoint
CREATE TABLE "patient_users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"phone_enc" text NOT NULL,
	"phone_hmac" text NOT NULL,
	"status" text DEFAULT 'invited' NOT NULL,
	"last_login_at" timestamp with time zone,
	"notice_accepted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "patient_users_phone_hmac_unique" UNIQUE("phone_hmac"),
	CONSTRAINT "patient_users_status_check" CHECK ("patient_users"."status" in ('invited', 'active', 'locked', 'deactivated'))
);
--> statement-breakpoint
ALTER TABLE "consents" ADD CONSTRAINT "consents_patient_id_patients_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."patients"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "consents" ADD CONSTRAINT "consents_by_user_id_patient_users_id_fk" FOREIGN KEY ("by_user_id") REFERENCES "public"."patient_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "consents" ADD CONSTRAINT "consents_verified_by_staff_users_id_fk" FOREIGN KEY ("verified_by") REFERENCES "public"."staff_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "patient_links" ADD CONSTRAINT "patient_links_user_id_patient_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."patient_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "patient_links" ADD CONSTRAINT "patient_links_patient_id_patients_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."patients"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "patient_links" ADD CONSTRAINT "patient_links_verified_by_staff_users_id_fk" FOREIGN KEY ("verified_by") REFERENCES "public"."staff_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "consents_patient_id_idx" ON "consents" USING btree ("patient_id");--> statement-breakpoint
CREATE INDEX "consents_by_user_id_idx" ON "consents" USING btree ("by_user_id");--> statement-breakpoint
CREATE INDEX "patient_links_user_id_idx" ON "patient_links" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "patient_links_patient_id_idx" ON "patient_links" USING btree ("patient_id");