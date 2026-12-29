(function (global) {
  "use strict";

  const CoralBuilder = (global.CoralBuilder = global.CoralBuilder || {});

  const DIRECTION_CODES = {
    KeyW: { x: 0, y: -1 },
    ArrowUp: { x: 0, y: -1 },
    KeyS: { x: 0, y: 1 },
    ArrowDown: { x: 0, y: 1 },
    KeyA: { x: -1, y: 0 },
    ArrowLeft: { x: -1, y: 0 },
    KeyD: { x: 1, y: 0 },
    ArrowRight: { x: 1, y: 0 },
  };

  class InputManager {
    constructor(target = global) {
      this.target = target;
      this.heldKeys = new Set();

      this._onKeyDown = (event) => this._handleKeyDown(event);
      this._onKeyUp = (event) => this._handleKeyUp(event);
      this._onClear = () => this.clear();

      if (this.target && this.target.addEventListener) {
        this.target.addEventListener("keydown", this._onKeyDown);
        this.target.addEventListener("keyup", this._onKeyUp);
        this.target.addEventListener("blur", this._onClear);
      }
    }

    _resolveCode(event) {
      if (event.code && DIRECTION_CODES[event.code]) {
        return event.code;
      }
      if (!event.key) return null;
      const key = event.key.toLowerCase();
      if (key === "w" || key === "arrowup") return event.key === "ArrowUp" ? "ArrowUp" : "KeyW";
      if (key === "s" || key === "arrowdown") return event.key === "ArrowDown" ? "ArrowDown" : "KeyS";
      if (key === "a" || key === "arrowleft") return event.key === "ArrowLeft" ? "ArrowLeft" : "KeyA";
      if (key === "d" || key === "arrowright") return event.key === "ArrowRight" ? "ArrowRight" : "KeyD";
      return null;
    }

    _handleKeyDown(event) {
      const code = this._resolveCode(event);
      if (!code) return;

      if (code.startsWith("Arrow") && event.preventDefault) {
        event.preventDefault();
      }
      this.heldKeys.add(code);
    }

    _handleKeyUp(event) {
      const code = this._resolveCode(event);
      if (!code) return;
      this.heldKeys.delete(code);
    }

    clear() {
      this.heldKeys.clear();
    }

    isPressed(code) {
      return this.heldKeys.has(code);
    }

    getMovementVector() {
      let x = 0;
      let y = 0;

      if (this.heldKeys.has("KeyA") || this.heldKeys.has("ArrowLeft")) x -= 1;
      if (this.heldKeys.has("KeyD") || this.heldKeys.has("ArrowRight")) x += 1;
      if (this.heldKeys.has("KeyW") || this.heldKeys.has("ArrowUp")) y -= 1;
      if (this.heldKeys.has("KeyS") || this.heldKeys.has("ArrowDown")) y += 1;

      const length = Math.hypot(x, y);
      if (length > 1) {
        x /= length;
        y /= length;
      }

      return { x, y };
    }

    destroy() {
      if (this.target && this.target.removeEventListener) {
        this.target.removeEventListener("keydown", this._onKeyDown);
        this.target.removeEventListener("keyup", this._onKeyUp);
        this.target.removeEventListener("blur", this._onClear);
      }
      this.clear();
    }
  }

  CoralBuilder.InputManager = InputManager;
})(window);
