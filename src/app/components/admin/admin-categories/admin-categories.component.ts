import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { StoreService } from '../../../services/store.service';

export interface AdminCategoryItem {
  id: string;
  name: string;
  count: number;
  image: string;
  hasDedicatedImage: boolean;
  subCategories: Array<{
    name: string;
    count: number;
    image: string;
    hasDedicatedImage: boolean;
  }>;
}

export interface AdminSubCategoryItem {
  categoryName: string;
  subCategoryName: string;
  count: number;
  image: string;
  hasDedicatedImage: boolean;
}

export interface AdminBrandItem {
  name: string;
  count: number;
  image: string;
  hasDedicatedImage: boolean;
}

@Component({
  selector: 'app-admin-categories',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './admin-categories.component.html',
  styleUrl: './admin-categories.component.css'
})
export class AdminCategoriesComponent {
  store = inject(StoreService);

  searchQuery = signal<string>('');
  activeTab = signal<'categories' | 'subcategories' | 'brands'>('categories');

  // Modal / Drawer state for editing category, subcategory, or brand image
  editingTarget = signal<{
    type: 'category' | 'subcategory' | 'brand';
    key: string;
    name: string;
    currentUrl: string;
    categoryParent?: string;
  } | null>(null);

  imageUrlInput = signal<string>('');
  imageUploadPreview = signal<string | null>(null);
  selectedImageFile = signal<File | null>(null);

  // Quick Add / Assign Visual Image Modal State
  showAddModal = signal<boolean>(false);
  newTargetType = signal<'category' | 'subcategory' | 'brand'>('category');
  
  // Interactive Dropdown Selection (No need to type manually!)
  selectedCategoryDropdown = signal<string>('watches');
  selectedSubCategoryDropdown = signal<string>('');
  selectedBrandDropdown = signal<string>('');
  isCustomEntry = signal<boolean>(false);
  
  // Custom manual entry if user chooses "Enter custom name"
  customCategoryName = signal<string>('');
  customSubCategoryName = signal<string>('');
  customBrandName = signal<string>('');

  // Curated Luxury Preset Suggestions for Quick Selection
  presetSuggestions = [
    {
      title: 'Haute Horology',
      tag: 'Watches',
      url: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=600&q=80'
    },
    {
      title: 'Precision Chronograph',
      tag: 'Chronographs',
      url: 'https://images.unsplash.com/photo-1524805444758-089113d48a6d?auto=format&fit=crop&w=600&q=80'
    },
    {
      title: 'Automatic Tourbillon',
      tag: 'Automatic Movement',
      url: 'https://images.unsplash.com/photo-1547996160-71dfabb1a7b1?auto=format&fit=crop&w=600&q=80'
    },
    {
      title: 'Rare Artisanal Perfumery',
      tag: 'Fragrances',
      url: 'https://images.unsplash.com/photo-1592945403244-b3fbafd7f539?auto=format&fit=crop&w=600&q=80'
    },
    {
      title: 'Extrait de Parfum',
      tag: 'Extrait de Parfum',
      url: 'https://images.unsplash.com/photo-1547887537-6158d64c35b3?auto=format&fit=crop&w=600&q=80'
    },
    {
      title: 'Fine Joaillerie & Gold',
      tag: 'Jewelry',
      url: 'https://images.unsplash.com/photo-1611591475815-560411d33190?auto=format&fit=crop&w=600&q=80'
    },
    {
      title: 'Diamond Solitaires',
      tag: 'Diamond Solitaire',
      url: 'https://images.unsplash.com/photo-1605100804763-247f67b3557e?auto=format&fit=crop&w=600&q=80'
    },
    {
      title: 'Sartorial Cashmere & Coats',
      tag: 'Apparel',
      url: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=600&q=80'
    },
    {
      title: 'Audiophile Sound Systems',
      tag: 'Electronics',
      url: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=600&q=80'
    },
    {
      title: 'Signature Maison',
      tag: 'Brand Atelier',
      url: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=600&q=80'
    }
  ];

