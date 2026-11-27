import { Component, computed, inject, OnDestroy, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { StoreService } from '../../../services/store.service';
import { ApiService } from '../../../services/api.service';
import { Product, ProductVariant, LuxuryTier } from '../../../models/product.model';

@Component({
  selector: 'app-admin-variants',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './admin-variants.component.html',
  styleUrl: './admin-variants.component.css'
})
export class AdminVariantsComponent implements OnDestroy {
  store = inject(StoreService);
  api = inject(ApiService);

  statusMessage = signal<{ type: 'success' | 'error'; text: string } | null>(null);
  generatingSku = signal<'short' | 'full' | null>(null);

  // Search & Parent Selection State
  productSearch = signal<string>('');
  selectedParentId = signal<string>('');
  variantTypeChoice = signal<'short' | 'full'>('short');

  // Media state for Full Variant
  fullVariantImages = signal<string[]>([]);
  private fullVariantImageFiles = signal<Record<string, File>>({});
  fullVariantVideo = signal<string | null>(null);
  allowedCities = signal<string[]>([]);

  ngOnDestroy() {
    for (const previewUrl of Object.keys(this.fullVariantImageFiles())) {
      URL.revokeObjectURL(previewUrl);
    }
  }

  majorPakistanCities = [
    'Karachi', 'Lahore', 'Islamabad', 'Rawalpindi', 'Faisalabad',
    'Multan', 'Peshawar', 'Quetta', 'Sialkot', 'Gujranwala', 'Hyderabad'
  ];

  // ==========================================
  // SHORT VARIANT FORM
  // ==========================================
  shortForm = new FormGroup({
    variantName: new FormControl<string>('', { nonNullable: true, validators: [Validators.required] }),
    variantType: new FormControl<string>('Color', { nonNullable: true }), // Color, Size, Storage, Material, Edition
    variantCode: new FormControl<string>('', { nonNullable: true }), // e.g. BLK-01
    sku: new FormControl<string>('', { nonNullable: true }),
    barcode: new FormControl<string>('', { nonNullable: true }),
    originalPrice: new FormControl<number>(0, { nonNullable: true }),
    costPrice: new FormControl<number>(0, { nonNullable: true }),
    sellingPrice: new FormControl<number>(0, { nonNullable: true, validators: [Validators.required, Validators.min(1)] }),
    discountType: new FormControl<'percentage' | 'fixed'>('percentage', { nonNullable: true }),
    discountValue: new FormControl<number>(0, { nonNullable: true }),
    stock: new FormControl<number>(10, { nonNullable: true, validators: [Validators.min(0)] }),
    deliveryDays: new FormControl<number>(3, { nonNullable: true, validators: [Validators.min(1)] }),
    isActive: new FormControl<boolean>(true, { nonNullable: true })
  });

  // ==========================================
  // FULL VARIANT FORM (All Product Fields)
  // ==========================================
  fullForm = new FormGroup({
    name: new FormControl<string>('', { nonNullable: true, validators: [Validators.required] }),
    luxuryTier: new FormControl<LuxuryTier>('Masterpiece', { nonNullable: true }),
    subtitle: new FormControl<string>('', { nonNullable: true }),
    brand: new FormControl<string>('', { nonNullable: true }),
    subCategory: new FormControl<string>('', { nonNullable: true }),
    badge: new FormControl<string>('⭐ Full Edition', { nonNullable: true }),
    description: new FormControl<string>('', { nonNullable: true }),
    sku: new FormControl<string>('', { nonNullable: true }),
    barcode: new FormControl<string>('', { nonNullable: true }),
    originalPrice: new FormControl<number>(0, { nonNullable: true }),
    costPrice: new FormControl<number>(0, { nonNullable: true }),
    sellingPrice: new FormControl<number>(0, { nonNullable: true, validators: [Validators.required, Validators.min(1)] }),
    discountType: new FormControl<'percentage' | 'fixed'>('percentage', { nonNullable: true }),
    discountValue: new FormControl<number>(0, { nonNullable: true }),
    stock: new FormControl<number>(10, { nonNullable: true, validators: [Validators.min(0)] }),
    deliveryDays: new FormControl<number>(3, { nonNullable: true, validators: [Validators.min(1)] }),
    deliveryTimelineNote: new FormControl<string>('', { nonNullable: true }),
    cityMode: new FormControl<'all' | 'restricted'>('all', { nonNullable: true }),
    customCityInput: new FormControl<string>('', { nonNullable: true }),
    standaloneInCatalog: new FormControl<boolean>(true, { nonNullable: true }),
    expiryOption: new FormControl<string>('none', { nonNullable: true }),
    customExpiryDays: new FormControl<number>(15, { nonNullable: true }),
    videoUrlDirect: new FormControl<string>('', { nonNullable: true })
  });

  // Parent products eligible for adding variants
  eligibleParentProducts = computed<Product[]>(() => {
    return this.store.products().filter(p => !p.parentProductId && !this.store.isProductExpired(p));
  });

  // Filtered parent products by search query
  searchedParentProducts = computed<Product[]>(() => {
    const q = this.productSearch().trim().toLowerCase();
    const list = this.eligibleParentProducts();
    if (!q) return list;
    return list.filter(p =>
      p.name.toLowerCase().includes(q) ||
      p.sku.toLowerCase().includes(q) ||
      (p.brand && p.brand.toLowerCase().includes(q)) ||
      (p.category && p.category.toLowerCase().includes(q))
    );
  });

  // Selected Parent Product Object
  selectedParentProduct = computed<Product | undefined>(() => {
    const id = this.selectedParentId();
    if (!id) return undefined;
    return this.store.products().find(p => p.id === id);
  });

  // All parent products that have variants for the right-hand review panel
  parentProductsWithVariants = computed<Product[]>(() => {
    return this.store.products().filter(p => p.variants && p.variants.length > 0);
  });

  // Total variants count across store
  totalVariantsCount = computed<number>(() => {
    return this.parentProductsWithVariants().reduce((acc, p) => acc + (p.variants?.length || 0), 0);
  });

  // Select Parent Product
  selectParent(parentId: string) {
    this.selectedParentId.set(parentId);
    const parent = this.store.products().find(p => p.id === parentId);
    if (!parent) return;

    const op = parent.originalPrice || parent.price;
    const sp = parent.price;
    const cp = parent.costPrice || Math.round(sp * 0.65);
    const days = parent.deliveryDays || 3;

    // Prefill Short Form
    this.shortForm.patchValue({
      variantName: '',
      // Left empty: use "Generate SKU" (or leave blank) so the backend issues a unique one.
      sku: '',
      originalPrice: op,
      costPrice: cp,
      sellingPrice: sp,
      discountType: parent.discountType || 'percentage',
      discountValue: parent.discountValue || 0,
      stock: 10,
      deliveryDays: days
    });

    // Prefill Full Form
    this.fullForm.patchValue({
      name: `${parent.name} - `,
      luxuryTier: parent.luxuryTier || 'Masterpiece',
      subtitle: parent.subtitle || '',
      brand: parent.brand || '',
      subCategory: parent.subCategory || '',
      badge: '⭐ Full Standalone Edition',
      description: parent.description || '',
      sku: '',
      originalPrice: op,
      costPrice: cp,
      sellingPrice: sp,
      discountType: parent.discountType || 'percentage',
      discountValue: parent.discountValue || 0,
      stock: 10,
      deliveryDays: days,
      deliveryTimelineNote: parent.deliveryTimelineNote || '',
      cityMode: parent.cityRestrictionMode || 'all',
      standaloneInCatalog: true,
      expiryOption: 'none'
    });

    this.fullVariantImages.set(parent.images ? [...parent.images] : []);
    this.fullVariantVideo.set(parent.videoUrl || null);
    this.allowedCities.set(parent.allowedCities ? [...parent.allowedCities] : []);
  }

  /**
   * Generates the next globally unique variant SKU from the parent product SKU.
   * The field stays editable so the admin can adjust it before saving.
   */
  async generateVariantSku(mode: 'short' | 'full'): Promise<void> {
    const parent = this.selectedParentProduct();
    if (!parent) {
      this.showStatus('error', 'Select a parent product before generating a variant SKU.');
      return;
    }
    if (this.generatingSku()) return;
    this.generatingSku.set(mode);
    try {
      const response = await this.api.generateSku({
        parentProductId: parent.id,
        variantCode: mode === 'short' ? this.shortForm.controls.variantCode.value : '',
        variantName: mode === 'short' ? this.shortForm.controls.variantName.value : this.fullForm.controls.name.value,
        variantType: mode === 'short' ? this.shortForm.controls.variantType.value : 'Edition'
      });
      if (!response?.sku) throw new Error('The server did not return a SKU.');
      if (mode === 'short') {
        this.shortForm.controls.sku.setValue(response.sku);
      } else {
        this.fullForm.controls.sku.setValue(response.sku);
      }
      this.showStatus('success', `SKU generated: ${response.sku} (globally unique)`);
    } catch (error) {
      const message = typeof error === 'object' && error !== null
        ? ((error as { error?: { message?: string } }).error?.message || (error as { message?: string }).message)
        : undefined;
      this.showStatus('error', message || 'SKU generation failed. Check the backend connection and try again.');
    } finally {
      this.generatingSku.set(null);
    }
  }

  // Price calculations for Short Variant
  onShortOriginalPriceChange() {
    this.calculateShortSellingPrice();
  }

  onShortDiscountChange() {
    this.calculateShortSellingPrice();
  }

  calculateShortSellingPrice() {
    const op = this.shortForm.controls.originalPrice.value || 0;
    const type = this.shortForm.controls.discountType.value;
    const val = this.shortForm.controls.discountValue.value || 0;
    if (op <= 0) return;

    let sp = op;
    if (type === 'percentage') {
      const deduction = (op * Math.min(100, Math.max(0, val))) / 100;
      sp = Math.max(0, Math.round(op - deduction));
    } else {
      sp = Math.max(0, Math.round(op - val));
    }
    this.shortForm.controls.sellingPrice.setValue(sp);
  }

  // Price calculations for Full Variant
  onFullOriginalPriceChange() {
    this.calculateFullSellingPrice();
  }

  onFullDiscountChange() {
    this.calculateFullSellingPrice();
  }

  calculateFullSellingPrice() {
    const op = this.fullForm.controls.originalPrice.value || 0;
    const type = this.fullForm.controls.discountType.value;
    const val = this.fullForm.controls.discountValue.value || 0;
    if (op <= 0) return;

    let sp = op;
    if (type === 'percentage') {
      const deduction = (op * Math.min(100, Math.max(0, val))) / 100;
      sp = Math.max(0, Math.round(op - deduction));
    } else {
      sp = Math.max(0, Math.round(op - val));
    }
    this.fullForm.controls.sellingPrice.setValue(sp);
  }

  // Images upload for Full Variant
  onFullImagesSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) return;

    const files = Array.from(input.files);
    for (const file of files) {
      if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type) || file.size > 10 * 1024 * 1024) {
        this.showStatus('error', 'Choose JPEG, PNG, WebP, or GIF images no larger than 10 MB.');
        continue;
      }
      const previewUrl = URL.createObjectURL(file);
      this.fullVariantImageFiles.update(current => ({ ...current, [previewUrl]: file }));
      this.fullVariantImages.update(images => [...images, previewUrl]);
    }
    input.value = '';
  }

  removeFullImage(index: number) {
    const image = this.fullVariantImages()[index];
    if (image?.startsWith('blob:')) {
      URL.revokeObjectURL(image);
      this.fullVariantImageFiles.update(({ [image]: _removed, ...files }) => files);
    }
    this.fullVariantImages.update(list => list.filter((_, idx) => idx !== index));
  }

  // Video upload for Full Variant
  onFullVideoSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) return;
    const file = input.files[0];
    const reader = new FileReader();
    reader.onload = (e) => {
      const result = e.target?.result as string;
      if (result) {
        this.fullVariantVideo.set(result);
      }
    };
    reader.readAsDataURL(file);
  }

  removeFullVideo() {
    this.fullVariantVideo.set(null);
    this.fullForm.controls.videoUrlDirect.setValue('');
  }

  // City toggling for Full Variant
  toggleAllowedCity(city: string) {
    const current = this.allowedCities();
    if (current.includes(city)) {
      this.allowedCities.set(current.filter(c => c !== city));
    } else {
      this.allowedCities.set([...current, city]);
    }
  }

  isCityAllowed(city: string): boolean {
    return this.allowedCities().includes(city);
  }

  addCustomCityFromInput() {
    const val = this.fullForm.controls.customCityInput.value.trim();
    if (val && !this.allowedCities().includes(val)) {
      this.allowedCities.set([...this.allowedCities(), val]);
      this.fullForm.controls.customCityInput.setValue('');
    }
  }

  removeAllowedCity(city: string) {
    this.allowedCities.set(this.allowedCities().filter(c => c !== city));
  }

  // Submit Short Variant
  async submitShortVariant() {
    const parentId = this.selectedParentId();
    if (!parentId) {
      this.showStatus('error', 'Please select a parent product first.');
      return;
    }
    if (this.shortForm.invalid) {
      this.showStatus('error', 'Please enter a valid Variant Name and Selling Price.');
      return;
    }

    const val = this.shortForm.getRawValue();
    const parent = this.selectedParentProduct();
    if (!parent) return;

    const saved = await this.store.addProductVariant(parentId, {
      name: val.variantName.trim(),
      variantType: val.variantType.trim(),
      variantCode: val.variantCode.trim(),
      sku: val.sku.trim(),
      barcode: val.barcode.trim(),
      originalPrice: val.originalPrice || val.sellingPrice,
      costPrice: val.costPrice,
      price: val.sellingPrice,
      discountType: val.discountType,
      discountValue: val.discountValue,
      stock: val.stock,
      deliveryDays: val.deliveryDays,
      isActive: val.isActive,
      isFullVariant: false,
      standaloneInCatalog: false,
      image: parent.images?.[0]
    });
    if (!saved) {
      this.showStatus('error', 'The variant was not saved. Check the backend connection and try again.');
      return;
    }

    this.showStatus('success', `Short Variant "${val.variantName}" successfully linked to ${parent.name}!`);

    // Reset fields for adding next variant quickly
    this.shortForm.patchValue({
      variantName: '',
      variantCode: '',
      sku: ''
    });
  }

  // Submit Full Variant
  async submitFullVariant() {
    const parentId = this.selectedParentId();
    if (!parentId) {
      this.showStatus('error', 'Please select a parent product first.');
      return;
    }
    if (this.fullForm.invalid) {
      this.showStatus('error', 'Please enter a valid Edition Name and Selling Price.');
      return;
    }

    const val = this.fullForm.getRawValue();
    const parent = this.selectedParentProduct();
    if (!parent) return;

    const images = this.fullVariantImages().length > 0 ? this.fullVariantImages() : (parent.images || []);
    const video = this.fullVariantVideo() || val.videoUrlDirect.trim() || parent.videoUrl;

    let expiresAt: string | undefined = undefined;
    const now = Date.now();
    if (val.expiryOption === '24h') {
      expiresAt = new Date(now + 24 * 3600 * 1000).toISOString();
    } else if (val.expiryOption === '3d') {
      expiresAt = new Date(now + 3 * 24 * 3600 * 1000).toISOString();
    } else if (val.expiryOption === '7d') {
      expiresAt = new Date(now + 7 * 24 * 3600 * 1000).toISOString();
    } else if (val.expiryOption === '15d') {
      expiresAt = new Date(now + 15 * 24 * 3600 * 1000).toISOString();
    } else if (val.expiryOption === '30d') {
      expiresAt = new Date(now + 30 * 24 * 3600 * 1000).toISOString();
    } else if (val.expiryOption === 'custom_days') {
      const d = Number(val.customExpiryDays) || 15;
      expiresAt = new Date(now + d * 24 * 3600 * 1000).toISOString();
    }

    const saved = await this.store.addProductVariant(parentId, {
      name: val.name.trim(),
      luxuryTier: val.luxuryTier,
      subtitle: val.subtitle.trim(),
      brand: val.brand.trim() || parent.brand,
      subCategory: val.subCategory.trim() || parent.subCategory,
      badge: val.badge.trim() || '⭐ Full Standalone Edition',
      description: val.description.trim(),
      sku: val.sku.trim(),
      barcode: val.barcode.trim(),
      originalPrice: val.originalPrice || val.sellingPrice,
      costPrice: val.costPrice,
      price: val.sellingPrice,
      discountType: val.discountType,
      discountValue: val.discountValue,
      stock: val.stock,
      deliveryDays: val.deliveryDays,
      deliveryTimelineNote: val.deliveryTimelineNote.trim(),
      cityRestrictionMode: val.cityMode,
      allowedCities: val.cityMode === 'restricted' ? this.allowedCities() : [],
      standaloneInCatalog: val.standaloneInCatalog,
      isFullVariant: true,
      images,
      image: images[0],
      videoUrl: video,
      expiresAt
    }, Object.values(this.fullVariantImageFiles()));
    if (!saved) {
      this.showStatus('error', 'The variant was not saved. Check the backend connection and try again.');
      return;
    }

    for (const previewUrl of Object.keys(this.fullVariantImageFiles())) {
      URL.revokeObjectURL(previewUrl);
    }
    this.fullVariantImageFiles.set({});
    this.fullVariantImages.set([]);

    this.showStatus('success', `Full Edition "${val.name}" created and added as standalone product card in Shop & Landing Page!`);

    // Reset name & sku for next edition
    this.fullForm.patchValue({
      name: `${parent.name} - `,
      sku: ''
    });
  }

  // Delete variant helper
  async deleteVariant(parentId: string, variantId: string) {
    const deleted = await this.store.deleteProductVariant(parentId, variantId);
    this.showStatus(deleted ? 'success' : 'error', deleted ? 'Variant removed.' : 'The variant could not be deleted.');
  }

  // Toggle active status
  async toggleVariantActive(parentId: string, variant: ProductVariant) {
    const nextState = variant.isActive === false ? true : false;
    const updated = await this.store.updateProductVariant(parentId, variant.id, { isActive: nextState });
    this.showStatus(updated ? 'success' : 'error', updated
      ? `Variant "${variant.name}" is now ${nextState ? 'Active' : 'Inactive'}.`
      : `Could not update "${variant.name}".`);
  }

  formatPrice(amount: number): string {
    return this.store.formatPrice(amount);
  }

  private showStatus(type: 'success' | 'error', text: string) {
    this.statusMessage.set({ type, text });
    setTimeout(() => {
      this.statusMessage.set(null);
    }, 4500);
  }
}
