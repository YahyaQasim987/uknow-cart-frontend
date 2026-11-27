import { TestBed } from '@angular/core/testing';
import { AdminOrdersComponent } from './admin-orders.component';

describe('AdminOrdersComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminOrdersComponent],
    }).compileComponents();
  });

  it('should create admin orders component', () => {
    const fixture = TestBed.createComponent(AdminOrdersComponent);
    const component = fixture.componentInstance;
    expect(component).toBeTruthy();
  });
});
