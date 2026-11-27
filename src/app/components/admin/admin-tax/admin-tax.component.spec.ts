import { TestBed } from '@angular/core/testing';
import { AdminTaxComponent } from './admin-tax.component';

describe('AdminTaxComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminTaxComponent],
    }).compileComponents();
  });

  it('should create admin tax component', () => {
    const fixture = TestBed.createComponent(AdminTaxComponent);
    const component = fixture.componentInstance;
    expect(component).toBeTruthy();
  });
});
