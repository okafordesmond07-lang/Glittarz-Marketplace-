import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  LAUNCH_CATEGORIES,
  LAUNCH_DELIVERY_ZONES,
  LAUNCH_PRODUCTS,
  LAUNCH_PROMOTIONS,
  LAUNCH_VENDORS,
} from '../data/launchCatalog';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  Category,
  DeliveryZone,
  Order,
  OrderStatus,
  OrderTracking,
  PaymentStatus,
  Product,
  Promotion,
  SavedAddress,
  StaffMember,
  StaffRole,
  UserProfile,
  VALIDATION,
  Vendor,
} from '../types';

export interface StorefrontSnapshot {
  categories: Category[];
  vendors: Vendor[];
  products: Product[];
  deliveryZones: DeliveryZone[];
  promotions: Promotion[];
  fromFirestore: boolean;
}

export async function fetchStorefrontCatalog(isStaffMode = false): Promise<StorefrontSnapshot> {
  try {
    const catQuery = isStaffMode
      ? query(collection(db, 'categories'), limit(50))
      : query(collection(db, 'categories'), where('active', '==', true), limit(50));

    const venQuery = isStaffMode
      ? query(collection(db, 'vendors'), limit(50))
      : query(collection(db, 'vendors'), where('active', '==', true), limit(50));

    const prodQuery = isStaffMode
      ? query(collection(db, 'products'), limit(100))
      : query(collection(db, 'products'), where('status', '==', 'published'), limit(100));

    const zoneQuery = isStaffMode
      ? query(collection(db, 'deliveryZones'), limit(30))
      : query(collection(db, 'deliveryZones'), where('active', '==', true), limit(30));

    const promoQuery = isStaffMode
      ? query(collection(db, 'promotions'), limit(30))
      : query(collection(db, 'promotions'), where('active', '==', true), limit(30));

    const [catSnap, venSnap, prodSnap, zoneSnap, promoSnap] = await Promise.all([
      getDocs(catQuery),
      getDocs(venQuery),
      getDocs(prodQuery),
      getDocs(zoneQuery),
      getDocs(promoQuery),
    ]);

    const hasCloudData =
      prodSnap.size > 0 || catSnap.size > 0 || venSnap.size > 0 || zoneSnap.size > 0;
    if (!hasCloudData) {
      return {
        categories: LAUNCH_CATEGORIES,
        vendors: LAUNCH_VENDORS,
        products: LAUNCH_PRODUCTS,
        deliveryZones: LAUNCH_DELIVERY_ZONES,
        promotions: LAUNCH_PROMOTIONS,
        fromFirestore: false,
      };
    }

    const categories = (
      catSnap.size > 0
        ? catSnap.docs.map((d) => d.data() as Category)
        : LAUNCH_CATEGORIES
    ).sort((a, b) => a.sortOrder - b.sortOrder);

    const vendors = venSnap.docs.map((d) => d.data() as Vendor);

    const products = prodSnap.docs.map((d) => d.data() as Product);

    const deliveryZones = (
      zoneSnap.size > 0
        ? zoneSnap.docs.map((d) => d.data() as DeliveryZone)
        : LAUNCH_DELIVERY_ZONES
    ).sort((a, b) => a.sortOrder - b.sortOrder);

    const promotions =
      promoSnap.size > 0
        ? promoSnap.docs.map((d) => d.data() as Promotion)
        : LAUNCH_PROMOTIONS;

    return {
      categories,
      vendors,
      products,
      deliveryZones,
      promotions,
      fromFirestore: true,
    };
  } catch (error) {
    console.warn('Falling back to base marketplace configuration:', error);
    return {
      categories: LAUNCH_CATEGORIES,
      vendors: LAUNCH_VENDORS,
      products: LAUNCH_PRODUCTS,
      deliveryZones: LAUNCH_DELIVERY_ZONES,
      promotions: LAUNCH_PROMOTIONS,
      fromFirestore: false,
    };
  }
}

