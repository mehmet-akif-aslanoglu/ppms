import { TestBed } from '@angular/core/testing';
import { jahrVon } from '../../core/datum';
import { heute } from '../../core/heute';
import { Termin, Verweis } from '../../core/models';
import { SpracheService } from '../../i18n/sprache.service';
import { verweisText } from './verweis';

describe('Text einer Marke', () => {
  const am = (datum: string): Verweis => ({
    art: 'termin',
    id: 't1',
    termin: { datum, von: '10:00', name: 'Ada Beispiel' } as Termin,
  });

  it('ist nur im laufenden Jahr kurz und beim Kopieren immer ganz', () => {
    const sprache = TestBed.inject(SpracheService);
    const jahr = jahrVon(heute());
    const dieses = `15.06.${jahr}`;
    const naechstes = `15.06.${jahr + 1}`;
    expect(verweisText(am(dieses), sprache)).toBe(
      `${sprache.tagKurz(dieses)}, 10:00 · Ada Beispiel`,
    );
    expect(verweisText(am(naechstes), sprache)).toBe(`${naechstes}, 10:00 · Ada Beispiel`);
    expect(verweisText(am(dieses))).toBe(`${dieses}, 10:00 · Ada Beispiel`);
  });
});
