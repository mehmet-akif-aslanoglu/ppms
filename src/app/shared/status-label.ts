import { Component, computed, input } from '@angular/core';
import { CaseStatus, MemberStatus } from '../core/models';
import { TPipe } from '../i18n/pipes';

const FARBEN: Record<MemberStatus | CaseStatus, { grund: string; schrift: string }> = {
  Aktiv: { grund: '#def2e5', schrift: '#19643d' },
  Passiv: { grund: '#e3eceb', schrift: '#3c5a60' },
  'In Bearbeitung': { grund: '#fdf1d3', schrift: 'var(--pending)' },
  Abgeschlossen: { grund: '#d9f3f6', schrift: '#056472' },
};

@Component({
  selector: 'app-status-label',
  imports: [TPipe],
  template: `<span
    class="status"
    [style.background]="farbe().grund"
    [style.color]="farbe().schrift"
  >
    {{ status() | t }}
  </span>`,
})
export class StatusLabel {
  readonly status = input.required<MemberStatus | CaseStatus>();
  protected readonly farbe = computed(() => FARBEN[this.status()]);
}
