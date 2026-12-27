import { FieldType } from '@prisma/client';

import type { TAssistantField } from '../../../types/assistant-proposal';
import type { Box, DocumentLine } from './document-lines';

type AssistantFieldType = TAssistantField['type'];

/** Sizes in points, close to the ones the editor uses on an A4 page. */
const FIELD_SIZES: Record<AssistantFieldType, { width: number; height: number }> = {
  [FieldType.SIGNATURE]: { width: 170, height: 44 },
  [FieldType.INITIALS]: { width: 60, height: 28 },
  [FieldType.NAME]: { width: 170, height: 18 },
  [FieldType.EMAIL]: { width: 170, height: 18 },
  [FieldType.DATE]: { width: 110, height: 18 },
  [FieldType.TEXT]: { width: 170, height: 18 },
  [FieldType.NUMBER]: { width: 90, height: 18 },
};

const PAGE_MARGIN = 20;
const GAP = 3;
const MIN_WIDTH = 50;
const MIN_HEIGHT = 16;

export type PlacedField = Box & { envelopeItemId: string; page: number };

export const doBoxesOverlap = (a: Box, b: Box) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

const areInSameColumn = (a: Pick<Box, 'x' | 'width'>, b: Pick<Box, 'x' | 'width'>) =>
  a.x < b.x + b.width && b.x < a.x + a.width;

type PlaceFieldOptions = {
  /** The ID of a line or of a blank. */
  anchorId: string;
  type: AssistantFieldType;
  lines: DocumentLine[];
  placedFields: PlacedField[];
};

/**
 * Finds where a field goes from the text it belongs to. The model only names the text, because it is
 * unreliable at giving coordinates.
 *
 * Returns null when there is no such text or no room on the page.
 */
export const placeField = ({ anchorId, type, lines, placedFields }: PlaceFieldOptions) => {
  const line = lines.find((l) => l.id === anchorId || l.blanks.some((blank) => blank.id === anchorId));

  if (!line) {
    return null;
  }

  const size = FIELD_SIZES[type];
  const blank = line.blanks.find((b) => b.id === anchorId) ?? (line.blanks.length === 1 ? line.blanks[0] : undefined);

  const pageLines = lines.filter((l) => l !== line && l.page === line.page && l.envelopeItemId === line.envelopeItemId);

  const pageFields = placedFields.filter(
    (field) => field.page === line.page && field.envelopeItemId === line.envelopeItemId,
  );

  const rightEdge = line.pageWidth - PAGE_MARGIN;
  const bottomEdge = line.pageHeight - PAGE_MARGIN;

  const getBoxOnBlank = (blankBox: Box): Box => {
    const width = Math.max(blankBox.width, MIN_WIDTH);
    const bottom = blankBox.y + blankBox.height + 2;

    // Stay below the text above the blank.
    const top = Math.max(
      0,
      ...pageLines
        .filter((l) => areInSameColumn(l, { x: blankBox.x, width }) && l.y + l.height <= blankBox.y + 2)
        .map((l) => l.y + l.height),
    );

    const height = Math.min(size.height, Math.max(bottom - top, MIN_HEIGHT));

    return { x: blankBox.x, y: bottom - height, width, height };
  };

  const getBoxOnTheRight = (): Box | null => {
    const x = line.x + line.width + GAP;

    const nextLineStart = Math.min(
      rightEdge,
      ...pageLines
        .filter((l) => l.x >= x && l.y < line.y + line.height && line.y < l.y + l.height)
        .map((l) => l.x - GAP),
    );

    const width = Math.min(size.width, nextLineStart - x);

    if (width < MIN_WIDTH) {
      return null;
    }

    const height = Math.min(size.height, FIELD_SIZES[FieldType.TEXT].height);

    return { x, y: line.y + line.height / 2 - height / 2, width, height };
  };

  const getBoxBelow = () => {
    const x = Math.min(line.x, rightEdge - size.width);
    const y = line.y + line.height + GAP;

    const nextTextStart = Math.min(
      bottomEdge,
      ...pageLines.filter((l) => l.y >= y - GAP && areInSameColumn(l, { x, width: size.width })).map((l) => l.y),
    );

    const freeHeight = nextTextStart - y - GAP;

    return {
      box: { x, y, width: size.width, height: Math.min(size.height, Math.max(freeHeight, MIN_HEIGHT)) },
      hasRoom: freeHeight >= MIN_HEIGHT,
    };
  };

  const isSignature = type === FieldType.SIGNATURE || type === FieldType.INITIALS;

  let box: Box;
  let isUncertain = false;

  if (blank) {
    box = getBoxOnBlank(blank);
  } else {
    const below = getBoxBelow();
    const right = getBoxOnTheRight();
    const isLabel = line.text.endsWith(':');

    if (right && ((isLabel && !isSignature) || !below.hasRoom)) {
      box = right;
    } else {
      box = below.box;
      isUncertain = !below.hasRoom;
    }
  }

  // Several fields may belong to the same text, such as a signature and its date.
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const overlappingField = pageFields.find((field) => doBoxesOverlap(field, box));

    if (!overlappingField) {
      break;
    }

    box = { ...box, y: overlappingField.y + overlappingField.height + GAP };
    isUncertain = true;
  }

  const isOutsidePage = box.y < 0 || box.y + box.height > line.pageHeight || box.x + box.width > line.pageWidth;

  if (isOutsidePage || pageFields.some((field) => doBoxesOverlap(field, box))) {
    return null;
  }

  return {
    field: { ...box, envelopeItemId: line.envelopeItemId, page: line.page },
    pageWidth: line.pageWidth,
    pageHeight: line.pageHeight,
    isUncertain,
  };
};
