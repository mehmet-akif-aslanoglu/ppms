import { Component, inject } from '@angular/core';
import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { Observable } from 'rxjs';
import { Member, memberName, memberNr } from '../../core/models';
import { TPipe } from '../../i18n/pipes';
import { DialogRahmen } from '../../shared/dialoge';
import { speicherer } from '../../shared/speicherer';
import { StatusLabel } from '../../shared/status-label';

export interface Doppelt {
  /** Wer die eingegebene SVN schon hat. */
  member: Member;
  aktivieren: () => Observable<unknown>;
}

/** Schließt mit true, wenn danach die Akte geöffnet werden soll. */
@Component({
  selector: 'app-doppelt-dialog',
  imports: [DialogRahmen, StatusLabel, TPipe],
  template: `
    <app-dialog-rahmen
      titel="Diese SVN gibt es schon"
      [knopf]="passiv ? 'Wieder aktivieren' : 'Akte öffnen'"
      abbrechenText="SVN ändern"
      [speichert]="einmal.laeuft()"
      (speichern)="weiter()"
    >
      <p>
        <strong>{{ name }}</strong>
      </p>
      <p>{{ 'Mitgliedsnr.' | t }} {{ nummer }}</p>
      <p>{{ 'Geburtsdatum' | t }} {{ member.geburt || '–' }}</p>
      <p><app-status-label [status]="member.status" /></p>
    </app-dialog-rahmen>
  `,
})
export class DoppeltDialog {
  private readonly ref = inject<DialogRef<boolean>>(DialogRef);
  private readonly daten = inject<Doppelt>(DIALOG_DATA);
  protected readonly einmal = speicherer();
  protected readonly member = this.daten.member;
  protected readonly name = memberName(this.member);
  protected readonly nummer = memberNr(this.member);
  protected readonly passiv = this.member.status === 'Passiv';

  protected weiter(): void {
    if (!this.passiv) return void this.ref.close(true);
    this.einmal(this.daten.aktivieren, () => this.ref.close(true));
  }
}

export type Wahl = 'akte' | 'anlegen';

/** Nur eine Warnung: Ein Mitglied mit gleichem Namen gibt es schon, siehe neues-mitglied.ts. */
@Component({
  selector: 'app-namensgleich-dialog',
  imports: [DialogRahmen, StatusLabel, TPipe],
  template: `
    <app-dialog-rahmen
      titel="Gibt es dieses Mitglied schon?"
      knopf="Akte öffnen"
      (speichern)="ref.close('akte')"
    >
      <p>
        <strong>{{ name }}</strong>
      </p>
      <p>{{ 'Mitgliedsnr.' | t }} {{ nummer }}</p>
      <p>{{ 'Geburtsdatum' | t }} {{ member.geburt || '–' }}</p>
      <p><app-status-label [status]="member.status" /></p>
      <button zusatzknopf type="button" class="knopf" (click)="ref.close('anlegen')">
        {{ 'Trotzdem anlegen' | t }}
      </button>
    </app-dialog-rahmen>
  `,
})
export class NamensgleichDialog {
  protected readonly ref = inject<DialogRef<Wahl>>(DialogRef);
  protected readonly member = inject<Member>(DIALOG_DATA);
  protected readonly name = memberName(this.member);
  protected readonly nummer = memberNr(this.member);
}
