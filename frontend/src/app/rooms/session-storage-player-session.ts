import { Injectable } from '@angular/core';
import { Admission } from './room.models';
import { PlayerSession } from './player-session';

@Injectable()
export class SessionStoragePlayerSession extends PlayerSession {
  /** Fallback for this page load when the browser blocks or fills `sessionStorage`. */
  private readonly memory = new Map<string, Admission>();

  private key(matchId: string): string {
    return `pd.admission.${matchId}`;
  }

  override save(admission: Admission): void {
    this.memory.set(admission.matchId, admission);
    try {
      sessionStorage.setItem(this.key(admission.matchId), JSON.stringify(admission));
    } catch {
      // Kept in memory only: the match still works until the tab reloads.
    }
  }

  override find(matchId: string): Admission | null {
    try {
      const raw = sessionStorage.getItem(this.key(matchId));
      if (!raw) return this.memory.get(matchId) ?? null;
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
      return this.memory.get(matchId) ?? null;
    }
  }

  override clear(matchId: string): void {
    this.memory.delete(matchId);
    try {
      sessionStorage.removeItem(this.key(matchId));
    } catch {
      // Nothing stored there.
    }
  }
}
