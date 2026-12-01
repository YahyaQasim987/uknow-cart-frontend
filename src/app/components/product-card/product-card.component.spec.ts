import { TestBed } from '@angular/core/testing';
import { ProductCardComponent } from './product-card.component';
import { Product } from '../../models/product.model';

describe('ProductCardComponent', () => {
  const dummyProduct: Product = {
    id: 'test-1',
    name: 'Test Watch',
    subtitle: 'Test subtitle',
    brand: 'Rolex',
    price: 50000,
    category: 'watches',
    description: 'A test watch',
    images: ['https://example.com/watch.jpg'],
    stock: 5,
    sku: 'TEST-001',
    tags: ['test'],
    rating: 4.8,
    reviewsCount: 12,
    badge: 'Popular'
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProductCardComponent],
    }).compileComponents();
  });

  it('should create product card component', () => {
    const fixture = TestBed.createComponent(ProductCardComponent);
    const component = fixture.componentInstance;
    component.product = dummyProduct;
    expect(component).toBeTruthy();
  });
});
