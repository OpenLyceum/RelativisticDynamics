/**
 * directionDegrees.ts
 *
 * The direction of a velocity as the Collisions screen writes and speaks it: whole
 * degrees from +x in (−180°, 180°], and 0 for a body at rest.
 */

import { roundSymmetric, type Vector2 } from "scenerystack/dot";
import { COLLISIONS_VIEW } from "../../RelativisticDynamicsConstants.js";

export const directionDegrees = (velocity: Vector2): number => {
  if (velocity.magnitude < COLLISIONS_VIEW.REST_SPEED_TOLERANCE) {
    return 0;
  }
  const degrees = roundSymmetric((Math.atan2(velocity.y, velocity.x) * 180) / Math.PI);
  return degrees === -180 ? 180 : degrees;
};
