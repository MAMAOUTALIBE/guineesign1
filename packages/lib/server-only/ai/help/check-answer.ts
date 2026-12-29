import type { HelpSheet } from '../../../constants/help-sheets';

const LINK_REGEX = /https?:|www\.|\S+@\S+/i;
const NUMBER_REGEX = /\d+/g;
const QUOTED_LABEL_REGEX = /«\s*([^»]+?)\s*»/g;

/** The number at the start of a line only orders the steps. */
const STEP_NUMBER_REGEX = /^\s*\d+[.)]\s/gm;

/** « Répétez l’étape 3 » : refers to a step of the answer itself. */
const STEP_REFERENCE_REGEX = /étapes?\s+(\d+)(?:\s*(?:et|ou|à|-)\s*(\d+))?/gi;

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
  const { numbers, labels } = getAnswerDetails(answer);

  return numbers.every((number) => sourceNumbers.has(number)) && labels.every((label) => source.includes(label));
};

/**
 * The model sometimes answers without saying which sheet it used. The sheet is then the only one which
 * contains all the numbers and labels of the answer. An answer without any such detail can't be traced.
 */
export const findSheetBehindAnswer = (answer: string, sheets: HelpSheet[]) => {
  const { numbers, labels } = getAnswerDetails(answer);

  if (numbers.length === 0 && labels.length === 0) {
    return null;
  }

  const matches = sheets.filter((sheet) => {
    const source = normalize(formatSheetForModel(sheet).replace(STEP_NUMBER_REGEX, ''));
    const sourceNumbers = new Set(source.match(NUMBER_REGEX));

    return numbers.every((number) => sourceNumbers.has(number)) && labels.every((label) => source.includes(label));
  });

  return matches.length === 1 ? matches[0] : null;
};

const getAnswerDetails = (answer: string) => {
  const stepCount = answer.match(STEP_NUMBER_REGEX)?.length ?? 0;

  const numbers =
    answer
      .replace(STEP_NUMBER_REGEX, '')
      .replace(STEP_REFERENCE_REGEX, (reference, ...steps) =>
        steps.slice(0, 2).every((step) => step === undefined || Number(step) <= stepCount) ? '' : reference,
      )
      .match(NUMBER_REGEX) ?? [];

  const labels = [...answer.matchAll(QUOTED_LABEL_REGEX)].map((match) => normalize(match[1]));

  return { numbers, labels };
};
