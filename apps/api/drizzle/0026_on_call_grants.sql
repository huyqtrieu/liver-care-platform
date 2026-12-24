DROP VIEW "public"."access_patient_scope_v";--> statement-breakpoint
ALTER TABLE "access_grants" DROP CONSTRAINT "access_grants_kind_check";--> statement-breakpoint
ALTER TABLE "access_grants" ADD COLUMN "alert_id" uuid;--> statement-breakpoint
ALTER TABLE "access_grants" ADD CONSTRAINT "access_grants_alert_id_danger_alerts_id_fk" FOREIGN KEY ("alert_id") REFERENCES "public"."danger_alerts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "access_grants_alert_id_idx" ON "access_grants" USING btree ("alert_id") WHERE "access_grants"."alert_id" is not null;--> statement-breakpoint
ALTER TABLE "access_grants" ADD CONSTRAINT "access_grants_alert_check" CHECK (("access_grants"."kind" = 'onCall') = ("access_grants"."alert_id" is not null));--> statement-breakpoint
ALTER TABLE "access_grants" ADD CONSTRAINT "access_grants_kind_check" CHECK ("access_grants"."kind" in ('breakGlass', 'onCall'));--> statement-breakpoint
CREATE VIEW "public"."access_patient_scope_v" AS (
  select tm.staff_id, p.id as patient_id, null::timestamptz as valid_until
  from team_members tm join patients p on p.team_id = tm.team_id
  union all
  select g.staff_id, g.patient_id, g.expires_at
  from access_grants g
  where g.revoked_at is null
);