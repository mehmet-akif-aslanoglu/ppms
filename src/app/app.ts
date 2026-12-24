import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Antragsblatt } from './shared/antragsblatt';
import { DarstellungService } from './shared/darstellung.service';
import { DruckService } from './shared/druck.service';
import { MeldungAnzeige } from './shared/meldung';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, MeldungAnzeige, Antragsblatt],
  host: { '[class.druckt-antrag]': 'druck.antrag() !== null' },
  template: `
    <router-outlet />
    <app-meldung />
    @if (druck.antrag(); as antrag) {
      <div class="druckbereich"><app-antragsblatt [antrag]="antrag" /></div>
    }
  `,
})
export class App {
  /** Setzt gleich beim Start die gewählte Farbe und Schrift. */
  private readonly darstellung = inject(DarstellungService);
  protected readonly druck = inject(DruckService);
}
