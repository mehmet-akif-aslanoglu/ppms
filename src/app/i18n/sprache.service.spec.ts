import { TestBed } from '@angular/core/testing';
import { SpracheService } from './sprache.service';

describe('SpracheService', () => {
  it('kürzt die Monate nur, wenn die Woche über zwei geht', () => {
    const sprache = TestBed.inject(SpracheService);
    expect(sprache.spanne('07.12.2026', '11.12.2026')).toContain('Dezember 2026');
    const ueberZwei = () => sprache.spanne('30.11.2026', '05.12.2026').replace(/\s/g, ' ');
    expect(ueberZwei()).toBe('30. Nov. – 5. Dez. 2026');
    sprache.sprache.set('tr');
    expect(ueberZwei()).toBe('30 Kas – 5 Ara 2026');
  });

  it('schreibt den kurzen Tag in beiden Sprachen mit Punkten', () => {
    const sprache = TestBed.inject(SpracheService);
    expect(sprache.tagKurz('08.12.2026').replace(/\s/g, ' ')).toBe('Di., 8.12.');
    sprache.sprache.set('tr');
    expect(sprache.tagKurz('08.12.2026')).toBe('8.12. Sal');
  });
});
