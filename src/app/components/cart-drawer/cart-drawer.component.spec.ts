import { TestBed } from '@angular/core/testing';
import { CartDrawerComponent } from './cart-drawer.component';

describe('CartDrawerComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CartDrawerComponent],
    }).compileComponents();
  });

  it('should create cart drawer component', () => {
    const fixture = TestBed.createComponent(CartDrawerComponent);
    const component = fixture.componentInstance;
    expect(component).toBeTruthy();
  });
});
