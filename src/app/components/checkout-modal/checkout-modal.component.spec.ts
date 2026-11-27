import { TestBed } from '@angular/core/testing';
import { CheckoutModalComponent } from './checkout-modal.component';

describe('CheckoutModalComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CheckoutModalComponent],
    }).compileComponents();
  });

  it('should create checkout modal component', () => {
    const fixture = TestBed.createComponent(CheckoutModalComponent);
    const component = fixture.componentInstance;
    expect(component).toBeTruthy();
  });
});
