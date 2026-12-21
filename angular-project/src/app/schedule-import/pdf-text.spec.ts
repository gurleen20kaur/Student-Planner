import { extractPdfText } from './pdf-text';

/** Builds a one-page PDF whose text lines sit at the given baselines, with a correct xref table. */
export function makePdf(lines: { text: string; y: number }[]): Blob {
  const stream = lines.map(l => `BT /F1 12 Tf 72 ${l.y} Td (${l.text}) Tj ET`).join('\n');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = objects.map((body, i) => {
    const at = pdf.length;
    pdf += `${i + 1} 0 obj\n${body}\nendobj\n`;
    return at;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  pdf += offsets.map(o => `${String(o).padStart(10, '0')} 00000 n \n`).join('');
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new Blob([pdf], { type: 'application/pdf' });
}

describe('extractPdfText', () => {
  it('returns one line per baseline, with whitespace tidied', async () => {
    const pdf = makePdf([
      { text: 'BIOL 210   Intro Biology', y: 700 },
      { text: 'Lecture: Mon 9:00-10:20am', y: 680 },
    ]);
    expect(await extractPdfText(pdf)).toBe('BIOL 210 Intro Biology\nLecture: Mon 9:00-10:20am');
  });

  it('rejects a file that is not a PDF', async () => {
    await expectAsync(extractPdfText(new Blob(['not a pdf']))).toBeRejected();
  });
});
