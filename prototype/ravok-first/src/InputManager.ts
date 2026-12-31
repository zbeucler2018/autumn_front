import { isTouch } from './common/device'
import { settings } from './settings'

/**
 * Pull-model input. Systems read held keys, key presses and the mouse delta;
 * the game loop resets the press buffers after each frame and physics step.
 *
 * Mouse-look uses Pointer Lock; click anywhere on `canvas` to engage. A phone has
 * no mouse to capture: there `TouchControls` presses the keys.
 */
export class InputManager {
  private keys = new Set<string>()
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
  private gamepad: Gamepad | null = null
  private gamepadButtons: boolean[] = []
  private gamepadXDownAt = 0
  private gamepadXInteracted = false
  private menuRepeat = 0
  private menuPollHandle: number | null = null
  private context: 'infantry' | 'vehicle' = 'infantry'
  lmb = false
  rmb = false
  /** Persistent ADS state for toggle mode; hold mode uses rmb while the button is down. */
  adsToggle = false
  locked = false
  /** True once the player has clicked into the game for the first time. */
  engaged = false
  /** While true the keys do nothing, e.g. in a menu over a match that goes on. */
  muted = false
  /** While true, letting go of the mouse doesn't stop the player from walking on. */
  keepsKeys = false
  /** Normalized right-stick look, consumed by CameraRig once per frame. */
  gamepadLook = { x: 0, y: 0 }
  /** Analog vehicle controls, kept separate from keyboard fallback. */
  gamepadThrottle = 0
  gamepadBrake = 0
  gamepadSteer = 0
  controllerName = ''
  controllerStandardMapping = false
  controllerConnected = false
  diagnostics = { buttons: [] as boolean[], axes: [] as number[] }

