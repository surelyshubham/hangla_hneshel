ALTER TABLE "users" ADD COLUMN "auth_user_id" text;--> statement-breakpoint
UPDATE "users" SET "auth_user_id" = "auth_user"."id" FROM "auth_user" WHERE lower("users"."email") = lower("auth_user"."email");--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_auth_user_id_auth_user_id_fk" FOREIGN KEY ("auth_user_id") REFERENCES "public"."auth_user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "users_auth_user_id_unique" ON "users" USING btree ("auth_user_id");
