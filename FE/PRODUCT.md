# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary customers (Storage Customers):** Urban individuals and households in Vietnam storing personal belongings during moving, renovation, or space constraints, alongside small e-commerce sellers and SMEs storing commercial inventory and business records.
- **Facility Staff:** On-site branch personnel handling check-in QR verification, handover and move-out inspections, unit status/lock checks, assigned support tickets, and daily shift schedules.
- **Facility Managers:** Multi-facility operations managers overseeing unit inventory and floor plans, transfer approvals, expiring contracts, damage charge proposals, deposit refund payouts, delinquent debt cases, staff rostering, and customer/staff accounts.
- **System Administrators:** Governance operators managing facilities, user accounts and RBAC roles, staff-to-facility assignments, pricing and fee policies, and system audit logs.

## Product Purpose

Three Knight Storage enables renters in Vietnam to discover, reserve, pay for, and access self-storage units completely online, while giving branch staff, facility managers, and administrators unified control over physical inventory, inspections, billing, and security.

Success means customers can find a matching unit and move in without counter friction, access their unit reliably 24/7 via personal PIN and QR Gate Pass, and resolve billing or move-out transparently—while operators maintain accurate unit availability, documented handover/inspection records, timely debt collection, and full financial auditability across branches.

## Positioning

End-to-end digital self-service—online unit booking, VietQR payment, QR check-in, 24/7 keyless 6-digit personal PIN with authorized member sharing, and automated debt-linked PIN suspension—unified directly with structured on-site staff inspections, multi-facility manager approvals, and administrative governance in a single web platform.

## Operating Context

- **Market & localization:** Bilingual Vietnamese and English (`vi` / `en`) interface with Vietnamese Dong (`VND`) as the default currency and VietQR bank-transfer payment workflows.
- **Identity & compliance:** Customers must have verified phone and national ID (`CCCD`) details on file (including Google OAuth sign-ups) before booking and on-site check-in.
- **Device & physical environments:**
  - Customers frequently use mobile browsers on-site at storage facilities to present QR Gate Passes, view or rotate 6-digit PINs, manage authorized members, and pay overdue balances.
  - Facility staff use mobile or tablet devices on the floor to scan customer QR codes, inspect units, document damage, and update handover/move-out reports.
  - Managers and administrators primarily operate on desktop screens for floor-plan oversight, financial approvals, shift scheduling, and audit reviews.
- **Real-time operations:** Live operational and billing updates are delivered over SignalR alongside REST APIs.

## Capabilities and Constraints

- **Customer self-service portal:** Browse/filter units by facility, storage category, size, and price; view unit specifications; reserve and check out online (VietQR); view active units and handover reports; manage 6-digit PIN access, QR Gate Pass, and authorized members; request renewals, unit transfers, or move-outs; pay invoices and settle negative deposit balances; submit support tickets.
- **Online-only booking constraint:** Walk-in counter booking routes are explicitly disabled; all reservations originate through the online booking flow.
- **Debt-linked access enforcement:** Overdue rental agreements automatically suspend unit PIN access until payment or renewal clears; post-inspection damage exceeding the security deposit generates negative-deposit debt invoices requiring settlement.
- **Facility Staff portal:** QR check-in verification, handover and move-out inspections with damage assessments, unit status/lock controls, access event logs, shift schedules, and assigned support/maintenance tasks.
- **Facility Manager portal:** Multi-facility KPI dashboard, floor-plan and unit management, transfer approvals, expiring contract and move-out tracking, staff shift rostering, support ticket assignment/escalation, damage charge proposal approvals, deposit refund payout approvals with bank-transfer proof upload, delinquent debt case management, and agreement detail views.
- **System Administrator portal:** Facility CRUD, user lifecycle and single-role RBAC assignment, staff-to-facility assignments, pricing and fee policy administration, and field-level system audit logs.
- **Authentication & RBAC:** Email/password and Google OAuth 2.0 authentication with strict role- and capability-based route protection (`storage_customer`, `facility_staff`, `facility_manager` / `business_operations_manager`, `system_administrator`).

## Brand Commitments

- **Product name:** **Three Knight Storage** (always use `Three Knight Storage` in user-facing copy; ignore the internal package name `three-knight-storage-fe`).
- **Language commitment:** Maintain bilingual Vietnamese and English parity across customer and operations surfaces.
- **Existing brand marks:** Retain `public/favicon.svg` and the `Three Knight Storage` naming identity unless explicitly replaced in a later redesign.

## Evidence on Hand

- **Live domain data:** Facility listings, unit availability, pricing policies, agreements, invoices, inspections, and audit records are served dynamically by the backend API.
- **Localization copy:** Existing Vietnamese and English UI strings in `src/locales/translations.js`.
- **Static fallback assets:** App icons in `public/favicon.svg` and `public/icons.svg`; placeholder unit/facility photography and avatar fallbacks in `src/constants/assets.js` (external stock URLs, not verified first-party facility photography).
- **Absences (do not fabricate):** No verified customer testimonials, third-party press quotes, published case studies, SLA guarantees, or audited occupancy/customer-count metrics are on hand. Future surfaces must not invent social proof, testimonials, or unverified facility claims.

## Product Principles

1. **Zero-counter self-service with verifiable handoffs:** Customers book, pay, and access units digitally, while physical milestones (check-in handover, move-out inspection, refund payout) remain explicitly documented and verifiable.
2. **Clear status before friction:** Access restrictions (overdue PIN lock, missing CCCD/phone, pending inspection) must state the exact cause and immediate next action clearly in both Vietnamese and English.
3. **One truth across customer and operations:** Unit status, PIN access state, invoices, and inspection deductions flow from the same underlying agreement lifecycle so renters, staff, and managers never act on conflicting records.
4. **Field-ready mobile ergonomics for on-site moments:** On-site workflows—QR Gate Pass, PIN management, QR check-in scanning, and unit inspections—must stay fast, legible, and thumb-friendly on mobile screens.
5. **Accountable multi-facility governance:** Financial adjustments, damage charges, deposit refunds, transfers, and role changes require explicit approval trails and audit visibility.

## Accessibility & Inclusion

- **Target standard:** WCAG 2.1 Level AA across both customer-facing and internal operations portals (keyboard operability, clear focus indicators, accessible labels/alerts, and compliant color contrast).
- **Bilingual parity:** All critical alerts, status badges, error messages, and interactive controls must be understandable in both Vietnamese and English without untranslated blockers.
- **Mobile & field usability:** Touch targets and scannable layouts must accommodate on-site phone usage for QR/PIN access and staff inspection tasks.
