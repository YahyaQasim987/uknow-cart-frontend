import { Injectable, inject } from '@angular/core';
import { Order } from '../models/order.model';
import { SettingsService } from './settings.service';
import { ApiService } from './api.service';
import { normalizeMediaUrl } from '../interceptors/media-url.interceptor';

export interface WhatsappImageShareOptions {
  /** Text-only message that is still sent in the wa.me fallback. */
  message: string;
  /** Attach the private payment proof screenshot (loaded through the authenticated API). */
  includePaymentProof?: boolean;
  /** Max product images to attach (primary + extras). Defaults to 3. */
  maxImages?: number;
}

export interface WhatsappImageShareResult {
  outcome: 'shared' | 'cancelled' | 'downloaded' | 'text-only';
  whatsappUrl: string;
  imageCount: number;
  downloadedCount: number;
  skippedCount: number;
}

@Injectable({
  providedIn: 'root'
})
export class WhatsappService {
  private settingsService = inject(SettingsService);
  private api = inject(ApiService);

  get defaultAdminPhone(): string {
    const raw = this.settingsService.settings().whatsappNumber || '923002232038';
    return raw.replace(/[^0-9]/g, '');
  }

  generateOrderWhatsAppMessage(order: Order): string {
    const itemsList = order.items.map((it, idx) => {
      const p = it.product;
      const subtotal = (it.unitPriceSnapshot ?? p.price) * it.quantity;
      return `📦 Item #${idx + 1}: ${p.name}
▫️ SKU: ${this.itemSku(it)} | Qty: ${it.quantity} x Rs. ${(it.unitPriceSnapshot ?? p.price).toLocaleString()} = Rs. ${subtotal.toLocaleString()}
▫️ Delivery: ${p.deliveryDays || 3} Din Baad`;
    }).join('\n\n');

    return `🚨 *NEW CUSTOMER ORDER - U-KNOW CART* 🛍️
━━━━━━━━━━━━━━━━━━━━━━━━
📋 *Order ID:* #${order.id}
⏱️ *Status:* 🟡 PENDING DISPATCH
📅 *Date:* ${new Date(order.createdAt).toLocaleDateString()}

👤 *CUSTOMER:*
• Name: *${order.customer.name}*
• Phone: ${order.customer.phone}
• City: ${order.customer.city}
• Address: ${order.customer.address}

🛒 *ITEMS:*
${itemsList}

💰 *PAYMENT SUMMARY:*
• Subtotal: Rs. ${order.subtotal.toLocaleString()}
• Cash on Delivery Due: Rs. ${order.total.toLocaleString()}
• Total Order Value: *Rs. ${order.total.toLocaleString()}*`;
  }

  getStatusLabel(status: string): string {
    switch (status) {
      case 'placed': return 'Order Placed';
      case 'confirmed': return 'Order Confirmed';
      case 'processing': return 'Packing & Processing';
      case 'courier_assigned': return 'Courier Assigned';
      case 'shipped': return 'Shipped to Courier';
      case 'delivered': return 'Delivered';
      case 'cancelled': return 'Cancelled';
      default: return status;
    }
  }

  /** SKU of the purchased option, falling back to the parent product SKU then "N/A". */
  itemSku(item: Order['items'][number]): string {
    return item.selectedVariant?.sku || item.product?.sku || 'N/A';
  }

  generateStatusWhatsAppMessage(order: Order): string {
    const statusText = this.getStatusLabel(order.orderStatus);
    const courierInfo = order.courierPartner ? `\n🚚 *Courier:* ${order.courierPartner}` : '';
    const trackingInfo = order.trackingNumber ? `\n🔎 *Tracking number:* ${order.trackingNumber}` : '';
    const itemsList = order.items.map((item, index) => {
      const variant = item.selectedVariant?.name ? ` (${item.selectedVariant.name})` : '';
      return `${index + 1}. *${item.product.name}*${variant}\n   SKU: ${this.itemSku(item)} | Qty: ${item.quantity} | Rs. ${(item.unitPriceSnapshot ?? item.product.price).toLocaleString()}`;
    }).join('\n');

    return `🏛️ *U-KNOW CART LUXURY BOUTIQUE*
━━━━━━━━━━━━━━━━━━━━━━━━
Dear *${order.customer.name}*,

Here is your order status update:
📊 *Status:* ${statusText}
📋 *Order ID:* #${order.id}${courierInfo}${trackingInfo}

💰 *Invoice Total:* Rs. ${order.total.toLocaleString()}
${order.codRemainingDue ? `💵 *COD Remaining on Delivery:* Rs. ${order.codRemainingDue.toLocaleString()}` : '✅ *Payment:* Paid / Settled'}
📍 *Delivery City:* ${order.customer.city}

🛍️ *Order items:*
${itemsList || 'Order details are unavailable.'}

Feel free to contact us if you have any questions.
Thank you for shopping with U-KNOW CART! ✨`;
  }

