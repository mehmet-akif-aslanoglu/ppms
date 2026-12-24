import { TestBed } from '@angular/core/testing';
import { DarstellungService } from './darstellung.service';

describe('Darstellung', () => {
  beforeEach(() => localStorage.clear());

  const starte = (): DarstellungService => {
    const service = TestBed.inject(DarstellungService);
    TestBed.tick();
    return service;
  };

  it('beginnt mit Türkis und Inter', () => {
    starte();
    expect(document.documentElement.dataset['farbe']).toBe('tuerkis');
    expect(document.documentElement.dataset['schrift']).toBe('inter');
  });

  it('merkt sich Farbe und Schrift getrennt', () => {
    starte().farbe.set('grau');
    TestBed.tick();
    expect(document.documentElement.dataset['farbe']).toBe('grau');
    TestBed.resetTestingModule();
    const neu = starte();
    expect(neu.farbe()).toBe('grau');
    expect(neu.schrift()).toBe('inter');
  });

  it('nimmt bei unbekannten Werten den Standard', () => {
    localStorage.setItem('ppms.farbe', 'lila');
    localStorage.setItem('ppms.schrift', '');
    const service = starte();
    expect(service.farbe()).toBe('tuerkis');
    expect(service.schrift()).toBe('inter');
  });
});
