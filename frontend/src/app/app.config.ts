import { provideHttpClient, withFetch } from '@angular/common/http';
import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter } from '@angular/router';
import { routes } from './app.routes';
import { HttpRoomApi } from './rooms/http-room-api';
import { RoomApi } from './rooms/room-api';
import { PlayerSession } from './rooms/player-session';
import { SessionStoragePlayerSession } from './rooms/session-storage-player-session';
import { MatchSocket } from './match-socket/match-socket';
import { MatchStompClientFactory, RxMatchStompClientFactory, StompMatchSocket } from './match-socket/stomp-match-socket';
import { CardCatalog } from './cards/card-catalog';
import { HttpCardCatalog } from './cards/http-card-catalog';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    provideHttpClient(withFetch()),
    { provide: RoomApi, useClass: HttpRoomApi },
    { provide: PlayerSession, useClass: SessionStoragePlayerSession },
    { provide: MatchStompClientFactory, useClass: RxMatchStompClientFactory },
    { provide: MatchSocket, useClass: StompMatchSocket },
    { provide: CardCatalog, useClass: HttpCardCatalog },
  ],
};
