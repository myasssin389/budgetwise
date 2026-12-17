import { DOCUMENT } from '@angular/common';
import { Injectable, effect, inject, signal } from '@angular/core';

/** Owns the light/dark preference; the class lives on <body> so body-appended PrimeNG overlays theme too. */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  readonly darkMode = signal(false);

  constructor() {
    effect(() => this.document.body.classList.toggle('dark-theme', this.darkMode()));
  }

  toggle() {
    this.darkMode.update(value => !value);
  }
}
