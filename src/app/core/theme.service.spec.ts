import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ThemeService } from './theme.service';

describe('ThemeService', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    document.body.classList.remove('dark-theme');
  });

  it('reflects the dark-mode signal on <body>', async () => {
    const theme = TestBed.inject(ThemeService);
    expect(theme.darkMode()).toBeFalse();

    theme.toggle();
    await TestBed.tick();
    expect(theme.darkMode()).toBeTrue();
    expect(document.body.classList.contains('dark-theme')).toBeTrue();

    theme.toggle();
    await TestBed.tick();
    expect(document.body.classList.contains('dark-theme')).toBeFalse();
  });
});
