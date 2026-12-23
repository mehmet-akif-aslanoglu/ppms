import { Injectable, effect, inject, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';
import { SpracheService } from './sprache.service';

/** Übersetzt den Titel im Browser-Tab, z. B. „Mitglieder · PPMS“. */
@Injectable({ providedIn: 'root' })
export class Seitentitel extends TitleStrategy {
  private readonly title = inject(Title);
  private readonly sprache = inject(SpracheService);
  private readonly seite = signal('');

  constructor() {
    super();
    effect(() => {
      const seite = this.seite();
      this.title.setTitle(seite ? `${this.sprache.t(seite)} · PPMS` : 'PPMS');
    });
  }

  override updateTitle(snapshot: RouterStateSnapshot): void {
    this.seite.set(this.buildTitle(snapshot) ?? '');
  }
}
