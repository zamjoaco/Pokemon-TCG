import { Observable } from 'rxjs';
import { CardData, CardImageSize } from './card.models';

/** Reads public card data by `cardId`. Cards never change, so implementations may cache them for the session. */
export abstract class CardCatalog {
  /**
   * The cards with these ids, keyed by id. Ids already cached are not requested again; the rest go in one request.
   * Unknown ids are left out of the map. Emits once and completes; errors if the request fails.
   */
  abstract cards(ids: readonly string[]): Observable<ReadonlyMap<string, CardData>>;

  /** URL of the card image at that size, for an `<img src>`. */
  abstract imageUrl(card: CardData, size: CardImageSize): string;
}
