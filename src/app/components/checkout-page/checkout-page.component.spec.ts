import { TestBed } from '@angular/core/testing';
import { CheckoutPageComponent } from './checkout-page.component';

describe('CheckoutPageComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CheckoutPageComponent],
    }).compileComponents();
  });

  it('should create checkout page component', () => {
    const fixture = TestBed.createComponent(CheckoutPageComponent);
    const component = fixture.componentInstance;
    expect(component).toBeTruthy();
  });
});
