import { Component, input, output } from '@angular/core';
import { LucideBan, LucideTriangleAlert } from '@lucide/angular';
import { Note, Sperreintrag } from '../../core/models';
import { SatzPipe, TPipe } from '../../i18n/pipes';

/**
 * Was man in der Akte sofort sehen soll: Sperre, oft nicht erschienen und die neueste Notiz.
 * Nach der Sperre ist Platz für „Daten prüfen“.
 */
@Component({
  selector: 'app-akten-hinweise',
  imports: [SatzPipe, TPipe, LucideBan, LucideTriangleAlert],
  template: `
    @if (sperren().length) {
      <section class="karte hinweis gesperrt">
        <svg lucideBan></svg>
        <div>
          <h2>{{ 'Auf der Sperrliste' | t }}</h2>
          @for (s of sperren(); track s.id) {
            <div class="sperre">
              <div>
                <p class="text">{{ s.text }}</p>
                <p class="klein">{{ s.datum }} · {{ s.autor }}</p>
              </div>
              <button type="button" class="knopf still" (click)="aufheben.emit(s)">
                {{ 'Aufheben' | t }}
              </button>
            </div>
          }
        </div>
      </section>
    }
    <ng-content />
    @if (gefehlt(); as n) {
      <section class="karte hinweis">
        <svg lucideTriangleAlert></svg>
        <p>{{ 'nichtErschienen' | satz: { n } }}</p>
      </section>
    }
    @if (notiz(); as n) {
      <section class="karte">
        <div class="kopf">
          <h2>{{ 'Neueste Notiz' | t }}</h2>
          <button type="button" class="knopf still" (click)="alleNotizen.emit()">
            {{ 'Alle Notizen' | t }}
          </button>
        </div>
        <p class="text kurz">{{ n.text }}</p>
        <p class="klein">{{ n.datum }} · {{ n.autor }}</p>
      </section>
    }
  `,
  styles: `
    /* Die Karten stehen wie die übrigen im Raster der Seite. */
    :host {
      display: contents;
    }

    .hinweis {
      display: flex;
      align-items: flex-start;
      gap: 12px;
    }

    .hinweis svg {
      flex: none;
      color: var(--pending);
    }

    .hinweis div {
      flex: 1;
      min-width: 0;
    }

    .sperre {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .gesperrt {
      border: 2px solid var(--negative);
      background: color-mix(in srgb, var(--negative) 8%, white);
    }

    .gesperrt svg,
    .gesperrt h2 {
      color: var(--negative);
    }

    .gesperrt .klein {
      color: var(--text-2);
    }

    .kopf {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin: -8px -12px 0 0;
    }

    .kopf .knopf {
      padding: 0 12px;
      color: var(--accent);
    }

    /* Umbrüche aus der Eingabe bleiben. */
    .text {
      white-space: pre-line;
      overflow-wrap: anywhere;
    }

    /* Lange Notizen stehen ganz im Reiter. */
    .kurz {
      display: -webkit-box;
      overflow: hidden;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 3;
    }
  `,
})
export class AktenHinweise {
  /** Nur die Einträge, die noch gelten. */
  readonly sperren = input.required<Sperreintrag[]>();
  /** 0, wenn es nicht der Rede wert ist. */
  readonly gefehlt = input.required<number>();
  readonly notiz = input<Note>();
  readonly alleNotizen = output<void>();
  readonly aufheben = output<Sperreintrag>();
}
