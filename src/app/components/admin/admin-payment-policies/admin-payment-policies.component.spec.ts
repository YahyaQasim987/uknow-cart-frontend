import { TestBed } from '@angular/core/testing';
import { AdminPaymentPoliciesComponent } from './admin-payment-policies.component';

describe('AdminPaymentPoliciesComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminPaymentPoliciesComponent],
    }).compileComponents();
  });

  it('should create', () => {
    const fixture = TestBed.createComponent(AdminPaymentPoliciesComponent);
    expect(fixture.componentInstance).toBeTruthy();
  });
});
