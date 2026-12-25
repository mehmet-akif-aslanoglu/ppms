import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Dialog } from '@angular/cdk/dialog';
import { provideRouter } from '@angular/router';
import { EMPTY, firstValueFrom } from 'rxjs';
import { provideMockServices } from '../../core/mock/mock-services';
import { MockStore } from '../../core/mock/mock-store';
import { AuthService, LeistungService } from '../../core/services';
import { Leistungen } from './leistungen';

describe('Leistungen', () => {
  let fixture: ComponentFixture<Leistungen>;
  let seite: HTMLElement;

  async function oeffne(angemeldet = true): Promise<void> {
    if (angemeldet) {
      await firstValueFrom(TestBed.inject(AuthService).login('defne.duru', 'demo1234'));
    }
    fixture = TestBed.createComponent(Leistungen);
    seite = fixture.nativeElement;
    await fixture.whenStable();
  }

  const dialog = () => document.querySelector<HTMLElement>('app-leistung-dialog');

  async function klicke(element: Element | null | undefined): Promise<void> {
    (element as HTMLElement).click();
    await fixture.whenStable();
  }

  const knopf = (wurzel: ParentNode, text: string) =>
    [...wurzel.querySelectorAll('button')].find((b) => b.textContent.includes(text));

  function tippe(name: string): void {
    const feld = dialog()!.querySelector('input')!;
    feld.value = name;
    feld.dispatchEvent(new Event('input'));
  }

  const speichern = () => klicke(dialog()!.querySelector('button[type=submit]'));
  const leistungen = () => TestBed.inject(MockStore).leistungen();

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideMockServices()] });
  });

  afterEach(() => TestBed.inject(Dialog).closeAll());

  it('legt eine Leistung an und ändert sie', async () => {
    await oeffne();
    const vorher = leistungen().length;
    await klicke(knopf(seite, 'Leistung anlegen'));
    tippe('Neue Beratung');
    await speichern();
    expect(dialog()).toBeNull();
    expect(leistungen()).toHaveLength(vorher + 1);
    expect(seite.textContent).toContain('Neue Beratung');

    await klicke(seite.querySelector('[aria-label="Bearbeiten: Neue Beratung"]'));
    tippe('Andere Beratung');
    await speichern();
    expect(leistungen()).toHaveLength(vorher + 1);
    expect(seite.textContent).toContain('Andere Beratung');
  });

  it('bleibt nach einem Fehler mit den Eingaben offen', async () => {
    await oeffne();
    const create = vi.spyOn(TestBed.inject(LeistungService), 'create').mockReturnValue(EMPTY);
    await klicke(knopf(seite, 'Leistung anlegen'));
    tippe('Neue Beratung');
    await speichern();
    expect(dialog()!.querySelector('input')!.value).toBe('Neue Beratung');
    await speichern();
    expect(create).toHaveBeenCalledTimes(2);
  });

  it('zeigt ohne das Recht „leistungen“ keine Knöpfe zum Anlegen und Ändern', async () => {
    await oeffne(false);
    expect(seite.querySelectorAll('li').length).toBeGreaterThan(0);
    expect(seite.querySelector('.seite button')).toBeNull();
  });
});
