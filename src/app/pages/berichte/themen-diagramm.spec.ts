import { TestBed } from '@angular/core/testing';
import { ThemenDiagramm } from './themen-diagramm';

describe('Achse von „Wer berät was“', () => {
  async function achse(beratungen: number): Promise<string[]> {
    const fixture = TestBed.createComponent(ThemenDiagramm);
    const berater = beratungen
      ? [{ name: 'Test Muster', values: [beratungen, 0, 0, 0, 0, 0, 0] }]
      : [];
    fixture.componentRef.setInput('berater', berater);
    fixture.componentRef.setInput('summen', []);
    await fixture.whenStable();
    const seite: HTMLElement = fixture.nativeElement;
    return [...seite.querySelectorAll('.achse span')].map((s) => s.textContent.trim());
  }

  for (const [beratungen, erwartet] of [
    [0, '0 1 2 3 4 5 6 7'],
    [3, '0 1 2 3 4 5 6 7'],
    [45, '0 10 20 30 40 50 60 70'],
    [578, '0 100 200 300 400 500 600 700'],
    [700, '0 100 200 300 400 500 600 700'],
    [1234, '0 200 400 600 800 1.000 1.200 1.400'],
  ] as const) {
    it(`passt sich an: ${beratungen} Beratungen`, async () => {
      expect((await achse(beratungen)).join(' ')).toBe(erwartet);
    });
  }
});
