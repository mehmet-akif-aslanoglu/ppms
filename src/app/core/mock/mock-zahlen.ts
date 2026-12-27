/** Beispielzahlen für Übersicht und Berichte. */
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { formatDatum, jahrVon, liegtZwischen, parseDatum } from '../datum';
import { heute } from '../heute';
import { MemberAkte, TOPICS } from '../models';
import { MitgliedZeile, ReportService, Statistik, StatsService, ZahlungsZeile } from '../services';
import { ART_COUNTS, COUNSELLOR_CHART, PERIODS, SOURCE_COUNTS, VORJAHR } from './beispieldaten';
import { antwort, nachNummer, neuesteZuerst } from './mock-services';
import { MockStore } from './mock-store';

// ---------- Übersicht ----------

/**
 * Die Zahlen gelten für alle Mitglieder. Dazu kommt, was sich seit dem Start der Demo geändert hat,
 * damit eine neue Beratung oder Zahlung auch in der Übersicht ankommt.
 */
@Injectable()
export class StatsDemo extends StatsService {
  private readonly store = inject(MockStore);

  overview(): Observable<Statistik> {
    return antwort(() => {
      const jahr = jahrVon(heute());
      const imJahr = (e: { datum: string }) => jahrVon(e.datum) === jahr;
      const spannen = zeitraeume();

      const beitraege = (z: Zeitraum) =>
        this.seitStart((a) =>
          a.detail.payments
            .filter((p) => liegtZwischen(p.datum, ...z))
            .reduce((summe, p) => summe + p.betrag, 0),
        );
      const anmeldungen = (z: Zeitraum) =>
        this.seitStart((a) => (liegtZwischen(a.member.seit, ...z) ? 1 : 0));
      const beratungen = (passt: (b: { topic: string; art: string; berater: string }) => boolean) =>
        this.seitStart((a) => a.detail.beratungen.filter((b) => imJahr(b) && passt(b)).length);

      const berater = COUNSELLOR_CHART.map(({ name, values }) => ({
        name,
        values: values.map(
          (n, i) => n + beratungen((b) => b.berater === name && b.topic === TOPICS[i].name),
        ),
      }));
      const topicSummen = TOPICS.map((topic, i) => ({
        name: topic.name,
        anzahl: berater.reduce((summe, b) => summe + b.values[i], 0),
      }));
      const tabelle = PERIODS.map(([name, euro, anzahl], i) => ({
        name,
        beitraege: euro + beitraege(spannen[i]),
        anmeldungen: anzahl + anmeldungen(spannen[i]),
      }));

      return {
        mitglieder: this.store.gesamt(),
        mitgliederImMonat: tabelle[2].anmeldungen,
        beitraege: tabelle[4].beitraege,
        beitraegeVorjahr: VORJAHR.beitraege,
        neue: tabelle[4].anmeldungen,
        neueVorjahr: VORJAHR.neue,
        beratungen: topicSummen.reduce((summe, t) => summe + t.anzahl, 0),
        beratungenVorjahr: VORJAHR.beratungen,
        berater,
        topicSummen,
        arten: ART_COUNTS.map(([name, n]) => ({
          name,
          anzahl: n + beratungen((b) => b.art === name),
        })),
        quellen: SOURCE_COUNTS.map(([name, n]) => ({
          name,
          anzahl: n + this.seitStart((a) => (a.detail.survey === name ? 1 : 0)),
        })),
        zeitraeume: tabelle,
      };
    });
  }

  /** Zählt etwas über alle Beispiele und zieht den Stand vom Start ab. */
  private seitStart(zaehle: (akte: MemberAkte) => number): number {
    const summe = (akten: readonly MemberAkte[]) => akten.reduce((s, a) => s + zaehle(a), 0);
    return summe(this.store.akten()) - summe(this.store.start);
  }
}

type Zeitraum = [von: string, bis: string];

/** Heute, diese Woche (ab Montag), Monat, Vormonat, Jahr, immer: gleiche Reihenfolge wie PERIODS. */
function zeitraeume(): Zeitraum[] {
  const tag = parseDatum(heute())!;
  const [j, m, t] = [tag.getFullYear(), tag.getMonth(), tag.getDate()];
  const seitMontag = (tag.getDay() + 6) % 7;
  const spanne = (von: Date, bis: Date): Zeitraum => [formatDatum(von), formatDatum(bis)];
  return [
    spanne(tag, tag),
    spanne(new Date(j, m, t - seitMontag), new Date(j, m, t - seitMontag + 6)),
    spanne(new Date(j, m, 1), new Date(j, m + 1, 0)),
    spanne(new Date(j, m - 1, 1), new Date(j, m, 0)),
    spanne(new Date(j, 0, 1), new Date(j, 11, 31)),
    ['01.01.1900', '31.12.2999'],
  ];
}

// ---------- Berichte ----------

@Injectable()
export class ReportDemo extends ReportService {
  private readonly store = inject(MockStore);

  members(von: string, bis: string): Observable<MitgliedZeile[]> {
    return antwort(() =>
      this.sortiert()
        .filter(({ member }) => liegtZwischen(member.seit, von, bis))
        .map(({ member: m, detail: d }) => ({
          year: m.year,
          num: m.num,
          vorname: m.vorname,
          nachname: m.nachname,
          geburt: m.geburt,
          svn: m.svn,
          adresse: d.adresse,
          mobil: d.mobil,
          email: d.email,
          seit: m.seit,
          status: m.status,
        })),
    );
  }

  payments(von: string, bis: string): Observable<ZahlungsZeile[]> {
    return antwort(() =>
      this.sortiert()
        .flatMap(({ member: { year, num, vorname, nachname }, detail }) =>
          detail.payments.map((zahlung) => ({ year, num, vorname, nachname, zahlung })),
        )
        .filter(({ zahlung }) => liegtZwischen(zahlung.datum, von, bis))
        .sort((a, b) => neuesteZuerst(a.zahlung, b.zahlung)),
    );
  }

  private sortiert(): MemberAkte[] {
    return [...this.store.akten()].sort((a, b) => nachNummer(a.member, b.member));
  }
}