export async function checkSeedSentinel(): Promise<boolean> {
  const path = 'meta/launch_seed';
  try {
    const snap = await getDoc(doc(db, 'meta', 'launch_seed'));
    return snap.exists() && snap.data()?.seeded === true;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

/**
 * Guarded one-time action triggered explicitly by Owner/Admin inside Admin Dashboard.
 * Initializes the 12 starting categories, 6 Nigerian delivery zones, and hero banner in Firestore.
 */
export async function syncLaunchCatalogToFirestore(uid: string): Promise<void> {
  const path = 'meta/launch_seed';
  try {
    const batch = writeBatch(db);
    const now = serverTimestamp();

    for (const cat of LAUNCH_CATEGORIES) {
      batch.set(doc(db, 'categories', cat.id), { ...cat, updatedAt: now });
    }
    for (const zone of LAUNCH_DELIVERY_ZONES) {
      batch.set(doc(db, 'deliveryZones', zone.id), { ...zone, updatedAt: now });
    }
    for (const promo of LAUNCH_PROMOTIONS) {
      batch.set(doc(db, 'promotions', promo.id), { ...promo, updatedAt: now });
    }

    batch.set(doc(db, 'meta', 'launch_seed'), {
      seeded: true,
      seededBy: uid,
      updatedAt: now,
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function resolveUserStaffRole(
  uid: string,
  email: string | null,
  emailVerified: boolean,
): Promise<StaffRole | null> {
  if (emailVerified && email?.toLowerCase() === VALIDATION.BOOTSTRAP_OWNER_EMAIL) {
    return 'owner';
  }
  const path = `staff/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'staff', uid));
    if (!snap.exists()) return null;
    const data = snap.data() as StaffMember;
    return data.active ? data.role : null;
  } catch {
    return null;
  }
}

export async function ensureUserProfile(
  uid: string,
  displayName: string,
  email: string,
): Promise<UserProfile> {
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }
    const profile: UserProfile = {
      uid,
      displayName: (displayName || 'Customer').slice(0, 100),
      email: (email || '').slice(0, 120),
      phone: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, profile);
    return profile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserProfile(
  uid: string,
  displayName: string,
  phone: string,
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: displayName.trim().slice(0, 100),
      phone: phone.trim().slice(0, 30),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchSavedAddresses(uid: string): Promise<SavedAddress[]> {
  const path = `users/${uid}/addresses`;
  try {
    const snap = await getDocs(query(collection(db, 'users', uid, 'addresses'), limit(20)));
    return snap.docs.map((d) => d.data() as SavedAddress);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCustomerAddress(
  uid: string,
  address: Omit<SavedAddress, 'userId' | 'createdAt' | 'updatedAt'>,
): Promise<void> {
  const path = `users/${uid}/addresses/${address.id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'addresses', address.id), {
      ...address,
      userId: uid,
      label: address.label.trim().slice(0, 40),
      recipientName: address.recipientName.trim().slice(0, 100),
      phone: address.phone.trim().slice(0, 30),
      street: address.street.trim().slice(0, VALIDATION.MAX_ADDRESS_STREET),
      city: address.city.trim().slice(0, 80),
      landmark: address.landmark.trim().slice(0, VALIDATION.MAX_LANDMARK),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCustomerAddress(uid: string, addressId: string): Promise<void> {
  const path = `users/${uid}/addresses/${addressId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'addresses', addressId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Atomically writes both /orders/{orderId} and PII-free /orderTracking/{orderNumber}
 * in a single batch so Firestore existsAfter() security invariants always pass.
 */
export async function createCloudOrder(
  order: Omit<Order, 'createdAt' | 'updatedAt' | 'isLocalGuest'>,
  deliveryEta: string,
): Promise<void> {
  const path = `orders/${order.id}`;
  try {
    const batch = writeBatch(db);
    const now = serverTimestamp();

    batch.set(doc(db, 'orders', order.id), {
      ...order,
      customerName: order.customerName.trim().slice(0, 100),
      customerEmail: order.customerEmail.trim().slice(0, 120),
      customerPhone: order.customerPhone.trim().slice(0, 30),
      deliveryAddress: order.deliveryAddress.trim().slice(0, 260),
      deliveryLandmark: order.deliveryLandmark.trim().slice(0, 160),
      promoCode: order.promoCode.trim().slice(0, 32),
      refundNote: '',
      refundApprovedBy: '',
      createdAt: now,
      updatedAt: now,
    });

    const itemCount = order.items.reduce((sum, item) => sum + item.quantity, 0);
    batch.set(doc(db, 'orderTracking', order.orderNumber), {
      orderNumber: order.orderNumber,
      orderId: order.id,
      customerUid: order.customerUid,
      status: order.status,
      paymentStatus: order.paymentStatus,
      deliveryZoneName: order.deliveryZoneName,
      deliveryEta: deliveryEta.slice(0, 60),
      itemCount: Math.max(1, Math.min(100, itemCount)),
      total: order.total,
      createdAt: now,
      updatedAt: now,
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchCustomerOrders(uid: string): Promise<Order[]> {
  const path = 'orders';
  try {
    const q = query(
      collection(db, 'orders'),
      where('customerUid', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(50),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Order);
  } catch (error) {
    // Fallback without orderBy if composite index is still building
    try {
      const fallbackQ = query(collection(db, 'orders'), where('customerUid', '==', uid), limit(50));
      const snap = await getDocs(fallbackQ);
      return snap.docs.map((d) => d.data() as Order);
    } catch (innerError) {
      handleFirestoreError(innerError || error, OperationType.LIST, path);
    }
  }
}

export async function fetchAllOrdersForStaff(): Promise<Order[]> {
  const path = 'orders';
  try {
    const q = query(collection(db, 'orders'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Order);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function lookupPublicOrderTracking(orderNumber: string): Promise<OrderTracking | null> {
  const normalized = orderNumber.trim().toUpperCase();
  if (!VALIDATION.ORDER_NUMBER_PATTERN.test(normalized)) {
    return null;
  }
  const path = `orderTracking/${normalized}`;
  try {
    const snap = await getDoc(doc(db, 'orderTracking', normalized));
    return snap.exists() ? (snap.data() as OrderTracking) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function updateOrderStatusAndTracking(
  order: Order,
  nextStatus: OrderStatus,
  nextPaymentStatus: PaymentStatus,
  refundNote?: string,
  refundApprovedBy?: string,
): Promise<void> {
  const path = `orders/${order.id}`;
  try {
    const batch = writeBatch(db);
    const now = serverTimestamp();

    const orderPatch: Record<string, unknown> = {
      status: nextStatus,
      paymentStatus: nextPaymentStatus,
      updatedAt: now,
    };
    if (typeof refundNote === 'string' && typeof refundApprovedBy === 'string') {
      orderPatch.refundNote = refundNote.trim().slice(0, VALIDATION.MAX_REFUND_NOTE);
      orderPatch.refundApprovedBy = refundApprovedBy.trim().slice(0, 120);
    }

    batch.update(doc(db, 'orders', order.id), orderPatch);
    batch.update(doc(db, 'orderTracking', order.orderNumber), {
      status: nextStatus,
      paymentStatus: nextPaymentStatus,
      updatedAt: now,
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cancelOwnPendingOrder(order: Order): Promise<void> {
  const path = `orders/${order.id}`;
  try {
    const batch = writeBatch(db);
    const now = serverTimestamp();
    batch.update(doc(db, 'orders', order.id), {
      status: 'Cancelled',
      updatedAt: now,
    });
    batch.update(doc(db, 'orderTracking', order.orderNumber), {
      status: 'Cancelled',
      updatedAt: now,
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// =========================================================================
// ADMIN MANAGEMENT OPERATIONS
// =========================================================================
export async function upsertProduct(product: Product, isNew: boolean): Promise<void> {
  const path = `products/${product.id}`;
  try {
    const now = serverTimestamp();
    const cleanPayload: Record<string, unknown> = {
      id: product.id,
      slug: product.slug.slice(0, 100),
      sku: product.sku.trim().slice(0, 40),
      name: product.name.trim().slice(0, VALIDATION.MAX_PRODUCT_NAME),
      categoryId: product.categoryId,
      subcategory: product.subcategory.trim().slice(0, 80),
      vendorId: product.vendorId,
      description: product.description.trim().slice(0, VALIDATION.MAX_DESCRIPTION),
      vendorBasePrice: Math.max(0, Math.round(product.vendorBasePrice)),
      markupPercent: Math.max(0, Math.min(500, Math.round(product.markupPercent))),
      price: Math.max(0, Math.round(product.price)),
      stock: Math.max(0, Math.round(product.stock)),
      images: product.images.slice(0, VALIDATION.MAX_IMAGES),
      sizes: product.sizes.slice(0, VALIDATION.MAX_VARIANTS),
      colours: product.colours.slice(0, VALIDATION.MAX_VARIANTS),
      models: product.models.slice(0, VALIDATION.MAX_VARIANTS),
      featured: Boolean(product.featured),
      status: product.status,
      updatedAt: now,
    };

    if (typeof product.compareAtPrice === 'number' && product.compareAtPrice > 0) {
      cleanPayload.compareAtPrice = Math.round(product.compareAtPrice);
    }
    if (product.youtubeUrl && product.youtubeUrl.trim().length > 0) {
      cleanPayload.youtubeUrl = product.youtubeUrl.trim().slice(0, 240);
    }

    if (isNew) {
      cleanPayload.createdAt = now;
      await setDoc(doc(db, 'products', product.id), cleanPayload);
    } else {
      const ref = doc(db, 'products', product.id);
      const existsSnap = await getDoc(ref);
      if (!existsSnap.exists()) {
        cleanPayload.createdAt = now;
        await setDoc(ref, cleanPayload);
      } else {
        const { id: _ignoreId, ...updateFields } = cleanPayload;
        await updateDoc(ref, updateFields);
      }
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function removeProduct(productId: string): Promise<void> {
  const path = `products/${productId}`;
  try {
    await deleteDoc(doc(db, 'products', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertCategory(category: Category): Promise<void> {
  const path = `categories/${category.id}`;
  try {
    const ref = doc(db, 'categories', category.id);
    const snap = await getDoc(ref);
    const payload = {
      id: category.id,
      name: category.name.trim().slice(0, 80),
      slug: category.slug.trim().slice(0, 80),
      description: category.description.trim().slice(0, 240),
      subcategories: category.subcategories.slice(0, VALIDATION.MAX_SUBCATEGORIES),
      sortOrder: Math.max(0, Math.min(999, Math.round(category.sortOrder))),
      active: Boolean(category.active),
      updatedAt: serverTimestamp(),
    };
    if (snap.exists()) {
      const { id: _id, ...fields } = payload;
      await updateDoc(ref, fields);
    } else {
      await setDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function upsertVendor(vendor: Vendor): Promise<void> {
  const path = `vendors/${vendor.id}`;
  try {
    const ref = doc(db, 'vendors', vendor.id);
    const snap = await getDoc(ref);
    const payload = {
      id: vendor.id,
      name: vendor.name.trim().slice(0, 100),
      slug: vendor.slug.trim().slice(0, 80),
      tagline: vendor.tagline.trim().slice(0, 140),
      description: vendor.description.trim().slice(0, 600),
      location: vendor.location.trim().slice(0, 80),
      monogram: vendor.monogram.trim().toUpperCase().slice(0, 4) || 'VN',
      fulfilmentWindow: vendor.fulfilmentWindow.trim().slice(0, 60),
      agreementSigned: Boolean(vendor.agreementSigned),
      verified: Boolean(vendor.verified),
      active: Boolean(vendor.active),
      updatedAt: serverTimestamp(),
    };
    if (snap.exists()) {
      const { id: _id, ...fields } = payload;
      await updateDoc(ref, fields);
    } else {
      await setDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function upsertDeliveryZone(zone: DeliveryZone): Promise<void> {
  const path = `deliveryZones/${zone.id}`;
  try {
    const ref = doc(db, 'deliveryZones', zone.id);
    const snap = await getDoc(ref);
    const payload = {
      id: zone.id,
      name: zone.name.trim().slice(0, 100),
      areas: zone.areas.trim().slice(0, 240),
      fee: Math.max(0, Math.round(zone.fee)),
      eta: zone.eta.trim().slice(0, 60),
      active: Boolean(zone.active),
      sortOrder: Math.max(0, Math.min(999, Math.round(zone.sortOrder))),
      updatedAt: serverTimestamp(),
    };
    if (snap.exists()) {
      const { id: _id, ...fields } = payload;
      await updateDoc(ref, fields);
    } else {
      await setDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function upsertPromotion(promo: Promotion): Promise<void> {
  const path = `promotions/${promo.id}`;
  try {
    const ref = doc(db, 'promotions', promo.id);
    const snap = await getDoc(ref);
    const payload = {
      id: promo.id,
      code: promo.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 32),
      title: promo.title.trim().slice(0, 100),
      description: promo.description.trim().slice(0, 240),
      discountType: promo.discountType,
      discountValue: Math.max(0, Math.round(promo.discountValue)),
      minOrderAmount: Math.max(0, Math.round(promo.minOrderAmount)),
      active: Boolean(promo.active),
      isHeroBanner: Boolean(promo.isHeroBanner),
      bannerHeadline: promo.bannerHeadline.trim().slice(0, 120),
      bannerSubtext: promo.bannerSubtext.trim().slice(0, 240),
      bannerCtaLabel: promo.bannerCtaLabel.trim().slice(0, 40),
      updatedAt: serverTimestamp(),
    };
    if (snap.exists()) {
      const { id: _id, ...fields } = payload;
      await updateDoc(ref, fields);
    } else {
      await setDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchStaffMembers(): Promise<StaffMember[]> {
  const path = 'staff';
  try {
    const snap = await getDocs(query(collection(db, 'staff'), limit(50)));
    return snap.docs.map((d) => d.data() as StaffMember);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function upsertStaffMember(member: Omit<StaffMember, 'createdAt' | 'updatedAt'>): Promise<void> {
  const path = `staff/${member.uid}`;
  try {
    const ref = doc(db, 'staff', member.uid);
    const snap = await getDoc(ref);
    const now = serverTimestamp();
    if (snap.exists()) {
      await updateDoc(ref, {
        email: member.email.trim().slice(0, 120),
        displayName: member.displayName.trim().slice(0, 100),
        role: member.role,
        active: Boolean(member.active),
        updatedAt: now,
      });
    } else {
      await setDoc(ref, {
        uid: member.uid.trim(),
        email: member.email.trim().slice(0, 120),
        displayName: member.displayName.trim().slice(0, 100),
        role: member.role,
        active: Boolean(member.active),
        createdAt: now,
        updatedAt: now,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
