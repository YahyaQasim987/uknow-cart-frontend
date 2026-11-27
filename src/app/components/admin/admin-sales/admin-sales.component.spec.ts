import { TestBed } from '@angular/core/testing';
import { AdminSalesComponent } from './admin-sales.component';

describe('AdminSalesComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminSalesComponent],
    }).compileComponents();
  });

  it('should create admin sales component', () => {
    const fixture = TestBed.createComponent(AdminSalesComponent);
    const component = fixture.componentInstance;
    expect(component).toBeTruthy();
  });
});
