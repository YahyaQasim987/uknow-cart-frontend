import { TestBed } from '@angular/core/testing';
import { AdminCustomersComponent } from './admin-customers.component';

describe('AdminCustomersComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminCustomersComponent],
    }).compileComponents();
  });

  it('should create', () => {
    const fixture = TestBed.createComponent(AdminCustomersComponent);
    expect(fixture.componentInstance).toBeTruthy();
  });
});
