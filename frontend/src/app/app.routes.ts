import { Routes } from '@angular/router';
import { Lobby } from './lobby/lobby';
import { Match } from './match/match';

export const routes: Routes = [
  { path: '', pathMatch: 'full', title: 'Lobby · PokéDuelist', component: Lobby },
  { path: 'match/:matchId', title: 'Match · PokéDuelist', component: Match },
  { path: '**', redirectTo: '' },
];
