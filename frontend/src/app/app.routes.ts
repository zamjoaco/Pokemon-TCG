import { Routes } from '@angular/router';
import { Lobby } from './lobby/lobby';
import { Match } from './match/match';

/** Set by the Angular CLI: false in production builds, which then drop the preview and its chunk. */
declare const ngDevMode: unknown;

export const routes: Routes = [
  { path: '', pathMatch: 'full', title: 'Lobby · PokéDuelist', component: Lobby },
  { path: 'match/:matchId', title: 'Match · PokéDuelist', component: Match },
  ...(ngDevMode
    ? [
        {
          path: 'dev/board',
          loadComponent: () =>
            import('./board/testing/board-preview').then((file) => file.BoardPreview),
        },
      ]
    : []),
  { path: '**', redirectTo: '' },
];
