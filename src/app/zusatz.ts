import { Routes } from '@angular/router';
import type { Menuepunkt, PasswortAendern } from './layout/menuepunkte';

/** Was es nur mit Backend gibt. In der Demo ist alles leer, mit Backend gilt zusatz.backend.ts. */
export const ZUSATZ_ROUTEN: Routes = [];

export const ZUSATZ_MENUE: Menuepunkt[] = [];

/** Die türkischen Texte dazu. */
export const ZUSATZ_TR: Record<string, string> = {};

/** Zum Ändern des eigenen Passworts, oder null, wenn es das nicht gibt. */
export const PASSWORT_AENDERN: PasswortAendern | null = null;
