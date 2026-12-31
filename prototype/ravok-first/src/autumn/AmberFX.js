// The Amber proof renders the approved world pass without fighter effects.
// Keep the original extension hook available so the raw renderer can be
// constructed while Ravok owns effects and gameplay in this vertical slice.
const Raw = globalThis.AFAmberRawRenderer
if (Raw) {
  Raw.prototype.setupFX = function () {
    this.pool = new Float32Array(0)
    this.fxVA = null
    this.stream = null
  }
  Raw.prototype.renderFX = function () {}
}
