const DEFAULT_HISTORY_SIZE = 999;
/**
 * A single observable state with undo/redo history.
 *
 * States are compared with `Object.is` and must be treated as immutable:
 * writing the current value back is a no-op, even if it was mutated in place.
 *
 * Until something is written, `getState()` returns `null` and the history is
 * empty. The first write becomes the baseline that undo cannot go past.
 */
export class CreateContext {
    /** `historySize` may be changed at any time; it applies from the next write. */
    settings;
    #state = null;
    #history = [];
    /** Position of the current state in `#history`; -1 before the first write. */
    #index = -1;
    /** Whether the state has changed since subscribers were last notified. */
    #dirty = false;
    #notification = 0;
    /** Records, not bare handlers: the same handler may be subscribed twice. */
    #subscriptions = new Set();
    constructor(initialState, options = {}) {
        this.settings = { historySize: DEFAULT_HISTORY_SIZE, ...options };
        if (initialState !== undefined) {
            this.#write(initialState);
            this.#dirty = false;
        }
    }
    /**
     * Registers a handler and returns a function removing that registration.
     * Subscribing the same handler twice makes it run twice.
     */
    subscribe(handler) {
        const subscription = { handler };
        this.#subscriptions.add(subscription);
        return () => {
            this.#subscriptions.delete(subscription);
        };
    }
    /** Removes the oldest registration of `handler`, if there is one. */
    unsubscribe(handler) {
        for (const subscription of this.#subscriptions) {
            if (subscription.handler === handler) {
                this.#subscriptions.delete(subscription);
                return;
            }
        }
    }
    /**
     * Writes a state and notifies subscribers. Committing the current state only
     * notifies if an earlier silent `setState` has not been announced yet.
     */
    commit(update) {
        this.setState(update);
        if (this.#dirty) {
            this.#notify();
        }
    }
    /** Writes a state, and its history entry, without notifying subscribers. */
    setState(update) {
        // The updater runs before anything is touched, so a throw changes nothing.
        this.#write(typeof update === "function"
            ? update(this.#state)
            : update);
    }
    getState() {
        return this.#state;
    }
    /** Whether a state, of any value, has ever been written. */
    isInitialized() {
        return this.#index !== -1;
    }
    undo() {
        if (this.hasUndo()) {
            this.#moveTo(this.#index - 1);
        }
    }
    hasUndo() {
        return this.#index > 0;
    }
    redo() {
        if (this.hasRedo()) {
            this.#moveTo(this.#index + 1);
        }
    }
    hasRedo() {
        return this.#index < this.#history.length - 1;
    }
    #moveTo(index) {
        this.#index = index;
        this.#state = this.#history[index];
        this.#notify();
    }
    #write(state) {
        const changed = !Object.is(state, this.#state);
        if (!changed && this.isInitialized()) {
            return;
        }
        // A new state invalidates everything that could have been redone.
        this.#history.length = this.#index + 1;
        this.#history.push(state);
        const excess = this.#history.length - this.#historyLimit();
        if (excess > 0) {
            this.#history.splice(0, excess);
        }
        this.#index = this.#history.length - 1;
        this.#state = state;
        this.#dirty ||= changed;
    }
    #historyLimit() {
        const size = this.settings.historySize;
        return size === undefined || Number.isNaN(size)
            ? DEFAULT_HISTORY_SIZE
            : Math.max(1, Math.floor(size));
    }
    /**
     * Runs the handlers subscribed when the notification started, in order,
     * skipping any that are removed before their turn.
     *
     * If a handler commits again, the nested notification delivers the newest
     * state to everyone, so the outdated one stops there.
     *
     * A throwing handler does not stop the others; errors are rethrown to the
     * caller afterwards, as an `AggregateError` if there are several.
     */
    #notify() {
        this.#dirty = false;
        const notification = ++this.#notification;
        const errors = [];
        for (const subscription of [...this.#subscriptions]) {
            if (this.#notification !== notification) {
                break;
            }
            if (!this.#subscriptions.has(subscription)) {
                continue;
            }
            try {
                subscription.handler.call(undefined, this.#state);
            }
            catch (error) {
                errors.push(error);
            }
        }
        if (errors.length === 1) {
            throw errors[0];
        }
        if (errors.length > 1) {
            throw new AggregateError(errors, "Several state subscribers threw");
        }
    }
}
