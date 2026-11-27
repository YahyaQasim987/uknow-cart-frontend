import { TestBed } from '@angular/core/testing';
import { AdminCategoriesComponent } from './admin-categories.component';

describe('AdminCategoriesComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminCategoriesComponent],
    }).compileComponents();
  });

  it('should create admin categories component', () => {
    const fixture = TestBed.createComponent(AdminCategoriesComponent);
    const component = fixture.componentInstance;
    expect(component).toBeTruthy();
  });
});
