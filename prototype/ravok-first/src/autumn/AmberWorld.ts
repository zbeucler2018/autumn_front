import { Vector3, type PerspectiveCamera } from 'three'
import type RAPIER from '@dimforge/rapier3d-compat'
import type { PhysicsSystem } from '../PhysicsSystem'

/** Local Ravok origin in the approved Amber terrain. The origin is on the 16 m lattice. */
export const AMBER_ANCHOR = { x: 0, y: 0, z: 0 }
export const AMBER_HALF_EXTENT = 160
const SAMPLE_STEP = 16

export class AmberWorld {
  H: Float32Array | null = null
  biome: Uint8Array | null = null
  private worker: Worker | null = null

  async load(): Promise<void> {
    if (this.H && this.biome) return
    const worker = new Worker(new URL('./amber-world-worker.js', import.meta.url), { type: 'classic' })
    this.worker = worker
    await new Promise<void>((resolve, reject) => {
      worker.onmessage = ({ data }) => {
        if (!data.H) return
        this.H = data.H instanceof Float32Array ? data.H : new Float32Array(data.H)
        this.biome = data.tex instanceof Uint8Array ? data.tex : new Uint8Array(data.tex)
        worker.terminate()
        this.worker = null
        resolve()
      }
      worker.onerror = (event) => {
        worker.terminate()
        this.worker = null
        reject(event)
      }
    })
  }

  /** Height sampled on the exact piecewise-triangle surface used by the collider. */
  heightAtAmber(x: number, z: number): number {
    if (!this.H) return 0
    const gx = x / SAMPLE_STEP + 512
    const gz = z / SAMPLE_STEP + 512
    const ix = Math.floor(gx)
    const iz = Math.floor(gz)
    const fx = gx - ix
    const fz = gz - iz
    const at = (i: number, j: number) => this.H![(i & 1023) + ((j & 1023) * 1024)]
    const a = at(ix, iz), b = at(ix + 1, iz), c = at(ix, iz + 1), d = at(ix + 1, iz + 1)
    return fx + fz <= 1
      ? a + (b - a) * fx + (c - a) * fz
      : d + (b - d) * (1 - fz) + (c - d) * (1 - fx)
  }

  /** Three/Ravok local position to the approved raw Amber coordinate frame. */
  toAmber(x: number, y: number, z: number): [number, number, number] {
    return [AMBER_ANCHOR.x - x, AMBER_ANCHOR.y + y, AMBER_ANCHOR.z + z]
  }

  heightAtLocal(x: number, z: number): number {
    const [ax, , az] = this.toAmber(x, 0, z)
    return this.heightAtAmber(ax, az)
  }

  /** Build the exact LOD0 triangle patch that the raw Amber pass renders. */
  createTerrainCollider(physics: PhysicsSystem, halfExtent = AMBER_HALF_EXTENT): RAPIER.Collider {
    if (!this.H) throw new Error('AmberWorld must load before creating terrain collision')
    const count = Math.round((halfExtent * 2) / SAMPLE_STEP) + 1
    const vertices = new Float32Array(count * count * 3)
    for (let row = 0; row < count; row++) {
      const z = -halfExtent + row * SAMPLE_STEP
      for (let col = 0; col < count; col++) {
        const x = -halfExtent + col * SAMPLE_STEP
        const i = row * count + col
        vertices[i * 3] = x
        vertices[i * 3 + 1] = this.heightAtLocal(x, z)
        vertices[i * 3 + 2] = z
      }
    }
    const indices = new Uint32Array((count - 1) * (count - 1) * 6)
    let n = 0
    for (let row = 0; row < count - 1; row++) {
      for (let col = 0; col < count - 1; col++) {
        const k = row * count + col
        // Reflection from Amber reverses winding; keep the local normal upward.
        indices[n++] = k
        indices[n++] = k + count
        indices[n++] = k + 1
        indices[n++] = k + 1
        indices[n++] = k + count
        indices[n++] = k + count + 1
      }
    }
    return physics.createTrimesh(vertices, indices)
  }

  /** Camera packet consumed by the raw renderer; Three's camera remains authoritative. */
  cameraPacket(camera: PerspectiveCamera) {
    camera.updateMatrixWorld(true)
    const e = camera.matrixWorld.elements
    const right = new Vector3(e[0], e[1], e[2])
    const up = new Vector3(e[4], e[5], e[6])
    const back = new Vector3(e[8], e[9], e[10])
    const forward = back.clone().negate()
    const eye = this.toAmber(camera.position.x, camera.position.y, camera.position.z)
    const reflected = (v: Vector3): [number, number, number] => [-v.x, v.y, v.z]
    return {
      o: eye,
      m: [reflected(right), reflected(up), reflected(forward)],
      projection: new Float32Array(camera.projectionMatrix.elements),
      f: camera.projectionMatrix.elements[5] / 2,
    }
  }

  stop() {
    this.worker?.terminate()
    this.worker = null
  }
}

export const amberWorld = new AmberWorld()
