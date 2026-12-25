import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { AuthService } from '../../core/services';
import { Login } from './login';

describe('Login', () => {
  it('macht aus einem Doppelklick nicht zwei Versuche', async () => {
    let antwort = new Subject<boolean>();
    const login = vi.fn(() => (antwort = new Subject<boolean>()));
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

    antwort.next(false);
    antwort.complete();
    await fixture.whenStable();
    expect(seite.textContent).toContain('Benutzername oder Passwort stimmt nicht');

    absenden();
    expect(login).toHaveBeenCalledTimes(2);
  });
});
