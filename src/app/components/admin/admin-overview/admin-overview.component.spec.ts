import { TestBed } from '@angular/core/testing';
import { AdminOverviewComponent } from './admin-overview.component';

describe('AdminOverviewComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminOverviewComponent],
    }).compileComponents();
  });

  it('should create admin overview component', () => {
    const fixture = TestBed.createComponent(AdminOverviewComponent);
    const component = fixture.componentInstance;
    expect(component).toBeTruthy();
  });
});
