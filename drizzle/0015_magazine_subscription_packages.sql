CREATE TABLE "print_deliveries" (
	"order_id" uuid PRIMARY KEY NOT NULL,
	"recipient" varchar(120) NOT NULL,
	"phone" varchar(10) NOT NULL,
	"address" varchar(300) NOT NULL,
	"city" varchar(100) NOT NULL,
	"state" varchar(100) NOT NULL,
	"pin" varchar(6) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "print_dispatches" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" uuid NOT NULL,
	"issue_title" varchar(160) NOT NULL,
	"tracking" varchar(100) DEFAULT '' NOT NULL,
	"dispatched_at" timestamp with time zone DEFAULT now() NOT NULL,
	"notified_at" timestamp with time zone,
	"last_attempt_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "payment_orders" DROP CONSTRAINT "payment_orders_has_owner";--> statement-breakpoint
ALTER TABLE "payment_orders" ADD COLUMN "environment" varchar(12);--> statement-breakpoint
ALTER TABLE "subscription_plans" ADD COLUMN "format" varchar(8) DEFAULT 'online' NOT NULL;--> statement-breakpoint
ALTER TABLE "subscriptions" ADD COLUMN "source_order_id" uuid;--> statement-breakpoint
ALTER TABLE "print_deliveries" ADD CONSTRAINT "print_deliveries_order_id_payment_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."payment_orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "print_dispatches" ADD CONSTRAINT "print_dispatches_order_id_print_deliveries_order_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."print_deliveries"("order_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "print_dispatches_order_issue_key" ON "print_dispatches" USING btree ("order_id",lower("issue_title"));--> statement-breakpoint
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_source_order_id_payment_orders_id_fk" FOREIGN KEY ("source_order_id") REFERENCES "public"."payment_orders"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_source_order_id_unique" UNIQUE("source_order_id");--> statement-breakpoint
ALTER TABLE "payment_orders" ADD CONSTRAINT "print_order_is_guest" CHECK ("payment_orders"."kind" <> 'print_plan' or ("payment_orders"."user_id" is null and "payment_orders"."plan_id" is not null and "payment_orders"."duration_months" is not null and "payment_orders"."duration_months" = 12));--> statement-breakpoint
ALTER TABLE "payment_orders" ADD CONSTRAINT "payment_orders_has_owner" CHECK ("payment_orders"."user_id" is not null or ("payment_orders"."kind" in ('issue', 'print_plan') and "payment_orders"."guest_email" is not null));
--> statement-breakpoint
UPDATE "subscription_plans"
SET "price_in_paisa" = 0, "active" = false
WHERE "format" = 'online' AND "duration_months" = 6
  AND "title" = 'ছয় মাসের সদস্যপদ' AND "price_in_paisa" = 60000;
--> statement-breakpoint
UPDATE "subscription_plans"
SET "price_in_paisa" = 59900, "active" = true
WHERE "format" = 'online' AND "duration_months" = 12
  AND "title" = 'বারো মাসের সদস্যপদ' AND "price_in_paisa" = 100000;
--> statement-breakpoint
INSERT INTO "subscription_plans" ("title", "format", "duration_months", "price_in_paisa", "active")
SELECT defaults.title, defaults.format, defaults.months, defaults.price, defaults.active
FROM (VALUES
  ('এক মাসের সদস্যপদ', 'online', 1, 0, false),
  ('তিন মাসের সদস্যপদ', 'online', 3, 0, false),
  ('ছয় মাসের সদস্যপদ', 'online', 6, 0, false),
  ('বারো মাসের সদস্যপদ', 'online', 12, 59900, true),
  ('বারো মাসের ছাপা সদস্যপদ', 'print', 12, 169900, true)
) AS defaults(title, format, months, price, active)
WHERE NOT EXISTS (
  SELECT 1 FROM "subscription_plans" plan WHERE plan."format" = defaults.format AND plan."duration_months" = defaults.months
);
--> statement-breakpoint
UPDATE "payment_orders" orders
SET "environment" = CASE WHEN receipt."sandbox" THEN 'sandbox' ELSE 'production' END
FROM "issue_payment_receipts" receipt
WHERE orders."id" = receipt."order_id" AND orders."environment" IS NULL;
