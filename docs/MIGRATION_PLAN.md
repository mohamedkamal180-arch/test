# VIP Parking Reservation System - Enterprise Transformation Blueprint
## Phase 1 & Phase 2: System Analysis, Migration Plan & Database Design

This document details the complete architectural audit of the current application and defines the formal database schemas, API routes, security boundaries, and step-by-step engineering roadmap to transform the system into a production-ready enterprise solution.

---

## 1. Phase 1: Existing System Audit & Gap Analysis

### 1.1 current State Assessment
The existing application is a full-stack Node/Express and React/Vite system styled with Tailwind CSS. It currently leverages a local JSON file-backed database store (`/server/db.ts`) for data persistence.
* **Frontend (`/src`):**
  * Built on **React 19** and **Vite 6** using **TypeScript**.
  * Core components (Dashboard, Approvals, ParkingMap, SecurityGate, RequestForm, Reports) are rendered dynamically based on localized role views.
  * Uses a bilingual interface supporting **Arabic (primary)** and **English** translation catalogs (`/src/lib/i18n.ts`).
* **Backend (`/server.ts`):**
  * Custom Express server handling mock login, profile management, and a file-backed JSON database (`/data/database.json`).
  * Basic, stateful request processing representing a three-step status lifecycle: `submitted` $\rightarrow$ `endorsed` $\rightarrow$ `reserved`.

### 1. gaps and Engineering Requirements
To bridge the current codebase with an enterprise-ready production model, we must execute the following structural changes:
1. **Durable Relational Database:** Transition from flat, un-indexed JSON file storage to a fully relational, ACID-compliant database model.
2. **Robust Approval Workflow:** Replace the basic status transitions with a formal, bi-directional state machine:
   * `PENDING_APPROVAL` (Requested)
   * `APPROVED` (Approved, awaiting security allocation)
   * `REJECTED` (Denied with notes)
   * `MODIFICATION_REQUIRED` (Sent back to requester with revision feedback)
   * `CANCELLED` (Withdrawn by host or admin)
   * `COMPLETED` (Visit finalized and spot freed)
3. **Automated Parking Allocation:** Implement a backend mutex/locking mechanism during approval/allocation to mathematically prevent race-condition overlaps and double-bookings on identical dates/times.
4. **Permit Engine with QR Verification:** Standardize a printable, secure PDF-like document structure with cryptographically signable payloads embedded in QR codes, coupled with active security-gate scan entry/exit tracking.
5. **Role-Based Access Control (RBAC):** Move beyond client-side UI filters to strict middleware-enforced role checks (`admin`, `approver`, `security`, `requester`) on every REST endpoint.

---

## 2. Phase 2: Database & System Architecture

### 2.1 Logical Architecture
```
  [ Client UI (React 19 / Tailwind / Lucide) ]
                      │ (HTTPS REST + JSON)
                      ▼
     [ API Gateway / Express Controller ]
                      │
     ┌────────────────┴────────────────┐
     ▼                                 ▼
[ Auth Middleware ]             [ RBAC Middleware ]
     │                                 │
     └────────────────┬────────────────┘
                      ▼
            [ Service Engine / Router ]
         ┌────────────┼────────────┐
         ▼            ▼            ▼
   [Allocation]    [Permits]   [Security]
         └────────────┬────────────┘
                      ▼
         [ Drizzle ORM / pg Client ]
                      │
                      ▼
          [ PostgreSQL Database ]
```

### 2.2 Relational Database Schema Design
Each table is mapped out with proper PostgreSQL data types, primary/foreign keys, check constraints, and performance indexes.

#### 1. Table: `roles`
Defines the authorization roles available in the enterprise system.
```sql
CREATE TABLE roles (
    id SERIAL PRIMARY KEY,
    name VARCHAR(50) UNIQUE NOT NULL, -- 'admin', 'approver', 'security', 'requester'
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
```

#### 2. Table: `permissions`
Granular application-level permissions.
```sql
CREATE TABLE permissions (
    id SERIAL PRIMARY KEY,
    code VARCHAR(100) UNIQUE NOT NULL, -- e.g. 'requests:create', 'requests:approve'
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
```

#### 3. Table: `role_permissions`
Join table mapping roles to their respective authorization codes.
```sql
CREATE TABLE role_permissions (
    role_id INTEGER REFERENCES roles(id) ON DELETE CASCADE,
    permission_id INTEGER REFERENCES permissions(id) ON DELETE CASCADE,
    PRIMARY KEY (role_id, permission_id)
);
```

#### 4. Table: `users`
System accounts. Integrates directly with either local password hashing (using bcrypt) or Firebase Auth UUIDs.
```sql
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    full_name VARCHAR(150) NOT NULL,
    full_name_en VARCHAR(150),
    role_id INTEGER NOT NULL REFERENCES roles(id),
    department VARCHAR(150),
    section VARCHAR(150),
    mobile VARCHAR(50),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_users_username ON users(username);
```

