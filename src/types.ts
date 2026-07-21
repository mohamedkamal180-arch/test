export interface RequestLogEntry {
  w: string;
  t: number;
  type: 'done' | 'info' | 'bad' | 'note';
  who?: string;
  text?: string;
}

export type RequestStatus = 'submitted' | 'needs_changes' | 'endorsed' | 'waiting' | 'reserved' | 'in_progress' | 'completed' | 'rejected' | 'cancelled';

export interface VisitorRequest {
  id: string;
  createdAt: number;
  status: RequestStatus;
  ownerUsername: string | null;
  host: {
    name: string;
    dept: string;
    section: string;
    mobile: string;
    email: string;
  };
  visitors: string[];
  entity: string;
  location: string;
  category: 'vip' | 'senior' | 'gov' | 'disabled' | 'employee' | 'contractor' | 'regular';
  custom: Record<string, any>;
  purpose: string;
  date: string; // YYYY-MM-DD
  from: string; // HH:MM
  to: string; // HH:MM
  plates: string[];
  reasons: Record<string, boolean>;
  pledge: boolean;
  spots: string[];
  spot: string | null;
  endorser: string | null;
  endorsedAt: number | null;
  reserver: string | null;
  reservedAt: number | null;
  rejectNote: string | null;
  arrivedAt: number | null;
  releasedAt: number | null;
  archived?: boolean;
  qrPermits?: string[];
  log: RequestLogEntry[];
  gate?: { in: number | null; out: number | null; noShow?: boolean }[];
}

export type UserRole = 'host' | 'admin' | 'security';

export interface User {
  username: string;
  pass: string;
  role: UserRole;
  name: string;
  name_en?: string;
  profile?: {
    name: string;
    dept: string;
    section: string;
    mobile: string;
    email: string;
  };
  perms?: Record<string, boolean>;
}

export interface CustomField {
  id: string;
  label: string;
  type: 'text' | 'textarea' | 'number' | 'date' | 'time' | 'select' | 'checkbox';
  target: 'host' | 'visit';
  required: boolean;
  onPermit: boolean;
  options: string[];
}

export interface Settings {
  lang: 'ar' | 'en';
  orgName: string;
  orgNameEn?: string;
  orgSub: string;
  approvalTerm: string;
  approvalActor: string;
  reservationTerm: string;
  reservationActor: string;
  roleAdminName: string;
  roleSecurityName: string;
  adminPerson: string;
  securityPerson: string;
  notifyEmail: boolean;
  notifySMS: boolean;
  logo: string;
  reqFields: Record<string, boolean>;
  parkLocEnabled: boolean;
  parkLocReq: boolean;
  parkLocLbl: string;
  parkLocDef: string;
  parkLocOpts: string;
  customFields: CustomField[];
  oosSpots: string[];
  recurring: {
    plate: string;
    name: string;
    mobile: string;
    entity: string;
    count: number;
    lastAt: number;
  }[];
  autoRelease: boolean;
  noShowGrace: number;
  spotZones: Record<string, string>;
  autoSendPermit: boolean;
  encrypt: boolean;
  permitShow: Record<string, boolean>;
  spotGroups: { prefix: string; from: number; to: number }[];
}

export interface AuditLog {
  id: string;
  at: number;
  who: string;
  whoRole: string;
  action: string;
  reqId: string;
  detail: string;
}

export interface Notification {
  id: string;
  reqId: string;
  at: number;
  read: boolean;
  kind: string;
  title: string;
  body: string;
  to: {
    name: string;
    email: string;
    phone: string;
  };
  channels: string[];
}
