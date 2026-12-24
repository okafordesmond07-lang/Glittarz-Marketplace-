# Glittarz Marketplace Security Specification

## 1. Authentication & Role-Based Access Control (7 Roles)
- **Verified Identity**: All authenticated Firestore writes require `request.auth != null && request.auth.token.email_verified == true`.
- **Roles (`/staff/{uid}`)**:
  - `super_admin` (bootstrapped for `okafordesmond07@gmail.com`)
  - `manager`
  - `product_manager`
  - `order_officer`
  - `vendor`
  - `reseller`
  - `customer`
- **Default Deny**: Root wildcard `match /{document=**} { allow read, write: if false; }` prevents unauthorized fallback access.

## 2. Vendor & Product Approval Invariants
- Vendors registering via the Vendor Portal create `/vendors/{vendorId}` strictly in `status: 'pending'`, `active: false`, `verified: false`. Only `super_admin` or `manager` can activate or verify vendors.
- Vendors creating or editing products in `/products/{productId}` are strictly restricted to `status in ['Draft', 'Pending Approval']` and cannot self-approve, set `featured`/`trending`, or modify Glittarz public selling prices (`price`, `compareAtPrice`, `markupPercent`, `resellerCommissionPercent`).
- Public shoppers can only read `/products/{productId}` where `status == 'Approved'`.

## 3. Server-Side Checkout & Payment Verification
- Express `server.ts` exposes `POST /api/checkout/calculate`, which fetches authoritative product prices, variant adjustments, delivery zone fees, and active promotions directly from Firestore REST API (never trusting client-submitted totals).
- `POST /api/payments/paystack/initialize` and `POST /api/payments/paystack/verify` keep `PAYSTACK_SECRET_KEY` strictly server-side in `process.env`.
- `POST /api/webhooks/paystack` verifies `x-paystack-signature` over raw request bytes using HMAC-SHA512 and `crypto.timingSafeEqual`.

## 4. Transactional Inventory Integrity
- Stock deductions on `/products/{productId}` run inside Firestore `runTransaction` and are enforced in `firestore.rules` (`incoming().stock >= 0 && incoming().stock <= existing().stock`). Inventory can never go negative.

## 5. Reseller Anti-Fraud & Commission Integrity
- Commission documents in `/commissions/{commissionId}` must satisfy `commissionId == orderId` (preventing duplicate commissions per order) and `resellerOwnerUid != customerUid` (preventing self-referral abuse).
- Commission approvals and payout disbursements are restricted to `super_admin` and `manager`.

## 6. PII Isolation & Immutable Audit Logs
- `/orders/{orderId}` is isolated to `customerUid`, `vendorOwnerUids` (vendors supplying items in that order), and `order_officer`/`manager`/`super_admin`.
- `/orderTracking/{orderNumber}` exposes strictly PII-free fulfilment progress via single-document `get` only (`allow list: if false`).
- `/auditLogs/{logId}` is append-only (`allow update, delete: if false`) and readable only by `super_admin`/`manager`.
