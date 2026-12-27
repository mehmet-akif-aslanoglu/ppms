import { NgComponentOutlet } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { DarstellungService } from './shared/darstellung.service';
import { DruckService } from './shared/druck.service';
import { MeldungAnzeige } from './shared/meldung';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, MeldungAnzeige, NgComponentOutlet],
  host: { '[class.druckt-antrag]': 'antrag() !== null' },
  template: `
    <router-outlet />
    <app-meldung />
    @if (antrag(); as a) {
      <div class="druckbereich">
        <ng-container *ngComponentOutlet="druck.blatt(); inputs: { antrag: a }" />
      </div>
    }
  `,
})
export class App {
  /** Setzt gleich beim Start die gewählte Farbe und Schrift. */
  private readonly darstellung = inject(DarstellungService);
  protected readonly druck = inject(DruckService);
  /** Auch mit Strg+P wird er nie ohne die Angaben zum Datenschutz gedruckt. */
  protected readonly antrag = computed(() => (this.druck.verein() ? this.druck.antrag() : null));
}
