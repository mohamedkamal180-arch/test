CREATE TABLE "approval_workflow" (
	"id" serial PRIMARY KEY NOT NULL,
	"reservation_id" varchar(50),
	"actor_name" varchar(255),
	"action" varchar(50),
	"comment" text,
	"timestamp" bigint,
	"type" varchar(50)
);
--> statement-breakpoint
CREATE TABLE "audit_logs" (
	"id" varchar(50) PRIMARY KEY NOT NULL,
	"at" bigint,
	"who" varchar(255),
	"who_role" varchar(50),
	"action" varchar(50),
	"req_id" varchar(50),
	"detail" text
);
--> statement-breakpoint
CREATE TABLE "check_in_out" (
	"id" serial PRIMARY KEY NOT NULL,
	"reservation_id" varchar(50),
	"vehicle_idx" integer,
	"gate_in" bigint,
	"gate_out" bigint,
	"no_show" boolean DEFAULT false
);
--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" varchar(50) PRIMARY KEY NOT NULL,
	"req_id" varchar(50),
	"at" bigint,
	"read" boolean DEFAULT false,
	"kind" varchar(50),
	"title" varchar(255),
	"body" text,
	"to_name" varchar(255),
	"to_email" varchar(255),
	"to_phone" varchar(50),
	"channels" jsonb
);
--> statement-breakpoint
CREATE TABLE "parking_assignments" (
	"id" serial PRIMARY KEY NOT NULL,
	"reservation_id" varchar(50),
	"space_name" varchar(50) NOT NULL,
	"assigned_at" bigint NOT NULL,
	"released_at" bigint
);
--> statement-breakpoint
CREATE TABLE "parking_spaces" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" varchar(50) NOT NULL,
	"status" varchar(50) DEFAULT 'available' NOT NULL,
	"zone" varchar(50),
	CONSTRAINT "parking_spaces_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "reservations" (
	"id" varchar(50) PRIMARY KEY NOT NULL,
	"created_at" bigint NOT NULL,
	"status" varchar(50) NOT NULL,
	"owner_username" varchar(100),
	"host_name" varchar(255),
	"host_dept" varchar(255),
	"host_section" varchar(255),
	"host_mobile" varchar(50),
	"host_email" varchar(255),
	"entity" varchar(255),
	"location" varchar(255),
	"category" varchar(50),
	"purpose" text,
	"date" varchar(20),
	"from_time" varchar(10),
	"to_time" varchar(10),
	"custom" jsonb,
	"reasons" jsonb,
	"pledge" boolean,
	"endorser" varchar(255),
	"endorsed_at" bigint,
	"reserver" varchar(255),
	"reserved_at" bigint,
	"reject_note" text,
	"arrived_at" bigint,
	"released_at" bigint,
	"archived" boolean DEFAULT false,
	"qr_permits" jsonb,
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "roles" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" varchar(50) NOT NULL,
	"name_ar" varchar(100),
	"name_en" varchar(100),
	CONSTRAINT "roles_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "system_settings" (
	"id" serial PRIMARY KEY NOT NULL,
	"config" jsonb NOT NULL,
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" serial PRIMARY KEY NOT NULL,
	"uid" text,
	"username" varchar(100) NOT NULL,
	"pass" text,
	"role_id" integer,
	"name" varchar(255) NOT NULL,
	"name_en" varchar(255),
	"dept" varchar(255),
	"section" varchar(255),
	"mobile" varchar(50),
	"email" varchar(255),
	"perms" jsonb,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now(),
	CONSTRAINT "users_uid_unique" UNIQUE("uid"),
	CONSTRAINT "users_username_unique" UNIQUE("username")
);
--> statement-breakpoint
CREATE TABLE "vehicles" (
	"id" serial PRIMARY KEY NOT NULL,
	"reservation_id" varchar(50),
	"plate" varchar(50) NOT NULL,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "visitors" (
	"id" serial PRIMARY KEY NOT NULL,
	"reservation_id" varchar(50),
	"name" varchar(255) NOT NULL,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
ALTER TABLE "approval_workflow" ADD CONSTRAINT "approval_workflow_reservation_id_reservations_id_fk" FOREIGN KEY ("reservation_id") REFERENCES "public"."reservations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "check_in_out" ADD CONSTRAINT "check_in_out_reservation_id_reservations_id_fk" FOREIGN KEY ("reservation_id") REFERENCES "public"."reservations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "parking_assignments" ADD CONSTRAINT "parking_assignments_reservation_id_reservations_id_fk" FOREIGN KEY ("reservation_id") REFERENCES "public"."reservations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_role_id_roles_id_fk" FOREIGN KEY ("role_id") REFERENCES "public"."roles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_reservation_id_reservations_id_fk" FOREIGN KEY ("reservation_id") REFERENCES "public"."reservations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "visitors" ADD CONSTRAINT "visitors_reservation_id_reservations_id_fk" FOREIGN KEY ("reservation_id") REFERENCES "public"."reservations"("id") ON DELETE cascade ON UPDATE no action;
-- SEED DATA
INSERT INTO roles (id, code, name_ar, name_en) VALUES 
(1, 'admin', 'مسؤول', 'Admin'),
(2, 'host', 'مستضيف', 'Host'),
(3, 'security', 'أمن', 'Security')
ON CONFLICT DO NOTHING;

INSERT INTO users (username, pass, role_id, name, name_en, dept, section, mobile, email, perms) VALUES 
('admin', 'admin123', 1, 'المدير العام', 'General Admin', 'الإدارة', 'النظم', '99999999', 'admin@mol.gov.qa', '{}'),
('host', 'host123', 2, 'موظف مستضيف', 'Host Employee', 'الموارد البشرية', 'التوظيف', '33333333', 'host@mol.gov.qa', '{}'),
('security', 'sec123', 3, 'ضابط أمن', 'Security Officer', 'الأمن', 'البوابات', '55555555', 'sec@mol.gov.qa', '{}')
ON CONFLICT DO NOTHING;
