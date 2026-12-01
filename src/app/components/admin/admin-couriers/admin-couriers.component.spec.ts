import { TestBed } from '@angular/core/testing';
import { AdminCouriersComponent } from './admin-couriers.component';

describe('AdminCouriersComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminCouriersComponent],
    }).compileComponents();
  });

  it('should create', () => {
    const fixture = TestBed.createComponent(AdminCouriersComponent);
    expect(fixture.componentInstance).toBeTruthy();
  });
});
