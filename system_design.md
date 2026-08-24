# System Design Document: Healthcare Appointment & Follow-up Manager

**Author:** Antigravity AI Engineering  
**Version:** 1.0  
**Word Count:** ~740 words  

---

## 1. Executive Summary & Architecture Overview

The **Healthcare Appointment & Follow-up Manager** is a full-stack, three-portal platform (Patient, Doctor, Admin) designed to eliminate clinical scheduling friction, provide pre-visit AI context triage, produce jargon-free post-visit care plans, and maintain calendar and email synchronization. The system is engineered around four foundational distributed systems problems: concurrency-safe booking, temporary slot reservations, cascading leave conflict resolution, and resilient notification delivery.

```
+-----------------------------------------------------------------------------------+
|                                Client Portals                                     |
|  [ Patient Portal ]           [ Doctor Consultation Desk ]      [ Admin Console ] |
+----------------------------------------+------------------------------------------+
                                         | Next.js App Router (REST APIs)
                                         v
+-----------------------------------------------------------------------------------+
|                               Core Engine Layer                                   |
|  +--------------------+  +--------------------+  +------------------------------+ |
|  | Scheduling Engine  |  | AI Prompt Engine   |  | Leave Cascade Handler        | |
|  | - Dynamic Slots    |  | - Pre-Visit Triage |  | - Overlap Detection         | |
|  | - 10-Min Hold Lock |  | - Post-Visit Care  |  | - Reschedule Notification    | |
|  +--------------------+  +--------------------+  +------------------------------+ |
+----------------------------------------+------------------------------------------+
                                         | Prisma ORM (Transactions & Constraints)
                                         v
+-----------------------------------------------------------------------------------+
|                        Data & Reliability Persistence                             |
|  - Users & Roles (RBAC)         - Appointments (Unique Lock)  - Medication Logs   |
|  - Doctors & Schedules          - Symptom Forms (AI Urgency)  - Notification Queue|
+-----------------------------------------------------------------------------------+
```

---

## 2. Key Design Decisions

### 2.1 Double-Booking Prevention (Concurrency & Isolation)
* **The Problem:** Simultaneous booking requests from multiple patients for the same doctor and slot window can result in duplicate bookings if handled non-atomically.
* **The Solution:** We implement a two-tier prevention model:
  1. **Database-Level Unique Constraint / Isolation:** A composite key index `(doctor_id, slot_start)` combined with transaction isolation guarantees that no two active (`CONFIRMED` or valid `HELD`) records can commit concurrently.
  2. **Transactional Lock Execution:** During confirmation, a Prisma `$transaction` acquires a read lock on candidate slots. If another transaction commits first, subsequent transactions encounter an immediate conflict error (`409 Conflict`), triggering a UI rollback with no orphaned records.

### 2.2 Slot Hold Mechanism (10-Minute Temporary Reservation)
* **The Problem:** While patients enter extensive symptom descriptions, other patients might claim the slot, leading to mid-form frustration.
* **The Solution:**
  1. **Short-Lived Hold State:** When a patient selects an available slot, a `HELD` record is created with `held_until = now() + 10 minutes`.
  2. **Dynamic Slot Filtering:** Dynamic slot generation queries exclude any slot with an active unexpired hold (`held_until > now()`).
  3. **Auto-Expiry Cleanup:** Expired holds are pruned lazily on every slot generation query and proactively every 2 minutes via `node-cron`. If the patient completes booking, the hold status transitions atomically to `CONFIRMED`.

### 2.3 Doctor Leave Conflict Handling & Reschedule Cascade
* **The Problem:** When an administrator marks a doctor as unavailable, existing patient bookings on that date become unserviceable.
* **The Solution:**
  1. **Atomic Cascade Execution:** When an admin marks a doctor on leave (`leave_days` table), the backend executes an automatic batch cascade within the target day boundary (`00:00:00` to `23:59:59.999`).
  2. **Status Transition:** All overlapping appointments transition from `CONFIRMED` to `NEEDS_RESCHEDULE`.
  3. **Automated Patient Alert Dispatch:** The system queues prioritized email notifications to each affected patient detailing the cancellation reason and providing a 1-click portal link to select an alternative slot.

### 2.4 Notification Failure Handling & Retry Queue
* **The Problem:** Third-party SMTP servers, calendar APIs, and LLM endpoints experience intermittent network outages, timeouts, and rate limits.
* **The Solution:**
  1. **Persistent Audit Logging:** Every outgoing notification (Booking Confirmation, Reminder, Cancellation, Medication Reminder) is persisted in the `notification_log` table with state `PENDING`.
  2. **Exponential Backoff Worker:** A background worker runs every 2 minutes. Failed dispatches (`status = FAILED`) are retried using exponential backoff intervals ($\text{delay} = 2^{\text{retry\_count}} \times 60\text{s}$) up to a maximum of 3 attempts.
  3. **Graceful LLM Degradation:** If external LLMs (Claude / OpenAI) fail or time out (5s threshold), the system defaults to deterministic heuristic extraction and records `"Summary unavailable — please review notes directly"`, ensuring core booking and consultation flows never crash.

---

## 3. Data Model Schema Alignment

| Entity | Primary Role | Key Invariants |
| :--- | :--- | :--- |
| `User` | Authentication & RBAC | Role strictly in `PATIENT`, `DOCTOR`, `ADMIN` |
| `Doctor` | Schedule & Profile | Slot duration (15–60m), working hours JSON |
| `LeaveDay` | Doctor absence tracking | Unique on `(doctor_id, date)` |
| `Appointment` | Slot reservation | State in `HELD`, `CONFIRMED`, `COMPLETED`, `CANCELLED`, `NEEDS_RESCHEDULE` |
| `SymptomForm` | Pre-visit intake & AI | Urgency in `LOW`, `MEDIUM`, `HIGH` |
| `VisitNote` | Clinical consultation | Doctor notes + Prescription JSON + AI patient summary |
| `MedicationReminder` | Adherence tracking | Frequency (`ONCE_DAILY`, `TWICE_DAILY`, `EVERY_8_HOURS`) |
| `NotificationLog` | Reliability & Retries | Status in `PENDING`, `SENT`, `FAILED`, `retry_count` $\le 3$ |
