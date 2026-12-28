import { Subject } from 'rxjs';
import { speicherer } from './speicherer';

describe('speicherer', () => {
  it('meldet mit `laeuft`, solange die Anfrage unterwegs ist', () => {
    const einmal = speicherer();
    const anfrage = new Subject<string>();
    const danach = vi.fn();
    expect(einmal.laeuft()).toBe(false);
    einmal(() => anfrage, danach);
    expect(einmal.laeuft()).toBe(true);
    anfrage.next('fertig');
    anfrage.complete();
    expect(danach).toHaveBeenCalledExactlyOnceWith('fertig');
    expect(einmal.laeuft()).toBe(false);
  });

  it('lässt nach einer Anfrage ohne Wert noch einen Versuch zu', () => {
    const einmal = speicherer();
    const gescheitert = new Subject<string>();
    const danach = vi.fn();
    einmal(() => gescheitert, danach);
    gescheitert.complete();
    expect(einmal.laeuft()).toBe(false);
    expect(danach).not.toHaveBeenCalled();

    const zweite = vi.fn(() => new Subject<string>());
    einmal(zweite, danach);
    expect(zweite).toHaveBeenCalledOnce();
    expect(einmal.laeuft()).toBe(true);
  });
});
