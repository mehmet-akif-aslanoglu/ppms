import { Component, computed, input } from '@angular/core';
import { Anwesenheit, CaseStatus, MemberStatus, TerminStatus } from '../core/models';
import { TPipe } from '../i18n/pipes';

type Status = MemberStatus | CaseStatus | TerminStatus | Anwesenheit | 'Vorbei' | 'Gesperrt';

const FARBEN: Record<Status, { grund: string; schrift: string }> = {
  Aktiv: { grund: '#def2e5', schrift: '#19643d' },
  Passiv: { grund: '#e3eceb', schrift: '#3c5a60' },
  'In Bearbeitung': { grund: '#fdf1d3', schrift: 'var(--pending)' },
  Geplant: { grund: '#def2e5', schrift: '#19643d' },
  Vorbei: { grund: '#e3eceb', schrift: '#3c5a60' },
  Erschienen: { grund: '#def2e5', schrift: '#19643d' },
  'Nicht erschienen': { grund: '#fde5de', schrift: '#97302a' },
  Abgesagt: { grund: '#fde5de', schrift: '#97302a' },
  Gesperrt: { grund: '#fde5de', schrift: '#97302a' },
  Abgeschlossen: { grund: 'var(--accent-soft)', schrift: 'var(--accent-hover)' },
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
  readonly status = input.required<Status>();
  protected readonly farbe = computed(() => FARBEN[this.status()]);
}
