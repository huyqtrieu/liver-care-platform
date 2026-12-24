ALTER TABLE "alert_escalations" DROP CONSTRAINT "alert_escalations_cause_check";--> statement-breakpoint
ALTER TABLE "alert_escalations" ADD COLUMN "target" text NOT NULL;--> statement-breakpoint
ALTER TABLE "alert_escalations" ADD COLUMN "seq" integer NOT NULL;--> statement-breakpoint
ALTER TABLE "alert_escalations" ADD CONSTRAINT "alert_escalations_target_check" CHECK ("alert_escalations"."target" in ('team', 'onDuty', 'head'));--> statement-breakpoint
ALTER TABLE "alert_escalations" ADD CONSTRAINT "alert_escalations_cause_check" CHECK ("alert_escalations"."cause" in ('timeout', 'passedOn', 'noRecipient', 'repeat'));--> statement-breakpoint
-- T and the rota change only by loading a new version (M5-L4): the runtime role may add one, never rewrite one.
REVOKE UPDATE, DELETE, TRUNCATE ON "escalation_policies" FROM liver_care_app;