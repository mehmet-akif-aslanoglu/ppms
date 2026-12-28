import { Location } from '@angular/common';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { LucideUsers } from '@lucide/angular';
import { provideMockServices } from '../core/mock/mock-services';
import { Kopfleiste } from './kopfleiste';

@Component({ template: '' })
class Seite {}

describe('Kopfleiste', () => {
  let router: Router;

  async function zeige() {
    const fixture = TestBed.createComponent(Kopfleiste);
    fixture.componentRef.setInput('titel', 'Mitglied');
    fixture.componentRef.setInput('icon', LucideUsers);
    fixture.componentRef.setInput('oberseite', { text: 'Mitglieder', link: '/mitglieder' });
    await fixture.whenStable();
    const link: HTMLAnchorElement = fixture.nativeElement.querySelector('nav a');
    return {
      link,
      klick: (mehr: MouseEventInit = {}) =>
        link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ...mehr })),
    };
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideMockServices(),
        provideRouter([
          { path: 'mitglieder', component: Seite },
          { path: 'mitglieder/:nr', component: Seite },
        ]),
      ],
    });
    router = TestBed.inject(Router);
    router.initialNavigation();
  });

  it('geht im Verlauf zurück, wenn man von der Liste kam', async () => {
    await router.navigateByUrl('/mitglieder?seite=2');
    await router.navigateByUrl('/mitglieder/2019-200716');
    const { link, klick } = await zeige();
    expect(link.getAttribute('href')).toBe('/mitglieder');
    // Der Browser folgt dem Link nicht zusätzlich.
    expect(klick()).toBe(false);
    await vi.waitUntil(() => router.url === '/mitglieder?seite=2');
    expect(TestBed.inject(Location).path()).toBe('/mitglieder?seite=2');
  });

  it('öffnet sonst die Liste und sagt ihr, dass es zurück geht', async () => {
    await router.navigateByUrl('/mitglieder/2019-200716');
    const { klick } = await zeige();
    const navigate = vi.spyOn(router, 'navigateByUrl');
    klick();
    expect(navigate).toHaveBeenCalledExactlyOnceWith('/mitglieder', { info: 'zurueck' });
  });

  it('bleibt mit Strg ein normaler Link', async () => {
    await router.navigateByUrl('/mitglieder');
    await router.navigateByUrl('/mitglieder/2019-200716');
    const { link, klick } = await zeige();
    // Ein neuer Tab lässt sich hier nicht öffnen.
    link.addEventListener('click', (e) => e.preventDefault());
    const zurueck = vi.spyOn(TestBed.inject(Location), 'back');
    klick({ ctrlKey: true });
    expect(zurueck).not.toHaveBeenCalled();
    expect(router.url).toBe('/mitglieder/2019-200716');
  });
});
