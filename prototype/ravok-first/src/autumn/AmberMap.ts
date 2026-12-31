import type { MapDefinition } from '../maps'
import { amberWorld, AMBER_HALF_EXTENT } from './AmberWorld'

/** Small Free Roam fixture around the approved Amber terrain anchor. */
export const amberFront: MapDefinition = {
  id: 'amberFront',
  name: 'Autumn Front · Amber Skies',
  description: 'Ravok infantry sandbox in the approved Amber Skies environment.',
  scene: { noDefaultGround: true },
  canBeEmpty: true,
  async build(builder) {
    if (!amberWorld.H) await amberWorld.load()
    const collider = amberWorld.createTerrainCollider(builder.physics, AMBER_HALF_EXTENT)
    builder.registerStaticCollider(collider, 'grass')
  },
}
