import { Vector3 } from 'three'
import type { NavGrid } from '../ai/NavGrid'
import type { MapLayout } from './layoutTypes'
import { CAPSULE_HALF_HEIGHT, CAPSULE_RADIUS } from '../player/movementConstants'

/** The nav grid returns a body's middle one metre above the floor. */
const NAV_BODY_CENTER = 1
/** A small clearance avoids starting a capsule inside the trimesh. */
const SPAWN_CLEARANCE = 0.06

/** The layout's player spawn (or the map centre), moved to the nearest free spot. */
export function findPlayerSpawn(nav: NavGrid, layout: MapLayout | null): Vector3 {
  const wanted = new Vector3(layout?.playerSpawn?.x ?? 0, (layout?.playerSpawn?.y ?? 0) + 1, layout?.playerSpawn?.z ?? 0)
  const spawn = nav.nearestWalkable(wanted, 50) ?? nav.randomWalkable() ?? wanted.setY(1)
  const capsuleBottom = CAPSULE_HALF_HEIGHT + CAPSULE_RADIUS
  return spawn.setY(spawn.y + capsuleBottom + SPAWN_CLEARANCE - NAV_BODY_CENTER)
}