#### 5. Table: `parking_spaces`
Individual VIP parking slots with spot-locking capabilities.
```sql
CREATE TABLE parking_spaces (
    id SERIAL PRIMARY KEY,
    spot_number VARCHAR(10) UNIQUE NOT NULL, -- e.g., 'V01', 'V02'
    zone VARCHAR(50) DEFAULT 'VIP',          -- Zone categorization
    status VARCHAR(20) NOT NULL DEFAULT 'AVAILABLE', -- 'AVAILABLE', 'RESERVED', 'OOS'
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
```

#### 6. Table: `visitors`
Stores visitor details associated with a reservation.
```sql
CREATE TABLE visitors (
    id SERIAL PRIMARY KEY,
    full_name VARCHAR(150) NOT NULL,
    id_or_qid VARCHAR(50),
    mobile VARCHAR(50),
    company VARCHAR(150),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
```

#### 7. Table: `vehicles`
Stores details of plates entering the facility.
```sql
CREATE TABLE vehicles (
    id SERIAL PRIMARY KEY,
    plate_number VARCHAR(20) NOT NULL,
    vehicle_type VARCHAR(50) NOT NULL, -- 'sedan', 'suv', 'van', 'truck', etc.
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_plate UNIQUE (plate_number)
);
CREATE INDEX idx_vehicles_plate ON vehicles(plate_number);
```

#### 8. Table: `parking_reservations`
The central transaction table controlling the reservation request data.
```sql
CREATE TABLE parking_reservations (
    id VARCHAR(50) PRIMARY KEY, -- Standardized Request ID: e.g., 'PR-2026-0001'
    requester_id INTEGER NOT NULL REFERENCES users(id),
    visitor_id INTEGER NOT NULL REFERENCES visitors(id),
    vehicle_id INTEGER NOT NULL REFERENCES vehicles(id),
    reservation_date DATE NOT NULL,
    arrival_time TIME NOT NULL,
    departure_time TIME NOT NULL,
    visit_purpose TEXT NOT NULL,
    permit_type VARCHAR(50) NOT NULL, -- 'vip', 'senior', 'gov', 'disabled', etc.
    status VARCHAR(30) NOT NULL DEFAULT 'PENDING_APPROVAL', 
    -- Status values: 'PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'MODIFICATION_REQUIRED', 'CANCELLED', 'COMPLETED'
    assigned_space_id INTEGER REFERENCES parking_spaces(id) ON DELETE SET NULL,
    additional_notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_reservation_times CHECK (arrival_time < departure_time)
);
CREATE INDEX idx_reservations_date ON parking_reservations(reservation_date);
CREATE INDEX idx_reservations_status ON parking_reservations(status);
```

#### 9. Table: `approval_history`
Maintains a detailed, untamperable trail of state changes and approver logs.
```sql
CREATE TABLE approval_history (
    id SERIAL PRIMARY KEY,
    reservation_id VARCHAR(50) NOT NULL REFERENCES parking_reservations(id) ON DELETE CASCADE,
    action_by_user_id INTEGER NOT NULL REFERENCES users(id),
    action_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    previous_status VARCHAR(30) NOT NULL,
    new_status VARCHAR(30) NOT NULL,
    comments TEXT
);
CREATE INDEX idx_approval_history_res ON approval_history(reservation_id);
```

#### 10. Table: `vip_permits`
Stores active QR-authorized digital permits.
```sql
CREATE TABLE vip_permits (
    id SERIAL PRIMARY KEY,
    permit_number VARCHAR(50) UNIQUE NOT NULL, -- e.g., 'PERMIT-2026-4029'
    reservation_id VARCHAR(50) NOT NULL REFERENCES parking_reservations(id) ON DELETE CASCADE,
    qr_code_payload TEXT NOT NULL,
    issuing_authority VARCHAR(150) DEFAULT 'وزارة العمل - قسم الخدمات الإدارية',
    issued_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL
);
CREATE INDEX idx_permits_number ON vip_permits(permit_number);
```

#### 11. Table: `qrcode_records`
Validates permit scanning states to prevent replay attacks.
```sql
CREATE TABLE qrcode_records (
    id SERIAL PRIMARY KEY,
    permit_id INTEGER NOT NULL REFERENCES vip_permits(id) ON DELETE CASCADE,
    token_salt VARCHAR(100) NOT NULL,
    is_revoked BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
```

#### 12. Table: `gate_logs`
Tracks the chronological gate entries/exits reported by security officers.
```sql
CREATE TABLE gate_logs (
    id SERIAL PRIMARY KEY,
    permit_id INTEGER NOT NULL REFERENCES vip_permits(id) ON DELETE CASCADE,
    officer_id INTEGER NOT NULL REFERENCES users(id),
    activity_type VARCHAR(10) NOT NULL, -- 'ENTRY', 'EXIT'
    gate_location VARCHAR(100) NOT NULL, -- e.g., 'Main Gate', 'West Gate'
    logged_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_gate_logs_permit ON gate_logs(permit_id);
```

