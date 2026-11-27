import { Params } from '@angular/router';
import { Product, ProductCategory } from '../models/product.model';

export interface CatalogFilterState {
  category: ProductCategory;
  subCategory: string;
  brand: string;
  page: number;
  minPrice?: number;
  maxPrice?: number;
  luxuryTier?: string;
  sortBy?: string;
  searchQuery?: string;
}

export function toCatalogSlug(str: string | null | undefined): string {
  if (!str) return '';
  return str
    .toString()
    .trim()
    .toLowerCase()
    .replace(/&/g, '-and-')
    .replace(/['"’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Builds canonical catalog URL path and query parameters
 */
export function buildCatalogUrl(
  state: CatalogFilterState,
  defaultMaxPrice: number = 500000
): { path: string; queryParams: Params } {
  const b = state.brand && state.brand !== 'all' ? toCatalogSlug(state.brand) : null;
  const c = state.category && state.category !== 'all' ? toCatalogSlug(state.category) : null;
  const s = state.subCategory && state.subCategory !== 'all' ? toCatalogSlug(state.subCategory) : null;

  let path = '/shop';
  if (b && c && s) {
    path = `/brand/${b}/${c}/${s}`;
  } else if (b && c) {
    path = `/brand/${b}/${c}`;
  } else if (b) {
    path = `/brand/${b}`;
  } else if (c && s) {
    path = `/category/${c}/${s}`;
  } else if (c) {
    path = `/category/${c}`;
  }

  const queryParams: Params = {};

  if (c) {
    const pvid = `pvid-${Math.random().toString(36).substring(2, 10)}`;
    const catName = state.category;
    const catId = c;
    const subName = state.subCategory && state.subCategory !== 'all' ? state.subCategory : undefined;
    const subId = s;

    queryParams['from'] = 'hp_categories';
    queryParams['categoryName'] = catName;
    queryParams['categoryId'] = catId;
    if (subName && subId) {
      queryParams['subCategoryName'] = subName;
      queryParams['subCategoryId'] = subId;
    }
    queryParams['pvid'] = pvid;
    queryParams['spm'] = `a2a0e.tm80335142.categoriesPC.d_${catId}`;
    queryParams['scm'] = `1007.17253.379344.0`;
    queryParams['params'] = JSON.stringify({
      catIdLv1: catId,
      categoryName: catName,
      subCategory: subName || undefined,
      pvid
    });
  }

  if (state.page && state.page > 1) {
    queryParams['page'] = state.page;
  }

  if (state.minPrice !== undefined && state.minPrice > 0) {
    queryParams['minPrice'] = state.minPrice;
  }

  if (state.maxPrice !== undefined && state.maxPrice < defaultMaxPrice) {
    queryParams['maxPrice'] = state.maxPrice;
  }

  if (state.luxuryTier && state.luxuryTier !== 'all') {
    queryParams['luxuryTier'] = state.luxuryTier;
  }

  if (state.sortBy && state.sortBy !== 'relevance') {
    queryParams['sort'] = state.sortBy;
  }

  if (state.searchQuery && state.searchQuery.trim()) {
    queryParams['q'] = state.searchQuery.trim();
  }

  return { path, queryParams };
}

/**
 * Parses route path segments and query parameters into full CatalogFilterState
 */
export function parseCatalogUrl(
  pathSegments: { category?: string; subCategory?: string; brand?: string; page?: string },
  queryParams: Params,
  products: Product[],
  knownCategories: { id: string; name: string }[],
  catalogMaxPrice: number = 500000
): CatalogFilterState {
  let matchedCat: ProductCategory = 'all';
  let matchedSub: string = 'all';
  let matchedBrand: string = 'all';

  // 1. Resolve Brand
  const rawBrand = (pathSegments.brand || queryParams['brand'] || '').toLowerCase().trim();
  if (rawBrand && rawBrand !== 'all' && rawBrand !== 'shop') {
    const foundB = products.find(
      p => p.brand && (toCatalogSlug(p.brand) === rawBrand || p.brand.toLowerCase() === rawBrand)
    );
    if (foundB && foundB.brand) {
      matchedBrand = foundB.brand;
    } else {
      matchedBrand = pathSegments.brand || queryParams['brand'] || 'all';
    }
  }

  // 2. Resolve Category (from path segment or Daraz query params: categoryName, categoryId)
  const rawCat = (pathSegments.category || queryParams['categoryName'] || queryParams['categoryId'] || '').toLowerCase().trim();
  if (rawCat && rawCat !== 'all' && !rawCat.startsWith('page-')) {
    const foundC = knownCategories.find(
      c => toCatalogSlug(c.id) === rawCat || toCatalogSlug(c.name) === rawCat || c.id.toLowerCase() === rawCat
    );
    if (foundC) {
      matchedCat = foundC.id as ProductCategory;
    } else {
      // Check products
      const foundP = products.find(p => toCatalogSlug(p.category) === rawCat || p.category.toLowerCase() === rawCat);
      if (foundP) {
        matchedCat = foundP.category;
      } else {
        matchedCat = rawCat as ProductCategory;
      }
    }
  }

  // 3. Resolve SubCategory (from path segment or Daraz query params: subCategoryName, subCategoryId, subCategory)
  const rawSub = (pathSegments.subCategory || queryParams['subCategoryName'] || queryParams['subCategoryId'] || queryParams['subCategory'] || '').toLowerCase().trim();
  if (rawSub && rawSub !== 'all') {
    const foundS = products.find(
      p => p.subCategory && (toCatalogSlug(p.subCategory) === rawSub || p.subCategory.toLowerCase() === rawSub)
    );
    if (foundS && foundS.subCategory) {
      matchedSub = foundS.subCategory;
    } else {
      matchedSub = pathSegments.subCategory || queryParams['subCategoryName'] || rawSub;
    }
  }

  // 4. Resolve Page
  let page = 1;
  if (queryParams['page']) {
    page = parseInt(queryParams['page'], 10) || 1;
  } else if (pathSegments.page) {
    page = parseInt(pathSegments.page.replace(/\D/g, ''), 10) || 1;
  }

  // 5. Query parameters
  const minPrice = queryParams['minPrice'] ? parseFloat(queryParams['minPrice']) : 0;
  const maxPrice = queryParams['maxPrice'] ? parseFloat(queryParams['maxPrice']) : catalogMaxPrice;
  const luxuryTier = queryParams['luxuryTier'] || 'all';
  const sortBy = queryParams['sort'] || 'relevance';
  const searchQuery = queryParams['q'] || '';

  return {
    category: matchedCat,
    subCategory: matchedSub,
    brand: matchedBrand,
    page: Math.max(1, page),
    minPrice,
    maxPrice,
    luxuryTier,
    sortBy,
    searchQuery
  };
}
