import { provideHttpClient, withFetch } from '@angular/common/http';
import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter } from '@angular/router';
import { routes } from './app.routes';
import { HttpRoomApi } from './rooms/http-room-api';
import { RoomApi } from './rooms/room-api';
import { PlayerSession } from './rooms/player-session';
import { SessionStoragePlayerSession } from './rooms/session-storage-player-session';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    provideHttpClient(withFetch()),
    { provide: RoomApi, useClass: HttpRoomApi },
    { provide: PlayerSession, useClass: SessionStoragePlayerSession },
  ],
};
