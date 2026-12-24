CREATE TABLE "alert_escalations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"alert_id" uuid NOT NULL,
	"level" integer NOT NULL,
	"cause" text NOT NULL,
	"recipient_count" integer NOT NULL,
	"at" timestamp with time zone NOT NULL,
	CONSTRAINT "alert_escalations_cause_check" CHECK ("alert_escalations"."cause" in ('timeout', 'noRecipient', 'repeat'))
);
--> statement-breakpoint
CREATE TABLE "danger_alerts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"report_id" uuid NOT NULL,
	"patient_id" uuid NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"level" integer DEFAULT 1 NOT NULL,
	"received_at" timestamp with time zone NOT NULL,
	"escalate_at" timestamp with time zone,
	"exhausted_at" timestamp with time zone,
	"ack_by" uuid,
	"ack_at" timestamp with time zone,
	"resolved_by" uuid,
	"resolved_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "danger_alerts_report_id_unique" UNIQUE("report_id"),
	CONSTRAINT "danger_alerts_status_check" CHECK ("danger_alerts"."status" in ('open', 'acknowledged', 'resolved')),
	CONSTRAINT "danger_alerts_level_check" CHECK ("danger_alerts"."level" >= 1 and "danger_alerts"."version" >= 1),
	CONSTRAINT "danger_alerts_ack_check" CHECK (("danger_alerts"."status" = 'open') = ("danger_alerts"."ack_by" is null) and ("danger_alerts"."ack_by" is null) = ("danger_alerts"."ack_at" is null)),
	CONSTRAINT "danger_alerts_resolved_check" CHECK (("danger_alerts"."status" = 'resolved') = ("danger_alerts"."resolved_at" is not null) and ("danger_alerts"."resolved_by" is null) = ("danger_alerts"."resolved_at" is null))
);
--> statement-breakpoint
CREATE TABLE "escalation_policies" (
	"version" integer PRIMARY KEY NOT NULL,
	"chain" jsonb NOT NULL,
	"ack_timeout_min" integer NOT NULL,
	"rota" jsonb NOT NULL,
	"loaded_by" uuid NOT NULL,
	"reason" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "escalation_policies_values_check" CHECK ("escalation_policies"."version" >= 1 and "escalation_policies"."ack_timeout_min" >= 1)
);
--> statement-breakpoint
ALTER TABLE "alert_escalations" ADD CONSTRAINT "alert_escalations_alert_id_danger_alerts_id_fk" FOREIGN KEY ("alert_id") REFERENCES "public"."danger_alerts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "danger_alerts" ADD CONSTRAINT "danger_alerts_patient_id_patients_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."patients"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "danger_alerts" ADD CONSTRAINT "danger_alerts_ack_by_staff_users_id_fk" FOREIGN KEY ("ack_by") REFERENCES "public"."staff_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "danger_alerts" ADD CONSTRAINT "danger_alerts_resolved_by_staff_users_id_fk" FOREIGN KEY ("resolved_by") REFERENCES "public"."staff_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "escalation_policies" ADD CONSTRAINT "escalation_policies_loaded_by_staff_users_id_fk" FOREIGN KEY ("loaded_by") REFERENCES "public"."staff_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "alert_escalations_alert_id_idx" ON "alert_escalations" USING btree ("alert_id","at");--> statement-breakpoint
CREATE INDEX "danger_alerts_status_escalate_at_idx" ON "danger_alerts" USING btree ("status","escalate_at");--> statement-breakpoint
CREATE INDEX "danger_alerts_patient_id_idx" ON "danger_alerts" USING btree ("patient_id");--> statement-breakpoint
-- Append-only like audit_events (0003): the runtime role may add a step, never change or remove one.
REVOKE UPDATE, DELETE, TRUNCATE ON "alert_escalations" FROM liver_care_app;
