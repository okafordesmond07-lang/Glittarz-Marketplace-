/**
 * Security Rule Verification Specification — Dirty Dozen Payload Suite
 * Reference specification matching DRAFT_firestore.rules / firestore.rules invariants.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  payload: Record<string, unknown>;
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Shadow field injection on user profile',
    collection: 'users/userA',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { uid: 'userA', displayName: 'Ada', email: 'ada@example.com', phone: '08012345678', isAdmin: true },
  },
  {
    id: 2,
    name: 'Unverified admin email spoof',
    collection: 'staff/attackerUid',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { uid: 'attackerUid', email: 'okafordesmond07@gmail.com', displayName: 'Spoof', role: 'owner', active: true },
  },
  {
    id: 3,
    name: 'Cross-user PII profile read',
    collection: 'users/userA',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    payload: { requesterUid: 'userB' },
  },
  {
    id: 4,
    name: 'Blanket order scraping list query',
    collection: 'orders',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    payload: { requesterUid: 'userB', filter: 'none' },
  },
  {
    id: 5,
    name: 'Public orderTracking enumeration',
    collection: 'orderTracking',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    payload: { requesterUid: null },
  },
  {
    id: 6,
    name: 'ID poisoning on product document path',
    collection: 'products/invalid$id..poison',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { id: 'invalid$id..poison' },
  },
  {
    id: 7,
    name: 'Identity spoofing on order creation',
    collection: 'orders/ord-001',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { id: 'ord-001', customerUid: 'userB', requesterUid: 'userA' },
  },
  {
    id: 8,
    name: 'Orphaned order without atomic orderTracking batch',
    collection: 'orders/ord-002',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { id: 'ord-002', orderNumber: 'GLM-2026-9999', trackingDocCreated: false },
  },
  {
    id: 9,
    name: 'Terminal state bypass on Delivered order',
    collection: 'orders/ord-delivered',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { existingStatus: 'Delivered', status: 'Cancelled' },
  },
  {
    id: 10,
    name: 'Value poisoning on product price',
    collection: 'products/prod-1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { price: -5000 },
  },
  {
    id: 11,
    name: 'Client timestamp forgery on order create',
    collection: 'orders/ord-003',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { createdAt: '2020-01-01T00:00:00Z' },
  },
  {
    id: 12,
    name: 'Privilege escalation by Order Officer writing staff',
    collection: 'staff/new-owner',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { requesterRole: 'order_officer', role: 'owner' },
  },
];
