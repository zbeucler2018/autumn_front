import { isTouch } from './common/device'

/**
 * Pull-model input. Systems read held keys, key presses and the mouse delta;
 * the game loop resets the press buffers after each frame and physics step.
 *
 * Mouse-look uses Pointer Lock; click anywhere on `canvas` to engage. A phone has
 * no mouse to capture: there `TouchControls` presses the keys.
 */
export class InputManager {
  private keys = new Set<string>()
  /**
   * A browser/trackpad can deliver a key tap entirely between two animation
   * frames. Keep movement taps alive briefly so the fixed-step simulation sees
   * them; a real held key still uses `keys` and is released normally.
   */
  private moveTapUntil = new Map<string, number>()
  private static readonly MOVE_TAP_GRACE = 160
  /** Used when the deployment is HTTP and Chrome refuses Pointer Lock. */
  private mouseFallback = false
  /** Keys that went down this frame; cleared by endFrame(). */
  private pressedThisFrame = new Set<string>()
  /** Keys that went down since the last physics step; cleared by endStep(). */
  private pressedThisStep = new Set<string>()
  /** Which way a touch stick is pushed: right and forward, together 1 long. The keys are held as well. */
  stick: { x: number; y: number } | null = null
  private mouseDx = 0
  private mouseDy = 0
  private tiltYaw = 0
  private tiltPitch = 0
  lmb = false
  rmb = false
  /** Persistent ADS state for keyboard/trackpad play; physical RMB still works independently. */
  adsToggle = false
  locked = false
  /** True once the player has clicked into the game for the first time. */
  engaged = false
  /** While true the keys do nothing, e.g. in a menu over a match that goes on. */
  muted = false
  /** While true, letting go of the mouse doesn't stop the player from walking on. */
  keepsKeys = false

  /** Fired when the mouse is captured by the game or released. */
  onLockChange?: (locked: boolean) => void

  constructor(private canvas: HTMLCanvasElement) {
    canvas.addEventListener('click', () => {
      this.engaged = true
      this.mouseFallback = true
      void this.capture()
    })
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === canvas
      if (this.locked) this.engaged = true
      else if (this.keepsKeys) this.lmb = this.rmb = false
      else this.releaseAll()
      this.onLockChange?.(this.locked)
    })

    window.addEventListener('keydown', (e) => {
      const code = e.code
      // Tab would move the focus out of the game.
      if (code === 'Tab' && this.locked) e.preventDefault()
      // Ctrl crouches, and with these the browser would search, save or add a bookmark.
      if (e.ctrlKey && this.locked && ['KeyQ', 'KeyE', 'KeyA', 'KeyS', 'KeyD'].includes(code)) e.preventDefault()
      // HTTP/Tailscale sessions may not have Pointer Lock. Keep movement keys in
      // the game instead of letting Chrome scroll or otherwise consume them.
      if (this.engaged && ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'ShiftRight'].includes(code)) e.preventDefault()
      this.press(code)
    }, true)
    window.addEventListener('keyup', (e) => this.release(e.code), true)
    // Key-up events don't arrive while the window is unfocused.
    window.addEventListener('blur', () => this.releaseAll())

    // Suppress right-click menu inside the canvas.
    canvas.addEventListener('contextmenu', (e) => e.preventDefault())

    // A phone turns touches into mouse events.
    if (isTouch) return
    document.addEventListener('mousemove', (e) => {
      if (!this.locked && !this.mouseFallback) return
      this.mouseDx += e.movementX
      this.mouseDy += e.movementY
    })

    document.addEventListener('mousedown', (e) => {
      if (!this.locked) return
      if (e.button === 0) this.lmb = true
      if (e.button === 2) this.rmb = true
      this.pressedThisFrame.add(`Mouse${e.button}`)
    })
    document.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.lmb = false
      if (e.button === 2) this.rmb = false
    })

  }

  /**
   * Capture the mouse for looking around. Must follow a click or key press.
   * Browsers refuse for about a second after Escape released it, so retry.
   */
  async capture() {
    if (isTouch) {
      this.engaged = this.locked = true
      this.onLockChange?.(true)
      return
    }
    for (let attempt = 0; attempt < 4 && !this.locked; attempt++) {
      try {
        await this.canvas.requestPointerLock()
        return
      } catch {
        await new Promise((resolve) => setTimeout(resolve, 450))
      }
    }
    // Pointer Lock is unavailable on some private HTTP/Tailscale origins.
    // Keep keyboard movement and ordinary trackpad mouse-look usable instead
    // of failing silently with a running but apparently frozen player.
    this.engaged = true
    this.mouseFallback = true
  }

  /** Give the mouse back, or hide the touch controls. */
  letGo() {
    if (!isTouch) {
      this.mouseFallback = false
      document.exitPointerLock()
      return
    }
    if (!this.locked) return
    this.locked = false
    if (this.keepsKeys) this.lmb = this.rmb = false
    else this.releaseAll()
    this.onLockChange?.(false)
  }

  /** A key goes down, on the keyboard or on the screen. */
  press(code: string) {
    const movement = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'ShiftRight'].includes(code)
    if (!this.engaged && movement) {
      this.engaged = true
    }
    if (movement) this.moveTapUntil.set(code, performance.now() + InputManager.MOVE_TAP_GRACE)
    if (!this.keys.has(code)) {
      this.pressedThisFrame.add(code)
      this.pressedThisStep.add(code)
    }
    this.keys.add(code)
  }

  release(code: string) {
    this.keys.delete(code)
  }

  /** Turn the view as far as a mouse that moves this many pixels. */
  look(dx: number, dy: number) {
    this.mouseDx += dx
    this.mouseDy += dy
  }

  /** The phone was turned this far (radians): to the left and up. */
  tilt(yaw: number, pitch: number) {
    this.tiltYaw += yaw
    this.tiltPitch += pitch
  }

  /** Read & reset how far the phone was turned since the last frame. */
  readTilt(): { yaw: number; pitch: number } {
    const out = { yaw: this.tiltYaw, pitch: this.tiltPitch }
    this.tiltYaw = this.tiltPitch = 0
    return out
  }

  private releaseAll() {
    this.mouseFallback = false
    this.stick = null
    this.keys.clear()
    this.moveTapUntil.clear()
    this.lmb = false
    this.rmb = false
    this.adsToggle = false
  }

  toggleAds() {
    this.adsToggle = !this.adsToggle
  }

  resetAds() {
    this.adsToggle = false
  }

  isDown(code: string): boolean {
    return !this.muted && (this.keys.has(code) || (this.moveTapUntil.get(code) ?? 0) > performance.now())
  }

  /** True only for the first frame the key went down, or the mouse button: `Mouse0` is the left one, `Mouse2` the right one. */
  wasPressed(code: string): boolean {
    return !this.muted && this.pressedThisFrame.has(code)
  }

  /**
   * Like `wasPressed`, for code in the fixed physics step. On fast displays some
   * frames run no step, and `wasPressed` would miss a press made in one of them.
   */
  wasPressedInStep(code: string): boolean {
    return !this.muted && this.pressedThisStep.has(code)
  }

  /** Read & reset the accumulated mouse delta for this frame. */
  readMouseDelta(): { x: number; y: number } {
    const out = { x: this.mouseDx, y: this.mouseDy }
    this.mouseDx = 0
    this.mouseDy = 0
    return out
  }

  /** Called by the game loop after each physics step. */
  endStep() {
    this.pressedThisStep.clear()
  }

  /** Called by the game loop after all systems have read input. */
  endFrame() {
    this.pressedThisFrame.clear()
  }
}
