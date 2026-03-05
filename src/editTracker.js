// ============================================================
// EditTracker — Production-Grade Change Tracking Engine
// ============================================================
// Central state manager for all inline text edits.
// Owns baselines, current values, undo history, and persistence.
// No React dependency — pure JS for testability.
// ============================================================

const STORAGE_KEY = 'editTracker_session';

class EditTracker {
  constructor() {
    this.baselines = new Map();  // editId → original text (from slidesContent)
    this.current   = new Map();  // editId → current text (after user edits)
    this.history   = new Map();  // editId → [previous values] for undo
    this._dirty    = new Set();  // editIds that have unsaved changes

    // Restore from localStorage for crash recovery
    this._restoreFromStorage();
  }

  // --- Core API ---

  /**
   * Register a text block with its baseline from slidesContent.
   * Only sets baseline if not already set (prevents HMR resets).
   */
  setBaseline(editId, text) {
    if (!this.baselines.has(editId)) {
      this.baselines.set(editId, text);
    }
  }

  /**
   * Record a user edit. Pushes previous value to undo stack.
   */
  recordEdit(editId, newText) {
    const prev = this.current.has(editId) 
      ? this.current.get(editId) 
      : this.baselines.get(editId);

    // Push to undo history
    if (!this.history.has(editId)) {
      this.history.set(editId, []);
    }
    const stack = this.history.get(editId);
    // Avoid duplicate consecutive entries
    if (stack.length === 0 || stack[stack.length - 1] !== prev) {
      stack.push(prev);
      // Cap history at 50 entries per block
      if (stack.length > 50) stack.shift();
    }

    this.current.set(editId, newText);

    // Mark as dirty if different from baseline
    if (this._isChanged(editId)) {
      this._dirty.add(editId);
    } else {
      this._dirty.delete(editId);
    }

    // Persist for crash recovery
    this._saveToStorage();
  }

  /**
   * Get current value for a block (or null if no edit recorded).
   */
  getCurrent(editId) {
    return this.current.has(editId) ? this.current.get(editId) : null;
  }

  /**
   * Get all pending edits (baseline ≠ current after normalization).
   * Returns array of { editId, originalText, newText }.
   */
  getPendingEdits() {
    const edits = [];
    for (const editId of this._dirty) {
      const original = this.baselines.get(editId);
      const current = this.current.get(editId);
      if (original !== undefined && current !== undefined && this._isChanged(editId)) {
        edits.push({
          editId,
          originalText: original,
          newText: current
        });
      }
    }
    return edits;
  }

  /**
   * Get count of pending unsaved changes.
   */
  getPendingCount() {
    // Revalidate dirty set
    for (const editId of this._dirty) {
      if (!this._isChanged(editId)) {
        this._dirty.delete(editId);
      }
    }
    return this._dirty.size;
  }

  /**
   * Reset baselines after successful save.
   * Updates baselines to current values for committed edits.
   */
  commitEdits(editIds) {
    for (const editId of editIds) {
      const current = this.current.get(editId);
      if (current !== undefined) {
        this.baselines.set(editId, current);
      }
      this._dirty.delete(editId);
      this.history.delete(editId);
    }
    this._saveToStorage();
  }

  /**
   * Undo last edit for a specific block.
   * Returns the previous text, or null if no history.
   */
  undo(editId) {
    const stack = this.history.get(editId);
    if (!stack || stack.length === 0) return null;

    const previous = stack.pop();
    this.current.set(editId, previous);

    if (this._isChanged(editId)) {
      this._dirty.add(editId);
    } else {
      this._dirty.delete(editId);
    }

    this._saveToStorage();
    return previous;
  }

  /**
   * Clear all tracking state. Used when switching presentations, etc.
   */
  reset() {
    this.baselines.clear();
    this.current.clear();
    this.history.clear();
    this._dirty.clear();
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (e) { /* silent */ }
  }

  // --- Internal Helpers ---

  /**
   * Normalize text for comparison.
   * Handles browser quirks: <br> on empty, whitespace collapse, etc.
   */
  _normalize(text) {
    if (text === null || text === undefined) return '';
    return String(text)
      .replace(/<br\s*\/?>/gi, '')   // Browser inserts <br> in empty contenteditable
      .replace(/&nbsp;/gi, ' ')      // Non-breaking spaces
      .replace(/\s+/g, ' ')          // Collapse whitespace
      .trim();
  }

  /**
   * Check if an editId has a meaningful change from baseline.
   */
  _isChanged(editId) {
    const baseline = this.baselines.get(editId);
    const current = this.current.get(editId);
    if (baseline === undefined || current === undefined) return false;
    return this._normalize(baseline) !== this._normalize(current);
  }

  /**
   * Persist current state to localStorage for crash recovery.
   */
  _saveToStorage() {
    try {
      const state = {
        current: Object.fromEntries(this.current),
        dirty: Array.from(this._dirty)
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      // localStorage full or unavailable — silent fail
      console.warn('EditTracker: Could not persist to localStorage', e);
    }
  }

  /**
   * Restore state from localStorage after page reload / crash.
   */
  _restoreFromStorage() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const state = JSON.parse(raw);
      if (state.current) {
        for (const [k, v] of Object.entries(state.current)) {
          this.current.set(k, v);
        }
      }
      if (state.dirty) {
        for (const id of state.dirty) {
          this._dirty.add(id);
        }
      }
    } catch (e) {
      // Corrupt storage — ignore
      console.warn('EditTracker: Could not restore from localStorage', e);
    }
  }
}

// Singleton instance
const editTracker = new EditTracker();
export default editTracker;
