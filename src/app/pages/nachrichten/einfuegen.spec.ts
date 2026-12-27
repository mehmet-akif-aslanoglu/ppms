import { Verweis } from '../../core/models';
import { VERWEIS } from '../../core/nachrichten';
import { ohneGeloeschtes } from './einfuegen';

describe('Einfügen einer kopierten Nachricht', () => {
  it('lässt Verweise auf Gelöschtes weg', () => {
    const da: Verweis = { art: 'mitglied', id: '2019-200716', name: 'Ada Beispiel' };
    const inhalt = {
      text: `a ${VERWEIS} b ${VERWEIS} c ${VERWEIS}`,
      verweise: [
        { art: 'termin', id: '', termin: null } as Verweis,
        da,
        { art: 'mitglied', id: '2019-1', name: null } as Verweis,
      ],
    };
    expect(ohneGeloeschtes(inhalt)).toEqual({ text: `a  b ${VERWEIS} c `, verweise: [da] });
  });
});
