package com.pokeduelist.engine;

import com.pokeduelist.engine.api.Accepted;
import com.pokeduelist.engine.api.Command;
import com.pokeduelist.engine.api.GameEngine;
import com.pokeduelist.engine.api.GameSetup;
import com.pokeduelist.engine.api.PlayerSetup;
import com.pokeduelist.engine.api.Rejected;
import com.pokeduelist.engine.api.RejectionCode;
import com.pokeduelist.engine.api.Result;
import com.pokeduelist.engine.attack.AttackPipeline;
import com.pokeduelist.engine.card.CardCatalog;
import com.pokeduelist.engine.card.EnergyCard;
import com.pokeduelist.engine.card.PokemonCard;
import com.pokeduelist.engine.choice.ChoiceId;
import com.pokeduelist.engine.choice.ChoiceKind;
import com.pokeduelist.engine.choice.PendingChoice;
import com.pokeduelist.engine.event.EventType;
import com.pokeduelist.engine.event.GameEvent;
import com.pokeduelist.engine.event.Visibility;
import com.pokeduelist.engine.model.CardInstance;
import com.pokeduelist.engine.model.GameResult;
import com.pokeduelist.engine.model.GameState;
import com.pokeduelist.engine.model.InstanceId;
import com.pokeduelist.engine.model.MatchStatus;
import com.pokeduelist.engine.model.PlayerId;
import com.pokeduelist.engine.model.PlayerState;
import com.pokeduelist.engine.model.PokemonInPlay;
import com.pokeduelist.engine.model.SetupState;
import com.pokeduelist.engine.model.TurnState;
import com.pokeduelist.engine.model.WinReason;
import com.pokeduelist.engine.random.RandomSource;
import com.pokeduelist.engine.random.RngState;
import com.pokeduelist.engine.rules.Draft;
import com.pokeduelist.engine.rules.KnockoutResolver;
import com.pokeduelist.engine.rules.RuleValidator;
import com.pokeduelist.engine.rules.TurnActions;
import com.pokeduelist.engine.rules.TurnManager;
import com.pokeduelist.engine.victory.VictoryConditionChecker;
import com.pokeduelist.engine.view.ActionOption;
import com.pokeduelist.engine.view.PlayerView;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.stream.IntStream;

public final class DefaultGameEngine implements GameEngine {

    private static final int OPENING_HAND = 7;
    private static final int PRIZE_COUNT = 6;

    private final CardCatalog catalog;
    private final RuleValidator rules;
    private final TurnManager turns = new TurnManager();
    private final TurnActions actions = new TurnActions();
    private final VictoryConditionChecker victory = new VictoryConditionChecker();
    private final AttackPipeline attacks;
    private final KnockoutResolver knockouts;

    public DefaultGameEngine(CardCatalog catalog) {
        this.catalog = Objects.requireNonNull(catalog);
        this.rules = new RuleValidator(catalog);
        this.attacks = new AttackPipeline(catalog);
        this.knockouts = new KnockoutResolver(catalog);
    }

    @Override
    public Result start(GameSetup setup) {
        requireBasicPokemon(setup.first());
        requireBasicPokemon(setup.second());

        var random = new RandomSource(new RngState(setup.seed(), 0));
        List<CardInstance> firstDeck = random.shuffle(instances("p1", setup.first()));
        List<CardInstance> secondDeck = random.shuffle(instances("p2", setup.second()));
        PlayerState first = openingState(setup.first().id(), firstDeck);
        PlayerState second = openingState(setup.second().id(), secondDeck);

        List<GameEvent> events = new ArrayList<>();
        emit(events, 0, Optional.empty(), EventType.GAME_STARTED, Visibility.PUBLIC, Map.of());
        for (PlayerState player : List.of(first, second)) {
            emit(events, 0, Optional.of(player.id()), EventType.DECK_SHUFFLED, Visibility.PUBLIC, Map.of());
        }
        for (PlayerState player : List.of(first, second)) {
            emitDraw(events, 0, player.id(), player.hand());
        }
        Opening firstOpening = resolveMulligans(random, first, events);
        Opening secondOpening = resolveMulligans(random, second, events);

        // Mulligans taken at the same time cancel out: only the player with fewer draws, up to the difference.
        int difference = secondOpening.mulligans() - firstOpening.mulligans();
        List<PendingChoice> pending = new ArrayList<>();
        if (difference > 0) {
            pending.add(extraDraws("p1", firstOpening.player(), difference));
        } else if (difference < 0) {
            pending.add(extraDraws("p2", secondOpening.player(), -difference));
        }
        if (!pending.isEmpty()) {
            emitChoice(events, 0, EventType.CHOICE_REQUESTED, pending.get(0));
        }

        var state = new GameState(setup.matchId(), 0, MatchStatus.SETUP, random.state(), firstOpening.player(),
                secondOpening.player(), Optional.empty(), Optional.empty(), pending,
                new SetupState(firstOpening.mulligans(), secondOpening.mulligans()), 0, Optional.empty(),
                events.size());
        return new Accepted(state, events);
    }

