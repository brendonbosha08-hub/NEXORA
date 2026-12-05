CREATE TABLE "outbound_messages" (
	"provider_message_id" text PRIMARY KEY NOT NULL,
	"provider" text NOT NULL,
	"message_key" text,
	"purpose" text,
	"status" text DEFAULT 'accepted' NOT NULL,
	"status_rank" integer DEFAULT 0 NOT NULL,
	"error_code" integer,
	"error_title" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "outbound_messages_status_idx" ON "outbound_messages" USING btree ("status","created_at");