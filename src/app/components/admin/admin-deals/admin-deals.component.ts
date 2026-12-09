import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { StoreService } from '../../../services/store.service';
import { Product } from '../../../models/product.model';
import { Deal, DealItemPayload, DealPayload, DealPlacement, DEAL_PLACEMENT_LABELS } from '../../../models/deal.model';

@Component({
  selector: 'app-admin-deals',
  imports: [CommonModule, FormsModule],
  templateUrl: './admin-deals.component.html',
  styleUrl: './admin-deals.component.css'
})
export class AdminDealsComponent {
  store = inject(StoreService);

  editingId = signal<string | null>(null);
  title = signal('');
  description = signal('');
  dealPrice = signal<number>(0);
  badge = signal('');
  endsAt = signal('');
  isActive = signal(true);
  priority = signal(50);
  selectedPlacements = signal<DealPlacement[]>(['home_deals', 'home_in_feed']);
  allPlacements: DealPlacement[] = ['home_deals', 'home_in_feed', 'shop_in_feed', 'search_in_feed'];
  placementLabels = DEAL_PLACEMENT_LABELS;
  selectedItems = signal<DealItemPayload[]>([]);
  searchQuery = signal('');
  saving = signal(false);
  feedback = signal<string | null>(null);

  deals = computed<Deal[]>(() => this.store.adminDeals());

  filteredProducts = computed<Product[]>(() => {
    const query = this.searchQuery().trim().toLowerCase();
    const catalog = this.store.products();
    if (!query) return catalog.slice(0, 60);
    return catalog
      .filter(product =>
        product.name.toLowerCase().includes(query) ||
        (product.brand || '').toLowerCase().includes(query) ||
        (product.sku || '').toLowerCase().includes(query)
      )
      .slice(0, 60);
  });

  selectedProducts = computed(() =>
    this.selectedItems()
      .map(item => ({ ...item, product: this.store.products().find(candidate => candidate.id === item.productId) }))
      .filter((entry): entry is DealItemPayload & { product: Product } => Boolean(entry.product))
  );

  regularTotal = computed(() =>
    Math.round(this.selectedProducts().reduce((sum, entry) => sum + entry.product.price * entry.quantity, 0) * 100) / 100
  );

  savings = computed(() => Math.max(0, Math.round((this.regularTotal() - Number(this.dealPrice() || 0)) * 100) / 100));

  savingsPercent = computed(() => {
    const regular = this.regularTotal();
    return regular > 0 ? Math.round((this.savings() / regular) * 100) : 0;
  });

  canSave = computed(() =>
    this.title().trim().length >= 3 &&
    this.selectedItems().length >= 2 &&
    Number(this.dealPrice()) > 0 &&
    Number(this.dealPrice()) < this.regularTotal() &&
    !this.saving()
  );

  constructor() {
    void this.store.ensureAdminCatalog();
    void this.store.loadAdminDeals();
  }

  isPlacementSelected(placement: DealPlacement): boolean {
    return this.selectedPlacements().includes(placement);
  }

  togglePlacement(placement: DealPlacement) {
    const current = this.selectedPlacements();
    this.selectedPlacements.set(
      current.includes(placement) ? current.filter(item => item !== placement) : [...current, placement]
    );
  }

  isSelected(productId: string): boolean {
    return this.selectedItems().some(item => item.productId === productId);
  }

  toggleProduct(product: Product) {
    if (this.isSelected(product.id)) {
      this.selectedItems.set(this.selectedItems().filter(item => item.productId !== product.id));
      return;
    }
    this.selectedItems.set([...this.selectedItems(), { productId: product.id, quantity: 1 }]);
  }

  changeQuantity(productId: string, quantity: number | string) {
    const parsed = Math.max(1, Math.min(50, parseInt(String(quantity), 10) || 1));
    this.selectedItems.set(
      this.selectedItems().map(item => item.productId === productId ? { ...item, quantity: parsed } : item)
    );
  }

  removeProduct(productId: string) {
    this.selectedItems.set(this.selectedItems().filter(item => item.productId !== productId));
  }

  private resetForm() {
    this.editingId.set(null);
    this.title.set('');
    this.description.set('');
    this.dealPrice.set(0);
    this.badge.set('');
    this.endsAt.set('');
    this.isActive.set(true);
    this.priority.set(50);
    this.selectedPlacements.set(['home_deals', 'home_in_feed']);
    this.selectedItems.set([]);
    this.searchQuery.set('');
  }

  editDeal(deal: Deal) {
    this.editingId.set(deal.id);
    this.title.set(deal.title);
    this.description.set(deal.description || '');
    this.dealPrice.set(deal.dealPrice);
    this.badge.set(deal.badge || '');
    this.endsAt.set(deal.endsAt ? String(deal.endsAt).slice(0, 10) : '');
    this.isActive.set(deal.isActive);
    this.priority.set(deal.priority ?? 50);
    this.selectedPlacements.set(
      deal.placements && deal.placements.length ? [...deal.placements] : ['home_deals']
    );
    this.selectedItems.set(deal.products.map(product => ({ productId: product.id, quantity: product.quantity })));
    this.feedback.set(null);
  }

  cancelEdit() {
    this.resetForm();
    this.feedback.set(null);
  }

  async save() {
    if (!this.canSave()) {
      this.feedback.set('Add at least 2 products and a deal price lower than the regular total.');
      return;
    }
    this.saving.set(true);
    const payload: DealPayload = {
      title: this.title().trim(),
      description: this.description().trim() || undefined,
      dealPrice: Number(this.dealPrice()),
      badge: this.badge().trim() || undefined,
      placements: this.selectedPlacements(),
      priority: Number(this.priority()),
      isActive: this.isActive(),
      endsAt: this.endsAt() ? new Date(this.endsAt()).toISOString() : null,
      items: this.selectedItems()
    };
    const editing = this.editingId();
    const saved = await this.store.saveDeal(payload, editing || undefined);
    this.saving.set(false);
    if (saved) {
      this.feedback.set(editing ? 'Deal updated successfully.' : 'Deal created successfully.');
      this.resetForm();
    }
  }

  async removeDeal(deal: Deal) {
    await this.store.deleteDeal(deal.id);
    if (this.editingId() === deal.id) this.resetForm();
  }

  async toggleActive(deal: Deal) {
    await this.store.setDealActive(deal.id, !deal.isActive);
  }
}
