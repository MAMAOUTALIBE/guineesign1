import { describe, expect, it } from 'vitest';

import type { HelpSheet } from '../../../constants/help-sheets';
import { isAnswerBackedBySheets } from './check-answer';

const sheet: HelpSheet = {
  id: 'fiche',
  title: 'Relancer une personne',
  category: 'Suivre et conserver',
  keywords: '',
  intro: 'Vous pouvez relancer une personne après 3 jours.',
  steps: ['Cliquez sur « Envoyer un rappel ».', 'Confirmez.'],
};

const isBacked = (answer: string, question = 'Comment relancer ?') => isAnswerBackedBySheets(answer, question, [sheet]);

describe('isAnswerBackedBySheets', () => {
  it('accepts the details of the sheets and the numbers of the steps', () => {
    expect(isBacked('1. Attendez 3 jours.\n2. Cliquez sur « Envoyer un rappel ».')).toBe(true);
    expect(isBacked('Cliquez sur «\u00a0envoyer un rappel\u00a0».')).toBe(true);
  });

  it('accepts a number taken from the question', () => {
    expect(isBacked('Non, 45 est trop long.', 'Puis-je attendre 45 jours ?')).toBe(true);
  });

  it('refuses an invented number, button, link or contact', () => {
    expect(isBacked('Attendez 7 jours.')).toBe(false);
    expect(isBacked('Cliquez sur « Relance express ».')).toBe(false);
    expect(isBacked('Allez sur https://exemple.org.')).toBe(false);
    expect(isBacked('Écrivez à aide@exemple.org.')).toBe(false);
  });
});
