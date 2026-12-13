CREATE TABLE "issue_release_notices" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"release_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"last_attempt_at" timestamp with time zone,
	"accepted_at" timestamp with time zone,
	"skipped_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "issue_releases" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"issue_id" uuid NOT NULL,
	"pdf_digest" varchar(64) NOT NULL,
	"kind" varchar(12) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "issue_release_notices" ADD CONSTRAINT "issue_release_notices_release_id_issue_releases_id_fk" FOREIGN KEY ("release_id") REFERENCES "public"."issue_releases"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "issue_release_notices" ADD CONSTRAINT "issue_release_notices_user_id_auth_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."auth_user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "issue_releases" ADD CONSTRAINT "issue_releases_issue_id_issues_id_fk" FOREIGN KEY ("issue_id") REFERENCES "public"."issues"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "issue_release_notices_reader_key" ON "issue_release_notices" USING btree ("release_id","user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "issue_releases_pdf_key" ON "issue_releases" USING btree ("issue_id","pdf_digest");
--> statement-breakpoint
INSERT INTO "issue_releases" ("issue_id", "pdf_digest", "kind")
SELECT issue."id", encode(sha256(pdf."data"), 'hex'), 'baseline'
FROM "issues" issue JOIN "issue_pdfs" pdf ON pdf."issue_id" = issue."id"
WHERE issue."status" IN ('published', 'archived') OR issue."published_at" IS NOT NULL
ON CONFLICT DO NOTHING;
