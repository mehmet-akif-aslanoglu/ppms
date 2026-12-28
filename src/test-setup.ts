/** Läuft vor jedem Test: Sprache, Farbe und Anmeldung aus einem anderen Test zählen nicht mehr. */
beforeEach(() => localStorage.clear());

/** Das kennt jsdom nicht. */
Element.prototype.scrollIntoView ??= () => {};
