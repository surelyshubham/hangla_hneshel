ALTER TABLE "payment_orders" ALTER COLUMN "user_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "payment_orders" ADD COLUMN "guest_email" varchar(254);--> statement-breakpoint
CREATE INDEX "payment_orders_guest_email_idx" ON "payment_orders" USING btree ("guest_email") WHERE "payment_orders"."user_id" is null and "payment_orders"."status" = 'paid';--> statement-breakpoint
ALTER TABLE "payment_orders" ADD CONSTRAINT "payment_orders_has_owner" CHECK ("payment_orders"."user_id" is not null or ("payment_orders"."kind" = 'issue' and "payment_orders"."guest_email" is not null));