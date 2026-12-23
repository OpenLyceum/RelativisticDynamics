/**
 * energy-momentum.test.ts
 *
 * The Energy–Momentum screen's model: the "Set" slider maps to and from the state for
 * every quantity, a massless particle always has some energy, the diagram's zoom levels
 * reach every setting of the controls, and Reset All restores the inputs.
 */

import { describe, expect, it } from "vitest";
import { EnergyMomentumModel } from "../src/energy-momentum/model/EnergyMomentumModel.js";
import { diagramRangeFor } from "../src/energy-momentum/view/EnergyMomentumDiagramNode.js";
import { ENERGY_MOMENTUM } from "../src/RelativisticDynamicsConstants.js";

const QUANTITIES = ["speed", "momentum", "kineticEnergy", "totalEnergy"] as const;

describe("the Set slider", () => {
  it("inverts itself for every quantity", () => {
    for (const quantity of QUANTITIES) {
      for (const massless of [false, true]) {
        for (let i = 0; i <= 20; i++) {
          const x = EnergyMomentumModel.scaledMomentumOf(quantity, i / 20, massless);
          expect(EnergyMomentumModel.sliderFractionOf(quantity, x, massless)).toBeCloseTo(i / 20, 9);
        }
      }
    }
  });

  it("reaches rest for a massive particle but never zero energy for a massless one", () => {
    for (const quantity of QUANTITIES) {
      expect(EnergyMomentumModel.scaledMomentumOf(quantity, 0, false)).toBe(0);
      expect(EnergyMomentumModel.scaledMomentumOf(quantity, 0, true)).toBeGreaterThan(0);
      expect(EnergyMomentumModel.scaledMomentumOf(quantity, 1, true)).toBeCloseTo(
        ENERGY_MOMENTUM.MAX_SCALED_MOMENTUM,
        12,
      );
    }
  });
});

describe("a massless particle", () => {
  it("moves at c even when chosen while the particle was at rest", () => {
    const model = new EnergyMomentumModel();
    model.scaledMomentumProperty.value = 0;
    model.particleProperty.value = "photon";
    expect(model.labStateProperty.value.energy).toBeGreaterThan(0);
    expect(model.labStateProperty.value.beta).toBe(1);

    model.particleProperty.value = "custom";
    model.scaledMomentumProperty.value = 0;
    model.customMassProperty.value = 0;
    expect(model.labStateProperty.value.beta).toBe(1);
  });

  it("cannot have its speed set, so the slider falls back to total energy", () => {
    const model = new EnergyMomentumModel();
    model.drivingQuantityProperty.value = "speed";
    model.particleProperty.value = "photon";
    expect(model.drivingQuantityProperty.value).toBe("totalEnergy");
  });
});

describe("the energy–momentum diagram", () => {
  it("has a zoom level that holds the observer's point at the extremes of both sliders", () => {
    const model = new EnergyMomentumModel();
    for (const particle of ["electron", "photon"] as const) {
      model.particleProperty.value = particle;
      model.scaledMomentumProperty.value = ENERGY_MOMENTUM.MAX_SCALED_MOMENTUM;
      for (const beta of [-ENERGY_MOMENTUM.MAX_FRAME_BETA, 0, ENERGY_MOMENTUM.MAX_FRAME_BETA]) {
        model.frameBetaProperty.value = beta;
        const { energy, px } = model.frameMomentumProperty.value;
        const scale = model.scaleProperty.value;
        const range = diagramRangeFor(energy / scale);
        expect(range).toBeGreaterThan(energy / scale);
        expect(range).toBeGreaterThan(Math.abs(px) / scale);
      }
    }
  });
});

describe("EnergyMomentumModel.reset", () => {
  it("restores every input", () => {
    const model = new EnergyMomentumModel();
    const fresh = new EnergyMomentumModel();
    model.particleProperty.value = "custom";
    model.customMassProperty.value = 0;
    model.scaledMomentumProperty.value = 7;
    model.drivingQuantityProperty.value = "kineticEnergy";
    model.frameBetaProperty.value = -0.5;
    model.reset();
    for (const key of [
      "particleProperty",
      "customMassProperty",
      "scaledMomentumProperty",
      "drivingQuantityProperty",
      "frameBetaProperty",
    ] as const) {
      expect(model[key].value).toBe(fresh[key].value);
    }
  });
});