  // Comprehensive Category Breakdown with Subcategories and Dedicated Images
  categoriesWithDetails = computed<AdminCategoryItem[]>(() => {
    const products = this.store.products();
    const catImages = this.store.categoryImages();
    const subCatImages = this.store.subCategoryImages();
    const q = this.searchQuery().toLowerCase().trim();

    const catProdsMap = new Map<string, typeof products>();
    const allCatKeys = new Set<string>();

    this.store.categories().forEach(c => {
      if (c.id !== 'all') allCatKeys.add(c.id.toLowerCase());
    });
    Object.keys(catImages).forEach(k => allCatKeys.add(k.toLowerCase()));

    products.forEach(p => {
      const c = (p.category || 'uncategorized').toLowerCase().trim();
      allCatKeys.add(c);
      const list = catProdsMap.get(c) || [];
      list.push(p);
      catProdsMap.set(c, list);
    });

    const items: AdminCategoryItem[] = [];

    allCatKeys.forEach(catKey => {
      const prods = catProdsMap.get(catKey) || [];
      const hasDedicated = !!catImages[catKey];
      const baseImg = catImages[catKey] || prods[0]?.images[0] || 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=600&q=80';

      const subMap = new Map<string, number>();
      prods.forEach(p => {
        if (p.subCategory && p.subCategory.trim()) {
          const sub = p.subCategory.trim();
          subMap.set(sub, (subMap.get(sub) || 0) + 1);
        }
      });
      this.store.catalogCategories()
        .find(category => category.id.toLowerCase() === catKey)
        ?.subCategories.forEach(subcategory => {
          if (!subMap.has(subcategory.name)) subMap.set(subcategory.name, 0);
        });

      const subItems = Array.from(subMap.entries()).map(([name, count]) => {
        const subKey = name.toLowerCase().trim();
        const hasDedicatedSub = !!subCatImages[subKey];
        const subProd = prods.find(p => (p.subCategory || '').toLowerCase().trim() === subKey && p.images && p.images.length > 0);
        const subImg = subCatImages[subKey] || subProd?.images[0] || baseImg;
        return {
          name,
          count,
          image: subImg,
          hasDedicatedImage: hasDedicatedSub
        };
      });

      items.push({
        id: catKey,
        name: catKey.charAt(0).toUpperCase() + catKey.slice(1),
        count: prods.length,
        image: baseImg,
        hasDedicatedImage: hasDedicated,
        subCategories: subItems
      });
    });

    if (!q) return items;
    return items.filter(item =>
      item.name.toLowerCase().includes(q) ||
      item.subCategories.some(s => s.name.toLowerCase().includes(q))
    );
  });

  // Flat list of all Sub-Categories across the store for quick image assignment
  allSubCategoriesWithDetails = computed<AdminSubCategoryItem[]>(() => {
    const list: AdminSubCategoryItem[] = [];
    const q = this.searchQuery().toLowerCase().trim();
    const subCatImages = this.store.subCategoryImages();

    this.categoriesWithDetails().forEach(cat => {
      cat.subCategories.forEach(sub => {
        const subKey = sub.name.toLowerCase().trim();
        const hasDedicated = !!subCatImages[subKey];
        list.push({
          categoryName: cat.name,
          subCategoryName: sub.name,
          count: sub.count,
          image: sub.image,
          hasDedicatedImage: hasDedicated
        });
      });
    });

    Object.keys(subCatImages).forEach(subKey => {
      const alreadyPresent = list.some(i => i.subCategoryName.toLowerCase().trim() === subKey);
      if (!alreadyPresent) {
        list.push({
          categoryName: 'General / Unassigned',
          subCategoryName: subKey.charAt(0).toUpperCase() + subKey.slice(1),
          count: 0,
          image: subCatImages[subKey],
          hasDedicatedImage: true
        });
      }
    });

    if (!q) return list;
    return list.filter(item =>
      item.subCategoryName.toLowerCase().includes(q) ||
      item.categoryName.toLowerCase().includes(q)
    );
  });

  // Brands with Product Counts and Dedicated Images
  brandsWithDetails = computed<AdminBrandItem[]>(() => {
    const products = this.store.products();
    const brandImgs = this.store.brandImages();
    const q = this.searchQuery().toLowerCase().trim();
    const map = new Map<string, { count: number; fallbackImg: string }>();

    products.forEach(p => {
      const b = p.brand || 'Atelier Signature';
      const existing = map.get(b) || { count: 0, fallbackImg: p.images[0] || '' };
      existing.count += 1;
      if (!existing.fallbackImg && p.images && p.images.length > 0) {
        existing.fallbackImg = p.images[0];
      }
      map.set(b, existing);
    });
    this.store.brandRecords().forEach(brand => {
      if (!map.has(brand.name)) {
        map.set(brand.name, { count: 0, fallbackImg: brand.imageUrl || brand.image || '' });
      }
    });

    // Also include any brands from brandImages map that may have no products
    Object.keys(brandImgs).forEach(key => {
      const properName = key.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
      if (!map.has(properName)) {
        map.set(properName, { count: 0, fallbackImg: brandImgs[key] });
      }
    });

    const items: AdminBrandItem[] = Array.from(map.entries()).map(([name, data]) => {
      const dedicated = this.store.getBrandImage(name);
      return {
        name,
        count: data.count,
        image: dedicated || data.fallbackImg || 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=600&q=80',
        hasDedicatedImage: !!dedicated
      };
    });

    if (!q) return items;
    return items.filter(b => b.name.toLowerCase().includes(q));
  });

  brandsWithCounts = computed(() => {
    return this.brandsWithDetails().map(b => ({ name: b.name, count: b.count }));
  });

  // Dropdown Lists for Selection
  availableCategoriesDropdown = computed(() => {
    return this.store.categories().filter(c => c.id !== 'all').map(c => ({
      id: c.id,
      name: c.name
    }));
  });

  availableSubCategoriesDropdown = computed(() => {
    const subs: Array<{ key: string; label: string }> = [];
    const seen = new Set<string>();
    this.allSubCategoriesWithDetails().forEach(s => {
      const clean = s.subCategoryName.trim();
      if (!seen.has(clean.toLowerCase())) {
        seen.add(clean.toLowerCase());
        subs.push({
          key: clean,
          label: `${clean} (${s.categoryName})`
        });
      }
    });
    return subs;
  });

