ALTER TABLE "bookings" ADD CONSTRAINT "bookings_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "bookings_user_booked_at_idx" ON "bookings" USING btree ("user_id","booked_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "bookings_event_id_idx" ON "bookings" USING btree ("event_id");--> statement-breakpoint
CREATE INDEX "events_starts_at_idx" ON "events" USING btree ("starts_at");--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_code_unique" UNIQUE("code");--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_email_unique" UNIQUE("email");--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_tickets_positive_check" CHECK ("bookings"."tickets" >= 1);--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_unit_price_non_neg_check" CHECK ("bookings"."unit_price_minor" >= 0);--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_total_price_check" CHECK ("bookings"."total_price_minor" = "bookings"."unit_price_minor"::bigint * "bookings"."tickets");--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_status_check" CHECK ("bookings"."status" IN ('confirmed', 'cancelled'));--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_cancelled_at_consistency_check" CHECK (("bookings"."status" = 'cancelled') = ("bookings"."cancelled_at" IS NOT NULL));--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_code_format_check" CHECK ("events"."code" ~ '^[A-Z0-9][A-Z0-9_-]{2,31}$');--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_name_len_check" CHECK (char_length(btrim("events"."name")) BETWEEN 1 AND 120);--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_venue_len_check" CHECK (char_length(btrim("events"."venue")) BETWEEN 1 AND 120);--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_category_check" CHECK ("events"."category" IN ('concert', 'conference', 'sports', 'theatre'));--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_ticket_price_check" CHECK ("events"."ticket_price_minor" BETWEEN 0 AND 100000000);--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_seats_available_check" CHECK ("events"."seats_available" BETWEEN 0 AND 1000000);--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_name_len_check" CHECK (char_length(btrim("users"."name")) BETWEEN 1 AND 80);--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_email_lower_check" CHECK ("users"."email" = lower("users"."email"));--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_role_check" CHECK ("users"."role" IN ('user', 'admin'));