CREATE TABLE "home_featured_stories" (
	"post_id" uuid PRIMARY KEY NOT NULL,
	"position" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "home_story_sections" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" varchar(10) NOT NULL,
	"category_id" uuid,
	"position" integer NOT NULL,
	CONSTRAINT "home_story_sections_category_id_unique" UNIQUE("category_id"),
	CONSTRAINT "home_story_section_kind" CHECK (("home_story_sections"."kind" = 'category' AND "home_story_sections"."category_id" IS NOT NULL) OR
    ("home_story_sections"."kind" IN ('featured', 'latest') AND "home_story_sections"."category_id" IS NULL))
);
--> statement-breakpoint
ALTER TABLE "blog_posts" ADD COLUMN "planned_publish_on" date;--> statement-breakpoint
ALTER TABLE "home_featured_stories" ADD CONSTRAINT "home_featured_stories_post_id_blog_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."blog_posts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "home_story_sections" ADD CONSTRAINT "home_story_sections_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "home_story_sections_one_fixed_kind" ON "home_story_sections" USING btree ("kind") WHERE "home_story_sections"."category_id" IS NULL;
--> statement-breakpoint
INSERT INTO "home_story_sections" ("kind", "position")
VALUES ('featured', 0), ('latest', 1)
ON CONFLICT DO NOTHING;
