import { TestBed } from '@angular/core/testing';
import { AdminProductModalComponent } from './admin-product-modal.component';

describe('AdminProductModalComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminProductModalComponent],
    }).compileComponents();
  });

  it('should create admin product modal component', () => {
    const fixture = TestBed.createComponent(AdminProductModalComponent);
    const component = fixture.componentInstance;
    expect(component).toBeTruthy();
  });
});