  availableBrandsDropdown = computed(() => {
    return this.brandsWithDetails().map(b => b.name);
  });

  // Open the Image Editor for Category, Sub-Category, or Brand
  openImageEditor(type: 'category' | 'subcategory' | 'brand', key: string, name: string, currentUrl: string, parentCategory?: string) {
    this.editingTarget.set({
      type,
      key,
      name,
      currentUrl,
      categoryParent: parentCategory
    });
    this.imageUrlInput.set(currentUrl);
    this.imageUploadPreview.set(null);
    this.selectedImageFile.set(null);
  }

  closeImageEditor() {
    this.editingTarget.set(null);
    this.imageUrlInput.set('');
    this.imageUploadPreview.set(null);
    this.selectedImageFile.set(null);
  }

  // Handle local image file upload and convert to base64 data URL
  onFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files[0]) {
      const file = input.files[0];
      this.selectedImageFile.set(file);
      this.imageUploadPreview.set(URL.createObjectURL(file));
    }
  }

  // Choose a curated luxury preset photo
  selectPreset(url: string) {
    this.imageUrlInput.set(url);
    this.imageUploadPreview.set(null);
    this.selectedImageFile.set(null);
  }

  // Save the custom image directly to StoreService
  async saveCustomImage() {
    const target = this.editingTarget();
    if (!target) return;
    try {
      const file = this.selectedImageFile();
      if (file) {
        await this.store.uploadCatalogImage(target.type, target.key, file);
      } else {
        const finalUrl = this.imageUrlInput().trim() || target.currentUrl;
        if (!finalUrl) return;
        if (target.type === 'category') await this.store.setCategoryImage(target.key, finalUrl);
        else if (target.type === 'subcategory') await this.store.setSubCategoryImage(target.key, finalUrl);
        else await this.store.setBrandImage(target.key, finalUrl);
      }
      this.closeImageEditor();
    } catch (error) {
      this.store.addNotification(
        'Image Update Failed',
        error instanceof Error ? error.message : 'The image could not be saved to the backend.'
      );
    }
  }

  // Quick navigation
  viewProductsByCategory(cat: string) {
    this.store.adminProductCategoryFilter.set(cat);
    this.store.adminProductBrandFilter.set('all');
    this.store.adminTab.set('products');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  viewProductsByBrand(brand: string) {
    this.store.adminProductBrandFilter.set(brand);
    this.store.adminProductCategoryFilter.set('all');
    this.store.adminTab.set('products');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  // Open Quick-Assign Modal with dropdown selection
  openAddModal(type: 'category' | 'subcategory' | 'brand' = 'category') {
    this.newTargetType.set(type);
    this.isCustomEntry.set(false);
    this.customCategoryName.set('');
    this.customSubCategoryName.set('');
    this.customBrandName.set('');
    
    // Set initial dropdown selection defaults
    const cats = this.availableCategoriesDropdown();
    if (cats.length > 0) this.selectedCategoryDropdown.set(cats[0].id);

    const subs = this.availableSubCategoriesDropdown();
    if (subs.length > 0) this.selectedSubCategoryDropdown.set(subs[0].key);

    const brands = this.availableBrandsDropdown();
    if (brands.length > 0) this.selectedBrandDropdown.set(brands[0]);

    this.imageUrlInput.set('');
    this.imageUploadPreview.set(null);
    this.showAddModal.set(true);
  }

  closeAddModal() {
    this.showAddModal.set(false);
  }

  async confirmCreate() {
    const type = this.newTargetType();
    const imgUrl = this.imageUrlInput().trim();
    const selectedFile = this.selectedImageFile();

    try {
      let key = '';
      if (type === 'category') {
        key = this.isCustomEntry() ? this.customCategoryName().trim() : this.selectedCategoryDropdown();
      } else if (type === 'subcategory') {
        key = this.isCustomEntry() ? this.customSubCategoryName().trim() : this.selectedSubCategoryDropdown();
      } else {
        key = this.isCustomEntry() ? this.customBrandName().trim() : this.selectedBrandDropdown();
      }
      if (!key || (!this.isCustomEntry() && !selectedFile && !imgUrl)) return;
      if (this.isCustomEntry()) {
        await this.store.createCatalogRecord(type, key, {
          parentCategoryId: type === 'subcategory' ? this.selectedCategoryDropdown() : undefined,
          imageUrl: selectedFile ? undefined : imgUrl,
          imageFile: selectedFile || undefined
        });
      } else if (selectedFile) {
        await this.store.uploadCatalogImage(type, key, selectedFile);
      } else if (type === 'category') {
        await this.store.setCategoryImage(key, imgUrl);
      } else if (type === 'subcategory') {
        await this.store.setSubCategoryImage(key, imgUrl);
      } else {
        await this.store.setBrandImage(key, imgUrl);
      }
      this.closeAddModal();
    } catch (error) {
      this.store.addNotification(
        'Image Update Failed',
        error instanceof Error ? error.message : 'The image could not be saved to the backend.'
      );
    }
  }
}
