import type { PerspectiveCamera, WebGLRenderer } from 'three'
import { amberWorld, type AmberWorld } from './AmberWorld'
import './AmberRawRenderer.js'
import './AmberFX.js'

type RawRenderer = {
  draw: (state: Record<string, unknown>, camera: Record<string, unknown>, fx: { shots: unknown[] }) => void
}

/** Amber's original WebGL2 world pass, injected into Ravok's owned context. */
export class AmberRenderPass {
  private raw: RawRenderer | null = null
  private readonly world: AmberWorld
  private enabled = false
  private frameCount = 0

  constructor(private readonly renderer: WebGLRenderer, world = amberWorld) {
    this.world = world
  }

  async load() {
    await this.world.load()
    ;(globalThis as typeof globalThis & { ground?: (x: number, z: number) => number }).ground = (x, z) => this.world.heightAtAmber(x, z)
    const Raw = (globalThis as typeof globalThis & { AFAmberRawRenderer?: new (...args: unknown[]) => RawRenderer }).AFAmberRawRenderer
    if (!Raw || !this.world.H || !this.world.biome) throw new Error('Amber raw renderer failed to load')
    this.raw = new Raw(this.renderer.domElement, this.world.H, this.world.biome, { mounts: [], body: [], missiles: [] }, this.renderer.getContext())
    this.enabled = true
  }

  setEnabled(enabled: boolean) {
    this.enabled = enabled
  }

  get isEnabled() {
    return this.enabled && this.raw !== null
  }

  render(camera: PerspectiveCamera, time: number) {
    if (!this.isEnabled || !this.raw) return
    const gl = this.renderer.getContext()
    const width = gl.drawingBufferWidth
    const height = gl.drawingBufferHeight
    this.renderer.setRenderTarget(null)
    this.renderer.resetState()
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, width, height)
    gl.enable(gl.DEPTH_TEST)
    gl.enable(gl.STENCIL_TEST)
    gl.depthMask(true)
    gl.colorMask(true, true, true, true)
    gl.stencilMask(0xff)
    gl.clearColor(0, 0, 0, 1)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT)

    const packet = this.world.cameraPacket(camera)
    const amberCamera = { ...packet, show: false }
    const state = {
      o: packet.o,
      m: packet.m,
      time,
      isJet: false,
      slots: [],
      ground: (x: number, z: number) => this.world.heightAtAmber(x, z),
    }
    this.raw.draw(state, amberCamera, { shots: [] })
    this.frameCount++
  }

  stats() {
    return { enabled: this.isEnabled, frames: this.frameCount, anchor: amberWorld === this.world ? '0,0,0' : 'custom' }
  }
}
