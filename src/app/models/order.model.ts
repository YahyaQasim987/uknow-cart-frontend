import { CartItem } from './product.model';

export type OrderStatus = 'placed' | 'confirmed' | 'processing' | 'courier_assigned' | 'shipped' | 'delivered' | 'cancelled' | 'returned' | 'expired';

export interface OrderPaymentProof {
  id: string;
  status: 'awaiting_proof' | 'verification_pending' | 'verified' | 'rejected' | 'expired';
  accountHolderName?: string;
  paymentPlatform?: string;
  transactionReference?: string;
  amount?: number;
  hasImage?: boolean;
  submittedAt?: string;
  rejectionReason?: string;
}

export type AdvancePaymentStatus = 'awaiting_proof' | 'verification_pending' | 'verified' | 'rejected' | 'expired';

/** One seller-wise advance-payment row. Each seller has their own bank details and proof. */
export interface AdvancePayment {
  id: string;
  adminId?: string;
  sellerName?: string;
  amountDue: number;
  amount?: number | null;
  status: AdvancePaymentStatus;
  bankName?: string;
  bankAccountTitle?: string;
  bankAccountNumber?: string;
  paymentPlatform?: string;
  accountHolderName?: string;
  transactionReference?: string;
  hasImage?: boolean;
  submittedAt?: string;
  verifiedAt?: string;
  rejectionReason?: string;
}

export interface OrderCustomer {
  name: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  postalCode?: string; // Postal Code (Zip Code)
}

export interface Order {
  id: string;
  createdAt: string;
  items: CartItem[];
  customer: OrderCustomer;
  paymentMethod: string;
  paymentStatus?: 'pending' | 'partially_paid' | 'paid' | 'failed' | 'refunded' | 'reversed' | 'disputed' | 'awaiting_proof' | 'proof_submitted' | 'verification_pending' | 'rejected' | 'verified' | 'expired';
  paymentReview?: boolean;
  paymentProof?: OrderPaymentProof;
  advancePayments?: AdvancePayment[];
  adminAdvancePayment?: AdvancePayment | null;
  advanceStatus?: AdvancePaymentStatus | null;
  customerDetailsLocked?: boolean;
  expiresAt?: string;
  orderStatus: OrderStatus;
  subtotal: number;
  shipping: number;
  total: number;
  advancePaymentDue?: number;
  codRemainingDue?: number;
  transactionReference?: string;
  accountHolderName?: string;
  paymentPlatform?: string;
  maxDeliveryDays?: number;
  deliverySpeed?: 'standard' | 'urgent'; // Standard vs Urgent Delivery
  urgentDeliveryFee?: number;
  trackingNumber: string;
  courierPartner?: string;
  courierStatusNote?: string; // e.g. "Parcel handed over to TCS Courier - in transit"
  deliveredAt?: string;
  notes?: string;
}
