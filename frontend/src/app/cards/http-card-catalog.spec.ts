import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { CardData } from './card.models';
import { HttpCardCatalog } from './http-card-catalog';

describe('HttpCardCatalog', () => {
  let catalog: HttpCardCatalog;
  let http: HttpTestingController;

  const pikachu: CardData = {
    id: 'xy1-1',
    name: 'Pikachu',
    supertype: 'POKEMON',
    subtypes: ['Basic'],
    hp: 60,
    types: ['Lightning'],
    attacks: [{ name: 'Nuzzle', cost: ['Colorless'], damage: '10', text: null }],
    weaknesses: [{ type: 'Fighting', value: 'x2' }],
    resistances: [{ type: 'Metal', value: '-20' }],
    retreatCost: ['Colorless'],
    imageUrl: '/api/cards/xy1-1/image',
  };

  const lightning: CardData = {
    id: 'xy1-2',
    name: 'Lightning Energy',
    supertype: 'ENERGY',
    subtypes: ['Basic'],
    hp: null,
    types: ['Lightning'],
    attacks: [],
    weaknesses: [],
    resistances: [],
    retreatCost: [],
    imageUrl: '/api/cards/xy1-2/image',
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), HttpCardCatalog],
    });
    catalog = TestBed.inject(HttpCardCatalog);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('requests missing ids and returns the found cards keyed by id', async () => {
    const result = firstValueFrom(catalog.cards(['xy1-1', 'xy1-2']));
    const req = http.expectOne('/api/cards?ids=xy1-1,xy1-2');
    expect(req.request.method).toBe('GET');
    req.flush([pikachu, lightning]);

    const cards = await result;
    expect(cards.get('xy1-1')).toEqual(pikachu);
    expect(cards.get('xy1-2')).toEqual(lightning);
    expect(cards.size).toBe(2);
  });

  it('uses the cache and makes no request for cached ids', async () => {
    const first = firstValueFrom(catalog.cards(['xy1-1']));
    http.expectOne('/api/cards?ids=xy1-1').flush([pikachu]);
    await first;

    const second = firstValueFrom(catalog.cards(['xy1-1']));
    http.expectNone('/api/cards?ids=xy1-1');
    expect((await second).get('xy1-1')).toEqual(pikachu);
  });

  it('requests only the missing ids when some are cached', async () => {
    const first = firstValueFrom(catalog.cards(['xy1-1']));
    http.expectOne('/api/cards?ids=xy1-1').flush([pikachu]);
    await first;

    const result = firstValueFrom(catalog.cards(['xy1-1', 'xy1-2']));
    const req = http.expectOne('/api/cards?ids=xy1-2');
    req.flush([lightning]);

    const cards = await result;
    expect(cards.get('xy1-1')).toEqual(pikachu);
    expect(cards.get('xy1-2')).toEqual(lightning);
  });

  it('collapses duplicate ids into one request and one result', async () => {
    const result = firstValueFrom(catalog.cards(['xy1-1', 'xy1-1', 'xy1-2']));
    const req = http.expectOne('/api/cards?ids=xy1-1,xy1-2');
    req.flush([pikachu, lightning]);

    const cards = await result;
    expect(cards.size).toBe(2);
    expect(cards.get('xy1-1')).toEqual(pikachu);
  });

  it('shares one in-flight request for concurrent calls for the same missing id', async () => {
    const first = firstValueFrom(catalog.cards(['xy1-1']));
    const second = firstValueFrom(catalog.cards(['xy1-1']));

    const req = http.expectOne('/api/cards?ids=xy1-1');
    req.flush([pikachu]);

    expect((await first).get('xy1-1')).toEqual(pikachu);
    expect((await second).get('xy1-1')).toEqual(pikachu);
  });

  it('splits more than 100 ids into several requests and merges the results', async () => {
    const ids = Array.from({ length: 101 }, (_, i) => `xy1-${i + 1}`);
    const cards = ids.map((id) => ({ ...pikachu, id, name: id, imageUrl: `/api/cards/${id}/image` }));
    const result = firstValueFrom(catalog.cards(ids));

    const firstReq = http.expectOne((request) => request.url === `/api/cards?ids=${ids.slice(0, 100).map((id) => encodeURIComponent(id)).join(',')}`);
    const secondReq = http.expectOne('/api/cards?ids=xy1-101');
    firstReq.flush(cards.slice(0, 100));
    secondReq.flush(cards.slice(100));

    const found = await result;
    expect(found.size).toBe(101);
    expect(found.get('xy1-1')?.id).toBe('xy1-1');
    expect(found.get('xy1-101')?.id).toBe('xy1-101');
  });

  it('leaves unknown ids out of the result', async () => {
    const result = firstValueFrom(catalog.cards(['xy1-1', 'missing']));
    http.expectOne('/api/cards?ids=xy1-1,missing').flush([pikachu]);

    const cards = await result;
    expect(cards.size).toBe(1);
    expect(cards.has('missing')).toBe(false);
  });

  it('errors the observable and caches nothing when the request fails', async () => {
    const failed = firstValueFrom(catalog.cards(['xy1-1']));
    http.expectOne('/api/cards?ids=xy1-1').flush(null, { status: 500, statusText: 'Server Error' });
    await expect(failed).rejects.toMatchObject({ status: 500 });

    const retry = firstValueFrom(catalog.cards(['xy1-1']));
    const req = http.expectOne('/api/cards?ids=xy1-1');
    req.flush([pikachu]);

    expect((await retry).get('xy1-1')).toEqual(pikachu);
  });

  it('builds the image url for both sizes', () => {
    expect(catalog.imageUrl(pikachu, 'small')).toBe('/api/cards/xy1-1/image?size=small');
    expect(catalog.imageUrl(pikachu, 'large')).toBe('/api/cards/xy1-1/image?size=large');
  });
});
