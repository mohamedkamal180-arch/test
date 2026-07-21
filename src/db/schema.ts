import { relations } from 'drizzle-orm';
import { pgTable, serial, text, timestamp, boolean, jsonb, integer, varchar, bigint } from 'drizzle-orm/pg-core';

export const roles = pgTable('roles', {
  id: serial('id').primaryKey(),
  code: varchar('code', { length: 50 }).notNull().unique(), // 'host', 'admin', 'security'
  nameAr: varchar('name_ar', { length: 100 }),
  nameEn: varchar('name_en', { length: 100 }),
});

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').unique(), // Firebase Auth UID
  username: varchar('username', { length: 100 }).notNull().unique(),
  pass: text('pass'), // Hashed pass if any
  roleId: integer('role_id').references(() => roles.id),
  name: varchar('name', { length: 255 }).notNull(),
  nameEn: varchar('name_en', { length: 255 }),
  dept: varchar('dept', { length: 255 }),
  section: varchar('section', { length: 255 }),
  mobile: varchar('mobile', { length: 50 }),
  email: varchar('email', { length: 255 }),
  perms: jsonb('perms'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const systemSettings = pgTable('system_settings', {
  id: serial('id').primaryKey(),
  config: jsonb('config').notNull(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const reservations = pgTable('reservations', {
  id: varchar('id', { length: 50 }).primaryKey(),
  createdAt: bigint('created_at', { mode: 'number' }).notNull(),
  status: varchar('status', { length: 50 }).notNull(),
  ownerUsername: varchar('owner_username', { length: 100 }),
  
  // Host Snapshot
  hostName: varchar('host_name', { length: 255 }),
  hostDept: varchar('host_dept', { length: 255 }),
  hostSection: varchar('host_section', { length: 255 }),
  hostMobile: varchar('host_mobile', { length: 50 }),
  hostEmail: varchar('host_email', { length: 255 }),
  
  entity: varchar('entity', { length: 255 }),
  location: varchar('location', { length: 255 }),
  category: varchar('category', { length: 50 }),
  purpose: text('purpose'),
  date: varchar('date', { length: 20 }),
  fromTime: varchar('from_time', { length: 10 }),
  toTime: varchar('to_time', { length: 10 }),
  
  custom: jsonb('custom'),
  reasons: jsonb('reasons'),
  pledge: boolean('pledge'),
  
  endorser: varchar('endorser', { length: 255 }),
  endorsedAt: bigint('endorsed_at', { mode: 'number' }),
  reserver: varchar('reserver', { length: 255 }),
  reservedAt: bigint('reserved_at', { mode: 'number' }),
  rejectNote: text('reject_note'),
  
  arrivedAt: bigint('arrived_at', { mode: 'number' }),
  releasedAt: bigint('released_at', { mode: 'number' }),
  archived: boolean('archived').default(false),
  qrPermits: jsonb('qr_permits'),
  
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const visitors = pgTable('visitors', {
  id: serial('id').primaryKey(),
  reservationId: varchar('reservation_id', { length: 50 }).references(() => reservations.id, { onDelete: 'cascade' }),
  name: varchar('name', { length: 255 }).notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const vehicles = pgTable('vehicles', {
  id: serial('id').primaryKey(),
  reservationId: varchar('reservation_id', { length: 50 }).references(() => reservations.id, { onDelete: 'cascade' }),
  plate: varchar('plate', { length: 50 }).notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const parkingSpaces = pgTable('parking_spaces', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 50 }).notNull().unique(),
  status: varchar('status', { length: 50 }).notNull().default('available'),
  zone: varchar('zone', { length: 50 }),
});

export const parkingAssignments = pgTable('parking_assignments', {
  id: serial('id').primaryKey(),
  reservationId: varchar('reservation_id', { length: 50 }).references(() => reservations.id, { onDelete: 'cascade' }),
  spaceName: varchar('space_name', { length: 50 }).notNull(), // Linking by name since it's used in current code
  assignedAt: bigint('assigned_at', { mode: 'number' }).notNull(),
  releasedAt: bigint('released_at', { mode: 'number' }),
});

export const approvalWorkflow = pgTable('approval_workflow', {
  id: serial('id').primaryKey(),
  reservationId: varchar('reservation_id', { length: 50 }).references(() => reservations.id, { onDelete: 'cascade' }),
  actorName: varchar('actor_name', { length: 255 }),
  action: varchar('action', { length: 50 }),
  comment: text('comment'),
  timestamp: bigint('timestamp', { mode: 'number' }),
  type: varchar('type', { length: 50 }), // 'done', 'info', 'bad', 'note'
});

export const checkInOut = pgTable('check_in_out', {
  id: serial('id').primaryKey(),
  reservationId: varchar('reservation_id', { length: 50 }).references(() => reservations.id, { onDelete: 'cascade' }),
  vehicleIdx: integer('vehicle_idx'),
  gateIn: bigint('gate_in', { mode: 'number' }),
  gateOut: bigint('gate_out', { mode: 'number' }),
  noShow: boolean('no_show').default(false),
});

export const notifications = pgTable('notifications', {
  id: varchar('id', { length: 50 }).primaryKey(),
  reqId: varchar('req_id', { length: 50 }),
  at: bigint('at', { mode: 'number' }),
  read: boolean('read').default(false),
  kind: varchar('kind', { length: 50 }),
  title: varchar('title', { length: 255 }),
  body: text('body'),
  toName: varchar('to_name', { length: 255 }),
  toEmail: varchar('to_email', { length: 255 }),
  toPhone: varchar('to_phone', { length: 50 }),
  channels: jsonb('channels'),
});

export const auditLogs = pgTable('audit_logs', {
  id: varchar('id', { length: 50 }).primaryKey(),
  at: bigint('at', { mode: 'number' }),
  who: varchar('who', { length: 255 }),
  whoRole: varchar('who_role', { length: 50 }),
  action: varchar('action', { length: 50 }),
  reqId: varchar('req_id', { length: 50 }),
  detail: text('detail'),
});