  /** Fired when the mouse is captured by the game or released. */
  onLockChange?: (locked: boolean) => void
  onGamepadPause?: () => void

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
      if (!this.locked && !this.mouseFallback) return
      if (e.button === 0) this.lmb = true
      if (e.button === 2) {
        if (settings.adsMode === 'toggle') this.toggleAds()
        else this.rmb = true
      }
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
    if (!this.engaged && ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'ShiftRight'].includes(code)) {
      this.engaged = true
    }
    if (!this.keys.has(code)) {
      this.pressedThisFrame.add(code)
      this.pressedThisStep.add(code)
      if (code === settings.adsShortcut) this.toggleAds()
    }
    this.keys.add(code)
  }

  release(code: string) {
    this.keys.delete(code)
  }

  /** The normal frame loop starts after the launch menu; keep controller navigation alive before then. */
  startMenuGamepadPolling() {
    if (this.menuPollHandle !== null) return
    const poll = () => {
      this.pollGamepad(1 / 60, true, 'infantry')
      this.menuPollHandle = requestAnimationFrame(poll)
    }
    this.menuPollHandle = requestAnimationFrame(poll)
  }

  stopMenuGamepadPolling() {
    if (this.menuPollHandle !== null) cancelAnimationFrame(this.menuPollHandle)
    this.menuPollHandle = null
  }

  /** Poll the browser Gamepad API and translate it into the existing action state. */
  pollGamepad(dt: number, menuActive = false, context: 'infantry' | 'vehicle' = 'infantry') {
    if (context !== this.context) {
      this.releaseGamepadActions()
      this.context = context
    }
    const pads = typeof navigator.getGamepads === 'function' ? navigator.getGamepads() : []
    const pad = [...pads].find((candidate): candidate is Gamepad => !!candidate && candidate.connected)
    if (!pad && this.gamepad) {
      this.stick = null
      this.releaseGamepadActions()
    }
    this.gamepad = pad ?? null
    this.controllerConnected = !!pad
    this.controllerName = pad?.id ?? ''
    this.controllerStandardMapping = pad?.mapping === 'standard'
    if (!pad) {
      this.gamepadLook.x = this.gamepadLook.y = 0
      this.gamepadThrottle = this.gamepadSteer = 0
      this.gamepadBrake = 0
      this.diagnostics.buttons = []
      this.diagnostics.axes = []
      return
    }

    const threshold = settings.controllerTriggerThreshold
    const button = (index: number) => {
      const value = pad.buttons[index]?.value ?? 0
      return !!pad.buttons[index]?.pressed || value >= threshold
    }
    const current = pad.buttons.map((b) => b.pressed || b.value >= threshold)
    const previous = this.gamepadButtons
    const pressed = (index: number) => current[index] === true && previous[index] !== true
    const released = (index: number) => current[index] !== true && previous[index] === true
    this.gamepadButtons = current
    this.diagnostics.buttons = current
    this.diagnostics.axes = [...pad.axes]

    const axis = (value: number) => {
      const sign = Math.sign(value)
      const magnitude = Math.abs(value)
      const dead = settings.controllerDeadzone
      if (magnitude <= dead) return 0
      const normalized = (magnitude - dead) / (1 - dead)
      return sign * Math.pow(Math.min(1, normalized), settings.controllerResponseCurve)
    }
    const leftX = axis(pad.axes[0] ?? 0)
    const leftY = axis(pad.axes[1] ?? 0)
    const rightX = axis(pad.axes[2] ?? 0)
    const rightY = axis(pad.axes[3] ?? 0)
    this.stick = { x: leftX, y: -leftY }
    this.gamepadLook.x = rightX
    this.gamepadLook.y = settings.controllerInvertY ? -rightY : rightY
    this.gamepadThrottle = button(7) ? (pad.buttons[7]?.value ?? 1) : 0
    this.gamepadBrake = button(6) ? (pad.buttons[6]?.value ?? 1) : 0
    this.gamepadSteer = leftX

    if (menuActive) {
      this.menuRepeat -= dt
      const direction = button(12) || leftY < -0.55 ? 'ArrowUp' : button(13) || leftY > 0.55 ? 'ArrowDown' : button(14) || leftX < -0.55 ? 'ArrowLeft' : button(15) || leftX > 0.55 ? 'ArrowRight' : null
      if (direction && (pressed(({ ArrowUp: 12, ArrowDown: 13, ArrowLeft: 14, ArrowRight: 15 } as Record<string, number>)[direction]) || this.menuRepeat <= 0)) {
        this.dispatchMenuKey(direction)
        this.menuRepeat = 0.18
      }
      if (pressed(0)) this.dispatchMenuKey('Enter')
      if (pressed(1)) this.dispatchMenuKey('Escape')
      if (pressed(8)) this.dispatchMenuKey('Tab')
      if (pressed(9)) this.onGamepadPause?.()
    } else {
      if (pressed(0)) this.press('Space')
      if (released(0)) this.release('Space')
      if (pressed(1)) this.press('KeyC')
      if (released(1)) this.release('KeyC')
      if (pressed(4)) this.press('KeyG')
      if (released(4)) this.release('KeyG')
      // RB maps to the currently-supported alternate equipment action.
      if (pressed(5)) this.press('KeyX')
      if (released(5)) this.release('KeyX')
      if (pressed(10)) this.press('ShiftLeft')
      if (released(10)) this.release('ShiftLeft')
      if (button(7)) this.lmb = true
      else if (released(7) || !button(7)) this.lmb = false
      if (settings.adsMode === 'hold') this.rmb = button(6)
      else if (pressed(6)) this.toggleAds()
      this.handleInteractButton(button(2), pressed(2), released(2), performance.now() / 1000)
      if (pressed(9)) this.onGamepadPause?.()
      if (pressed(8)) this.onGamepadPause?.()
      if (pressed(3)) this.press('KeyV')
      if (released(3)) this.release('KeyV')
    }
  }

  private handleInteractButton(down: boolean, wasPressed: boolean, wasReleased: boolean, now: number) {
    if (wasPressed) {
      this.gamepadXDownAt = now
      this.gamepadXInteracted = false
    }
    if (down && !this.gamepadXInteracted && now - this.gamepadXDownAt >= 0.35) {
      this.press('KeyF')
      this.gamepadXInteracted = true
    }
    if (wasReleased) {
      if (this.gamepadXInteracted) this.release('KeyF')
      else this.press('KeyR')
      this.gamepadXInteracted = false
    }
  }

  private dispatchMenuKey(code: string) {
    if ((code === 'Enter' || code === 'Space') && document.activeElement instanceof HTMLElement && document.activeElement.matches('[data-nav]')) {
      document.activeElement.click()
      return
    }
    document.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true }))
  }

  private releaseGamepadActions() {
    for (const code of ['Space', 'KeyC', 'KeyG', 'KeyX', 'ShiftLeft', 'KeyF', 'KeyV']) this.release(code)
    this.lmb = false
    this.rmb = false
    this.adsToggle = false
    this.gamepadButtons = []
    this.gamepadXInteracted = false
  }

  setContext(context: 'infantry' | 'vehicle') {
    if (this.context !== context) {
      this.releaseGamepadActions()
      this.context = context
    }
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
    return !this.muted && this.keys.has(code)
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
