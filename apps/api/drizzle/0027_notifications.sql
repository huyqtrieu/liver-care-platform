CREATE TABLE "notification_deliveries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"notification_id" uuid NOT NULL,
	"channel" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"due_at" timestamp with time zone DEFAULT now() NOT NULL,
	"error" text,
	"tickets" jsonb,
	"finished_at" timestamp with time zone,
	CONSTRAINT "notification_deliveries_channel_check" CHECK ("notification_deliveries"."channel" in ('push', 'sms')),
	CONSTRAINT "notification_deliveries_status_check" CHECK ("notification_deliveries"."status" in ('pending', 'accepted', 'delivered', 'failed', 'unreachable', 'dropped'))
);
--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" text NOT NULL,
	"source" text NOT NULL,
	"staff_id" uuid,
	"user_id" uuid,
	"patient_id" uuid NOT NULL,
	"target_id" uuid NOT NULL,
	"level" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"read_at" timestamp with time zone,
	CONSTRAINT "notifications_recipient_check" CHECK (("notifications"."staff_id" is null) <> ("notifications"."user_id" is null)),
	CONSTRAINT "notifications_kind_check" CHECK ("notifications"."kind" in ('dangerAlert', 'reportSeen', 'appointmentChanged', 'resultsReady', 'documentRejected')),
	CONSTRAINT "notifications_level_check" CHECK (("notifications"."kind" = 'dangerAlert') = ("notifications"."level" is not null))
);
--> statement-breakpoint
ALTER TABLE "alert_escalations" DROP CONSTRAINT "alert_escalations_cause_check";--> statement-breakpoint
ALTER TABLE "alert_escalations" ADD COLUMN "channel" text;--> statement-breakpoint
ALTER TABLE "alert_escalations" ADD COLUMN "failed_count" integer;--> statement-breakpoint
ALTER TABLE "notification_deliveries" ADD CONSTRAINT "notification_deliveries_notification_id_notifications_id_fk" FOREIGN KEY ("notification_id") REFERENCES "public"."notifications"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_staff_id_staff_users_id_fk" FOREIGN KEY ("staff_id") REFERENCES "public"."staff_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_patient_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."patient_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_patient_id_patients_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."patients"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "notification_deliveries_channel_unique" ON "notification_deliveries" USING btree ("notification_id","channel");--> statement-breakpoint
CREATE INDEX "notification_deliveries_due_idx" ON "notification_deliveries" USING btree ("due_at") WHERE "notification_deliveries"."status" in ('pending', 'accepted');--> statement-breakpoint
CREATE UNIQUE INDEX "notifications_source_staff_unique" ON "notifications" USING btree ("source","staff_id") WHERE "notifications"."staff_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "notifications_source_user_unique" ON "notifications" USING btree ("source","user_id") WHERE "notifications"."user_id" is not null;--> statement-breakpoint
CREATE INDEX "notifications_user_created_idx" ON "notifications" USING btree ("user_id","created_at") WHERE "notifications"."user_id" is not null;--> statement-breakpoint
ALTER TABLE "alert_escalations" ADD CONSTRAINT "alert_escalations_channel_check" CHECK ("alert_escalations"."channel" in ('push', 'sms'));--> statement-breakpoint
ALTER TABLE "alert_escalations" ADD CONSTRAINT "alert_escalations_sent_check" CHECK (("alert_escalations"."cause" = 'sent') = ("alert_escalations"."channel" is not null) and ("alert_escalations"."channel" is null) = ("alert_escalations"."failed_count" is null));--> statement-breakpoint
ALTER TABLE "alert_escalations" ADD CONSTRAINT "alert_escalations_cause_check" CHECK ("alert_escalations"."cause" in ('timeout', 'passedOn', 'noRecipient', 'repeat', 'sent'));