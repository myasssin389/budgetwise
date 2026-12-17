import { ApplicationConfig, provideBrowserGlobalErrorListeners, provideZonelessChangeDetection } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideRouter, withInMemoryScrolling } from '@angular/router';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { MessageService } from 'primeng/api';
import { providePrimeNG } from 'primeng/config';
import { definePreset } from '@primeuix/themes';
import Aura from '@primeuix/themes/aura';
import { routes } from './app.routes';
import { authInterceptor } from './core/api/auth.interceptor';

/** Aura tuned to the BudgetWise kit: brand teal primary, DM Sans, teal-tinted dark surfaces. */
const BudgetWisePreset = definePreset(Aura, {
  primitive: {
    brand: {
      50: '#effaf7', 100: '#d5f2ec', 200: '#abe4da', 300: '#74d0c3', 400: '#3fb5a7',
      500: '#087e75', 600: '#076d66', 700: '#065c56', 800: '#064b46', 900: '#053b37', 950: '#032e2a'
    }
  },
  semantic: {
    primary: {
      50: '{brand.50}', 100: '{brand.100}', 200: '{brand.200}', 300: '{brand.300}', 400: '{brand.400}',
      500: '{brand.500}', 600: '{brand.600}', 700: '{brand.700}', 800: '{brand.800}', 900: '{brand.900}', 950: '{brand.950}'
    },
    formField: {
      paddingX: '0.75rem',
      paddingY: '0.6875rem',
      borderRadius: '8px',
      focusRing: { width: '0', style: 'none', color: 'transparent', offset: '0', shadow: '0 0 0 3px color-mix(in srgb, {primary.color}, transparent 84%)' }
    },
    overlay: {
      select: { borderRadius: '10px' },
      modal: { borderRadius: '14px' }
    },
    colorScheme: {
      light: {
        text: { color: '{surface.800}', hoverColor: '{surface.900}', mutedColor: '{surface.500}', hoverMutedColor: '{surface.600}' },
        formField: {
          background: '{surface.0}', borderColor: '{surface.200}', hoverBorderColor: '{surface.300}',
          focusBorderColor: '{primary.color}', color: '{surface.700}', placeholderColor: '{surface.400}', shadow: 'none'
        },
        mask: { background: 'rgba(13,42,38,0.55)' }
      },
      dark: {
        surface: {
          0: '#ffffff', 50: '#173b36', 100: '#143430', 200: '#102e2a', 300: '#2b4d47',
          400: '#35564f', 500: '#4d6f68', 600: '#6d8781', 700: '#9db3ad', 800: '#c5d8d3', 900: '#e1efeb', 950: '#f1f8f6'
        },
        text: { color: '{surface.900}', hoverColor: '{surface.950}', mutedColor: '{surface.700}', hoverMutedColor: '{surface.800}' },
        formField: {
          background: '{surface.100}', borderColor: '{surface.300}', hoverBorderColor: '{surface.400}',
          focusBorderColor: '{primary.color}', color: '{surface.900}', placeholderColor: '{surface.600}'
        },
        overlay: {
          select: { background: '{surface.50}', borderColor: '{surface.300}' },
          popover: { background: '{surface.50}', borderColor: '{surface.300}' },
          modal: { background: '{surface.50}', borderColor: '{surface.300}' }
        }
      }
    }
  }
});

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZonelessChangeDetection(),
    provideRouter(routes, withInMemoryScrolling({ scrollPositionRestoration: 'top' })),
    provideHttpClient(withInterceptors([authInterceptor])),
    provideAnimationsAsync(),
    providePrimeNG({
      theme: { preset: BudgetWisePreset, options: { darkModeSelector: '.dark-theme' } },
      ripple: false
    }),
    MessageService
  ]
};
