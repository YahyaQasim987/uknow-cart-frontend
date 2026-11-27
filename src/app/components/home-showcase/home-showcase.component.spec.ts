import { TestBed } from '@angular/core/testing';
import { HomeShowcaseComponent } from './home-showcase.component';

describe('HomeShowcaseComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HomeShowcaseComponent],
    }).compileComponents();
  });

  it('should create home showcase component', () => {
    const fixture = TestBed.createComponent(HomeShowcaseComponent);
    const component = fixture.componentInstance;
    expect(component).toBeTruthy();
  });
});
