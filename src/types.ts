export type StaffRole =
  | 'super_admin'
  | 'manager'
  | 'product_manager'
  | 'order_officer'
  | 'vendor'
  | 'reseller'
  | 'customer';

export type ProductStatus =
  | 'Draft'
  | 'Pending Approval'
  | 'Approved'
  | 'Rejected'
  | 'Archived';

export type VendorStatus = 'pending' | 'active' | 'suspended';

export type ResellerModel = 'commission' | 'margin';

export type ResellerStatus = 'active' | 'suspended';

export type OrderStatus =
  | 'Pending Payment'
  | 'Paid'
  | 'Processing'
  | 'Ready for Dispatch'
  | 'Shipped'
  | 'Delivered'
  | 'Cancelled'
  | 'Refund Requested'
  | 'Refunded';

export type PaymentStatus = 'Pending' | 'Paid' | 'Failed' | 'Refunded';

export type PaymentMethod = 'Card' | 'Bank Transfer' | 'USSD';

export type CommissionStatus = 'pending' | 'approved' | 'paid' | 'rejected';

export type PayoutStatus = 'pending' | 'approved' | 'paid' | 'rejected';

export type ViewRoute =
  | 'home'
  | 'shop'
  | 'product'
  | 'vendors'
  | 'resellers'
  | 'orders'
  | 'help'
  | 'admin';

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  image: string;
  subcategories: string[];
  featured: boolean;
  sortOrder: number;
  active: boolean;
  updatedAt?: unknown;
}

export interface Vendor {
  id: string;
  ownerUid: string;
  name: string;
  slug: string;
  tagline: string;
  description: string;
  location: string;
  monogram: string;
  fulfilmentWindow: string;
  commissionPercent: number;
  status: VendorStatus;
  agreementSigned: boolean;
  verified: boolean;
  active: boolean;
  updatedAt?: unknown;
}

