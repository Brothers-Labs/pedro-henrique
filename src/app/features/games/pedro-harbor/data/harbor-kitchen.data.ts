import type { Customer, Recipe } from '../models/harbor.model';

export const HARBOR_CUSTOMERS: readonly Customer[] = [
  { id: 'dona-mare', name: 'Dona Maré', emoji: '👵' },
  { id: 'capitao-bento', name: 'Capitão Bento', emoji: '🧔' },
  { id: 'lia-pescadora', name: 'Lia Pescadora', emoji: '👧' },
  { id: 'seu-farol', name: 'Seu Farol', emoji: '👴' },
  { id: 'nina-marinheira', name: 'Nina Marinheira', emoji: '👩' },
  { id: 'tito-do-barco', name: 'Tito do Barco', emoji: '👦' },
];

/** Pratos da cozinha do porto, do mais simples ao mais caprichado. */
export const HARBOR_RECIPES: readonly Recipe[] = [
  {
    id: 'espetinho',
    name: 'Espetinho de camarão',
    emoji: '🍢',
    ingredients: [{ chainId: 'fish', level: 2 }],
    unlockLevel: 1,
  },
  {
    id: 'salada',
    name: 'Salada da horta',
    emoji: '🥗',
    ingredients: [{ chainId: 'garden', level: 3 }],
    unlockLevel: 1,
  },
  {
    id: 'sopa',
    name: 'Sopa do porto',
    emoji: '🍲',
    ingredients: [
      { chainId: 'fish', level: 3 },
      { chainId: 'garden', level: 2 },
    ],
    unlockLevel: 1,
  },
  {
    id: 'camarao-empanado',
    name: 'Camarão empanado',
    emoji: '🍤',
    ingredients: [{ chainId: 'fish', level: 3 }],
    unlockLevel: 1,
  },
  {
    id: 'pao-de-queijo',
    name: 'Pão de queijo',
    emoji: '🥯',
    ingredients: [{ chainId: 'bakery', level: 3 }],
    unlockLevel: 2,
  },
  {
    id: 'sanduiche',
    name: 'Sanduíche do cais',
    emoji: '🥪',
    ingredients: [
      { chainId: 'bakery', level: 2 },
      { chainId: 'garden', level: 3 },
    ],
    unlockLevel: 2,
  },
  {
    id: 'suco',
    name: 'Suco de frutas',
    emoji: '🧃',
    ingredients: [{ chainId: 'orchard', level: 3 }],
    unlockLevel: 3,
  },
  {
    id: 'torta',
    name: 'Torta de frutas',
    emoji: '🥧',
    ingredients: [
      { chainId: 'bakery', level: 3 },
      { chainId: 'orchard', level: 2 },
    ],
    unlockLevel: 3,
  },
  {
    id: 'banquete',
    name: 'Banquete do farol',
    emoji: '🍱',
    ingredients: [
      { chainId: 'fish', level: 4 },
      { chainId: 'garden', level: 4 },
    ],
    unlockLevel: 4,
  },
  {
    id: 'bolo',
    name: 'Bolo de festa',
    emoji: '🎂',
    ingredients: [
      { chainId: 'bakery', level: 5 },
      { chainId: 'orchard', level: 4 },
    ],
    unlockLevel: 5,
  },
];

const RECIPES_BY_ID: ReadonlyMap<string, Recipe> = new Map(HARBOR_RECIPES.map((recipe) => [recipe.id, recipe]));
const CUSTOMERS_BY_ID: ReadonlyMap<string, Customer> = new Map(
  HARBOR_CUSTOMERS.map((customer) => [customer.id, customer]),
);

export function findRecipe(recipeId: string): Recipe | undefined {
  return RECIPES_BY_ID.get(recipeId);
}

export function findCustomer(customerId: string): Customer | undefined {
  return CUSTOMERS_BY_ID.get(customerId);
}
