import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Anmeldeziel } from './anmeldeziel';
import { authGuard } from './auth.guard';
import { AuthService } from './services';

@Component({ template: '' })
class Seite {}

describe('authGuard', () => {
  const sitzung = signal<object | null>(null);
  let router: Router;
  // Kennt jsdom nicht.
  const bisher = performance.getEntriesByType;
  afterEach(() => (performance.getEntriesByType = bisher));

  beforeEach(() => {
    sitzung.set(null);
    performance.getEntriesByType = () => [];
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { sitzung } },
        provideRouter([
          { path: 'login', component: Seite },
          { path: 'kalender', component: Seite, canActivate: [authGuard] },
        ]),
      ],
    });
    router = TestBed.inject(Router);
  });

  it('merkt sich ein Lesezeichen für die Zeit nach dem Anmelden, aber nur einmal', async () => {
    await router.navigateByUrl('/kalender?datum=15.12.2026');
    expect(router.url).toBe('/login');
    const ziel = TestBed.inject(Anmeldeziel);
    expect(ziel.nimm()).toBe('/kalender?datum=15.12.2026');
    expect(ziel.nimm()).toBe('/');
  });

  it('merkt sich nichts, wenn die Seite über „Zurück“ im Browser neu geladen wurde', async () => {
    performance.getEntriesByType = () => [{ type: 'back_forward' } as PerformanceNavigationTiming];
    await router.navigateByUrl('/kalender');
    expect(router.url).toBe('/login');
    expect(TestBed.inject(Anmeldeziel).nimm()).toBe('/');
  });

  it('merkt sich nach dem Abmelden und „Zurück“ nichts', async () => {
    sitzung.set({});
    await router.navigateByUrl('/kalender');
    await router.navigateByUrl('/login');
    sitzung.set(null);
    await router.navigateByUrl('/kalender');
    expect(router.url).toBe('/login');
    expect(TestBed.inject(Anmeldeziel).nimm()).toBe('/');
  });
});
