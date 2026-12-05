import type { Routes } from '@angular/router';

/**
 * Rotas do Pedro Harbor, sob `/jogos/pedro-harbor`.
 *
 * A casca (recursos, abas e avisos) fica fixa; cada aba é uma tela filha, e
 * todas leem o mesmo porto guardado na `HarborStore`.
 */
export const PEDRO_HARBOR_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./pages/harbor-shell/harbor-shell').then((m) => m.HarborShell),
    children: [
      {
        path: '',
        title: 'Pedro Harbor',
        loadComponent: () => import('./pages/harbor-board/harbor-board-page').then((m) => m.HarborBoardPage),
      },
      {
        path: 'construir',
        title: 'Pedro Harbor — Construir',
        loadComponent: () => import('./pages/harbor-build/harbor-build-page').then((m) => m.HarborBuildPage),
      },
      {
        path: 'eventos',
        title: 'Pedro Harbor — Eventos',
        loadComponent: () => import('./pages/harbor-events/harbor-events-page').then((m) => m.HarborEventsPage),
      },
      {
        path: 'perfil',
        title: 'Pedro Harbor — Perfil',
        loadComponent: () => import('./pages/harbor-profile/harbor-profile-page').then((m) => m.HarborProfilePage),
      },
      {
        path: 'loja',
        title: 'Pedro Harbor — Loja',
        loadComponent: () => import('./pages/harbor-shop/harbor-shop-page').then((m) => m.HarborShopPage),
      },
    ],
  },
];
