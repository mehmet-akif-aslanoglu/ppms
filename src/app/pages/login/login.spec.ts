import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Subject, of } from 'rxjs';
import { Anmeldeziel } from '../../core/anmeldeziel';
import { AuthService } from '../../core/services';
import { Login } from './login';

describe('Login', () => {
  it('macht aus einem Doppelklick nicht zwei Versuche', async () => {
    let antwort = new Subject<string>();
    const login = vi.fn(() => (antwort = new Subject<string>()));
    TestBed.configureTestingModule({
      providers: [{ provide: AuthService, useValue: { login } }],
    });
    const fixture = TestBed.createComponent(Login);
    await fixture.whenStable();
    const seite: HTMLElement = fixture.nativeElement;
    const absenden = () => seite.querySelector('form')!.dispatchEvent(new Event('submit'));

    absenden();
    absenden();
    expect(login).toHaveBeenCalledTimes(1);
    await fixture.whenStable();
    const knopf = seite.querySelector('button[type=submit]')!;
    expect(knopf.textContent).toContain('Wird angemeldet …');
    expect(knopf.getAttribute('aria-disabled')).toBe('true');

    antwort.next('falsch');
    antwort.complete();
    await fixture.whenStable();
    expect(seite.textContent).toContain('Benutzername oder Passwort stimmt nicht');
    expect(knopf.textContent).toContain('Anmelden');
    expect(knopf.getAttribute('aria-disabled')).toBeNull();
    // Das falsche Passwort ist markiert und lässt sich gleich überschreiben.
    const passwort = seite.querySelector<HTMLInputElement>('input[type=password]')!;
    expect(document.activeElement).toBe(passwort);
    expect(passwort.selectionEnd! - passwort.selectionStart!).toBe(passwort.value.length);

    absenden();
    expect(login).toHaveBeenCalledTimes(2);
  });

  it('führt einmal dorthin, wo man hinwollte, danach wieder zur Übersicht', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { login: () => of('angemeldet') } },
      ],
    });
    const gehe = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    TestBed.inject(Anmeldeziel).merke('/kalender?datum=15.12.2026');
    for (const ziel of ['/kalender?datum=15.12.2026', '/']) {
      const fixture = TestBed.createComponent(Login);
      await fixture.whenStable();
      fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));
      expect(gehe).toHaveBeenLastCalledWith(ziel);
      fixture.destroy();
    }
  });

  it('fragt nach dem Code und löst ihn ein, auch mit eingefügten Leerzeichen', async () => {
    const login = vi.fn(() => of({ vorgang: 'geheim', an: 'd…@example.com' }));
    let gilt = false;
    const codeEinloesen = vi.fn(() => of(gilt ? 'angemeldet' : 'falsch'));
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: { login, codeEinloesen } }],
    });
    const zumStart = vi.spyOn(TestBed.inject(Router), 'navigateByUrl');
    const fixture = TestBed.createComponent(Login);
    await fixture.whenStable();
    const seite: HTMLElement = fixture.nativeElement;
    const klicke = async (text: string) => {
      [...seite.querySelectorAll('button')].find((b) => b.textContent.trim() === text)!.click();
      await fixture.whenStable();
    };
    const tippe = async (wert: string) => {
      const feld = seite.querySelector<HTMLInputElement>('input[autocomplete=one-time-code]')!;
      feld.value = wert;
      feld.dispatchEvent(new Event('input'));
      await fixture.whenStable();
      return feld;
    };

    await klicke('Anmelden');
    expect(seite.textContent).toContain('Wir haben einen Code an d…@example.com geschickt');
    expect(seite.querySelector('input[type=password]')).toBeNull();

    const feld = await tippe(' 123 456 ');
    expect(feld.value).toBe('123456');
    expect(feld.getAttribute('inputmode')).toBe('numeric');
    await klicke('Anmelden');
    expect(codeEinloesen).toHaveBeenLastCalledWith('geheim', '123456');
    expect(seite.textContent).toContain('Der Code stimmt nicht oder ist abgelaufen');

    await klicke('Neuen Code schicken');
    expect(login).toHaveBeenCalledTimes(2);
    expect(feld.value).toBe('');

    await klicke('Zurück');
    expect(seite.querySelector<HTMLInputElement>('input[type=password]')!.value).toBe('');

    gilt = true;
    const passwort = seite.querySelector<HTMLInputElement>('input[type=password]')!;
    passwort.value = 'demo1234';
    passwort.dispatchEvent(new Event('input'));
    await klicke('Anmelden');
    await tippe('654321');
    await klicke('Anmelden');
    expect(zumStart).toHaveBeenCalledWith('/');
  });
});