  /** Status update + full invoice breakdown (replaces the old Full Invoice button). */
  generateInvoiceWhatsAppMessage(order: Order): string {
    const statusText = this.getStatusLabel(order.orderStatus);
    const courierInfo = order.courierPartner ? `\n🚚 *Courier:* ${order.courierPartner}` : '';
    const trackingInfo = order.trackingNumber ? `\n🔎 *Tracking number:* ${order.trackingNumber}` : '';
    const itemsList = order.items.map((item, index) => {
      const variant = item.selectedVariant?.name ? ` (${item.selectedVariant.name})` : '';
      const unit = item.unitPriceSnapshot ?? item.selectedVariant?.price ?? item.product.price;
      return `${index + 1}. *${item.product.name}*${variant}\n   SKU: ${this.itemSku(item)} | Qty: ${item.quantity} x Rs. ${unit.toLocaleString()} = Rs. ${(unit * item.quantity).toLocaleString()}`;
    }).join('\n');
    const advanceLine = order.advancePaymentDue
      ? `\n💳 *Advance:* Rs. ${order.advancePaymentDue.toLocaleString()} | 💵 *COD on delivery:* Rs. ${(order.codRemainingDue || 0).toLocaleString()}`
      : `\n✅ *Payment:* Cash on Delivery`;

    return `🏛️ *U-KNOW CART ORDER INVOICE*
━━━━━━━━━━━━━━━━━━━━━━━━
Dear *${order.customer.name}*,

📋 *Order ID:* #${order.id}
📊 *Status:* ${statusText}${courierInfo}${trackingInfo}
📅 *Date:* ${new Date(order.createdAt).toLocaleDateString()}

📍 *Delivery address:*
${order.customer.address}
${order.customer.city}${order.customer.postalCode ? ' - ' + order.customer.postalCode : ''}
📞 ${order.customer.phone}

🛍️ *Order items:*
${itemsList || 'Order details are unavailable.'}

💰 *PAYMENT SUMMARY:*
• Subtotal: Rs. ${order.subtotal.toLocaleString()}
• Delivery: Rs. ${(order.shipping || 0).toLocaleString()}${advanceLine}
• *Total Invoice Amount: Rs. ${order.total.toLocaleString()}*

Thank you for shopping with U-KNOW CART! ✨`;
  }

  normalizeWhatsAppPhone(phone: string): string {
const digits = phone.replace(/\D/g, '');
if (digits.startsWith('00')) return digits.slice(2);
if (/^0[0-9]{10}$/.test(digits)) return `92${digits.slice(1)}`;
if (/^3[0-9]{9}$/.test(digits)) return `92${digits}`;
return digits;
  }

  getWhatsAppUrl(phone: string, message: string): string {
const cleanPhone = this.normalizeWhatsAppPhone(phone);
if (cleanPhone.length < 8 || cleanPhone.length > 15) return '';
return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
  }

  // ==========================================
  // IMAGE-AWARE SHARING
  // ==========================================

  /**
   * The payment proof screenshot that the current admin may attach, if any.
   * Only proofs flagged with `hasImage` are considered.
   */
  getPaymentProofForShare(order: Order): { id: string } | null {
    const candidates = [order.adminAdvancePayment, order.paymentProof];
    const proof = candidates.find(candidate => candidate?.hasImage && candidate.id);
    return proof ? { id: proof.id } : null;
  }

  /** Primary product image first, then up to (maxImages - 1) additional ones. */
  collectOrderImageUrls(order: Order, maxImages = 3): string[] {
    const urls: string[] = [];
    const push = (value?: string) => {
      if (typeof value !== 'string') return;
      const trimmed = value.trim();
      if (!trimmed || /^(blob|data):/i.test(trimmed)) return;
      if (urls.includes(trimmed)) return;
      urls.push(trimmed);
    };

    for (const item of order.items || []) {
      const variant = item.selectedVariant;
      if (variant) {
        (variant.images || []).forEach(push);
        push(variant.image);
      }
      (item.product?.images || []).forEach(push);
      if (urls.length >= maxImages) break;
    }
    return urls.slice(0, maxImages);
  }

