import { TestBed } from '@angular/core/testing';
import { AdminVariantsComponent } from './admin-variants.component';

describe('AdminVariantsComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminVariantsComponent],
    }).compileComponents();
  });

  it('should create admin variants component', () => {
    const fixture = TestBed.createComponent(AdminVariantsComponent);
    const component = fixture.componentInstance;
    expect(component).toBeTruthy();
  });
});
