import { Component, computed, input } from '@angular/core';

const PASTELL = ['#fde5de', '#d9f3f6', '#fdf1d3', '#e1edfa', '#def2e5', '#f6e1ec'];

/** Initialen auf einer Pastellfarbe, die fest vom Namen abhängt. */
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
    const teile = this.name().split(' ');
    return teile[0].charAt(0) + (teile.length > 1 ? teile.at(-1)!.charAt(0) : '');
  });

  protected readonly farbe = computed(() => {
    const summe = [...this.name()].reduce((s, zeichen) => s + zeichen.codePointAt(0)!, 0);
    return PASTELL[summe % PASTELL.length];
  });
}
