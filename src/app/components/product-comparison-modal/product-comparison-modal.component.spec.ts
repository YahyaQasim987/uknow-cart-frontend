import { TestBed } from '@angular/core/testing';
import { ProductComparisonModalComponent } from './product-comparison-modal.component';

describe('ProductComparisonModalComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProductComparisonModalComponent],
    }).compileComponents();
  });

  it('should create product comparison modal component', () => {
    const fixture = TestBed.createComponent(ProductComparisonModalComponent);
    const component = fixture.componentInstance;
    expect(component).toBeTruthy();
  });
});
