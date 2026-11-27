import { TestBed } from '@angular/core/testing';
import { MobileCategoriesComponent } from './mobile-categories.component';

describe('MobileCategoriesComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MobileCategoriesComponent],
    }).compileComponents();
  });

  it('should create mobile categories component', () => {
    const fixture = TestBed.createComponent(MobileCategoriesComponent);
    const component = fixture.componentInstance;
    expect(component).toBeTruthy();
  });
});
