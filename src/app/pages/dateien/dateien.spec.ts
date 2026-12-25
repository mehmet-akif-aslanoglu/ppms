import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { DateienDemo } from '../../core/mock/mock-dateien';
import { provideMockServices } from '../../core/mock/mock-services';
import { DateienService } from '../../core/services';
import { Dateien } from './dateien';

describe('Seite „Dateien“', () => {
  let fixture: ComponentFixture<Dateien>;
  let seite: HTMLElement;

  async function oeffne(ordnerId?: string): Promise<void> {
    fixture = TestBed.createComponent(Dateien);
    fixture.componentRef.setInput('ordnerId', ordnerId);
    seite = fixture.nativeElement;
    await fixture.whenStable();
  }

  const zeilen = () =>
    Array.from(seite.querySelectorAll('.liste strong, .liste .name'), (e) => e.textContent!.trim());

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideMockServices(),
        { provide: DateienService, useClass: DateienDemo },
      ],
    });
    // Mit dem Blob von jsdom kommt Vitest nicht zurecht.
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:beispiel');
  });

  it('zeigt zuerst Ordner, dann Dateien, und den Weg zurück', async () => {
    await oeffne();
    expect(zeilen()).toEqual(['Anleitungen', 'Formulare', 'Vorlagen', 'Willkommen.pdf']);

    await oeffne('o2');
    expect(zeilen()).toEqual(['Antrag Alterspension.pdf', 'Checkliste Pension.pdf']);
    const weg = Array.from(seite.querySelectorAll('nav a'), (a) => a.textContent!.trim());
    expect(weg).toEqual(['Dateien', 'Formulare', 'Pension']);
    // PDF öffnet sich in einem neuen Tab.
    const link = seite.querySelector('a.name')!;
    expect([link.getAttribute('href'), link.getAttribute('target')]).toEqual([
      'blob:beispiel',
      '_blank',
    ]);
  });

  it('geht bei einem unbekannten Ordner nach ganz oben', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate');
    await oeffne('gibtsnicht');
    expect(navigate).toHaveBeenCalledWith(['/dateien'], { replaceUrl: true });
  });

  it('meldet unpassende Dateien mit Namen und lädt die anderen hoch', async () => {
    await oeffne();
    const feld = seite.querySelector<HTMLInputElement>('input[type=file]')!;
    const dateien = [new File(['x'], 'virus.exe'), new File(['x'], 'Neu.docx')];
    Object.defineProperty(feld, 'files', { value: dateien });
    feld.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    expect(seite.querySelector('.abgelehnt')!.textContent).toContain('virus.exe');
    expect(zeilen()).toContain('Neu.docx');
  });
});
