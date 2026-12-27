import type { PDFPage } from '@libpdf/core';

type PageText = ReturnType<PDFPage['extractText']>;

export type Box = { x: number; y: number; width: number; height: number };

/** An empty space to fill in, drawn with underscores or dots. */
export type DocumentBlank = Box & { id: string };

/**
 * A piece of text with its position in points, from the top left corner of the page.
 */
export type DocumentLine = Box & {
  id: string;
  envelopeItemId: string;
  page: number;
  pageWidth: number;
  pageHeight: number;
  /** The text with each blank replaced by its ID, such as "Name: [B1]". */
  text: string;
  blanks: DocumentBlank[];
};

type PageToRead = Pick<PageText, 'width' | 'height' | 'lines'> & {
  envelopeItemId: string;
  page: number;
};

type PositionedChar = Box & { char: string; fontSize: number };

const BLANK_REGEX = /_{3,}|\.{5,}|…{2,}/g;

/** Two signature blocks side by side share a line in the PDF, but are two places to sign. */
const COLUMN_GAP_IN_FONT_SIZES = 2.2;
const WORD_GAP_IN_FONT_SIZES = 0.17;

const getBoundingBox = (boxes: Box[]): Box => {
  const x = Math.min(...boxes.map((box) => box.x));
  const y = Math.min(...boxes.map((box) => box.y));

  return {
    x,
    y,
    width: Math.max(...boxes.map((box) => box.x + box.width)) - x,
    height: Math.max(...boxes.map((box) => box.y + box.height)) - y,
  };
};

const splitIntoColumns = (chars: PositionedChar[]) => {
  const columns: PositionedChar[][] = [];
  let previous: PositionedChar | null = null;

  for (const char of chars) {
    // Spaces may be stretched to align text, so only the visible characters tell the gap.
    if (char.char.trim() === '') {
      columns.at(-1)?.push(char);
      continue;
    }

    const gap: number = previous ? char.x - (previous.x + previous.width) : 0;

    if (!previous || gap > COLUMN_GAP_IN_FONT_SIZES * char.fontSize) {
      columns.push([]);
    } else if (gap > WORD_GAP_IN_FONT_SIZES * char.fontSize && columns.at(-1)?.at(-1)?.char.trim() !== '') {
      columns.at(-1)?.push({ ...char, char: ' ', x: previous.x + previous.width, width: gap });
    }

    columns.at(-1)?.push(char);
    previous = char;
  }

  return columns;
};

export const getDocumentLines = (pages: PageToRead[]): DocumentLine[] => {
  const lines: DocumentLine[] = [];
  let blankCount = 0;

  for (const page of pages) {
    const pageLines = page.lines.flatMap((line) => {
      const chars = line.spans
        .flatMap((span) => span.chars)
        .map((char) => ({
          char: char.char,
          fontSize: char.fontSize || 10,
          x: char.bbox.x,
          // The PDF counts from the bottom of the page, the editor from the top.
          y: page.height - char.bbox.y - char.bbox.height,
          width: char.bbox.width,
          height: char.bbox.height,
        }));

      return splitIntoColumns(chars);
    });

    for (const chars of pageLines) {
      const visibleChars = chars.filter((char) => char.char.trim() !== '');

      if (visibleChars.length === 0) {
        continue;
      }

      // One entry per UTF-16 unit, so that a match in the text gives the characters it covers.
      const charByIndex = chars.flatMap((char) => Array.from({ length: char.char.length }, () => char));
      const blanks: DocumentBlank[] = [];

      const text = chars
        .map((char) => char.char)
        .join('')
        .replace(BLANK_REGEX, (match, index: number) => {
          blankCount += 1;

          const id = `B${blankCount}`;

          blanks.push({ id, ...getBoundingBox(charByIndex.slice(index, index + match.length)) });

          return `[${id}]`;
        })
        .replace(/\s+/g, ' ')
        .trim();

      lines.push({
        ...getBoundingBox(visibleChars),
        id: `L${lines.length + 1}`,
        envelopeItemId: page.envelopeItemId,
        page: page.page,
        pageWidth: page.width,
        pageHeight: page.height,
        text,
        blanks,
      });
    }
  }

  return lines;
};

const USEFUL_LINE_REGEX =
  /\[B\d+\]|@|\+?\d[\d .-]{7,}\d|sign|paraphe|initial|cachet|lu et approuv|fait [àa]\b|\bdate|\bnom\b|name|pr[ée]nom|entre\b|repr[ée]sent|employ|salari|bailleur|locataire|vendeur|acheteur|client|prestataire|between|landlord|tenant|buyer|seller/i;

const formatLine = (line: DocumentLine) => `${line.id}: ${line.text}`;

/**
 * Writes the document for the model. The free plan of the provider reads little text per minute, so a
 * long document keeps the lines which tell who signs and where, then its beginning.
 */
export const formatDocumentForModel = (lines: DocumentLine[], maxLength: number) => {
  const selectedIndexes = new Set<number>();
  let length = 0;

  const select = (index: number) => {
    const line = lines[index];

    if (!line || selectedIndexes.has(index)) {
      return;
    }

    const lineLength = formatLine(line).length + 1;

    if (length + lineLength <= maxLength) {
      selectedIndexes.add(index);
      length += lineLength;
    }
  };

  // The signatures are at the end, so start there in case even the useful lines are too many.
  for (let index = lines.length - 1; index >= 0; index -= 1) {
    if (USEFUL_LINE_REGEX.test(lines[index].text)) {
      [index, index - 1, index + 1].forEach(select);
    }
  }

  lines.forEach((_, index) => select(index));

  const output: string[] = [];
  let previousIndex = -1;

  for (const [index, line] of lines.entries()) {
    if (!selectedIndexes.has(index)) {
      continue;
    }

    const previousLine = lines[previousIndex];

    if (!previousLine || previousLine.page !== line.page || previousLine.envelopeItemId !== line.envelopeItemId) {
      output.push(`--- page ${line.page} ---`);
    }

    if (index !== previousIndex + 1) {
      output.push('(...)');
    }

    output.push(formatLine(line));
    previousIndex = index;
  }

  return { text: output.join('\n'), isPartial: selectedIndexes.size < lines.length };
};
