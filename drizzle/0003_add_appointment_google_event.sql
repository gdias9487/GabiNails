ALTER TABLE "appointments" ADD COLUMN "google_event_id" text;--> statement-breakpoint
ALTER TABLE "appointments" ADD COLUMN "pix_txid" text;--> statement-breakpoint
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_pix_txid_unique" UNIQUE("pix_txid");