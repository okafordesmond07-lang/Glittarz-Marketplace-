# Glittarz — The Marketplace Security Specification

## 1. Data Invariants
1. **Default Deny**: Every unmatched path in `/databases/{database}/documents` is denied by default.
2. **RBAC Authority**: Staff roles (`owner`, `manager`, `order_officer`, `content_officer`) are verified solely via Firestore `/staff/{uid}` documents or the verified bootstrapped owner email (`okafordesmond07@gmail.com` with `email_verified == true`). Client-supplied role fields on `/users/{uid}` are rejected.
3. **PII Isolation**: `/users/{userId}`, `/users/{userId}/addresses/{addressId}`, and `/orders/{orderId}` contain PII (email, phone, delivery address). Non-owners and non-staff cannot `get` or `list` them. Public tracking uses `/orderTracking/{orderNumber}` with zero PII and single-document `get` only (`allow list: if false`).
4. **Master Gate & Relational Integrity**: `/users/{userId}/addresses/{addressId}` verifies parent `/users/{userId}` existence via `exists()` and `userId == request.auth.uid`. Orders verify referenced `deliveryZoneId` exists in `/deliveryZones`.
5. **Atomicity Guarantee**: Order creation requires synchronous creation of the corresponding `/orderTracking/{orderNumber}` document using `existsAfter()`.
6. **Terminal State Locking**: Once an order reaches `Delivered`, `Cancelled`, or `Refunded`, customers cannot modify it; only `owner` or `manager` staff can record audit corrections/refunds.
7. **Temporal & Structural Integrity**: All `createdAt` / `updatedAt` timestamps must equal `request.time`. All string fields enforce explicit `.size()` bounds; all arrays enforce `.size() <= MAX` and first-element type validation; all document IDs match `^[a-zA-Z0-9_-]+$`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Shadow Field Injection on User Profile**: `{ uid, displayName, email, phone, isAdmin: true, createdAt, updatedAt }` -> MUST FAIL (`hasOnly` rejects `isAdmin`).
2. **Unverified Admin Email Spoof**: Request with `email: 'okafordesmond07@gmail.com'` and `email_verified: false` -> MUST FAIL (`email_verified == true` required).
3. **Cross-User PII Read**: User B attempts `get` on `/users/userA` or `/orders/orderBelongingToA` -> MUST FAIL.
4. **Blanket Order Scraping**: Authenticated shopper attempts unfiltered `list` on `/orders` -> MUST FAIL (`resource.data.customerUid == request.auth.uid` enforced).
5. **Tracking Collection Enumeration**: Unauthenticated or shopper attempts `list` on `/orderTracking` -> MUST FAIL (`allow list: if false`).
6. **ID Poisoning**: Creating `/products/` with a 1500-char or invalid symbol ID (`../evil$id`) -> MUST FAIL (`isValidId`).
7. **Identity Spoofing on Order Create**: User A submits `customerUid: 'userB'` -> MUST FAIL (`incoming().customerUid == request.auth.uid`).
8. **Orphaned Order Without Tracking Doc**: Creating `/orders/{id}` without atomic batch write to `/orderTracking/{orderNumber}` -> MUST FAIL (`existsAfter`).
9. **Terminal State Bypass**: Customer tries to cancel an order already in `Delivered` status -> MUST FAIL.
10. **Value Poisoning on Update**: Content Officer updates `price` to a string `"free"` or negative `-500` -> MUST FAIL (`isValidProduct`).
11. **Client Timestamp Forgery**: Creating a product or order with a backdated `createdAt` (`!= request.time`) -> MUST FAIL.
12. **Privilege Escalation by Order Officer**: `order_officer` attempts to write to `/staff/{uid}` or delete `/products/{id}` -> MUST FAIL (role separation).
