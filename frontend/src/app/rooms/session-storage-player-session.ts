import { Injectable } from '@angular/core';
import { Admission } from './room.models';
import { PlayerSession } from './player-session';

@Injectable()
export class SessionStoragePlayerSession extends PlayerSession {
  private key(matchId: string): string {
    return `pd.admission.${matchId}`;
  }

  override save(admission: Admission): void {
    sessionStorage.setItem(this.key(admission.matchId), JSON.stringify(admission));
  }

  override find(matchId: string): Admission | null {
    try {
      const raw = sessionStorage.getItem(this.key(matchId));
      if (!raw) return null;
      const value: unknown = JSON.parse(raw);
      if (typeof value !== 'object' || value === null) return null;
      const candidate = value as Partial<Admission>;
      return typeof candidate.code === 'string' &&
        typeof candidate.matchId === 'string' &&
        typeof candidate.playerId === 'string' &&
        typeof candidate.key === 'string'
        ? (candidate as Admission)
        : null;
    } catch {
      return null;
    }
  }

  override clear(matchId: string): void {
    sessionStorage.removeItem(this.key(matchId));
  }
}
