CREATE TABLE "home_issue_sections" (
	"kind" varchar(12) PRIMARY KEY NOT NULL,
	"automatic" boolean DEFAULT false NOT NULL,
	CONSTRAINT "home_issue_section_kind" CHECK ("home_issue_sections"."kind" IN ('newest', 'bestsellers')),
	CONSTRAINT "home_issue_section_automatic" CHECK (NOT "home_issue_sections"."automatic" OR "home_issue_sections"."kind" = 'newest')
);
--> statement-breakpoint
CREATE TABLE "home_issue_selections" (
	"section" varchar(12) NOT NULL,
	"issue_id" uuid NOT NULL,
	"position" integer NOT NULL,
	CONSTRAINT "home_issue_selections_section_issue_id_pk" PRIMARY KEY("section","issue_id")
);
--> statement-breakpoint
ALTER TABLE "home_issue_selections" ADD CONSTRAINT "home_issue_selections_section_home_issue_sections_kind_fk" FOREIGN KEY ("section") REFERENCES "public"."home_issue_sections"("kind") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "home_issue_selections" ADD CONSTRAINT "home_issue_selections_issue_id_issues_id_fk" FOREIGN KEY ("issue_id") REFERENCES "public"."issues"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "home_issue_selections_section_position_unique" ON "home_issue_selections" USING btree ("section","position");
--> statement-breakpoint
INSERT INTO "home_issue_sections" ("kind", "automatic")
VALUES ('newest', true), ('bestsellers', false);
