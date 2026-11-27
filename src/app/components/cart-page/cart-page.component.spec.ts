import { TestBed } from '@angular/core/testing';
import { CartPageComponent } from './cart-page.component';

describe('CartPageComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CartPageComponent],
    }).compileComponents();
  });

  it('should create cart page component', () => {
    const fixture = TestBed.createComponent(CartPageComponent);
    const component = fixture.componentInstance;
    expect(component).toBeTruthy();
  });
});
