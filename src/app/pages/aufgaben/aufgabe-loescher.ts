import { Injectable, inject } from '@angular/core';
import { Dialog } from '@angular/cdk/dialog';
import { Observable, filter, switchMap, tap } from 'rxjs';
import { Aufgabe } from '../../core/models';
import { AufgabenService } from '../../core/services';
import { SpracheService } from '../../i18n/sprache.service';
import { AufgabenStand } from '../../shared/aufgaben-stand';
import { DIALOG, Rueckfrage, RueckfrageDialog } from '../../shared/dialoge';
import { MeldungService } from '../../shared/meldung';

/** Löscht eine Aufgabe nach einer Rückfrage, in der Liste und im Dialog gleich. */
@Injectable({ providedIn: 'root' })
export class AufgabeLoescher {
  private readonly aufgaben = inject(AufgabenService);
  private readonly stand = inject(AufgabenStand);
  private readonly dialog = inject(Dialog);
  private readonly sprache = inject(SpracheService);
  private readonly meldung = inject(MeldungService);

  /** Liefert nur dann einen Wert, wenn wirklich gelöscht wurde. */
  loesche({ id, text }: Aufgabe): Observable<void> {
    const frage: Rueckfrage = {
      titel: 'Aufgabe löschen?',
      text: { satz: 'aufgabeLoeschenFrage', werte: { text } },
      knopf: 'Löschen',
    };
    return this.dialog
      .open<boolean>(RueckfrageDialog, {
        ...DIALOG,
        data: frage,
        ariaLabel: this.sprache.t(frage.titel),
      })
      .closed.pipe(
        filter(Boolean),
        switchMap(() => this.aufgaben.remove(id)),
        tap(() => {
          this.stand.neuLaden();
          this.meldung.zeige('Aufgabe gelöscht');
        }),
      );
  }
}
