// How the barista makes a coffee. The words are ready-made, so nobody asks a model.
// Each step is a sentence with amounts in it, and several coffees share the same sentences.

import { t } from './language.js';

const espresso = (g = 18, ml = 36) => [['Grind {g} g of coffee, fine', { g }], ['Brew {ml} ml of espresso, in about {s} seconds', { ml, s: 27 }]];

/** For one cup each. */
const RECIPES = {
  espresso: { name: 'Espresso', steps: [...espresso(), ['Stir it and drink it at once']] },
  americano: { name: 'Americano', steps: [...espresso(), ['Pour {ml} ml of hot water into a cup', { ml: 120 }], ['Pour the espresso on top']] },
  latte: { name: 'Latte', steps: [...espresso(), ['Heat {ml} ml of milk to about 60 °C, with a little foam', { ml: 220 }], ['Pour the milk slowly over the espresso']] },
  cappuccino: { name: 'Cappuccino', steps: [...espresso(), ['Froth {ml} ml of milk until it is thick and creamy', { ml: 130 }], ['Pour the milk slowly over the espresso']] },
  'flat white': { name: 'Flat white', steps: [...espresso(18, 40), ['Heat {ml} ml of milk to about 60 °C, with a little foam', { ml: 120 }], ['Pour the milk slowly over the espresso']] },
  mocha: { name: 'Mocha', steps: [...espresso(), ['Stir {g} g of dark chocolate into the hot espresso', { g: 20 }], ['Heat {ml} ml of milk to about 60 °C, with a little foam', { ml: 180 }], ['Pour the milk slowly over the espresso']] },
  'turkish coffee': { name: 'Turkish coffee', isOwnWord: true, steps: [['Stir {g} g of very fine coffee into {ml} ml of cold water', { g: 7, ml: 70 }], ['Heat it slowly and do not stir any more'], ['When the foam rises, take it off before it boils'], ['Pour it slowly and wait until the grounds have settled']] },
  'filter coffee': { name: 'Filter coffee', isOwnWord: true, steps: [['Grind {g} g of coffee, medium', { g: 18 }], ['Pour {ml} ml of hot water over it and wait {s} seconds', { ml: 40, s: 30 }], ['Pour the rest slowly, {ml} ml in about three minutes', { ml: 260 }]] },
  'iced latte': { name: 'Iced latte', isOwnWord: true, steps: [...espresso(), ['Fill a glass with ice and {ml} ml of cold milk', { ml: 180 }], ['Pour the espresso on top']] },
  'cold brew': { name: 'Cold brew', steps: [['Grind {g} g of coffee, coarse', { g: 40 }], ['Stir it into {ml} ml of cold water', { ml: 500 }], ['Leave it in the fridge for 12 hours, then strain it']] },
};

const nameOf = ({ name, isOwnWord }) => (isOwnWord ? t(name) : name);
/** Words as somebody types them: without capitals, accents and what is between them. */
const plain = (words) => words.toLowerCase().normalize('NFKD').replace(/[\p{M}\s_-]+/gu, '').replace(/ı/g, 'i');

/** The recipe that somebody asks for, in English or in the language of the café, such as "americano" or "türk kahvesi": `{ name, steps }` or null. */
export function recipeFor(words) {
  const wanted = plain(words).replace(/^cafe/, '');
  if (!wanted) return null;
  const found = Object.entries(RECIPES).find(([key, recipe]) => [key, recipe.name, nameOf(recipe)].some((name) => plain(name) === wanted));
  return found ? { name: nameOf(found[1]), steps: found[1].steps.map(([step, amounts]) => t(step, amounts)) } : null;
}
/** The names of all of them, in the language of the café. */
export const coffees = () => Object.values(RECIPES).map(nameOf);
