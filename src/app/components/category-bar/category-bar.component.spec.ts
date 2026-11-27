import { TestBed } from '@angular/core/testing';
import { CategoryBarComponent } from './category-bar.component';

describe('CategoryBarComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CategoryBarComponent],
    }).compileComponents();
  });

  it('should create category bar component', () => {
    const fixture = TestBed.createComponent(CategoryBarComponent);
    const component = fixture.componentInstance;
    expect(component).toBeTruthy();
  });
});
