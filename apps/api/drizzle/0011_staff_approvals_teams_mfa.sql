CREATE TABLE "staff_team_versions" (
	"staff_id" uuid PRIMARY KEY NOT NULL,
	"version" bigint NOT NULL
);
--> statement-breakpoint
ALTER TABLE "staff_approvals" DROP CONSTRAINT "staff_approvals_kind_check";--> statement-breakpoint
ALTER TABLE "staff_invites" ADD COLUMN "purpose" text DEFAULT 'activate' NOT NULL;--> statement-breakpoint
ALTER TABLE "staff_team_versions" ADD CONSTRAINT "staff_team_versions_staff_id_staff_users_id_fk" FOREIGN KEY ("staff_id") REFERENCES "public"."staff_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_approvals" ADD CONSTRAINT "staff_approvals_kind_check" CHECK ("staff_approvals"."kind" in ('invite', 'teams', 'mfaReset'));--> statement-breakpoint
ALTER TABLE "staff_invites" ADD CONSTRAINT "staff_invites_purpose_check" CHECK ("staff_invites"."purpose" in ('activate', 'mfaReset'));