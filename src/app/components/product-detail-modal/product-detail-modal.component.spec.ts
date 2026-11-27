import { TestBed } from '@angular/core/testing';
import { ProductDetailModalComponent } from './product-detail-modal.component';

describe('ProductDetailModalComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProductDetailModalComponent],
    }).compileComponents();
  });

  it('should create product detail modal component', () => {
    const fixture = TestBed.createComponent(ProductDetailModalComponent);
    const component = fixture.componentInstance;
    expect(component).toBeTruthy();
  });
});