#### 13. Table: `audit_logs`
The system-wide immutable ledger.
```sql
CREATE TABLE audit_logs (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    user_name VARCHAR(150) NOT NULL,
    user_role VARCHAR(50) NOT NULL,
    action_type VARCHAR(100) NOT NULL, -- 'LOGIN', 'SUBMIT_REQUEST', 'APPROVE_REQUEST', etc.
    entity_id VARCHAR(100),            -- ID of target record (Request ID or Spot)
    details TEXT NOT NULL,
    ip_address VARCHAR(45),
    logged_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_audit_logs_action ON audit_logs(action_type);
```

#### 14. Table: `notifications`
Database-backed notifications for delivery channels (In-app, SMS, Email).
```sql
CREATE TABLE notifications (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    reservation_id VARCHAR(50) REFERENCES parking_reservations(id) ON DELETE SET NULL,
    title_ar VARCHAR(255) NOT NULL,
    title_en VARCHAR(255) NOT NULL,
    body_ar TEXT NOT NULL,
    body_en TEXT NOT NULL,
    is_read BOOLEAN DEFAULT FALSE,
    channels VARCHAR(50)[] NOT NULL, -- e.g. ARRAY['email', 'sms', 'in-app']
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_notifications_user ON notifications(user_id, is_read);
```

---

## 3. Phased Implementation Strategy & Migration Plan

We will roll out the changes incrementally across six well-defined development phases to maintain continuous, buildable states:

```
┌───────────────────────────────────────────────────────────────┐
│ PHASE 1: Systems Audit & Blueprint Creation (Completed)      │
└───────────────┬───────────────────────────────────────────────┘
                │
                ▼
┌───────────────────────────────────────────────────────────────┐
│ PHASE 2: Database Migration (Relational schema deployment)    │
└───────────────┬───────────────────────────────────────────────┘
                │
                ▼
┌───────────────────────────────────────────────────────────────┐
│ PHASE 3: Backend REST APIs & RBAC Middleware                  │
└───────────────┬───────────────────────────────────────────────┘
                │
                ▼
┌───────────────────────────────────────────────────────────────┐
│ PHASE 4: Frontend Overhaul & Request Validation Logic         │
└───────────────┬───────────────────────────────────────────────┘
                │
                ▼
┌───────────────────────────────────────────────────────────────┐
│ PHASE 5: Permit PDF Builder, QR Reader & Security Gate Module │
└───────────────┬───────────────────────────────────────────────┘
                │
                ▼
┌───────────────────────────────────────────────────────────────┐
│ PHASE 6: Full System Integration, Audit Ledger & Sign-Off     │
└───────────────────────────────────────────────────────────────┘
```

### 3.1 Migration Execution Steps
1. **Database Schema Integration:** Define relational models and constraints inside the persistent engine. Populate default roles (`admin`, `approver`, `security`, `requester`), static VIP parking spaces (`V01` through `V14`), and administrative user accounts.
2. **Modular Service Extraction:** Pull data manipulation logic out of `server.ts` into specific backend controller files to optimize testability and separation of concerns.
3. **Double-Booking Validation Engine:** Implement server-side verification using temporal checking:
   ```sql
   -- Checking for overlapping reservations on the same spot
   SELECT COUNT(*) FROM parking_reservations
   WHERE assigned_space_id = ? 
     AND reservation_date = ? 
     AND arrival_time < ? 
     AND departure_time > ?
     AND status IN ('APPROVED', 'RESERVED');
   ```
4. **Client-Side Validation Upgrade:** Embed proactive field validators in `RequestForm.tsx` to handle plate formats, time limits, and duplicate entries on the client.

---

## 4. Verification & Operational Instructions

To run the application locally or in the container during development:

### 1. How to Start the Development Server
Run the standard dev server:
```bash
npm run dev
```
The server will start on port `3000` (which is routed through the proxy layer), executing the Express application coupled with Vite.

### 2. How to Compile the Application
Ensure all TypeScript type-safety layers are compiling cleanly:
```bash
npm run build
```
This builds the client assets into `dist/` and compiles the Node backend into a robust production-ready ESM bundle (`dist/server.cjs`).

### 3. How to Validate TypeScript & Linting
Validate codebase constraints:
```bash
npm run lint
```

---

## 5. Ready for Your Review

**Senior Software Architect Verification:**
The architecture, database relations, security rules, and migration steps for the system have been completely detailed and formatted. 

We are fully prepared to begin **Phase 2: Design system architecture and database execution** (deploying the relational data models and schemas). Please review this blueprint and provide your formal approval to proceed to the next step.
