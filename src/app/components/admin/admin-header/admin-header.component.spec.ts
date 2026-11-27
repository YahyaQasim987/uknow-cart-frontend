import { TestBed } from '@angular/core/testing';
import { AdminHeaderComponent } from './admin-header.component';

describe('AdminHeaderComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminHeaderComponent],
    }).compileComponents();
  });

  it('should create admin header component', () => {
    const fixture = TestBed.createComponent(AdminHeaderComponent);
    const component = fixture.componentInstance;
    expect(component).toBeTruthy();
  });
});
