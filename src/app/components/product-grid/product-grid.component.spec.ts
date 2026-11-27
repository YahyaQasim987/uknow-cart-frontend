import { TestBed } from '@angular/core/testing';
import { ProductGridComponent } from './product-grid.component';

describe('ProductGridComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProductGridComponent],
    }).compileComponents();
  });

  it('should create product grid component', () => {
    const fixture = TestBed.createComponent(ProductGridComponent);
    const component = fixture.componentInstance;
    expect(component).toBeTruthy();
  });
});
