/**
 * collisions.test.ts
 *
 * The Collisions screen: the derivation preset reproduces the chapter's
 * symmetric collision; totals are frame-consistent; the inelastic composite
 * carries √s; viewing from the CM frame zeroes the total momentum.
 */

import { Vector2 } from "scenerystack/dot";
import { describe, expect, it } from "vitest";
import { CollisionsModel } from "../src/collisions/model/CollisionsModel.js";
import {
  openingAngle,
  positionAt,
  snapVelocityToGrid,
  solveCollision,
  totalsOf,
} from "../src/collisions/model/collisionGeometry.js";
import { gammaOfBeta } from "../src/common/model/kinematics.js";
import { COLLISIONS } from "../src/RelativisticDynamicsConstants.js";

describe("collision geometry", () => {
  it("returns the derivation's outcome: transverse velocities reverse, x velocities unchanged", () => {
    const model = new CollisionsModel();
    model.applyDerivationPreset();
    const { incoming, outgoing } = model.labStateProperty.value;
    const [a, b] = incoming;
    const [a2, b2] = outgoing;
    expect(a2?.velocity.x).toBeCloseTo(a?.velocity.x ?? Number.NaN, 9);
    expect(a2?.velocity.y).toBeCloseTo(-(a?.velocity.y ?? Number.NaN), 9);
    expect(b2?.velocity.x).toBeCloseTo(0, 9);
    expect(b2?.velocity.y).toBeCloseTo(-(b?.velocity.y ?? Number.NaN), 9);
    expect(a?.velocity.y).toBeCloseTo(-0.3 / gammaOfBeta(0.8), 12);
  });

  it("shows the derivation's mirror image in S′: there A moves straight down", () => {
    const model = new CollisionsModel();
    model.applyDerivationPreset();
    model.frameProperty.value = "moving";
    const [a] = model.viewStateProperty.value.incoming;
    expect(a?.velocity.x).toBeCloseTo(0, 9);
    expect(a?.velocity.y).toBeCloseTo(-0.3, 9);
  });

  it("conserves relativistic totals but not Newton's in the derivation, in both frames", () => {
    const model = new CollisionsModel();
    model.applyDerivationPreset();
    for (const frame of ["lab", "moving", "centerOfMomentum"] as const) {
      model.frameProperty.value = frame;
      const before = model.totalsBeforeProperty.value;
      const after = model.totalsAfterProperty.value;
      expect(after.momentum.x).toBeCloseTo(before.momentum.x, 9);
      expect(after.momentum.y).toBeCloseTo(before.momentum.y, 9);
      expect(after.energy).toBeCloseTo(before.energy, 9);
      if (frame !== "centerOfMomentum") {
        expect(Math.abs(after.newtonianMomentum.y - before.newtonianMomentum.y)).toBeGreaterThan(0.01);
      }
    }
  });

  it("gives zero total momentum in the CM frame", () => {
    const model = new CollisionsModel();
    model.velocity1Property.value = new Vector2(0.7, 0.2);
    model.velocity2Property.value = new Vector2(-0.1, -0.4);
    model.mass2Property.value = 2.5;
    model.frameProperty.value = "centerOfMomentum";
    expect(model.totalsBeforeProperty.value.momentum.magnitude).toBeCloseTo(0, 9);
  });

  it("makes the inelastic composite as heavy as √s, at rest in the head-on preset", () => {
    const model = new CollisionsModel();
    model.applyHeadOnPreset();
    const [composite] = model.labStateProperty.value.outgoing;
    expect(composite?.mass).toBeCloseTo(2.5, 9);
    expect(composite?.velocity.magnitude).toBeCloseTo(0, 9);
    expect(model.invariantMassProperty.value).toBeCloseTo(2.5, 9);
    const before = model.totalsBeforeProperty.value;
    const after = model.totalsAfterProperty.value;
    expect(after.energy).toBeCloseTo(before.energy, 9);
    expect(after.kineticEnergy).toBeCloseTo(0, 9);
    expect(after.restEnergy - before.restEnergy).toBeCloseTo(before.kineticEnergy, 9);
  });

  it("closes the opening angle below 90° for equal masses, target at rest", () => {
    const state = solveCollision(
      { mass: 1, velocity: new Vector2(0.8, 0) },
      { mass: 1, velocity: Vector2.ZERO },
      "elastic",
      Math.PI / 2,
    );
    const angle = openingAngle(state.outgoing) ?? Number.NaN;
    expect(angle).toBeLessThan(Math.PI / 2);
    expect(totalsOf(state.outgoing).energy).toBeCloseTo(totalsOf(state.incoming).energy, 9);
  });

  it("places every body on a straight worldline through the collision event", () => {
    expect(
      positionAt({ mass: 1, velocity: new Vector2(0.5, -0.25) }, -2).equalsEpsilon(new Vector2(-1, 0.5), 1e-12),
    ).toBe(true);
  });
});

