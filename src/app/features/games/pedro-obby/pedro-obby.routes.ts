import type { Routes } from '@angular/router';

/**
 * Rotas do Pedro Obby, sob `/jogos/pedro-obby`.
 *
 * A casca (Pedrocoins, abas e avisos) fica fixa em volta das telas de menu;
 * o "Testar" abre em tela cheia, fora da casca, como os jogos do Pedrerê.
 */
export const PEDRO_OBBY_ROUTES: Routes = [
  {
    path: 'testar',
    title: 'Pedro Obby — Testar',
    loadComponent: () => import('./pages/obby-play/obby-play-page').then((m) => m.ObbyPlayPage),
  },
  {
    path: '',
    loadComponent: () => import('./pages/obby-shell/obby-shell').then((m) => m.ObbyShell),
    children: [
      {
        path: '',
        title: 'Pedro Obby',
        loadComponent: () => import('./pages/obby-home/obby-home-page').then((m) => m.ObbyHomePage),
      },
      {
        path: 'criar',
        title: 'Pedro Obby — Criar personagem',
        loadComponent: () => import('./pages/obby-create/obby-create-page').then((m) => m.ObbyCreatePage),
      },
      {
        path: 'personagens',
        title: 'Pedro Obby — Personagens',
        loadComponent: () => import('./pages/obby-characters/obby-characters-page').then((m) => m.ObbyCharactersPage),
      },
      {
        path: 'responder',
        title: 'Pedro Obby — Responder',
        loadComponent: () => import('./pages/obby-chat-help/obby-chat-help-page').then((m) => m.ObbyChatHelpPage),
      },
      {
        path: 'loja',
        title: 'Pedro Obby — Loja',
        loadComponent: () => import('./pages/obby-shop/obby-shop-page').then((m) => m.ObbyShopPage),
      },
    ],
  },
];
