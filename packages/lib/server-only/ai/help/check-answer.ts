import type { HelpSheet } from '../../../constants/help-sheets';

const LINK_REGEX = /https?:|www\.|\S+@\S+/i;
const NUMBER_REGEX = /\d+/g;
const QUOTED_LABEL_REGEX = /«\s*([^»]+?)\s*»/g;

/** The number at the start of a line only orders the steps. */
const STEP_NUMBER_REGEX = /^\s*\d+[.)]\s/gm;

const normalize = (text: string) => text.toLowerCase().replaceAll('’', "'").replace(/\s+/g, ' ');

export const formatSheetForModel = (sheet: HelpSheet) =>
  [
    `[${sheet.id}] ${sheet.title}`,
    sheet.intro,
    ...(sheet.steps ?? []).map((step, index) => `${index + 1}. ${step}`),
    ...(sheet.notes ?? []).map((note) => `- ${note}`),
  ].join('\n');

/**
 * Whether the details people would act on come from the sheets: links, contacts, numbers and labels of
 * buttons. A model can invent them, so an answer with an unknown one is not displayed.
 */
export const isAnswerBackedBySheets = (answer: string, question: string, sheets: HelpSheet[]) => {
  if (LINK_REGEX.test(answer)) {
    return false;
  }

  const source = normalize([question, ...sheets.map(formatSheetForModel)].join('\n'));
  const sourceNumbers = new Set(source.match(NUMBER_REGEX));

  const numbers = answer.replace(STEP_NUMBER_REGEX, '').match(NUMBER_REGEX) ?? [];
  const labels = [...answer.matchAll(QUOTED_LABEL_REGEX)].map((match) => normalize(match[1]));

  return numbers.every((number) => sourceNumbers.has(number)) && labels.every((label) => source.includes(label));
};
