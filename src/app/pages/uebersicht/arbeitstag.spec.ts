import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { provideMockServices } from '../../core/mock/mock-services';
import { MockStore } from '../../core/mock/mock-store';
import { AuthService } from '../../core/services';
import { Arbeitstag } from './arbeitstag';

describe('Arbeitstag', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideMockServices()] });
  });

  it('erkennt eigene Termine an der id, auch wenn zwei gleich heißen', async () => {
    const store = TestBed.inject(MockStore);
    // Taner (p2) heißt wie die angemeldete Person (p1).
    store.personen.update((alle) =>
      alle.map((p) => (p.id === 'p2' ? { ...p, name: 'Defne Duru' } : p)),
    );
    await firstValueFrom(TestBed.inject(AuthService).login('defne.duru', 'demo1234'));
    const fixture = TestBed.createComponent(Arbeitstag);
    await fixture.whenStable();

    const eigene = store.termine().filter((t) => t.datum === '10.12.2026' && t.beraterId === 'p1');
    const seite: HTMLElement = fixture.nativeElement;
    const markiert = [...seite.querySelectorAll('.eigener')];
    expect(markiert.length).toBeGreaterThan(0);
    expect(markiert.length).toBeLessThanOrEqual(eigene.length);
    for (const zeile of markiert) {
      expect(eigene.some((t) => zeile.textContent.includes(t.name))).toBe(true);
    }
  });
});
