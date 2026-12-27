import { istWord, pruefeDokument } from './dateien';

describe('Dokumente in der Akte', () => {
  const datei = (name: string, size = 1) => ({ name, size }) as File;

  it('nehmen PDF, Fotos und Word, auch groß geschrieben', () => {
    for (const name of ['a.pdf', 'a.JPG', 'a.jpeg', 'a.png', 'a.webp', 'a.heic', 'a.heif']) {
      expect(pruefeDokument(datei(name)), name).toBe('');
    }
    expect(pruefeDokument(datei('Vollmacht.doc'))).toBe('');
    expect(pruefeDokument(datei('Vollmacht.DOCX'))).toBe('');
  });

  it('nehmen weder andere Arten noch mehr als 10 MB', () => {
    for (const name of ['a.xlsx', 'a.docm', 'a.gif', 'pdf']) {
      expect(pruefeDokument(datei(name)), name).toBe('Nur PDF, Foto oder Word möglich');
    }
    expect(pruefeDokument(datei('a.pdf', 10 * 1024 * 1024))).toBe('');
    expect(pruefeDokument(datei('a.pdf', 10 * 1024 * 1024 + 1))).toBe(
      'Die Datei ist größer als 10 MB',
    );
  });

  it('erkennen Word am Namen', () => {
    expect(['a.doc', 'a.Docx', 'a.pdf', 'doc.pdf'].map(istWord)).toEqual([
      true,
      true,
      false,
      false,
    ]);
  });
});
