ALTER TABLE "studio_settings" ADD COLUMN "bookings_closed" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE "studio_settings" ADD COLUMN "closed_bookings_message" text DEFAULT 'As reservas estão fechadas no momento.' NOT NULL;
--> statement-breakpoint
CREATE TABLE "day_schedule_ranges" (
	"id" text PRIMARY KEY NOT NULL,
	"day_of_week" smallint NOT NULL,
	"start_time" text NOT NULL,
	"end_time" text NOT NULL,
	"sort_order" smallint NOT NULL
);
--> statement-breakpoint
ALTER TABLE "day_schedule_ranges" ADD CONSTRAINT "day_schedule_ranges_day_of_week_day_schedules_day_of_week_fk" FOREIGN KEY ("day_of_week") REFERENCES "public"."day_schedules"("day_of_week") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "day_schedule_ranges" ADD CONSTRAINT "day_schedule_ranges_weekday" CHECK ("day_schedule_ranges"."day_of_week" between 0 and 6);
--> statement-breakpoint
ALTER TABLE "day_schedule_ranges" ADD CONSTRAINT "day_schedule_ranges_order" CHECK ("day_schedule_ranges"."end_time" > "day_schedule_ranges"."start_time");
--> statement-breakpoint
INSERT INTO "day_schedule_ranges" ("id", "day_of_week", "start_time", "end_time", "sort_order")
SELECT 'range_' || "day_of_week" || '_0', "day_of_week", "open_time", "close_time", 0
FROM "day_schedules";
