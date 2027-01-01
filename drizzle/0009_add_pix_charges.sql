CREATE TABLE "pix_charges" (
	"txid" text PRIMARY KEY NOT NULL,
	"amount" integer NOT NULL,
	"payload" text NOT NULL,
	"pix_copy" text NOT NULL,
	"status" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
