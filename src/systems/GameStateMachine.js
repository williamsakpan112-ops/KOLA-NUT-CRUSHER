/**
 * Crystal Frontier — Game State Machine (GDD Part 4.6)
 * Pure ES6 module with zero Phaser or DOM dependencies.
 * Guarantees only IDLE accepts normal player swaps.
 */

export const GAME_STATES = Object.freeze({
  INITIALIZING: 'INITIALIZING',
  IDLE: 'IDLE',
  SWAPPING: 'SWAPPING',
  VALIDATING: 'VALIDATING',
  MATCHING: 'MATCHING',
  CLEARING: 'CLEARING',
  FALLING: 'FALLING',
  REFILLING: 'REFILLING',
  CASCADING: 'CASCADING',
  CHECKING_OBJECTIVES: 'CHECKING_OBJECTIVES',
  VICTORY: 'VICTORY',
  DEFEAT: 'DEFEAT',
  PAUSED: 'PAUSED',
});

export const VALID_TRANSITIONS = Object.freeze({
  [GAME_STATES.INITIALIZING]: [GAME_STATES.IDLE, GAME_STATES.PAUSED],
  [GAME_STATES.IDLE]: [GAME_STATES.SWAPPING, GAME_STATES.PAUSED, GAME_STATES.INITIALIZING],
  [GAME_STATES.SWAPPING]: [GAME_STATES.VALIDATING, GAME_STATES.IDLE, GAME_STATES.PAUSED],
  [GAME_STATES.VALIDATING]: [GAME_STATES.MATCHING, GAME_STATES.IDLE, GAME_STATES.PAUSED],
  [GAME_STATES.MATCHING]: [GAME_STATES.CLEARING, GAME_STATES.PAUSED],
  [GAME_STATES.CLEARING]: [GAME_STATES.FALLING, GAME_STATES.PAUSED],
  [GAME_STATES.FALLING]: [GAME_STATES.REFILLING, GAME_STATES.PAUSED],
  [GAME_STATES.REFILLING]: [GAME_STATES.CASCADING, GAME_STATES.CHECKING_OBJECTIVES, GAME_STATES.PAUSED],
  [GAME_STATES.CASCADING]: [GAME_STATES.MATCHING, GAME_STATES.CHECKING_OBJECTIVES, GAME_STATES.PAUSED],
  [GAME_STATES.CHECKING_OBJECTIVES]: [
    GAME_STATES.IDLE,
    GAME_STATES.VICTORY,
    GAME_STATES.DEFEAT,
    GAME_STATES.PAUSED,
  ],
  [GAME_STATES.VICTORY]: [GAME_STATES.INITIALIZING, GAME_STATES.IDLE],
  [GAME_STATES.DEFEAT]: [GAME_STATES.INITIALIZING, GAME_STATES.IDLE],
  [GAME_STATES.PAUSED]: Object.values(GAME_STATES),
});

export class GameStateMachine {
  constructor(initialState = GAME_STATES.INITIALIZING) {
    this._state = initialState;
    this._previousState = null;
    this._listeners = new Set();
  }

  get state() {
    return this._state;
  }

  get previousState() {
    return this._previousState;
  }

  canAcceptPlayerSwap() {
    return this._state === GAME_STATES.IDLE;
  }

  is(state) {
    return this._state === state;
  }

  canTransition(nextState) {
    const allowed = VALID_TRANSITIONS[this._state];
    return Array.isArray(allowed) && allowed.includes(nextState);
  }

  transition(nextState) {
    if (!this.canTransition(nextState)) {
      throw new Error(`Invalid state transition: ${this._state} -> ${nextState}`);
    }
    const previous = this._state;
    this._previousState = previous;
    this._state = nextState;
    for (const listener of this._listeners) {
      listener(nextState, previous);
    }
    return nextState;
  }

  pause() {
    if (this._state === GAME_STATES.PAUSED) {
      return this._state;
    }
    return this.transition(GAME_STATES.PAUSED);
  }

  resume() {
    if (this._state !== GAME_STATES.PAUSED) {
      return this._state;
    }
    const target = this._previousState && this._previousState !== GAME_STATES.PAUSED
      ? this._previousState
      : GAME_STATES.IDLE;
    return this.transition(target);
  }

  onChange(listener) {
    this._listeners.add(listener);
    return () => this._listeners.delete(listener);
  }
}
