import type { InputManager } from '../InputManager'
import { el } from '../menu/dom'

/** Small, non-gameplay overlay for checking browser Gamepad API values. */
export class InputDiagnostics {
  readonly root = el('aside', 'input-diagnostics hidden')
  private readonly status = el('strong', '', 'No controller detected')
  private readonly axes = el('code')
  private readonly buttons = el('code')

  constructor(private input: InputManager) {
    this.root.append(el('h3', '', 'Input diagnostics'), this.status,
      el('p', '', 'Axes: ', this.axes), el('p', '', 'Buttons: ', this.buttons),
      el('p', 'option-note', 'F3 or the Input settings button hides this panel.'))
    document.body.append(this.root)
    const toggle = () => this.root.classList.toggle('hidden')
    window.addEventListener('keydown', (event) => { if (event.code === 'F3') { event.preventDefault(); toggle() } })
    window.addEventListener('toggle-input-diagnostics', toggle)
  }

  update() {
    this.status.textContent = this.input.controllerConnected
      ? `${this.input.controllerName} · ${this.input.controllerStandardMapping ? 'standard mapping' : 'custom mapping'}`
      : 'No controller detected'
    this.axes.textContent = this.input.diagnostics.axes.map((value) => value.toFixed(2)).join('  ')
    this.buttons.textContent = this.input.diagnostics.buttons.map((down, index) => `${index}:${down ? '●' : '○'}`).join(' ')
  }
}
