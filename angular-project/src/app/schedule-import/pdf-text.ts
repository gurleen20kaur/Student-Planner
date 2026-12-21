/**
 * Reads the selectable text of a PDF, one line per visual line.
 * PDF.js is loaded only when this is first called, so it stays out of the main bundle.
 */
export async function extractPdfText(file: Blob): Promise<string> {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs'; // copied from node_modules by angular.json
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  try {
    const lines: string[] = [];
    for (let p = 1; p <= doc.numPages; p++) {
      const { items } = await (await doc.getPage(p)).getTextContent();
      let line = '';
      let y: number | null = null;
      for (const item of items) {
        if (!('str' in item)) continue;
        const itemY = item.transform[5];
        // A new baseline means a new line, even when PDF.js didn't flag one (e.g. table cells).
        if (y !== null && Math.abs(itemY - y) > 2) {
          lines.push(line);
          line = '';
        }
        line += item.str;
        y = itemY;
        if (item.hasEOL) {
          lines.push(line);
          line = '';
          y = null;
        }
      }
      lines.push(line);
    }
    return lines.map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n');
  } finally {
    void doc.destroy();
  }
}
