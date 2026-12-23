/**
 * ThresholdsScreenSummaryContent.ts
 *
 * Screen summary for the Thresholds screen. "Current details" names the reaction
 * and the accelerator type, gives the beam energy against the threshold and √s
 * against the products' rest energy, with the difference between them (it can be too small to
 * show in either number), and states the verdict.
 */

import { DerivedProperty, type TReadOnlyProperty } from "scenerystack/axon";
import { StringUtils } from "scenerystack/phetcommon";
import { ScreenSummaryContent } from "scenerystack/sim";
import { formatEnergy } from "../../common/view/chartUtils.js";
import { StringManager } from "../../i18n/StringManager.js";
import { THRESHOLDS_VIEW } from "../../RelativisticDynamicsConstants.js";
import { BeamConfiguration, type ReactionId, Verdict } from "../model/reactions.js";
import type { ThresholdsModel } from "../model/ThresholdsModel.js";

export class ThresholdsScreenSummaryContent extends ScreenSummaryContent {
  public constructor(model: ThresholdsModel) {
    const sm = StringManager.getInstance();
    const a11y = sm.getThresholdsA11yStrings();
    const strings = sm.getThresholdsStrings();
    const names = strings.reactionNames;

    const reactionNames: Record<ReactionId, TReadOnlyProperty<string>> = {
      antiproton: names.antiprotonStringProperty,
      pionProduction: names.pionProductionStringProperty,
      photopion: names.photopionStringProperty,
      associatedProduction: names.associatedProductionStringProperty,
      pairProductionNucleus: names.pairProductionNucleusStringProperty,
      tripletProduction: names.tripletProductionStringProperty,
      muonPair: names.muonPairStringProperty,
      annihilationOnePhoton: names.annihilationOnePhotonStringProperty,
      annihilationTwoPhotons: names.annihilationTwoPhotonsStringProperty,
    };
    const verdicts = a11y.verdicts;
    const surplusPatterns = a11y.surplusPatterns;
    const sentencesPatternProperty = sm.getCommonStrings().sentencesPatternStringProperty;
    // Lower-case forms for mid-sentence use: translated words can't be lower-cased in code.
    const configurations = a11y.configurationNames;

    // More dependencies than DerivedProperty's typed form allows, so derive from `.value`s.
    const currentDetailsProperty = DerivedProperty.deriveAny(
      [
        model.reactionProperty,
        model.configurationProperty,
        model.beamKineticEnergyProperty,
        model.thresholdProperty,
        model.sqrtSProperty,
        model.finalMassProperty,
        model.surplusProperty,
        model.verdictProperty,
        a11y.currentDetailsPatternStringProperty,
        verdicts.allowedStringProperty,
        verdicts.belowThresholdStringProperty,
        verdicts.forbiddenStringProperty,
        configurations.fixedTargetStringProperty,
        configurations.colliderStringProperty,
        strings.infinityStringProperty,
        surplusPatterns.overStringProperty,
        surplusPatterns.exactStringProperty,
        surplusPatterns.shortStringProperty,
        sentencesPatternProperty,
        ...Object.values(reactionNames),
      ],
      () => {
        const verdict = model.verdictProperty.value;
        const threshold = model.thresholdProperty.value;
        const verdictText = (
          verdict === Verdict.ALLOWED
            ? verdicts.allowedStringProperty
            : verdict === Verdict.FORBIDDEN
              ? verdicts.forbiddenStringProperty
              : verdicts.belowThresholdStringProperty
        ).value;
        const surplus = model.surplusProperty.value;
        const surplusPattern = (
          surplus > 0
            ? surplusPatterns.overStringProperty
            : surplus < 0
              ? surplusPatterns.shortStringProperty
              : surplusPatterns.exactStringProperty
        ).value;
        const surplusText = StringUtils.fillIn(surplusPattern, {
          surplus: formatEnergy(Math.abs(surplus), THRESHOLDS_VIEW.SUMMARY_ENERGY_DIGITS),
        });
        const configuration =
          model.configurationProperty.value === BeamConfiguration.COLLIDER
            ? configurations.colliderStringProperty.value
            : configurations.fixedTargetStringProperty.value;
        return StringUtils.fillIn(a11y.currentDetailsPatternStringProperty.value, {
          reaction: reactionNames[model.reactionProperty.value.id].value,
          configuration,
          beam: formatEnergy(model.beamKineticEnergyProperty.value, THRESHOLDS_VIEW.SUMMARY_ENERGY_DIGITS),
          threshold: Number.isFinite(threshold)
            ? formatEnergy(threshold, THRESHOLDS_VIEW.SUMMARY_THRESHOLD_DIGITS)
            : strings.infinityStringProperty.value,
          sqrtS: formatEnergy(model.sqrtSProperty.value, THRESHOLDS_VIEW.SUMMARY_ENERGY_DIGITS),
          finalMass: formatEnergy(model.finalMassProperty.value, THRESHOLDS_VIEW.SUMMARY_ENERGY_DIGITS),
          // How much energy is to spare means nothing when no energy is enough.
          verdict:
            verdict === Verdict.FORBIDDEN
              ? verdictText
              : StringUtils.fillIn(sentencesPatternProperty.value, { first: surplusText, second: verdictText }),
        });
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
