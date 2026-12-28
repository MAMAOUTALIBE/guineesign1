import { getHelpSheets } from '@documenso/lib/constants/help-sheets';
import { answerHelpQuestion } from '@documenso/lib/server-only/ai/help/answer-question';
import { searchHelpSheets } from '@documenso/lib/server-only/ai/help/search-help-sheets';
import { prisma } from '@documenso/prisma';

import { CONTROL_QUESTIONS } from './questions';

/** Le forfait gratuit de Groq est compté en jetons par minute. */
const PAUSE_MS = 25_000;

const withAssistant = process.argv.includes('--assistant');
const answerable = CONTROL_QUESTIONS.filter(({ sheetIds }) => sheetIds.length > 0);

let found = 0;
let first = 0;
let durationMs = 0;

for (const { question, sheetIds } of answerable) {
  const startedAt = performance.now();
  const results = (await searchHelpSheets(question)).map(({ id }) => id);
  durationMs += performance.now() - startedAt;

  const isFound = results.some((id) => sheetIds.includes(id));

  found += Number(isFound);
  first += Number(sheetIds.includes(results[0]));

  if (!sheetIds.includes(results[0])) {
    console.log(`${isFound ? 'PAS EN TÊTE' : 'MANQUÉE'} : ${question}\n  attendue ${sheetIds}, trouvées ${results}`);
  }
}

console.log(
  `\nRecherche dans ${getHelpSheets().length} fiches : ${found}/${answerable.length} trouvées, dont ${first} en tête`,
);
console.log(`Durée moyenne : ${Math.round(durationMs / answerable.length)} ms`);

if (withAssistant) {
  let correct = 0;
  let unavailable = 0;

  for (const [index, { question, sheetIds }] of CONTROL_QUESTIONS.entries()) {
    if (index > 0) {
      await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
    }

    const result = await answerHelpQuestion(question);
    const isTrap = sheetIds.length === 0;

    const isCorrect = isTrap
      ? result.status === 'NOT_FOUND'
      : result.status === 'ANSWERED' && result.sheetIds.some((id) => sheetIds.includes(id));

    correct += Number(isCorrect);
    unavailable += Number(result.status === 'SHEETS_ONLY');

    console.log(
      `\n${isCorrect ? 'OK ' : 'NON'} ${question}\n  ${result.status} ${result.sheetIds} ${result.details.errorCode ?? ''}`,
    );
    console.log(result.answer ?? '  (pas de réponse affichée)');
  }

  console.log(`\nAssistant : ${correct}/${CONTROL_QUESTIONS.length} corrects, ${unavailable} sans réponse de Groq`);
  console.log('Relisez aussi les réponses : ce compte vérifie la fiche utilisée, pas chaque phrase.');
}

await prisma.$disconnect();
