CREATE TABLE "subscription_plans" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" varchar(120) NOT NULL,
	"duration_months" integer NOT NULL,
	"price_in_paisa" integer NOT NULL,
	"active" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
INSERT INTO "subscription_plans" ("title", "duration_months", "price_in_paisa", "active") VALUES ('ছয় মাসের সদস্যপদ', 6, 60000, true), ('বারো মাসের সদস্যপদ', 12, 100000, true);