    @Override
    public Result apply(GameState state, PlayerId by, Command command) {
        if (state.status() == MatchStatus.FINISHED) {
            return rejected(RejectionCode.GAME_FINISHED);
        }
        if (!isPlayer(state, by)) {
            return rejected(RejectionCode.NOT_YOUR_TURN);
        }
        return switch (command) {
            case Command.ResolveChoice resolve -> resolveChoice(state, by, resolve);
            case Command.Concede concede -> concede(state, by);
            case Command.ChooseOpening opening -> chooseOpening(state, by, opening);
            case Command.PlaceBasic place -> play(state, by, place);
            case Command.AttachEnergy attach -> play(state, by, attach);
            case Command.Attack attack -> play(state, by, attack);
            case Command.EndTurn end -> play(state, by, end);
        };
    }

    @Override
    public List<ActionOption> legalActions(GameState state, PlayerId player) {
        if (state.status() == MatchStatus.FINISHED || !isPlayer(state, player)) {
            return List.of();
        }
        List<ActionOption> options = new ArrayList<>();
        if (rules.isMainPhaseOf(state, player)) {
            candidates(state, player).forEach(command -> options.add(option(state, player, command)));
        }
        options.add(new ActionOption(new Command.Concede()));
        return List.copyOf(options);
    }

    /** Offered or blocked with the same answer {@code apply} would give. */
    private ActionOption option(GameState state, PlayerId player, Command command) {
        return rules.check(state, player, command)
                .map(rejection -> new ActionOption(command, Optional.of(rejection.code()), rejection.details()))
                .orElseGet(() -> new ActionOption(command));
    }

    /** A command of the main phase. */
    private Result play(GameState state, PlayerId by, Command command) {
        Optional<Rejected> rejection = rules.check(state, by, command);
        if (rejection.isPresent()) {
            return rejection.get();
        }
        var draft = new Draft(state);
        switch (command) {
            case Command.PlaceBasic place -> actions.placeBasic(draft, by, place);
            case Command.AttachEnergy attach -> actions.attachEnergy(draft, by, attach);
            case Command.Attack attack -> {
                Optional<Rejected> stopped = attacks.resolve(draft, by, attack);
                if (stopped.isPresent()) {
                    return stopped.get();
                }
                PlayerId defender = draft.opponent(by).id();
                knockouts.resolve(draft, defender);
                victory.check(draft.first(), draft.second()).ifPresentOrElse(
                        result -> draft.finish(result.winner(), result.reason(), Optional.empty()),
                        () -> knockouts.requestPromotion(draft, defender));
                // With a promotion open, the turn ends once it is answered.
                if (!draft.finished() && draft.pending().isEmpty()) {
                    turns.endTurn(draft);
                }
            }
            case Command.EndTurn end -> turns.endTurn(draft);
            default -> throw new IllegalStateException("not a main phase command: " + command);
        }
        return draft.accept();
    }

    /** Every command of the main phase the player could try with the cards they have, blocked or not. */
    private List<Command> candidates(GameState state, PlayerId id) {
        PlayerState player = state.first().id().equals(id) ? state.first() : state.second();
        long version = state.version();
        List<Command> candidates = new ArrayList<>();
        for (CardInstance card : player.hand()) {
            if (catalog.isBasicPokemon(card.cardId())) {
                candidates.add(new Command.PlaceBasic(version, card.instanceId()));
            }
        }
        for (CardInstance card : player.hand()) {
            if (catalog.card(card.cardId()) instanceof EnergyCard) {
                player.inPlay().forEach(target -> candidates.add(
                        new Command.AttachEnergy(version, card.instanceId(), target.id())));
            }
        }
        player.active().ifPresent(active -> {
            var card = (PokemonCard) catalog.card(active.card().cardId());
            for (int i = 0; i < card.attacks().size(); i++) {
                candidates.add(new Command.Attack(version, i));
            }
        });
        candidates.add(new Command.EndTurn(version));
        return candidates;
    }

