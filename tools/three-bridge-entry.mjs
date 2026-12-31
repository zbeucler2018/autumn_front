import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'

const amber = (x, y, z) => new THREE.Vector3(-x, y, z)
const mirror = (v) => new THREE.Vector3(-v[0], v[1], v[2])

class ThreeBridge {
  constructor(raw) {
    this.raw = raw
    this.enabled = false
    this.ready = false
    this.frames = 0
    this.renderMs = []
    this.renderer = new THREE.WebGLRenderer({ canvas: raw.gl.canvas, context: raw.gl, antialias: false, alpha: false, preserveDrawingBuffer: false })
    this.renderer.autoClear = false
    this.renderer.autoClearColor = false
    this.renderer.autoClearDepth = false
    this.renderer.autoClearStencil = false
    this.renderer.setPixelRatio(1)
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.scene = new THREE.Scene()
    this.camera = new THREE.Camera()
    this.model = null
    this.attachment = null
    this.marker = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 8), new THREE.MeshBasicMaterial({ color: 0x56f6ff, toneMapped: false }))
    this.buried = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 8), new THREE.MeshBasicMaterial({ color: 0xff39c8, toneMapped: false }))
    this.column = new THREE.Mesh(new THREE.BoxGeometry(0.24, 4, 0.24), new THREE.MeshBasicMaterial({ color: 0xffd26a, toneMapped: false }))
    this.scene.add(this.marker, this.buried, this.column)
  }

  async load() {
    const gltf = await new GLTFLoader().loadAsync('assets/models/characters/infantry_soldier.glb')
    this.model = gltf.scene
    this.model.traverse((node) => {
      if (!node.isMesh) return
      node.frustumCulled = false
      node.material.side = THREE.DoubleSide
      node.material.toneMapped = false
    })
    const mount = this.model.getObjectByName('RifleMount') || this.model
    this.attachment = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.14), new THREE.MeshBasicMaterial({ color: 0x56f6ff, toneMapped: false }))
    mount.add(this.attachment)
    this.scene.add(this.model)
    this.ready = true
    return this
  }

  resize() {
    const { width, height } = this.raw.gl.canvas
    this.renderer.setSize(width, height, false)
  }

  syncCamera(cam) {
    const { width, height } = this.raw.gl.canvas
    const right = mirror(cam.m[0])
    const up = mirror(cam.m[1])
    // Three looks down -Z; Amber's raw pass projects +forward.
    const back = new THREE.Vector3(cam.m[2][0], -cam.m[2][1], -cam.m[2][2])
    this.camera.matrixWorld.makeBasis(right, up, back).setPosition(amber(...cam.o))
    this.camera.matrixWorldInverse.copy(this.camera.matrixWorld).invert()
    const f = cam.f
    this.camera.projectionMatrix.set(2 * f * height / width, 0, 0, 0, 0, 2 * f, 0, 0, 0, 0, -1.000023, -1, 0, 0, -0.4, 0)
    this.camera.projectionMatrixInverse.copy(this.camera.projectionMatrix).invert()
  }

  syncObjects(cam, state) {
    const x = state.o[0] + cam.m[2][0] * 10 + cam.m[0][0] * 2
    const z = state.o[2] + cam.m[2][2] * 10 + cam.m[0][2] * 2
    const y = Math.max(0, state.ground(x, z))
    this.model.position.copy(amber(x, y, z))
    this.model.rotation.set(0, -(state.heading || 0), 0)
    this.marker.position.copy(amber(x + 1.6, y + 1.1, z))
    this.buried.position.copy(amber(x + 1.6, y - 0.35, z))
    this.column.position.copy(amber(x - 1.6, y + 2, z))
  }

  render(cam, state) {
    if (!this.enabled || !this.ready) return
    const start = performance.now()
    this.syncCamera(cam)
    this.syncObjects(cam, state)
    const gl = this.raw.gl
    const stateBefore = this.captureRawState(gl)
    // Preserve the raw pass depth buffer and only reset Three's cached state.
    this.renderer.state.reset()
    this.renderer.render(this.scene, this.camera)
    this.restoreRawState(gl, stateBefore)
    this.frames++
    this.renderMs.push(performance.now() - start)
    if (this.renderMs.length > 600) this.renderMs.shift()
  }

  captureRawState(gl) {
    const textures = []
    const active = gl.getParameter(gl.ACTIVE_TEXTURE)
    for (let i = 0; i < 4; i++) {
      gl.activeTexture(gl.TEXTURE0 + i)
      textures.push(gl.getParameter(gl.TEXTURE_BINDING_2D))
    }
    gl.activeTexture(active)
    return {
      active,
      textures,
      program: gl.getParameter(gl.CURRENT_PROGRAM),
      vao: gl.getParameter(gl.VERTEX_ARRAY_BINDING),
      arrayBuffer: gl.getParameter(gl.ARRAY_BUFFER_BINDING),
      elementBuffer: gl.getParameter(gl.ELEMENT_ARRAY_BUFFER_BINDING),
      framebuffer: gl.getParameter(gl.FRAMEBUFFER_BINDING),
      viewport: gl.getParameter(gl.VIEWPORT),
      depthTest: gl.isEnabled(gl.DEPTH_TEST),
      blend: gl.isEnabled(gl.BLEND),
      cull: gl.isEnabled(gl.CULL_FACE),
      scissor: gl.isEnabled(gl.SCISSOR_TEST),
      stencil: gl.isEnabled(gl.STENCIL_TEST),
      depthMask: gl.getParameter(gl.DEPTH_WRITEMASK),
      colorMask: gl.getParameter(gl.COLOR_WRITEMASK),
      depthFunc: gl.getParameter(gl.DEPTH_FUNC),
      blendSrc: gl.getParameter(gl.BLEND_SRC_RGB),
      blendDst: gl.getParameter(gl.BLEND_DST_RGB),
    }
  }

  restoreRawState(gl, state) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, state.framebuffer)
    gl.viewport(...state.viewport)
    gl.useProgram(state.program)
    gl.bindVertexArray(state.vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, state.arrayBuffer)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, state.elementBuffer)
    for (let i = 0; i < state.textures.length; i++) {
      gl.activeTexture(gl.TEXTURE0 + i)
      gl.bindTexture(gl.TEXTURE_2D, state.textures[i])
    }
    gl.activeTexture(state.active)
    for (const [cap, on] of [[gl.DEPTH_TEST, state.depthTest], [gl.BLEND, state.blend], [gl.CULL_FACE, state.cull], [gl.SCISSOR_TEST, state.scissor], [gl.STENCIL_TEST, state.stencil]]) {
      if (on) gl.enable(cap); else gl.disable(cap)
    }
    gl.depthMask(state.depthMask)
    gl.colorMask(...state.colorMask)
    gl.depthFunc(state.depthFunc)
    gl.blendFunc(state.blendSrc, state.blendDst)
  }

  toggle() {
    this.enabled = !this.enabled
    return this.enabled
  }

  stats() {
    const samples = [...this.renderMs].sort((a, b) => a - b)
    const percentile = (p) => samples.length ? samples[Math.min(samples.length - 1, Math.floor(samples.length * p))] : 0
    return { enabled: this.enabled, ready: this.ready, frames: this.frames, p50: percentile(.5), p95: percentile(.95), p99: percentile(.99) }
  }
}

globalThis.AFThreeBridgeFactory = async (raw) => new ThreeBridge(raw).load()
