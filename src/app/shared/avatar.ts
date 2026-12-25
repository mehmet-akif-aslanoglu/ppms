import { Component, computed, input } from '@angular/core';

/** So viele Farben gibt es in styles.css: --avatar-1 bis --avatar-6. */
const FARBEN = 6;

/** Initialen auf einer Farbe, die fest vom Namen abhängt. */
@Component({
  selector: 'app-avatar',
  template: `{{ initialen() }}`,
  host: { 'aria-hidden': 'true', '[style.background]': 'farbe()' },
  styles: `
    :host {
      display: inline-flex;
      flex: none;
      align-items: center;
      justify-content: center;
      width: var(--avatar-groesse, 40px);
      height: var(--avatar-groesse, 40px);
      border: 1px solid var(--line);
      border-radius: 50%;
      font-size: var(--avatar-schrift, 15px);
      font-weight: 600;
      color: var(--text);
    }
  `,
})
export class Avatar {
  readonly name = input.required<string>();

  protected readonly initialen = computed(() => {
    // Bei zwei gleichen Namen steht der Benutzername in Klammern dabei, er zählt nicht.
    const teile = this.name()
      .replace(/ \(.*\)$/, '')
      .split(' ');
    return teile[0].charAt(0) + (teile.length > 1 ? teile.at(-1)!.charAt(0) : '');
  });

  protected readonly farbe = computed(() => {
    const summe = [...this.name()].reduce((s, zeichen) => s + zeichen.codePointAt(0)!, 0);
    return `var(--avatar-${(summe % FARBEN) + 1})`;
  });
}