export interface Reseller {
  id: string;
  ownerUid: string;
  displayName: string;
  email: string;
  phone: string;
  referralCode: string;
  model: ResellerModel;
  bankDetails: string;
  status: ResellerStatus;
  totalEarned: number;
  pendingBalance: number;
  paidOutTotal: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ResellerCode {
  code: string;
  resellerId: string;
  ownerUid: string;
  model: ResellerModel;
  active: boolean;
  updatedAt?: unknown;
}

export interface ProductVariant {
  id: string;
  sku: string;
  label: string;
  attributes: Record<string, string>;
  stock: number;
  priceAdjustment: number;
  available: boolean;
  image?: string;
}

export interface ProductSpec {
  key: string;
  value: string;
}

export interface Product {
  id: string;
  slug: string;
  sku: string;
  name: string;
  brand: string;
  categoryId: string;
  subcategory: string;
  vendorId: string;
  vendorName: string;
  vendorOwnerUid: string;
  description: string;
  vendorBasePrice: number;
  markupPercent: number;
  price: number;
  compareAtPrice: number;
  resellerCommissionPercent: number;
  resellerApprovedPrice: number;
  stock: number;
  lowStockThreshold: number;
  images: string[];
  variants: ProductVariant[];
  specs: ProductSpec[];
  weightKg: number;
  dimensions: string;
  featured: boolean;
  trending: boolean;
  status: ProductStatus;
  rejectionReason: string;
  averageRating: number;
  reviewCount: number;
  youtubeUrl: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DeliveryZone {
  id: string;
  name: string;
  areas: string;
  fee: number;
  eta: string;
  active: boolean;
  sortOrder: number;
  updatedAt?: unknown;
}

export interface Promotion {
  id: string;
  code: string;
  title: string;
  description: string;
  discountType: 'percent' | 'flat';
  discountValue: number;
  minOrderAmount: number;
  active: boolean;
  isHeroBanner: boolean;
  bannerHeadline: string;
  bannerSubtext: string;
  bannerCtaLabel: string;
  updatedAt?: unknown;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  phone: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SavedAddress {
  id: string;
  userId: string;
  label: string;
  recipientName: string;
  phone: string;
  zoneId: string;
  street: string;
  city: string;
  landmark: string;
  isDefault: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StaffMember {
  uid: string;
  email: string;
  displayName: string;
  role: StaffRole;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CartItem {
  key: string;
  productId: string;
  slug: string;
  name: string;
  sku: string;
  categoryId: string;
  vendorId: string;
  vendorName: string;
  vendorOwnerUid: string;
  price: number;
  image: string;
  quantity: number;
  stock: number;
  variantId: string;
  variantLabel: string;
}

export interface OrderItemSnapshot {
  productId: string;
  variantId: string;
  sku: string;
  name: string;
  vendorId: string;
  vendorName: string;
  vendorOwnerUid: string;
  categoryId: string;
  unitPrice: number;
  vendorBasePrice: number;
  quantity: number;
  variantSummary: string;
  image: string;
}

export interface OrderTimelineEntry {
  status: OrderStatus;
  note: string;
  timestamp: string;
  actor: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerUid: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  deliveryZoneId: string;
  deliveryZoneName: string;
  deliveryState: string;
  deliveryCity: string;
  deliveryAddress: string;
  deliveryLandmark: string;
  items: OrderItemSnapshot[];
  vendorIds: string[];
  vendorOwnerUids: string[];
  subtotal: number;
  deliveryFee: number;
  discountAmount: number;
  promoCode: string;
  total: number;
  resellerCode: string;
  resellerId: string;
  resellerCommissionAmount: number;
  paymentGateway: 'Paystack';
  paymentMethod: PaymentMethod;
  paymentReference: string;
  paymentVerificationSource: string;
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  timeline: OrderTimelineEntry[];
  refundNote: string;
  refundApprovedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OrderTracking {
  orderNumber: string;
  orderId: string;
  customerUid: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  deliveryZoneName: string;
  deliveryEta: string;
  itemCount: number;
  total: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ProductReview {
  id: string;
  productId: string;
  userId: string;
  authorName: string;
  rating: number;
  comment: string;
  approved: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Wishlist {
  userId: string;
  productIds: string[];
  updatedAt?: unknown;
}

export interface Commission {
  id: string;
  orderId: string;
  orderNumber: string;
  resellerId: string;
  resellerOwnerUid: string;
  customerUid: string;
  referralCode: string;
  model: ResellerModel;
  orderTotal: number;
  commissionAmount: number;
  status: CommissionStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Payout {
  id: string;
  payeeUid: string;
  payeeType: 'reseller' | 'vendor';
  payeeName: string;
  amount: number;
  bankDetails: string;
  status: PayoutStatus;
  note: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface NotificationItem {
  id: string;
  recipientUid: string;
  title: string;
  body: string;
  read: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AuditLog {
  id: string;
  actorUid: string;
  actorEmail: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  createdAt?: unknown;
}

export interface MarketplaceSettings {
  id: string;
  storeName: string;
  supportWhatsApp: string;
  supportEmail: string;
  defaultResellerCommissionPercent: number;
  allowGuestCheckout: boolean;
  updatedAt?: unknown;
}

export const ORDER_STATUS_SEQUENCE: OrderStatus[] = [
  'Pending Payment',
  'Paid',
  'Processing',
  'Ready for Dispatch',
  'Shipped',
  'Delivered',
];

export const ALL_ORDER_STATUSES: OrderStatus[] = [
  'Pending Payment',
  'Paid',
  'Processing',
  'Ready for Dispatch',
  'Shipped',
  'Delivered',
  'Cancelled',
  'Refund Requested',
  'Refunded',
];

export const VALIDATION = {
  ID_REGEX: /^[a-zA-Z0-9_-]{1,128}$/,
  SLUG_REGEX: /^[a-z0-9-]{2,100}$/,
  ORDER_NUMBER_REGEX: /^GLM-[0-9]{4}-[A-Z0-9]{4,8}$/,
  REFERRAL_CODE_REGEX: /^[A-Z0-9_-]{4,24}$/,
  PROMO_CODE_REGEX: /^[A-Z0-9_-]{2,32}$/,
  PHONE_REGEX: /^[+0-9\s()-]{7,30}$/,
  EMAIL_REGEX: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
};

export function formatNaira(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `₦${safe.toLocaleString('en-NG')}`;
}

export function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 90) || 'item'
  );
}

export function generateOrderNumber(): string {
  const year = new Date().getFullYear();
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i += 1) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `GLM-${year}-${suffix}`;
}

export function getEffectiveProductStock(product: Product, variantId?: string): number {
  if (variantId && product.variants.length > 0) {
    const matched = product.variants.find((v) => v.id === variantId);
    if (!matched || !matched.available) return 0;
    return Math.max(0, Number(matched.stock || 0));
  }
  if (product.variants.length > 0) {
    const activeTotal = product.variants
      .filter((v) => v.available)
      .reduce((sum, v) => sum + Math.max(0, Number(v.stock || 0)), 0);
    return activeTotal > 0 ? activeTotal : Math.max(0, Number(product.stock || 0));
  }
  return Math.max(0, Number(product.stock || 0));
}

export function getEffectiveProductPrice(product: Product, variantId?: string): number {
  const base = Math.max(0, Number(product.price || 0));
  if (variantId && product.variants.length > 0) {
    const matched = product.variants.find((v) => v.id === variantId);
    if (matched) {
      return Math.max(0, Math.round(base + Number(matched.priceAdjustment || 0)));
    }
  }
  return Math.round(base);
}

export function formatTimestamp(ts: unknown): string {
  if (!ts) return 'Just now';
  if (typeof ts === 'string') {
    const d = new Date(ts);
    return Number.isNaN(d.getTime())
      ? ts
      : d.toLocaleDateString('en-NG', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        });
  }
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts && typeof (ts as { toDate: () => Date }).toDate === 'function') {
    const d = (ts as { toDate: () => Date }).toDate();
    return d.toLocaleDateString('en-NG', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  if (typeof ts === 'object' && ts !== null && 'seconds' in ts) {
    const d = new Date(Number((ts as { seconds: number }).seconds) * 1000);
    return d.toLocaleDateString('en-NG', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  return 'Just now';
}

export function buildWhatsAppUrl(message: string, phoneNumber = '2348004548827'): string {
  const digits = phoneNumber.replace(/[^0-9]/g, '') || '2348004548827';
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

