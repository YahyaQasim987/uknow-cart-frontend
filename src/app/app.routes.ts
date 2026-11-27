import { Routes } from '@angular/router';
import { HomeComponent } from './components/home/home.component';
import { adminGuard } from './guards/admin.guard';

export const routes: Routes = [
  {
    path: '',
    component: HomeComponent,
    title: 'U-KNOW CART — Pakistan\'s Multi-Vendor Online Marketplace'
  },
  {
    path: 'products/:slug',
    loadComponent: () =>
      import('./components/product-landing-page/product-landing-page.component').then(
        (m) => m.ProductLandingPageComponent
      ),
    title: 'Product Details — U-KNOW CART'
  },
  {
    path: 'shop/:page/landing-page/:id',
    loadComponent: () =>
      import('./components/product-landing-page/product-landing-page.component').then(
        (m) => m.ProductLandingPageComponent
      ),
    title: 'Product Details — U-KNOW CART'
  },
  {
    path: 'shop/landing-page/:id',
    redirectTo: 'shop/page-1/landing-page/:id',
    pathMatch: 'full'
  },
  {
    path: 'landing-page/:id',
    loadComponent: () =>
      import('./components/product-landing-page/product-landing-page.component').then(
        (m) => m.ProductLandingPageComponent
      ),
    title: 'Product Details — U-KNOW CART'
  },
  {
    path: 'shop',
    loadComponent: () =>
      import('./components/shop-page/shop-page.component').then(
        (m) => m.ShopPageComponent
      ),
    title: 'Shop Catalog — U-KNOW CART'
  },
  {
    path: 'shop/:page',
    loadComponent: () =>
      import('./components/shop-page/shop-page.component').then(
        (m) => m.ShopPageComponent
      ),
    title: 'Shop Catalog — U-KNOW CART'
  },
  {
    path: 'categories',
    loadComponent: () =>
      import('./components/mobile-categories/mobile-categories.component').then(
        (m) => m.MobileCategoriesComponent
      ),
    title: 'Categories & Departments — U-KNOW CART'
  },
  {
    path: 'cart',
    loadComponent: () =>
      import('./components/cart-page/cart-page.component').then(
        (m) => m.CartPageComponent
      ),
    title: 'Shopping Bag — U-KNOW CART'
  },
  {
    path: 'wishlist',
    loadComponent: () =>
      import('./components/wishlist-page/wishlist-page.component').then(
        (m) => m.WishlistPageComponent
      ),
    title: 'Saved Wishlist — U-KNOW CART'
  },
  {
    path: 'checkout',
    loadComponent: () =>
      import('./components/checkout-page/checkout-page.component').then(
        (m) => m.CheckoutPageComponent
      ),
    title: 'VIP Secure Checkout — U-KNOW CART'
  },
  {
    path: 'order-history',
    loadComponent: () =>
      import('./components/order-history/order-history.component').then(
        (m) => m.OrderHistoryComponent
      ),
    title: 'Order History & Purchases — U-KNOW CART'
  },
  {
    path: 'search',
    loadComponent: () =>
      import('./components/search-results/search-results.component').then(
        (m) => m.SearchResultsComponent
      ),
    title: 'Search Inventory — U-KNOW CART'
  },
  // Category & Brand hierarchical routes
  {
    path: 'category/:category',
    loadComponent: () =>
      import('./components/shop-page/shop-page.component').then(
        (m) => m.ShopPageComponent
      )
  },
  {
    path: 'category/:category/:subCategory',
    loadComponent: () =>
      import('./components/shop-page/shop-page.component').then(
        (m) => m.ShopPageComponent
      )
  },
  {
    path: 'brand/:brand',
    loadComponent: () =>
      import('./components/shop-page/shop-page.component').then(
        (m) => m.ShopPageComponent
      )
  },
  {
    path: 'brand/:brand/:category',
    loadComponent: () =>
      import('./components/shop-page/shop-page.component').then(
        (m) => m.ShopPageComponent
      )
  },
  {
    path: 'brand/:brand/:category/:subCategory',
    loadComponent: () =>
      import('./components/shop-page/shop-page.component').then(
        (m) => m.ShopPageComponent
      )
  },
  // Admin Panel Routes (Protected by adminGuard)
  {
    path: 'u-know/admin-panel',
    redirectTo: 'u-know/admin-panel/dashboard',
    pathMatch: 'full'
  },
  {
    path: 'admin-panel',
    redirectTo: 'u-know/admin-panel/dashboard',
    pathMatch: 'full'
  },
  {
    path: 'admin',
    redirectTo: 'u-know/admin-panel/dashboard',
    pathMatch: 'full'
  },
  {
    path: 'u-know/admin-panel/:tab',
    canActivate: [adminGuard],
    loadComponent: () =>
      import('./components/admin/admin-shell/admin-shell.component').then(
        (m) => m.AdminShellComponent
      ),
    title: 'Admin Management Suite — U-KNOW CART'
  },
  // Direct brand & category two/three-segment URLs e.g. /rolex/watches or /rolex/watches/chronographs
  {
    path: ':brand/:category',
    loadComponent: () =>
      import('./components/shop-page/shop-page.component').then(
        (m) => m.ShopPageComponent
      )
  },
  {
    path: ':brand/:category/:subCategory',
    loadComponent: () =>
      import('./components/shop-page/shop-page.component').then(
        (m) => m.ShopPageComponent
      )
  },
  // Direct Daraz-style single-segment category route e.g. /3d-printers or /watches
  {
    path: ':category',
    loadComponent: () =>
      import('./components/shop-page/shop-page.component').then(
        (m) => m.ShopPageComponent
      )
  },
  // Wildcard Fallback
  {
    path: '**',
    redirectTo: ''
  }
];
