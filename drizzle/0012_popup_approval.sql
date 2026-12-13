ALTER TYPE "public"."popup_booking_status" ADD VALUE 'pending_approval';--> statement-breakpoint
ALTER TYPE "public"."popup_booking_status" ADD VALUE 'declined';--> statement-breakpoint
CREATE TABLE "popup_notices" (
	"key" varchar(100) PRIMARY KEY NOT NULL,
	"booking_id" uuid NOT NULL,
	"kind" varchar(30) NOT NULL,
	"recipient" text NOT NULL,
	"subject" text NOT NULL,
	"body" text NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"last_attempt_at" timestamp with time zone,
	"accepted_at" timestamp with time zone,
	"provider_id" text
);
--> statement-breakpoint
CREATE TABLE "popup_refunds" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"booking_id" uuid NOT NULL,
	"payment_order_id" uuid NOT NULL,
	"amount_paisa" integer NOT NULL,
	"reason" varchar(60) NOT NULL,
	"status" varchar(20) DEFAULT 'queued' NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "popup_refunds_payment_order_id_unique" UNIQUE("payment_order_id"),
	CONSTRAINT "popup_refund_positive" CHECK ("popup_refunds"."amount_paisa" > 0)
);
--> statement-breakpoint
CREATE TABLE "popup_replacements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"booking_id" uuid NOT NULL,
	"original_slot_id" uuid NOT NULL,
	"slot_id" uuid NOT NULL,
	"party_size" integer NOT NULL,
	"phone" varchar(10) NOT NULL,
	"purpose" varchar(140) DEFAULT '' NOT NULL,
	"requirements" text DEFAULT '' NOT NULL,
	"total_in_paisa" bigint NOT NULL,
	"status" varchar(20) DEFAULT 'pending' NOT NULL,
	"reviewed_by" uuid,
	"reviewed_at" timestamp with time zone,
	"review_reason" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "popup_bookings" ADD COLUMN "approval_required" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "popup_bookings" ADD COLUMN "gateway_fee_in_paisa" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "popup_bookings" ADD COLUMN "reviewed_by" uuid;--> statement-breakpoint
ALTER TABLE "popup_bookings" ADD COLUMN "reviewed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "popup_bookings" ADD COLUMN "review_reason" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "popup_notices" ADD CONSTRAINT "popup_notices_booking_id_popup_bookings_id_fk" FOREIGN KEY ("booking_id") REFERENCES "public"."popup_bookings"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "popup_refunds" ADD CONSTRAINT "popup_refunds_booking_id_popup_bookings_id_fk" FOREIGN KEY ("booking_id") REFERENCES "public"."popup_bookings"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "popup_refunds" ADD CONSTRAINT "popup_refunds_payment_order_id_payment_orders_id_fk" FOREIGN KEY ("payment_order_id") REFERENCES "public"."payment_orders"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "popup_replacements" ADD CONSTRAINT "popup_replacements_booking_id_popup_bookings_id_fk" FOREIGN KEY ("booking_id") REFERENCES "public"."popup_bookings"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "popup_replacements" ADD CONSTRAINT "popup_replacements_original_slot_id_popup_slots_id_fk" FOREIGN KEY ("original_slot_id") REFERENCES "public"."popup_slots"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "popup_replacements" ADD CONSTRAINT "popup_replacements_slot_id_popup_slots_id_fk" FOREIGN KEY ("slot_id") REFERENCES "public"."popup_slots"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "popup_replacements" ADD CONSTRAINT "popup_replacements_reviewed_by_users_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "popup_replacements_one_pending" ON "popup_replacements" USING btree ("booking_id") WHERE "popup_replacements"."status" = 'pending';--> statement-breakpoint
ALTER TABLE "popup_bookings" ADD CONSTRAINT "popup_bookings_reviewed_by_users_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;