    @Override
    public PlayerView view(GameState state, PlayerId player) {
        if (!isPlayer(state, player)) {
            throw new IllegalArgumentException("not a player of this match: " + player.value());
        }
        boolean isFirst = state.first().id().equals(player);
        PlayerState own = isFirst ? state.first() : state.second();
        PlayerState other = isFirst ? state.second() : state.first();
        // Opening placements stay face down until both players have chosen and the first turn starts.
        boolean faceDown = state.turn().isEmpty();

        return new PlayerView(state.matchId(), state.version(), state.status(),
                new PlayerView.Own(own.id(), own.hand(), own.deck().size(), own.prizes().size(), own.discard(),
                        own.active(), own.bench()),
                new PlayerView.Opponent(other.id(), other.hand().size(), other.deck().size(), other.prizes().size(),
                        other.discard(),
                        faceDown ? Optional.empty() : other.active(),
                        faceDown ? List.of() : other.bench(),
                        faceDown ? (other.active().isPresent() ? 1 : 0) + other.bench().size() : 0),
                state.turn(), state.stadium(), choiceFor(state, player), state.result());
    }

    private static Optional<PlayerView.Choice> choiceFor(GameState state, PlayerId player) {
        return state.pending().stream().findFirst().map(choice -> new PlayerView.Choice(choice.kind(),
                Optional.of(choice).filter(open -> open.chooser().equals(player))));
    }

    private Result chooseOpening(GameState state, PlayerId by, Command.ChooseOpening command) {
        Optional<Rejected> rejection = rules.checkOpening(state, by, command);
        if (rejection.isPresent()) {
            return rejection.get();
        }
        var draft = new Draft(state);
        PlayerState player = draft.player(by);
        List<CardInstance> hand = new ArrayList<>(player.hand());
        CardInstance active = take(hand, command.active());
        List<CardInstance> bench = command.bench().stream().map(id -> take(hand, id)).toList();
        draft.put(new PlayerState(player.id(), player.deck(), hand, player.prizes(), player.discard(),
                Optional.of(PokemonInPlay.entering(active, 0)),
                bench.stream().map(card -> PokemonInPlay.entering(card, 0)).toList()));
        draft.emit(Optional.of(by), EventType.OPENING_PLACED, Visibility.OWNER_FULL_OTHERS_COUNT,
                Map.of("active", active, "bench", bench, "count", 1 + bench.size()));
        if (draft.opponent(by).active().isPresent()) {
            beginMatch(draft);
        }
        return draft.accept();
    }

    /** Both openings are placed: prizes, reveal, coin flip and first turn (design section 5). */
    private void beginMatch(Draft draft) {
        for (PlayerState player : List.of(draft.first(), draft.second())) {
            draft.put(new PlayerState(player.id(), player.deck().subList(PRIZE_COUNT, player.deck().size()),
                    player.hand(), player.deck().subList(0, PRIZE_COUNT), player.discard(), player.active(),
                    player.bench()));
        }
        draft.status(MatchStatus.ACTIVE);
        for (PlayerState player : List.of(draft.first(), draft.second())) {
            draft.emit(player.id(), EventType.POKEMON_REVEALED, Map.of(
                    "active", player.active().orElseThrow().stack().get(0),
                    "bench", player.bench().stream().map(pokemon -> pokemon.stack().get(0)).toList()));
        }
        boolean heads = draft.random().nextInt(2) == 0;
        draft.emit(Optional.empty(), EventType.COIN_FLIPPED, Visibility.PUBLIC,
                Map.of("reason", "FIRST_PLAYER", "heads", heads));
        turns.startTurn(draft, heads ? draft.first().id() : draft.second().id(), 1);
    }

    private static CardInstance take(List<CardInstance> hand, InstanceId id) {
        CardInstance card = hand.stream().filter(held -> held.instanceId().equals(id)).findFirst().orElseThrow();
        hand.remove(card);
        return card;
    }

    private Result resolveChoice(GameState state, PlayerId by, Command.ResolveChoice command) {
        if (command.expectedVersion() != state.version()) {
            return rejected(RejectionCode.STALE_VERSION);
        }
        Optional<PendingChoice> open = state.pending().stream().findFirst()
                .filter(choice -> choice.chooser().equals(by) && choice.id().equals(command.choiceId()));
        if (open.isEmpty()) {
            return rejected(RejectionCode.NOT_YOUR_CHOICE);
        }
        PendingChoice choice = open.get();
        if (!choice.accepts(command.selection())) {
            return rejected(RejectionCode.INVALID_SELECTION);
        }

        List<PendingChoice> pending = state.pending().subList(1, state.pending().size());
        var draft = new Draft(state);
        draft.pending(pending);
        draft.emit(Optional.of(by), EventType.CHOICE_RESOLVED, Visibility.PUBLIC, Map.of("kind", choice.kind()));
        String selected = command.selection().get(0);
        switch (choice.kind()) {
            // The selected option of EXTRA_DRAWS is the number of cards.
            case EXTRA_DRAWS -> draft.draw(by, Integer.parseInt(selected));
            case PROMOTE_ACTIVE -> {
                // The knockout paused the end of the attacker's turn.
                knockouts.promote(draft, by, selected);
                turns.endTurn(draft);
            }
        }
        if (!pending.isEmpty()) {
            draft.emit(pending.get(0).chooser(), EventType.CHOICE_REQUESTED, Map.of("kind", pending.get(0).kind()));
        }
        return draft.accept();
    }

