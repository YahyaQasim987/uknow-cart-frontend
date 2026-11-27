import { TestBed } from '@angular/core/testing';
import { BottomNavComponent } from './bottom-nav.component';

describe('BottomNavComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BottomNavComponent],
    }).compileComponents();
  });

  it('should create bottom nav component', () => {
    const fixture = TestBed.createComponent(BottomNavComponent);
    const component = fixture.componentInstance;
    expect(component).toBeTruthy();
  });
});
