/**
 * reactions.test.ts
 *
 * The Thresholds screen's catalog: every reaction conserves charge, the
 * threshold energies match textbook values, and the single-photon annihilation
 * is forbidden at every energy while the two-photon one is always allowed.
 */

import { describe, expect, it } from "vitest";
import { totalFourMomentum } from "../src/common/model/kinematics.js";
import { totalCharge } from "../src/common/model/particles.js";
import { MASS_MEV } from "../src/RelativisticDynamicsConstants.js";
import {
  availableEnergy,
  BeamConfiguration,
  cmMotionEnergy,
  finalMass,
  initialState,
  labFinalState,
  REACTIONS,
  reactionById,
  symmetricFinalState,
  thresholdKineticEnergy,
  Verdict,
  verdictFor,
} from "../src/thresholds/model/reactions.js";
import { ThresholdsModel } from "../src/thresholds/model/ThresholdsModel.js";

const FIXED = BeamConfiguration.FIXED_TARGET;
const COLLIDER = BeamConfiguration.COLLIDER;

describe("reaction catalog", () => {
  it("conserves charge in every reaction", () => {
    for (const r of REACTIONS) {
      expect(totalCharge(r.products)).toBe(r.beam.charge + r.target.charge);
    }
  });

  it("reproduces the textbook thresholds", () => {
    expect(thresholdKineticEnergy(reactionById("antiproton"), FIXED)).toBeCloseTo(6 * MASS_MEV.PROTON, 6);
    expect(thresholdKineticEnergy(reactionById("pionProduction"), FIXED)).toBeCloseTo(279.65, 1);
    expect(thresholdKineticEnergy(reactionById("photopion"), FIXED)).toBeCloseTo(144.68, 1);
    expect(thresholdKineticEnergy(reactionById("associatedProduction"), FIXED)).toBeCloseTo(767.9, 0);
    // Pair production on a heavy nucleus: 2mₑ(1 + mₑ/M) ≈ 1.022 MeV.
    expect(thresholdKineticEnergy(reactionById("pairProductionNucleus"), FIXED)).toBeCloseTo(1.022, 3);
    // On a free electron the recoil is not negligible: 4mₑ.
    expect(thresholdKineticEnergy(reactionById("tripletProduction"), FIXED)).toBeCloseTo(4 * MASS_MEV.ELECTRON, 9);
  });

  it("shows the collider advantage for e⁺e⁻ → μ⁺μ⁻", () => {
    const r = reactionById("muonPair");
    const fixed = thresholdKineticEnergy(r, FIXED);
    const collider = thresholdKineticEnergy(r, COLLIDER);
    expect(collider).toBeCloseTo(MASS_MEV.MUON - MASS_MEV.ELECTRON, 9);
    expect(fixed / 1000).toBeCloseTo(43.7, 1);
  });

  it("forbids e⁺e⁻ → γ at every energy but always allows e⁺e⁻ → γγ", () => {
    const one = reactionById("annihilationOnePhoton");
    const two = reactionById("annihilationTwoPhotons");
    for (const K of [0, 1, 1000]) {
      expect(verdictFor(one, availableEnergy(one, FIXED, K))).toBe(Verdict.FORBIDDEN);
      expect(verdictFor(two, availableEnergy(two, FIXED, K))).toBe(Verdict.ALLOWED);
    }
    expect(thresholdKineticEnergy(one, FIXED)).toBe(Number.POSITIVE_INFINITY);
  });

  it("switches from below threshold to allowed exactly at threshold", () => {
    const r = reactionById("antiproton");
    const Kth = thresholdKineticEnergy(r, FIXED);
    expect(verdictFor(r, availableEnergy(r, FIXED, Kth * 0.999))).toBe(Verdict.BELOW_THRESHOLD);
    expect(verdictFor(r, availableEnergy(r, FIXED, Kth))).toBe(Verdict.ALLOWED);
  });
});

describe("final states", () => {
  it("puts every product at rest in the CM frame exactly at threshold", () => {
    const masses = [1, 1, 2];
    const state = symmetricFinalState(masses, 4);
    for (const p of state) {
      expect(p.momentumMagnitude).toBeCloseTo(0, 6);
    }
  });

  it("conserves four-momentum from the lab initial state to the lab final state", () => {
    for (const r of REACTIONS) {
      if (r.products.length < 2) {
        continue;
      }
      const K = Math.max(thresholdKineticEnergy(r, FIXED), 10) * 1.7;
      const initial = totalFourMomentum(initialState(r, FIXED, K));
      const final = totalFourMomentum(labFinalState(r, FIXED, K));
      expect(final.energy).toBeCloseTo(initial.energy, 4);
      expect(final.px).toBeCloseTo(initial.px, 4);
      expect(final.py).toBeCloseTo(initial.py, 4);
      expect(final.mass).toBeGreaterThanOrEqual(finalMass(r) - 1e-6);
    }
  });

  it("ties up no energy in the CM motion of a collider, and E − √s on a fixed target", () => {
    for (const r of REACTIONS) {
      for (let i = 0; i <= 60; i++) {
        const K = (i / 20) * Math.max(r.target.mass, 1);
        if (r.colliderAvailable) {
          expect(cmMotionEnergy(r, COLLIDER, K)).toBe(0);
        }
        const total = totalFourMomentum(initialState(r, FIXED, K));
        const direct = total.energy - availableEnergy(r, FIXED, K);
        expect(Math.abs(cmMotionEnergy(r, FIXED, K) - direct)).toBeLessThan(1e-12 * total.energy);
      }
    }
  });

  it("returns no final state below threshold", () => {
    expect(symmetricFinalState([1, 1], 1.5)).toEqual([]);
  });
});

