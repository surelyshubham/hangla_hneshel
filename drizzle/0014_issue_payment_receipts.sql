CREATE TABLE "issue_payment_receipts" (
	"order_id" uuid PRIMARY KEY NOT NULL,
	"recipient" varchar(320) NOT NULL,
	"guest" boolean NOT NULL,
	"sandbox" boolean NOT NULL,
	"last_attempt_at" timestamp with time zone,
	"accepted_at" timestamp with time zone,
	"provider_id" text
);
--> statement-breakpoint
ALTER TABLE "issue_payment_receipts" ADD CONSTRAINT "issue_payment_receipts_order_id_payment_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."payment_orders"("id") ON DELETE cascade ON UPDATE no action;