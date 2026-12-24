/**
 * Security Rule Verification Specification — Multi-Vendor & Reseller Hardening Suite
 * Reference specification matching deployed firestore.rules invariants.
 */

export interface SecurityRuleTestCase {
  id: number;
  name: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  payload: Record<string, unknown>;
}

export const SECURITY_RULE_TEST_CASES: SecurityRuleTestCase[] = [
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
    name: 'Unverified admin email spoof on staff directory',
    collection: 'staff/attackerUid',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { uid: 'attackerUid', email: 'okafordesmond07@gmail.com', displayName: 'Spoof', role: 'super_admin', active: true },
  },
  {
    id: 3,
    name: 'Vendor self-approving a product directly as Approved',
    collection: 'products/vprod_001',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { id: 'vprod_001', vendorOwnerUid: 'vendorUid', status: 'Approved', price: 25000 },
  },
  {
    id: 4,
    name: 'Vendor self-activating storefront without admin review',
    collection: 'vendors/vendor-rogue',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { id: 'vendor-rogue', ownerUid: 'vendorUid', status: 'active', active: true, verified: true },
  },
  {
    id: 5,
    name: 'Negative inventory stock deduction attempt',
    collection: 'products/prod-001',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { stock: -3 },
  },
  {
    id: 6,
    name: 'Reseller self-referral commission fraud',
    collection: 'commissions/ord_self_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { id: 'ord_self_1', orderId: 'ord_self_1', resellerOwnerUid: 'userA', customerUid: 'userA' },
  },
  {
    id: 7,
    name: 'Duplicate commission creation with mismatched orderId',
    collection: 'commissions/comm_dup_2',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { id: 'comm_dup_2', orderId: 'ord_real_1', resellerOwnerUid: 'resellerA', customerUid: 'buyerB' },
  },
  {
    id: 8,
    name: 'Public enumeration of PII-free orderTracking collection',
    collection: 'orderTracking',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    payload: { requesterUid: null },
  },
  {
    id: 9,
    name: 'Blanket cross-user order scraping query',
    collection: 'orders',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    payload: { requesterUid: 'userB', filter: 'none' },
  },
  {
    id: 10,
    name: 'Orphaned order creation without atomic orderTracking batch',
    collection: 'orders/ord_orphan',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { id: 'ord_orphan', orderNumber: 'GLM-2026-AB12CD', trackingDocCreated: false },
  },
  {
    id: 11,
    name: 'Tampering with immutable audit logs',
    collection: 'auditLogs/log_123',
    operation: 'delete',
    expected: 'PERMISSION_DENIED',
    payload: { requesterRole: 'super_admin' },
  },
  {
    id: 12,
    name: 'Privilege escalation by Order Officer writing staff',
    collection: 'staff/new-admin',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { requesterRole: 'order_officer', role: 'super_admin' },
  },
];
