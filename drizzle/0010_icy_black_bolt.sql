CREATE TYPE "public"."popup_booking_status" AS ENUM('awaiting_deposit', 'confirmed', 'cancelled', 'expired');--> statement-breakpoint
CREATE TYPE "public"."popup_slot_kind" AS ENUM('private', 'event');--> statement-breakpoint
CREATE TYPE "public"."restaurant_price_unit" AS ENUM('event', 'guest');--> statement-breakpoint
CREATE TABLE "popup_bookings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slot_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"payment_order_id" uuid,
	"party_size" integer NOT NULL,
	"phone" varchar(10) NOT NULL,
	"purpose" varchar(140) DEFAULT '' NOT NULL,
	"requirements" text DEFAULT '' NOT NULL,
	"total_in_paisa" bigint NOT NULL,
	"deposit_in_paisa" integer DEFAULT 0 NOT NULL,
	"status" "popup_booking_status" NOT NULL,
	"hold_until" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "popup_bookings_party_price_check" CHECK ("popup_bookings"."party_size" > 0 AND "popup_bookings"."total_in_paisa" >= "popup_bookings"."deposit_in_paisa" AND "popup_bookings"."deposit_in_paisa" >= 0),
	CONSTRAINT "popup_bookings_deposit_hold_check" CHECK ("popup_bookings"."status" <> 'awaiting_deposit' OR ("popup_bookings"."hold_until" IS NOT NULL AND "popup_bookings"."deposit_in_paisa" > 0))
);
--> statement-breakpoint
CREATE TABLE "popup_slots" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"restaurant_id" uuid NOT NULL,
	"kind" "popup_slot_kind" NOT NULL,
	"title" varchar(180) NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"capacity" integer NOT NULL,
	"ticket_price_in_paisa" integer DEFAULT 0 NOT NULL,
	"deposit_in_paisa" integer DEFAULT 0 NOT NULL,
	"active" boolean DEFAULT false NOT NULL,
	CONSTRAINT "popup_slots_time_check" CHECK ("popup_slots"."starts_at" < "popup_slots"."ends_at"),
	CONSTRAINT "popup_slots_capacity_check" CHECK ("popup_slots"."capacity" > 0 AND ("popup_slots"."kind" = 'event' OR "popup_slots"."capacity" = 1)),
	CONSTRAINT "popup_slots_price_check" CHECK ("popup_slots"."ticket_price_in_paisa" >= 0 AND "popup_slots"."deposit_in_paisa" >= 0 AND ("popup_slots"."kind" = 'private' OR "popup_slots"."deposit_in_paisa" <= "popup_slots"."ticket_price_in_paisa"))
);
--> statement-breakpoint
CREATE TABLE "restaurants" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(180) NOT NULL,
	"city" varchar(100) NOT NULL,
	"neighborhood" varchar(100) DEFAULT '' NOT NULL,
	"address" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"cuisine" varchar(160) DEFAULT '' NOT NULL,
	"facilities" text DEFAULT '' NOT NULL,
	"maps_url" text DEFAULT '' NOT NULL,
	"min_guests" integer DEFAULT 1 NOT NULL,
	"max_guests" integer NOT NULL,
	"price_unit" "restaurant_price_unit" DEFAULT 'event' NOT NULL,
	"price_in_paisa" integer NOT NULL,
	"price_details" text DEFAULT '' NOT NULL,
	"contact_name" varchar(120) DEFAULT '' NOT NULL,
	"contact_phone" varchar(40) DEFAULT '' NOT NULL,
	"contact_email" varchar(254) DEFAULT '' NOT NULL,
	"photo" "bytea",
	"active" boolean DEFAULT false NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "restaurants_capacity_check" CHECK ("restaurants"."min_guests" > 0 AND "restaurants"."max_guests" >= "restaurants"."min_guests"),
	CONSTRAINT "restaurants_price_check" CHECK ("restaurants"."price_in_paisa" > 0)
);
--> statement-breakpoint
ALTER TABLE "popup_bookings" ADD CONSTRAINT "popup_bookings_slot_id_popup_slots_id_fk" FOREIGN KEY ("slot_id") REFERENCES "public"."popup_slots"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "popup_bookings" ADD CONSTRAINT "popup_bookings_user_id_auth_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."auth_user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "popup_bookings" ADD CONSTRAINT "popup_bookings_payment_order_id_payment_orders_id_fk" FOREIGN KEY ("payment_order_id") REFERENCES "public"."payment_orders"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "popup_slots" ADD CONSTRAINT "popup_slots_restaurant_id_restaurants_id_fk" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "popup_bookings_user_created_idx" ON "popup_bookings" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "popup_bookings_slot_status_idx" ON "popup_bookings" USING btree ("slot_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "popup_bookings_payment_order_unique" ON "popup_bookings" USING btree ("payment_order_id");--> statement-breakpoint
CREATE INDEX "popup_slots_restaurant_starts_at_idx" ON "popup_slots" USING btree ("restaurant_id","starts_at");