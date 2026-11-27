import { TestBed } from '@angular/core/testing';
import { AdminProductsComponent } from './admin-products.component';

describe('AdminProductsComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminProductsComponent],
    }).compileComponents();
  });

  it('should create admin products component', () => {
    const fixture = TestBed.createComponent(AdminProductsComponent);
    const component = fixture.componentInstance;
    expect(component).toBeTruthy();
  });
});
