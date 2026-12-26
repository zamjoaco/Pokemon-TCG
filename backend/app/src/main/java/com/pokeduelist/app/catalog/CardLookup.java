package com.pokeduelist.app.catalog;

import java.util.Collection;
import java.util.List;

/** Reads cards of the local catalog. */
public interface CardLookup {

    /** The cards found, in no particular order; unknown ids are left out. */
    List<CatalogCard> findAllById(Collection<String> ids);
}
