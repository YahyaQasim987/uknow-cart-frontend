import { TestBed } from '@angular/core/testing';
import { SearchResultsComponent } from './search-results.component';

describe('SearchResultsComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SearchResultsComponent],
    }).compileComponents();
  });

  it('should create search results component', () => {
    const fixture = TestBed.createComponent(SearchResultsComponent);
    const component = fixture.componentInstance;
    expect(component).toBeTruthy();
  });
});
