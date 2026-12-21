/**
 * AccelerateScreenSummaryContent.ts
 *
 * Screen summary for the Accelerate screen. "Current details" is live but coarse
 * (three significant figures), so it changes in readable steps while a run plays.
 */

import { DerivedProperty } from "scenerystack/axon";
import { StringUtils } from "scenerystack/phetcommon";
import { ScreenSummaryContent } from "scenerystack/sim";
import { formatBeta, formatEnergy, formatSignificant } from "../../common/view/chartUtils.js";
import { StringManager } from "../../i18n/StringManager.js";
import { ACCELERATE_VIEW } from "../../RelativisticDynamicsConstants.js";
import type { AccelerateModel } from "../model/AccelerateModel.js";

export class AccelerateScreenSummaryContent extends ScreenSummaryContent {
  public constructor(model: AccelerateModel) {
    const sm = StringManager.getInstance();
    const a11y = sm.getAccelerateA11yStrings();
    const common = sm.getCommonStrings();
    const particles = common.particles;

    const currentDetailsProperty = new DerivedProperty(
      [
        model.particleProperty,
        model.timeProperty,
        model.snapshotProperty,
        a11y.currentDetailsPatternStringProperty,
        a11y.currentDetailsAtStartStringProperty,
        particles.electronStringProperty,
        particles.protonStringProperty,
        common.timeValuePatternStringProperty,
        common.distanceValuePatternStringProperty,
        common.speedValuePatternStringProperty,
      ],
      (particle, time, snapshot, pattern, atStart, electron, proton, timePattern, distancePattern, speedPattern) => {
        const name = particle === "electron" ? electron : proton;
        if (time === 0) {
          return StringUtils.fillIn(atStart, { particle: name });
        }
        return StringUtils.fillIn(pattern, {
          time: StringUtils.fillIn(timePattern, {
            value: formatSignificant(time, ACCELERATE_VIEW.SUMMARY_TIME_DIGITS),
          }),
          particle: name,
          distance: StringUtils.fillIn(distancePattern, {
            value: formatSignificant(snapshot.position, ACCELERATE_VIEW.SUMMARY_POSITION_DIGITS),
          }),
          kinetic: formatEnergy(snapshot.kineticEnergy, ACCELERATE_VIEW.SUMMARY_KINETIC_DIGITS),
          speed: StringUtils.fillIn(speedPattern, { value: formatBeta(snapshot.beta) }),
          newtonSpeed: StringUtils.fillIn(speedPattern, {
            value: formatSignificant(snapshot.newtonianBeta, ACCELERATE_VIEW.SUMMARY_NEWTON_BETA_DIGITS),
          }),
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