    private static Result concede(GameState state, PlayerId by) {
        PlayerId winner = state.first().id().equals(by) ? state.second().id() : state.first().id();
        var result = new GameResult(Optional.of(winner), WinReason.CONCEDE);
        var event = new GameEvent(state.nextEventSeq(), state.turn().map(TurnState::number).orElse(0),
                Optional.of(by), EventType.GAME_ENDED, Visibility.PUBLIC,
                Map.of("winner", winner, "reason", result.reason()));
        var finished = new GameState(state.matchId(), state.version() + 1, MatchStatus.FINISHED, state.rng(),
                state.first(), state.second(), state.turn(), state.stadium(), List.of(), state.setup(),
                state.suddenDeathRound(), Optional.of(result), state.nextEventSeq() + 1);
        return new Accepted(finished, List.of(event));
    }

    private static boolean isPlayer(GameState state, PlayerId player) {
        return state.first().id().equals(player) || state.second().id().equals(player);
    }

    private static List<CardInstance> instances(String prefix, PlayerSetup player) {
        return IntStream.range(0, player.deck().size())
                .mapToObj(i -> new CardInstance(new InstanceId(prefix + "-" + (i + 1)), player.deck().get(i)))
                .toList();
    }

    private static PlayerState openingState(PlayerId id, List<CardInstance> shuffled) {
        return new PlayerState(id, shuffled.subList(OPENING_HAND, shuffled.size()),
                shuffled.subList(0, OPENING_HAND), List.of(), List.of(), Optional.empty(), List.of());
    }

    private void requireBasicPokemon(PlayerSetup player) {
        if (player.deck().stream().noneMatch(catalog::isBasicPokemon)) {
            throw new IllegalArgumentException("a deck needs a Basic Pokemon: " + player.id().value());
        }
    }

    /** Shows, reshuffles and redraws the hand until it holds a Basic Pokemon (RF-01a). */
    private Opening resolveMulligans(RandomSource random, PlayerState player, List<GameEvent> events) {
        int mulligans = 0;
        while (player.hand().stream().noneMatch(card -> catalog.isBasicPokemon(card.cardId()))) {
            Optional<PlayerId> actor = Optional.of(player.id());
            emit(events, 0, actor, EventType.MULLIGAN_DECLARED, Visibility.PUBLIC, Map.of("cards", player.hand()));
            List<CardInstance> cards = new ArrayList<>(player.hand());
            cards.addAll(player.deck());
            player = openingState(player.id(), random.shuffle(cards));
            emit(events, 0, actor, EventType.DECK_SHUFFLED, Visibility.PUBLIC, Map.of());
            emitDraw(events, 0, player.id(), player.hand());
            mulligans++;
        }
        return new Opening(player, mulligans);
    }

    private static PendingChoice extraDraws(String prefix, PlayerState chooser, int extraMulligans) {
        int most = Math.min(extraMulligans, chooser.deck().size() - PRIZE_COUNT);
        List<String> options = IntStream.rangeClosed(0, most).mapToObj(Integer::toString).toList();
        return new PendingChoice(new ChoiceId(prefix + "-extra-draws"), chooser.id(), ChoiceKind.EXTRA_DRAWS,
                options, 1, 1);
    }

    private static Rejected rejected(RejectionCode code) {
        return new Rejected(code, Map.of());
    }

    private static void emitDraw(List<GameEvent> events, long firstSeq, PlayerId player, List<CardInstance> cards) {
        emit(events, firstSeq, Optional.of(player), EventType.CARDS_DRAWN, Visibility.OWNER_FULL_OTHERS_COUNT,
                Map.of("cards", List.copyOf(cards), "count", cards.size()));
    }

    /** Public because it names the kind only: the options travel in the chooser's {@code PlayerView}. */
    private static void emitChoice(List<GameEvent> events, long firstSeq, EventType type, PendingChoice choice) {
        emit(events, firstSeq, Optional.of(choice.chooser()), type, Visibility.PUBLIC, Map.of("kind", choice.kind()));
    }

    /** Appends a setup event (turn 0). {@code firstSeq} is the sequence number of the first event of the list. */
    private static void emit(List<GameEvent> events, long firstSeq, Optional<PlayerId> actor, EventType type,
            Visibility visibility, Map<String, Object> payload) {
        events.add(new GameEvent(firstSeq + events.size(), 0, actor, type, visibility, payload));
    }

    private record Opening(PlayerState player, int mulligans) {
    }
}
