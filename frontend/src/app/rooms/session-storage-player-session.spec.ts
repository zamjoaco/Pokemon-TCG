import { TestBed } from '@angular/core/testing';
import { SessionStoragePlayerSession } from './session-storage-player-session';

describe('SessionStoragePlayerSession', () => {
  let session: SessionStoragePlayerSession;
  const admission = { code: 'K7M2QX', matchId: 'm1', playerId: 'p1', key: 'secret' };
  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [SessionStoragePlayerSession] });
    session = TestBed.inject(SessionStoragePlayerSession);
  });
  it('saves and finds an admission', () => {
    session.save(admission);
    expect(sessionStorage.getItem('pd.admission.m1')).toBeTruthy();
    expect(session.find('m1')).toEqual(admission);
  });
  it('clears an admission', () => {
    session.save(admission);
    session.clear('m1');
    expect(session.find('m1')).toBeNull();
  });
  it('returns null for corrupt JSON', () => {
    sessionStorage.setItem('pd.admission.m1', '{');
    expect(session.find('m1')).toBeNull();
  });
  it('keeps the admission in memory when storage refuses it', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    expect(() => session.save(admission)).not.toThrow();
    expect(session.find('m1')).toEqual(admission);
    session.clear('m1');
    expect(session.find('m1')).toBeNull();
    vi.restoreAllMocks();
  });
});
