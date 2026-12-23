/**
 * EnergyMomentumScreenSummaryContent.ts
 *
 * The screen summary for screen readers. "Current details" is live: it states
 * the particle's momentum, kinetic and total energy, speed and invariant mass,
 * and, when the observer is moving, what the observer measures. Values are
 * rounded to three significant figures so the paragraph does not churn on every
 * slider step.
 */

import { DerivedProperty } from "scenerystack/axon";
import { StringUtils } from "scenerystack/phetcommon";
import { ScreenSummaryContent } from "scenerystack/sim";
import { formatBeta, formatEnergy } from "../../common/view/chartUtils.js";
import { StringManager } from "../../i18n/StringManager.js";
import { ENERGY_MOMENTUM_VIEW } from "../../RelativisticDynamicsConstants.js";
import type { EnergyMomentumModel, ParticleChoice } from "../model/EnergyMomentumModel.js";

export class EnergyMomentumScreenSummaryContent extends ScreenSummaryContent {
  public constructor(model: EnergyMomentumModel) {
    const sm = StringManager.getInstance();
    const a11y = sm.getEnergyMomentumA11yStrings();
    const common = sm.getCommonStrings();
    const particles = common.particles;
    const names: Record<ParticleChoice, typeof particles.electronStringProperty> = {
      electron: particles.electronStringProperty,
      muon: particles.muonStringProperty,
      pion: particles.pionStringProperty,
      proton: particles.protonStringProperty,
      photon: particles.photonStringProperty,
      custom: particles.customStringProperty,
    };

    const directions = a11y.directions;

    // More dependencies than DerivedProperty's typed form allows, so derive from `.value`s.
    const currentDetailsProperty = DerivedProperty.deriveAny(
      [
        model.particleProperty,
        model.labStateProperty,
        model.frameStateProperty,
        model.frameMomentumProperty,
        model.frameBetaProperty,
        a11y.currentDetailsPatternStringProperty,
        a11y.frameDetailsPatternStringProperty,
        directions.sameAsParticleStringProperty,
        directions.oppositeToParticleStringProperty,
        common.speedValuePatternStringProperty,
        common.sentencesPatternStringProperty,
        ...Object.values(names),
      ],
      () => {
        const lab = model.labStateProperty.value;
        const frameBeta = model.frameBetaProperty.value;
        const speedText = (beta: number): string =>
          StringUtils.fillIn(common.speedValuePatternStringProperty.value, { value: formatBeta(beta) });
        const labText = StringUtils.fillIn(a11y.currentDetailsPatternStringProperty.value, {
          particle: names[model.particleProperty.value].value,
          momentum: formatEnergy(lab.momentum, ENERGY_MOMENTUM_VIEW.SUMMARY_MOMENTUM_DIGITS, "/c"),
          kinetic: formatEnergy(lab.kineticEnergy, ENERGY_MOMENTUM_VIEW.SUMMARY_KINETIC_DIGITS),
          energy: formatEnergy(lab.energy, ENERGY_MOMENTUM_VIEW.SUMMARY_ENERGY_DIGITS),
          speed: speedText(lab.beta),
          mass: formatEnergy(lab.mass, ENERGY_MOMENTUM_VIEW.SUMMARY_MASS_DIGITS, "/c²"),
        });
        if (frameBeta === 0) {
          return labText;
        }
        const frameText = StringUtils.fillIn(a11y.frameDetailsPatternStringProperty.value, {
          frameSpeed: speedText(Math.abs(frameBeta)),
          // In words: screen readers often skip a minus sign.
          direction: (frameBeta > 0
            ? directions.sameAsParticleStringProperty
            : directions.oppositeToParticleStringProperty
          ).value,
          energy: formatEnergy(model.frameStateProperty.value.energy, ENERGY_MOMENTUM_VIEW.SUMMARY_ENERGY_DIGITS),
          momentum: formatEnergy(model.frameMomentumProperty.value.px, ENERGY_MOMENTUM_VIEW.SUMMARY_PX_DIGITS, "/c"),
        });
        return StringUtils.fillIn(common.sentencesPatternStringProperty.value, { first: labText, second: frameText });
      },
    );

    super({
      playAreaContent: a11y.screenSummary.playAreaStringProperty,
      controlAreaContent: a11y.screenSummary.controlAreaStringProperty,
      currentDetailsContent: currentDetailsProperty,
      interactionHintContent: a11y.screenSummary.interactionHintStringProperty,
    });
  }
}