describe("snapVelocityToGrid", () => {
  const snap = (v: Vector2): Vector2 => snapVelocityToGrid(v, 0.01, COLLISIONS.MAX_SPEED);

  it("returns exactly to the start after stepping away and back", () => {
    for (const step of [0.05, 0.01]) {
      for (const n of [1, 3, 4, 7, 15]) {
        let v = Vector2.ZERO;
        for (let i = 0; i < n; i++) {
          v = snap(v.plusXY(step, -step / 5));
        }
        expect(v.magnitude).toBeGreaterThan(0);
        for (let i = 0; i < n; i++) {
          v = snap(v.plusXY(-step, step / 5));
        }
        expect(v.x).toBe(0);
        expect(v.y).toBeCloseTo(0, 15);
      }
    }
  });

  it("never exceeds the maximum speed, and can leave the rim again", () => {
    for (let degrees = 0; degrees < 360; degrees += 7) {
      const rim = snap(Vector2.createPolar(2, (degrees * Math.PI) / 180));
      expect(rim.magnitude).toBeLessThanOrEqual(COLLISIONS.MAX_SPEED + 1e-7);
      expect(rim.magnitude).toBeGreaterThan(COLLISIONS.MAX_SPEED - 0.03);
    }
    expect(snap(new Vector2(COLLISIONS.MAX_SPEED - 0.01, 0)).x).toBeCloseTo(0.94, 12);
  });
});

describe("CollisionsModel clock", () => {
  const startsInView = (model: CollisionsModel): void => {
    const time = model.timeProperty.value;
    expect(time).toBeLessThan(0);
    expect(time).toBeGreaterThanOrEqual(-COLLISIONS.RUN_HALF_DURATION);
    for (const body of model.viewStateProperty.value.incoming) {
      const position = positionAt(body, time);
      expect(Math.abs(position.x)).toBeLessThan(COLLISIONS.PLAY_AREA_HALF_WIDTH);
      // The play area is 340 px by 245 px with equal scales.
      expect(Math.abs(position.y)).toBeLessThan((COLLISIONS.PLAY_AREA_HALF_WIDTH * 245) / 340);
    }
  };

  it("starts with both bodies in the play area, whatever the velocities, preset or frame", () => {
    const model = new CollisionsModel();
    startsInView(model);
    model.velocity1Property.value = new Vector2(0, 0.9);
    model.velocity2Property.value = new Vector2(0, -0.9);
    startsInView(model);
    model.frameProperty.value = "moving";
    model.frameBetaProperty.value = -0.95;
    startsInView(model);
    model.applyDerivationPreset();
    startsInView(model);
    model.applyHeadOnPreset();
    startsInView(model);
  });

  it("keeps a run in progress where it is when the start moves earlier", () => {
    const model = new CollisionsModel();
    model.timeProperty.value = -1;
    model.velocity1Property.value = new Vector2(0.1, 0);
    expect(model.timeProperty.value).toBe(-1);
  });

  it("plays again from the start after a finished run", () => {
    const model = new CollisionsModel();
    model.timeProperty.value = COLLISIONS.RUN_HALF_DURATION;
    model.isPlayingProperty.value = true;
    expect(model.timeProperty.value).toBe(model.startTimeProperty.value);
  });

  it("restores every input on reset", () => {
    const model = new CollisionsModel();
    const fresh = new CollisionsModel();
    model.applyDerivationPreset();
    model.mass1Property.value = 3;
    model.mass2Property.value = 2;
    model.modeProperty.value = "inelastic";
    model.frameProperty.value = "moving";
    model.isPlayingProperty.value = true;
    model.step(1);
    model.reset();
    for (const key of [
      "mass1Property",
      "mass2Property",
      "modeProperty",
      "cmAngleProperty",
      "frameProperty",
      "frameBetaProperty",
      "showNewtonProperty",
      "timeProperty",
      "isPlayingProperty",
      "timeSpeedProperty",
    ] as const) {
      expect(model[key].value).toBe(fresh[key].value);
    }
    expect(model.velocity1Property.value.equals(fresh.velocity1Property.value)).toBe(true);
    expect(model.velocity2Property.value.equals(fresh.velocity2Property.value)).toBe(true);
  });
});
