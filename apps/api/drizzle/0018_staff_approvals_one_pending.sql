-- Duplicates left by the old race: the newest waiting request of each kind stays, older ones are closed as rejected (no effect, no decider).
UPDATE "staff_approvals" a SET "status" = 'rejected', "decided_at" = now()
WHERE a."status" = 'pending' AND EXISTS (
	SELECT 1 FROM "staff_approvals" b
	WHERE b."staff_id" = a."staff_id" AND b."kind" = a."kind" AND b."status" = 'pending' AND (b."created_at", b."id") > (a."created_at", a."id")
);
--> statement-breakpoint
CREATE UNIQUE INDEX "staff_approvals_one_pending_idx" ON "staff_approvals" USING btree ("staff_id","kind") WHERE "staff_approvals"."status" = 'pending';