describe("ThresholdsModel", () => {
  it("is allowed exactly at threshold and below threshold just under it", () => {
    const model = new ThresholdsModel();
    model.goToThreshold();
    expect(model.verdictProperty.value).toBe(Verdict.ALLOWED);
    expect(model.beamKineticEnergyProperty.value).toBeCloseTo(6 * MASS_MEV.PROTON, 6);
    // At threshold every product is at rest in the CM frame...
    for (const p of model.cmProductsProperty.value) {
      expect(p.momentumMagnitude).toBeLessThan(1e-3);
    }
    // ...so in the lab they all move with the CM velocity.
    const cm = model.cmVelocityProperty.value;
    for (const p of model.labProductsProperty.value) {
      expect(p.velocity.x).toBeCloseTo(cm.x, 4);
    }
    model.energyFractionProperty.value *= 0.99;
    expect(model.verdictProperty.value).toBe(Verdict.BELOW_THRESHOLD);
    expect(model.labProductsProperty.value).toEqual([]);
  });

  const cases = REACTIONS.flatMap((r) =>
    (r.colliderAvailable ? [FIXED, COLLIDER] : [FIXED]).map((configuration) => ({ r, id: r.id, configuration })),
  );
  const modelFor = ({ id, configuration }: (typeof cases)[number]): ThresholdsModel => {
    const model = new ThresholdsModel();
    model.reactionIdProperty.value = id;
    model.configurationProperty.value = configuration;
    return model;
  };
  const productCounts = (model: ThresholdsModel): number[] => [
    model.labProductsProperty.value.length,
    model.cmProductsProperty.value.length,
  ];

  it.each(cases.filter(({ id }) => id !== "annihilationOnePhoton"))(
    "draws every product in both frames after Go to threshold: $id, $configuration",
    (testCase) => {
      const model = modelFor(testCase);
      model.goToThreshold();
      expect(model.verdictProperty.value).toBe(Verdict.ALLOWED);
      expect(productCounts(model)).toEqual([testCase.r.products.length, testCase.r.products.length]);
    },
  );

  it.each(cases)("draws the same products in both frames across the slider: $id, $configuration", (testCase) => {
    const model = modelFor(testCase);
    for (let i = 0; i <= 600; i++) {
      model.energyFractionProperty.value = i / 600;
      const expected = model.verdictProperty.value === Verdict.ALLOWED ? testCase.r.products.length : 0;
      expect(productCounts(model)).toEqual([expected, expected]);
    }
  });

  it("has no threshold to go to for e⁺e⁻ → γ, and a threshold of zero for e⁺e⁻ → γγ", () => {
    const model = new ThresholdsModel();
    model.reactionIdProperty.value = "annihilationOnePhoton";
    expect(model.hasThresholdProperty.value).toBe(false);
    model.reactionIdProperty.value = "annihilationTwoPhotons";
    expect(model.hasThresholdProperty.value).toBe(true);
    model.goToThreshold();
    expect(model.beamKineticEnergyProperty.value).toBe(0);
  });

  it("resolves the MeV that decides pair production beside a 194 GeV nucleus", () => {
    const model = new ThresholdsModel();
    model.reactionIdProperty.value = "pairProductionNucleus";
    model.energyFractionProperty.value = 0;
    expect(model.surplusProperty.value).toBeCloseTo(-2 * MASS_MEV.ELECTRON, 6);
    expect(model.plotEnergyOriginProperty.value).toBe(MASS_MEV.LEAD_NUCLEUS);
    model.energyFractionProperty.value = 1;
    expect(model.surplusProperty.value).toBeCloseTo(4 * MASS_MEV.ELECTRON, 4);
    model.reactionIdProperty.value = "pionProduction";
    expect(model.plotEnergyOriginProperty.value).toBe(0);
  });

  it("restores every input on reset", () => {
    const model = new ThresholdsModel();
    model.reactionIdProperty.value = "muonPair";
    model.configurationProperty.value = COLLIDER;
    model.energyFractionProperty.value = 0.9;
    model.reset();
    expect(model.reactionIdProperty.value).toBe("antiproton");
    expect(model.configurationProperty.value).toBe(FIXED);
    expect(model.energyFractionProperty.value).toBe(0.5);
  });

  it("falls back to a fixed target when the reaction has no collider version", () => {
    const model = new ThresholdsModel();
    model.configurationProperty.value = COLLIDER;
    model.reactionIdProperty.value = "photopion";
    expect(model.configurationProperty.value).toBe(FIXED);
  });
});
