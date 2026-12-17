export type ProductStatus = 'published' | 'draft' | 'archived';

export type OrderStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Processing'
  | 'In Transit'
  | 'Delivered'
  | 'Cancelled'
  | 'Refunded';

export type PaymentStatus = 'Pending' | 'Paid' | 'Failed' | 'Refunded';

export type PaymentGateway = 'Paystack' | 'Flutterwave';

export type PaymentMethod = 'Card' | 'Bank Transfer' | 'USSD';

export type StaffRole = 'owner' | 'manager' | 'order_officer' | 'content_officer';

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  subcategories: string[];
  sortOrder: number;
  active: boolean;
  updatedAt?: unknown;
}

export interface Vendor {
  id: string;
  name: string;
  slug: string;
  tagline: string;
  description: string;
  location: string;
  monogram: string;
  fulfilmentWindow: string;
  agreementSigned: boolean;
  verified: boolean;
  active: boolean;
  updatedAt?: unknown;
}

export interface Product {
  id: string;
  slug: string;
  sku: string;
  name: string;
  categoryId: string;
  subcategory: string;
  vendorId: string;
  description: string;
  vendorBasePrice: number;
  markupPercent: number;
  price: number;
  compareAtPrice?: number;
  stock: number;
  images: string[];
  sizes: string[];
  colours: string[];
  models: string[];
  featured: boolean;
  status: ProductStatus;
  youtubeUrl?: string;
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
  productId: string;
  slug: string;
  name: string;
  sku: string;
  vendorId: string;
  categoryId: string;
  price: number;
  quantity: number;
  image: string;
  selectedSize?: string;
  selectedColour?: string;
  selectedModel?: string;
}

export interface OrderLineItem {
  productId: string;
  name: string;
  sku: string;
  vendorId: string;
  categoryId: string;
  price: number;
  quantity: number;
  variantSummary: string;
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
  deliveryAddress: string;
  deliveryLandmark: string;
  items: OrderLineItem[];
  subtotal: number;
  deliveryFee: number;
  discountAmount: number;
  promoCode: string;
  total: number;
  paymentGateway: PaymentGateway;
  paymentMethod: PaymentMethod;
  paymentReference: string;
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  refundNote: string;
  refundApprovedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  isLocalGuest?: boolean;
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

export type AppView =
  | 'home'
  | 'shop'
  | 'product'
  | 'vendors'
  | 'vendor-detail'
  | 'orders'
  | 'help'
  | 'admin';

export const VALIDATION = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  SLUG_PATTERN: /^[a-z0-9-]+$/,
  ORDER_NUMBER_PATTERN: /^GLM-[0-9]{4}-[A-Z0-9]{4,8}$/,
  PROMO_CODE_PATTERN: /^[A-Z0-9_-]+$/,
  MAX_PRODUCT_NAME: 120,
  MAX_DESCRIPTION: 1200,
  MAX_IMAGES: 6,
  MAX_VARIANTS: 10,
  MAX_SUBCATEGORIES: 12,
  MAX_ADDRESS_STREET: 200,
  MAX_LANDMARK: 160,
  MAX_REFUND_NOTE: 300,
  BOOTSTRAP_OWNER_EMAIL: 'okafordesmond07@gmail.com',
  SUPPORT_WHATSAPP_NUMBER: '2348095550192',
};

export function formatNaira(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `₦${safe.toLocaleString('en-NG')}`;
}

export function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 80) || 'item'
  );
}

export function generateOrderNumber(): string {
  const year = new Date().getFullYear();
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i += 1) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `GLM-${year}-${code}`;
}

export function formatTimestamp(value: unknown): string {
  if (!value) return 'Just now';
  if (typeof value === 'string') {
    const dt = new Date(value);
    if (!Number.isNaN(dt.getTime())) {
      return dt.toLocaleDateString('en-NG', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    }
    return value;
  }
  if (
    typeof value === 'object' &&
    value !== null &&
    'toDate' in value &&
    typeof (value as { toDate: () => Date }).toDate === 'function'
  ) {
    const dt = (value as { toDate: () => Date }).toDate();
    return dt.toLocaleDateString('en-NG', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  return 'Just now';
}

export function buildWhatsAppUrl(message: string): string {
  return `https://wa.me/${VALIDATION.SUPPORT_WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}

export async function compressImageFile(file: File, maxWidth = 720, quality = 0.72): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Unsupported image format.'));
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
