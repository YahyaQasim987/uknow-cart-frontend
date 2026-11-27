import { TestBed } from '@angular/core/testing';
import { AdminInventoryComponent } from './admin-inventory.component';

describe('AdminInventoryComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminInventoryComponent],
    }).compileComponents();
  });

  it('should create admin inventory component', () => {
    const fixture = TestBed.createComponent(AdminInventoryComponent);
    const component = fixture.componentInstance;
    expect(component).toBeTruthy();
  });
});
