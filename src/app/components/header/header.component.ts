import { Component, ElementRef, inject, signal, computed, effect, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { StoreService } from '../../services/store.service';
import { SettingsService } from '../../services/settings.service';
import { VoiceSearchService } from '../../services/voice-search.service';
import { AppNotification, createProductSlug, Currency, LanguageCode, Product } from '../../models/product.model';

interface LanguageOption {
  code: LanguageCode;
  label: string;
  flag: string;
}

interface CurrencyOption {
  code: Currency;
  label: string;
  symbol: string;
}

@Component({
  selector: 'app-header',
  imports: [CommonModule, RouterModule],
  templateUrl: './header.component.html',
  styleUrl: './header.component.css',
  host: {
    '(document:click)': 'onDocumentClick($event)',
    '(window:resize)': 'onWindowResize($event)',
    '[class.notification-open]': 'isNotifOpen()'
  }
})
export class HeaderComponent implements OnDestroy {
  store = inject(StoreService);
  settings = inject(SettingsService);
  voice = inject(VoiceSearchService);
  router = inject(Router);
  private elementRef = inject(ElementRef);

  isMobileOrTablet = signal<boolean>(
    typeof window !== 'undefined' ? window.innerWidth < 1280 : false
  );

  isHomeActive = computed(() => this.store.activeView() === 'store');

  // Dropdown & Drawer states
  isMobileMenuOpen = signal<boolean>(false);
  isMegaMenuOpen = signal<boolean>(false);
  isMobileCategoriesOpen = signal<boolean>(false);
  isMobileCategoryDropdownOpen = signal<boolean>(false);
  isSearchExpanded = signal<boolean>(false);
  isLangDropdownOpen = signal<boolean>(false);
  isCurrencyDropdownOpen = signal<boolean>(false);
  isNotifOpen = signal<boolean>(false);
  notificationPopoverPosition = signal<{ top: number; right: number } | null>(null);
  activeNotifFilter = signal<'all' | 'orders'>('all');
  userMenuOpen = signal<boolean>(false);
  isVoiceListening = this.voice.isListening;
  isSearchDropdownOpen = signal<boolean>(false);

  filteredRoleNotifications = computed(() => {
    const list = this.store.roleNotifications();
    if (this.activeNotifFilter() === 'orders') {
      return list.filter(n => n.type === 'order' || n.type === 'discount' || n.type === 'advance_payment' || n.type === 'cancellation');
    }
    return list;
  });

  // Curated Popular Search suggestions
  popularKeywords: string[] = [
    'Titan Chrono',
    'Extrait de Parfum',
    'Soleil 18K',
    'Cashmere Trench',
    'Sapphire Drop',
    'Automatic Dive',
    'Taif Rose'
  ];

  // 3-Level Cascading Flyout Hover State (Daraz style as requested in Image 1)
  hoveredBrand = signal<string | null>(null);
  hoveredCategory = signal<string | null>(null);

  // List of all distinct brands
  allCatalogBrands = computed(() => {
    const facets = this.store.catalogFacets().brands;
    const prods = this.store.products();
    const brandMap = new Map<string, number>();
    facets.forEach(brand => brandMap.set(brand.name.trim(), brand.count));
    prods.forEach(p => {
      if (p.brand && !brandMap.has(p.brand.trim())) {
        const b = p.brand.trim();
        brandMap.set(b, 1);
      }
    });
    const list = Array.from(brandMap.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
    return list;
  });

  // Categories available for the currently hovered brand (or all categories)
  categoriesForHoveredBrand = computed(() => {
    const brand = this.hoveredBrand();
    if (!brand) return [];
    const pairs = this.store.catalogFacets().brandCategories;
    const depts = this.store.departmentsCatalog();
    
    return depts.map(dept => {
      const matchingCount = pairs
        .filter(pair => this.store.isCategoryMatch(dept.id, pair.category) &&
          (brand === 'all' || pair.brand.toLowerCase() === brand.toLowerCase()))
        .reduce((sum, pair) => sum + pair.count, 0);
      return {
        id: dept.id,
        name: dept.name,
        icon: dept.icon,
        count: matchingCount
      };
    }).filter(d => d.count > 0);
  });

  // Sub-categories available for currently hovered category + brand
  subcategoriesForHoveredCategory = computed(() => {
    const brand = this.hoveredBrand();
    const cat = this.hoveredCategory();
    if (!cat) return [];
    const prods = this.store.products();
    const subMap = new Map<string, number>();

    prods.forEach(p => {
      const matchCat = this.store.isCategoryMatch(cat, p.category);
      const matchBrand = !brand || p.brand?.toLowerCase() === brand.toLowerCase();
      if (matchCat && matchBrand && p.subCategory) {
        const s = p.subCategory.trim();
        subMap.set(s, (subMap.get(s) || 0) + 1);
      }
    });

    return Array.from(subMap.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  });

  // Categories matching query (or all top categories if empty)
  matchingCategories = computed(() => {
    const q = this.store.searchQuery().trim().toLowerCase();
    const depts = this.store.departmentsCatalog();
    const facets = this.store.catalogFacets().categories;

    if (!q) {
      return depts.slice(0, 6).map(d => ({
        id: d.id,
        name: d.name,
        icon: d.icon,
        count: facets.find(category => this.store.isCategoryMatch(d.id, category.id))?.count || 0
      }));
    }

    return depts
      .filter(d => 
        d.name.toLowerCase().includes(q) || 
        d.id.toLowerCase().includes(q)
      )
      .map(d => ({
        id: d.id,
        name: d.name,
        icon: d.icon,
        count: facets.find(category => this.store.isCategoryMatch(d.id, category.id))?.count || 0
      }))
      .slice(0, 5);
  });

  // Brands matching query (with real counts from catalog)
  matchingBrands = computed(() => {
    const q = this.store.searchQuery().trim().toLowerCase();
    const allBrands = this.allCatalogBrands();

    if (!q) {
      return allBrands.slice(0, 6);
    }

    return allBrands.filter(b => b.name.toLowerCase().includes(q)).slice(0, 6);
  });

  // Check if any categories, brands, or products match the search query
  hasSearchMatches = computed(() => {
    const q = this.store.searchQuery().trim();
    if (!q) return true;
    return this.matchingCategories().length > 0 || this.matchingBrands().length > 0 || this.searchResults().length > 0;
  });

  // Live matching products for dropdown preview
  searchResults = computed<Product[]>(() => {
    const q = (this.store.searchQuery() || '').trim().toLowerCase();
    if (!q) return [];
    const serverResults = this.store.searchProducts();
    const source = serverResults.length ? serverResults : this.store.products();
    return source.filter(p => {
      return (
        (p.name && p.name.toLowerCase().includes(q)) ||
        (p.brand && (p.brand || '').toLowerCase().includes(q)) ||
        (p.category && (p.category || '').toLowerCase().includes(q)) ||
        (p.subCategory && (p.subCategory || '').toLowerCase().includes(q)) ||
        (p.sku && (p.sku || '').toLowerCase().includes(q)) ||
        (p.subtitle && (p.subtitle || '').toLowerCase().includes(q)) ||
        (p.description && (p.description || '').toLowerCase().includes(q))
      );
    }).slice(0, 6);
  });

  private pageScrollStyles: {
    bodyOverflow: string;
    bodyPosition: string;
    bodyTop: string;
    bodyLeft: string;
    bodyRight: string;
    bodyWidth: string;
    bodyPaddingRight: string;
    documentOverflow: string;
    scrollY: number;
  } | null = null;
  private pendingPageLockScrollY: number | null = null;

  constructor() {
    effect(() => {
      const isDrawerOpen = this.isMobileMenuOpen();
      const isNotifOpen = this.isNotifOpen();
      const isMobileOrTablet = this.isMobileOrTablet();
      if (typeof window !== 'undefined' && typeof document !== 'undefined') {
        this.setPageScrollLocked((isDrawerOpen && isMobileOrTablet) || isNotifOpen);
      }
    });
  }

  private setPageScrollLocked(locked: boolean) {
    if (locked) {
      if (!this.pageScrollStyles) {
        this.pageScrollStyles = {
          bodyOverflow: document.body.style.overflow,
          bodyPosition: document.body.style.position,
          bodyTop: document.body.style.top,
          bodyLeft: document.body.style.left,
          bodyRight: document.body.style.right,
          bodyWidth: document.body.style.width,
          bodyPaddingRight: document.body.style.paddingRight,
          documentOverflow: document.documentElement.style.overflow,
          scrollY: this.pendingPageLockScrollY ?? window.scrollY
        };
      }
      this.pendingPageLockScrollY = null;
      document.body.style.overflow = 'hidden';
      document.body.style.position = 'fixed';
      document.body.style.top = `-${this.pageScrollStyles.scrollY}px`;
      document.body.style.left = '0';
      document.body.style.right = '0';
      document.body.style.width = '100%';
      document.body.style.paddingRight = `${window.innerWidth - document.documentElement.clientWidth}px`;
      document.documentElement.style.overflow = 'hidden';
      return;
    }

    if (!this.pageScrollStyles) return;
    document.body.style.overflow = this.pageScrollStyles.bodyOverflow;
    document.body.style.position = this.pageScrollStyles.bodyPosition;
    document.body.style.top = this.pageScrollStyles.bodyTop;
    document.body.style.left = this.pageScrollStyles.bodyLeft;
    document.body.style.right = this.pageScrollStyles.bodyRight;
    document.body.style.width = this.pageScrollStyles.bodyWidth;
    document.body.style.paddingRight = this.pageScrollStyles.bodyPaddingRight;
    document.documentElement.style.overflow = this.pageScrollStyles.documentOverflow;
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: this.pageScrollStyles.scrollY, behavior: 'instant' });
    }
    this.pageScrollStyles = null;
  }

  onWindowResize(event?: UIEvent) {
    if (typeof window !== 'undefined') {
      this.isMobileOrTablet.set(window.innerWidth < 1280);
      if (this.isNotifOpen()) this.updateNotificationPopoverPosition();
      if (window.innerWidth >= 1280 && this.isMobileMenuOpen()) {
        this.closeMobileMenu();
      }
    }
  }


  ngOnDestroy() {
    if (typeof document !== 'undefined') {
      this.setPageScrollLocked(false);
    }
  }

  // Available languages
  languages: LanguageOption[] = [
    { code: 'en', label: 'English', flag: '🇬🇧' }
  ];

  // Available currencies
  currencies: CurrencyOption[] = [
    { code: 'PKR', label: 'PKR', symbol: 'Rs.' },
    { code: 'USD', label: 'USD', symbol: '$' },
    { code: 'EUR', label: 'EUR', symbol: '€' },
    { code: 'GBP', label: 'GBP', symbol: '£' },
    { code: 'AED', label: 'AED', symbol: 'AED' }
  ];

  onDocumentClick(event: MouseEvent) {
    const target = event.target as HTMLElement;
    if (!target) return;

    // If click is outside language dropdown
    if (!target.closest('#lang-dropdown-container')) {
      this.isLangDropdownOpen.set(false);
    }
    // If click is outside currency dropdown
    if (!target.closest('#currency-dropdown-container')) {
      this.isCurrencyDropdownOpen.set(false);
    }
    // If click is outside notification dropdown
    if (!target.closest('#notif-dropdown-container') && !target.closest('#notif-dropdown-container-2xl') && !target.closest('#notif-dropdown-modal') && !target.closest('#mobile-search-notif-btn')) {
      this.isNotifOpen.set(false);
    }
    // If click is outside user menu
    if (!target.closest('#user-menu-container')) {
      this.userMenuOpen.set(false);
    }
    // If click is outside mega menu
    if (!target.closest('#mega-menu-container') && !target.closest('#mega-menu-toggle') && !target.closest('#mega-menu-toggle-2xl')) {
      this.isMegaMenuOpen.set(false);
    }
    // If click is outside search container
    if (!target.closest('#search-container') && !target.closest('#mobile-search-container') && !target.closest('#expanded-search-bar')) {
      this.isSearchDropdownOpen.set(false);
      this.isSearchExpanded.set(false);
    }
    // If click is outside mobile category dropdown
    if (!target.closest('#mobile-category-dropdown') && !target.closest('#mobile-category-dropdown-btn')) {
      this.isMobileCategoryDropdownOpen.set(false);
    }
  }

  expandSearch() {
    this.closeAllDropdowns();
    this.isSearchExpanded.set(true);
    this.isSearchDropdownOpen.set(true);
    if (typeof window !== 'undefined') {
      setTimeout(() => {
        const el = document.getElementById('navbar-search-input') as HTMLInputElement | null;
        if (el) el.focus();
      }, 50);
    }
  }

  collapseSearch() {
    this.isSearchExpanded.set(false);
    this.isSearchDropdownOpen.set(false);
  }

  goToShop() {
    this.closeMobileMenu();
    this.collapseSearch();
    this.store.activeCategory.set('all');
    this.store.selectedSubCategory.set('all');
    this.store.selectedBrand.set('all');
    this.store.navigationHistoryStack.set([]);
    this.store.saveHistoryStack([]);
    // Push new history entry (fromNavigation=true) so Back button works
    this.store.shopPage.set(1);
    this.store.activeView.set('shop');
    this.router.navigate(['/shop', 'page-1']);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  applySearchSuggestion(term: string) {
    this.store.searchQuery.set(term);
    this.submitSearch();
  }

  toggleMobileCategoryDropdown(event?: MouseEvent) {
    event?.stopPropagation();
    this.closeAllDropdowns();
    this.isMobileCategoryDropdownOpen.update(v => !v);
  }

  private megaMenuHoverTimer: ReturnType<typeof setTimeout> | null = null;

  openMegaMenuHover() {
    if (this.megaMenuHoverTimer) {
      clearTimeout(this.megaMenuHoverTimer);
      this.megaMenuHoverTimer = null;
    }
    if (!this.isMegaMenuOpen()) {
      this.hoveredBrand.set(null);
      this.hoveredCategory.set(null);
    }
    this.isMegaMenuOpen.set(true);
  }

  cancelCloseMegaMenu() {
    if (this.megaMenuHoverTimer) {
      clearTimeout(this.megaMenuHoverTimer);
      this.megaMenuHoverTimer = null;
    }
  }

  scheduleCloseMegaMenu() {
    if (this.megaMenuHoverTimer) {
      clearTimeout(this.megaMenuHoverTimer);
    }
    this.megaMenuHoverTimer = setTimeout(() => {
      this.closeMegaMenu();
      this.megaMenuHoverTimer = null;
    }, 220);
  }

  onBrandHover(brandName: string) {
    this.hoveredBrand.set(brandName);
    this.hoveredCategory.set(null);
  }

  onCategoryHover(catId: string) {
    this.hoveredCategory.set(catId);
  }

  closeMobileCategoryDropdown() {
    this.isMobileCategoryDropdownOpen.set(false);
  }

  toggleMegaMenu(event?: MouseEvent) {
    event?.stopPropagation();
    const next = !this.isMegaMenuOpen();
    this.closeAllDropdowns();
    if (next) {
      this.hoveredBrand.set(null);
      this.hoveredCategory.set(null);
    }
    this.isMegaMenuOpen.set(next);
  }

  closeMegaMenu() {
    this.isMegaMenuOpen.set(false);
    this.hoveredBrand.set(null);
    this.hoveredCategory.set(null);
  }

  toggleMobileCategories() {
    this.isMobileCategoriesOpen.update(v => !v);
  }

  selectCategoryAndSub(catId: string | null = 'all', subCat: string | null = 'all', brand: string | null = 'all') {
    this.store.selectCategory(catId || 'all', subCat || 'all', brand || 'all');
    this.isMegaMenuOpen.set(false);
    this.isMobileMenuOpen.set(false);
    this.isMobileCategoryDropdownOpen.set(false);
    this.store.setActiveView('shop');
    this.router.navigate(['/shop', 'page-1']);
    if (typeof window !== 'undefined') {
      setTimeout(() => {
        const el = document.getElementById('catalog-section') || document.getElementById('collection-grid');
        if (el) {
          el.scrollIntoView({ behavior: 'smooth' });
        }
      }, 50);
    }
  }

  toggleMobileMenu(event?: MouseEvent) {
    event?.stopPropagation();
    if (!this.isMobileMenuOpen() && this.isMobileOrTablet() && typeof window !== 'undefined') {
      this.pendingPageLockScrollY = window.scrollY;
    }
    this.closeAllDropdowns();
    this.isMobileMenuOpen.update(v => !v);
  }

  closeMobileMenu() {
    this.isMobileMenuOpen.set(false);
  }

  toggleLangDropdown(event?: MouseEvent) {
    event?.stopPropagation();
    const next = !this.isLangDropdownOpen();
    this.closeAllDropdowns();
    this.isLangDropdownOpen.set(next);
  }

  toggleCurrencyDropdown(event?: MouseEvent) {
    event?.stopPropagation();
    const next = !this.isCurrencyDropdownOpen();
    this.closeAllDropdowns();
    this.isCurrencyDropdownOpen.set(next);
  }

  openNotification(notif: AppNotification) {
    void this.store.markNotificationRead(notif.id);
    this.closeAllDropdowns();

    const target = this.resolveNotificationTarget(notif);
    if (!target) return;
    if (/^https?:\/\//i.test(target)) {
      window.open(target, '_blank', 'noopener,noreferrer');
      return;
    }
    void this.router.navigateByUrl(target);
  }

  /**
   * Deep-links a notification to the page it talks about: an explicit link from
   * the broadcast, the related order, or the product named in the message.
   */
  private resolveNotificationTarget(notif: AppNotification): string | null {
    const explicitLink = (notif.linkUrl || '').trim();
    if (explicitLink) return explicitLink;

    const isAdmin = this.store.currentUser()?.role === 'admin';
    if (notif.orderId) {
      if (isAdmin) {
        this.store.adminOrderSearchQuery.set(notif.orderId);
        this.store.adminOrderStatusFilter.set('all');
        this.store.adminTab.set('orders');
        this.store.activeView.set('admin');
        return '/u-know/admin-panel/orders';
      }
      return '/order-history';
    }

    const haystack = `${notif.title} ${notif.message}`.toLowerCase();
    const matchedProduct = this.store.products().find(product =>
      product.name && haystack.includes(product.name.toLowerCase())
    );
    if (matchedProduct) {
      return `/products/${createProductSlug(matchedProduct)}`;
    }
    // Never leave a customer notification dead on click; the catalog is the
    // safe landing page for generic store announcements.
    return isAdmin ? null : '/shop';
  }

  toggleNotifDropdown(event?: MouseEvent) {
    event?.stopPropagation();
    const next = !this.isNotifOpen();
    if (next && typeof window !== 'undefined') {
      this.pendingPageLockScrollY = window.scrollY;
    }
    this.closeAllDropdowns();
    if (next && event?.currentTarget instanceof HTMLElement) {
      this.notificationTrigger = event.currentTarget;
      this.updateNotificationPopoverPosition();
    }
    this.isNotifOpen.set(next);
  }

  private notificationTrigger: HTMLElement | null = null;

  private updateNotificationPopoverPosition() {
    if (typeof window === 'undefined' || window.innerWidth < 1280) {
      this.notificationPopoverPosition.set(null);
      return;
    }

    let trigger = this.notificationTrigger;
    if (!trigger?.isConnected || trigger.getBoundingClientRect().width === 0) {
      const selector = window.innerWidth >= 1536
        ? '#notif-dropdown-container-2xl button'
        : '#notif-dropdown-container button';
      trigger = document.querySelector<HTMLElement>(selector);
    }
    if (!trigger) {
      this.notificationPopoverPosition.set(null);
      return;
    }

    const rect = trigger.getBoundingClientRect();
    this.notificationPopoverPosition.set({
      top: rect.bottom,
      right: Math.max(8, document.documentElement.clientWidth - rect.right)
    });
  }

  toggleUserMenu(event?: MouseEvent) {
    event?.stopPropagation();
    const next = !this.userMenuOpen();
    this.closeAllDropdowns();
    this.userMenuOpen.set(next);
  }

  closeAllDropdowns() {
    this.isLangDropdownOpen.set(false);
    this.isCurrencyDropdownOpen.set(false);
    this.isNotifOpen.set(false);
    this.userMenuOpen.set(false);
    this.isSearchDropdownOpen.set(false);
  }

  selectLanguage(code: LanguageCode) {
    this.store.setLanguage(code);
    this.isLangDropdownOpen.set(false);
    const lang = this.languages.find(l => l.code === code);
    this.store.addNotification('Language Updated', `Active language set to ${lang?.label || code}.`);
  }

  selectCurrency(curr: Currency) {
    this.store.setCurrency(curr);
    this.isCurrencyDropdownOpen.set(false);
    this.store.addNotification('Currency Updated', `Display rates switched to ${curr}.`);
  }

  triggerVoiceSearch() {
    this.closeMobileMenu();
    this.isSearchDropdownOpen.set(false);
    this.store.openVoiceSearch();
    this.voice.startListening();
  }

  goToStore() {
    this.closeMobileMenu();
    this.store.navigationHistoryStack.set([]);
    this.store.saveHistoryStack([]);
    this.store.setActiveView('store');
    this.store.selectedProduct.set(null);
    this.router.navigate(['/']);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  goToDeals() {
    this.closeMobileMenu();
    this.store.goToShop(1);
    this.router.navigate(['/shop', 'page-1']);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  goToReviews() {
    this.closeMobileMenu();
    this.store.isFeedbackOpen.set(true);
  }

  goToAdmin() {
    this.closeMobileMenu();
    if (this.store.currentUser()?.role === 'admin') {
      this.store.setActiveView('admin');
      this.router.navigate(['/u-know/admin-panel', 'dashboard']);
    } else {
      this.store.addNotification(
        'Admin Portal 🔐',
        'Administrator privileges required. Sign in with an account that has been given the "admin" role via Thunder Client / API.'
      );
      this.store.authMode.set('login');
      this.store.isAuthModalOpen.set(true);
    }
  }

  goToWishlist() {
    this.closeMobileMenu();
    this.store.isWishlistOpen.set(false);
    this.store.setActiveView('wishlist');
    this.router.navigate(['/wishlist']);
    this.closeAllDropdowns();
  }

  goToCart() {
    this.closeMobileMenu();
    this.store.isCartOpen.set(false);
    this.store.setActiveView('cart');
    this.router.navigate(['/cart']);
    this.closeAllDropdowns();
  }

  goToOrderHistory() {
    this.closeMobileMenu();
    this.store.openOrderHistory();
    this.router.navigate(['/order-history']);
    this.closeAllDropdowns();
  }

  openAuth(mode: 'login' | 'signup') {
    this.closeMobileMenu();
    this.store.authMode.set(mode);
    this.store.isAuthModalOpen.set(true);
    this.closeAllDropdowns();
  }

  private searchDebounceTimer: ReturnType<typeof setTimeout> | null = null;

  onSearchInput(event: Event) {
    const val = (event.target as HTMLInputElement).value;
    this.store.searchQuery.set(val);
    this.isSearchDropdownOpen.set(true);

    // The shop now holds one page at a time, so suggestions come from the API.
    if (this.searchDebounceTimer) clearTimeout(this.searchDebounceTimer);
    const term = val.trim();
    if (term.length < 2) {
      this.store.searchProducts.set([]);
      return;
    }
    this.searchDebounceTimer = setTimeout(() => void this.store.loadSearchProducts(term), 250);
  }

  onSearchFocus() {
    this.isSearchDropdownOpen.set(true);
  }

  selectSuggestedCategory(catId: string) {
    this.isSearchDropdownOpen.set(false);
    this.collapseSearch();
    this.store.selectCategory(catId, 'all', 'all');
    this.store.searchQuery.set('');
    this.store.setActiveView('shop');
    this.router.navigate(['/shop', 'page-1']);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  selectSuggestedBrand(brandName: string) {
    this.isSearchDropdownOpen.set(false);
    this.collapseSearch();
    this.store.selectCategory('all', 'all', brandName);
    this.store.searchQuery.set('');
    this.store.setActiveView('shop');
    this.router.navigate(['/shop', 'page-1']);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  getHighlightedParts(text: string | undefined | null, query: string): { text: string; isMatch: boolean }[] {
    if (!text) return [];
    const q = query ? query.trim().toLowerCase() : '';
    if (!q) {
      return [{ text, isMatch: false }];
    }
    const parts: { text: string; isMatch: boolean }[] = [];
    let remaining = text;
    let lower = remaining.toLowerCase();
    let idx = lower.indexOf(q);

    while (idx !== -1) {
      if (idx > 0) {
        parts.push({ text: remaining.slice(0, idx), isMatch: false });
      }
      parts.push({ text: remaining.slice(idx, idx + q.length), isMatch: true });
      remaining = remaining.slice(idx + q.length);
      lower = remaining.toLowerCase();
      idx = lower.indexOf(q);
    }

    if (remaining.length > 0) {
      parts.push({ text: remaining, isMatch: false });
    }

    return parts;
  }

  matchingRecentSearches = computed(() => {
    const q = this.store.searchQuery().toLowerCase().trim();
    if (!q) return [];
    return this.store.recentSearches().filter(s => s.toLowerCase().includes(q) && s.toLowerCase() !== q);
  });

  selectRecentSearch(query: string) {
    this.store.searchQuery.set(query);
    this.store.addRecentSearch(query);
    this.submitSearch();
  }

  removeRecentSearch(query: string, event?: Event) {
    event?.stopPropagation();
    event?.preventDefault();
    this.store.removeRecentSearch(query);
  }

  clearRecentSearches(event?: Event) {
    event?.stopPropagation();
    event?.preventDefault();
    this.store.clearRecentSearches();
  }

  submitSearch() {
    const q = this.store.searchQuery().trim();
    if (q) {
      this.store.addRecentSearch(q);
    }
    this.isSearchDropdownOpen.set(false);
    this.closeMobileMenu();
    this.store.openSearchPage();
    this.router.navigate(['/search'], { queryParams: q ? { q } : {} });
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  selectSearchResult(product: Product) {
    this.isSearchDropdownOpen.set(false);
    this.closeMobileMenu();
    this.store.openProductPage(product);
  }

  clearSearch() {
    this.store.searchQuery.set('');
    this.isSearchDropdownOpen.set(false);
  }

  getCurrentLanguage(): LanguageOption {
    const code = this.store.language();
    return this.languages.find(l => l.code === code) || this.languages[0];
  }

  getCurrentCurrency(): CurrencyOption {
    const code = this.store.currency();
    return this.currencies.find(c => c.code === code) || this.currencies[0];
  }
}
