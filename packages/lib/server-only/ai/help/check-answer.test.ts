import { describe, expect, it } from 'vitest';

import type { HelpSheet } from '../../../constants/help-sheets';
import { findSheetBehindAnswer, isAnswerBackedBySheets } from './check-answer';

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

  it('accepts a reference to a step of the answer, not to a missing one', () => {
    expect(isBacked('1. Ouvrez le menu.\n2. Confirmez.\nRépétez les étapes 1 et 2.')).toBe(true);
    expect(isBacked('1. Ouvrez le menu.\n2. Confirmez.\nRépétez l’étape 7.')).toBe(false);
  });

  it('refuses an invented number, button, link or contact', () => {
    expect(isBacked('Attendez 7 jours.')).toBe(false);
    expect(isBacked('Cliquez sur « Relance express ».')).toBe(false);
    expect(isBacked('Allez sur https://exemple.org.')).toBe(false);
    expect(isBacked('Écrivez à aide@exemple.org.')).toBe(false);
  });
});

describe('findSheetBehindAnswer', () => {
  const other: HelpSheet = { ...sheet, id: 'autre', intro: 'Le fichier ne dépasse pas 5 Mo.' };

  it('finds the only sheet with the details of the answer', () => {
    expect(findSheetBehindAnswer('Le fichier ne doit pas dépasser 5 Mo.', [sheet, other])?.id).toBe('autre');
  });

  it('finds nothing without a detail, or when several sheets have it', () => {
    expect(findSheetBehindAnswer('Oui, sans problème.', [sheet, other])).toBeNull();
    expect(findSheetBehindAnswer('Cliquez sur « Envoyer un rappel ».', [sheet, other])).toBeNull();
    expect(findSheetBehindAnswer('Attendez 7 jours.', [sheet, other])).toBeNull();
  });
});