  /**
   * Builds image files for an order and shares them.
   *
   * Mobile / supporting browsers: native share sheet with real File objects.
   * Everywhere else: images are downloaded and the caller opens the existing
   * wa.me URL, because wa.me links cannot carry attachments.
   */
  async shareOrderWithImages(order: Order, options: WhatsappImageShareOptions): Promise<WhatsappImageShareResult> {
    const whatsappUrl = this.getWhatsAppUrl(order.customer.phone, options.message);
    const maxImages = Math.max(1, options.maxImages ?? 3);
    const files: File[] = [];
    let skippedCount = 0;

    for (const url of this.collectOrderImageUrls(order, maxImages)) {
      const blob = await this.fetchImageBlob(url);
      if (!blob) {
        skippedCount++;
        continue;
      }
      files.push(this.toFile(blob, this.buildFileName(order.id, 'PRODUCT', files.length + 1)));
    }

    if (options.includePaymentProof) {
      const proof = this.getPaymentProofForShare(order);
      if (proof) {
        try {
          // Private image: always fetched through the authenticated API, never a public URL.
          const blob = await this.api.getOrderPaymentProofImage(order.id, proof.id);
          if (blob && blob.size > 0) {
            files.push(this.toFile(blob, this.buildFileName(order.id, 'PAYMENT-PROOF', 1)));
          } else {
            skippedCount++;
          }
        } catch {
          skippedCount++;
        }
      }
    }

    if (files.length === 0) {
      return { outcome: 'text-only', whatsappUrl, imageCount: 0, downloadedCount: 0, skippedCount };
    }

    if (this.canShareFiles(files)) {
      try {
        await navigator.share({
          title: `Order #${order.id} — U-KNOW CART`,
          text: options.message,
          files
        });
        return { outcome: 'shared', whatsappUrl, imageCount: files.length, downloadedCount: 0, skippedCount };
      } catch (error) {
        // User closed the share sheet: silent, no error message.
        if (this.isAbortError(error)) {
          return { outcome: 'cancelled', whatsappUrl, imageCount: files.length, downloadedCount: 0, skippedCount };
        }
        // Any other share failure falls through to the download fallback.
      }
    }

    let downloadedCount = 0;
    for (const file of files) {
      if (this.downloadFile(file)) downloadedCount++;
    }
    return { outcome: 'downloaded', whatsappUrl, imageCount: files.length, downloadedCount, skippedCount };
  }

  private canShareFiles(files: File[]): boolean {
    if (typeof navigator === 'undefined') return false;
    if (typeof navigator.share !== 'function') return false;
    if (typeof navigator.canShare !== 'function') return false;
    try {
      return navigator.canShare({ files });
    } catch {
      return false;
    }
  }

  private imageBlobCache = new Map<string, Blob>();
  private static readonly MAX_IMAGE_BLOBS = 20;

  /** Same-origin/proxied URLs are preferred; remote URLs may be blocked by CORS and are skipped. */
  private async fetchImageBlob(url: string): Promise<Blob | null> {
    const normalized = normalizeMediaUrl(url);
    const cached = this.imageBlobCache.get(normalized);
    if (cached) {
      // Refresh LRU order on hit.
      this.imageBlobCache.delete(normalized);
      this.imageBlobCache.set(normalized, cached);
      return cached;
    }
    try {
      const response = await fetch(normalized, { credentials: 'same-origin' });
      if (!response.ok) return null;
      const blob = await response.blob();
      if (!blob || blob.size === 0) return null;
      if (blob.type && !blob.type.startsWith('image/')) return null;
      this.cacheImageBlob(normalized, blob);
      return blob;
    } catch {
      return null;
    }
  }

  private cacheImageBlob(url: string, blob: Blob): void {
    this.imageBlobCache.delete(url);
    this.imageBlobCache.set(url, blob);
    while (this.imageBlobCache.size > WhatsappService.MAX_IMAGE_BLOBS) {
      const oldest = this.imageBlobCache.keys().next().value as string | undefined;
      if (oldest === undefined) break;
      this.imageBlobCache.delete(oldest);
    }
  }

  private toFile(blob: Blob, name: string): File {
    const type = blob.type || 'image/jpeg';
    const extension = this.extensionForMimeType(type);
    const fileName = /\.[a-z0-9]{2,5}$/i.test(name) ? name : `${name}.${extension}`;
    return new File([blob], fileName, { type });
  }

  private extensionForMimeType(mimeType: string): string {
    const map: Record<string, string> = {
      'image/jpeg': 'jpg',
      'image/jpg': 'jpg',
      'image/png': 'png',
      'image/webp': 'webp',
      'image/gif': 'gif',
      'image/heic': 'heic',
      'image/avif': 'avif',
      'application/pdf': 'pdf'
    };
    return map[(mimeType || '').toLowerCase()] || 'jpg';
  }

  private buildFileName(orderId: string, label: string, index: number): string {
    const safeOrder = String(orderId || 'order').replace(/[^A-Za-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '');
    return `UK-ORDER-${safeOrder}-${label}-${index}`;
  }

  private downloadFile(file: File): boolean {
    if (typeof document === 'undefined') return false;
    try {
      const objectUrl = URL.createObjectURL(file);
      const anchor = document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = file.name;
      anchor.rel = 'noopener';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(objectUrl), 10000);
      return true;
    } catch {
      return false;
    }
  }

  private isAbortError(error: unknown): boolean {
    if (!error || typeof error !== 'object') return false;
    const name = (error as { name?: string }).name;
    return name === 'AbortError';
  }
}
