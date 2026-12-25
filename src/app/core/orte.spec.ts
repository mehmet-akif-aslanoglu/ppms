import { ortZurPlz } from './orte';

describe('Ort aus der PLZ', () => {
  it('kennt die 23 Bezirke von Wien und größere Orte', () => {
    for (const plz of ['1010', '1100', '1200', '1230']) expect(ortZurPlz(plz)).toBe('Wien');
    expect(ortZurPlz('4020')).toBe('Linz');
    for (const plz of ['', '110', '1000', '1105', '1240', '9999']) expect(ortZurPlz(plz)).toBe('');
  });
});
