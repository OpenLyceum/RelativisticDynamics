/**
 * AccelerateScreenSummaryContent.ts
 *
 * Screen summary for the Accelerate screen. "Current details" is live but coarse
 * (three significant figures), so it changes in readable steps while a run plays. Newton's
 * particle is described only while the sim preference shows it.
 */

import { DerivedProperty, type TReadOnlyProperty } from "scenerystack/axon";
import { StringUtils } from "scenerystack/phetcommon";
import { ScreenSummaryContent } from "scenerystack/sim";
import { formatBeta, formatEnergy, formatSignificant } from "../../common/view/chartUtils.js";
import { StringManager } from "../../i18n/StringManager.js";
import { ACCELERATE_VIEW } from "../../RelativisticDynamicsConstants.js";
import type { AccelerateModel } from "../model/AccelerateModel.js";

export class AccelerateScreenSummaryContent extends ScreenSummaryContent {
  /**
   * @param showNewtonProperty - whether Newton's particle and curves are drawn (a simulation preference)
   */
  public constructor(model: AccelerateModel, showNewtonProperty: TReadOnlyProperty<boolean>) {
    const sm = StringManager.getInstance();
    const a11y = sm.getAccelerateA11yStrings();
    const common = sm.getCommonStrings();
    const particles = common.particles;

    const currentDetailsProperty = new DerivedProperty(
      [
        model.particleProperty,
        model.timeProperty,
        model.snapshotProperty,
        showNewtonProperty,
        a11y.currentDetailsPatternStringProperty,
        a11y.newtonDetailsPatternStringProperty,
        a11y.currentDetailsAtStartStringProperty,
        particles.electronStringProperty,
        particles.protonStringProperty,
        common.timeValuePatternStringProperty,
        common.distanceValuePatternStringProperty,
        common.speedValuePatternStringProperty,
        common.sentencesPatternStringProperty,
      ],
      (
        particle,
        time,
        snapshot,
        showNewton,
        pattern,
        newtonPattern,
        atStart,
        electron,
        proton,
        timePattern,
        distancePattern,
        speedPattern,
        sentencesPattern,
      ) => {
        const name = particle === "electron" ? electron : proton;
        if (time === 0) {
          return StringUtils.fillIn(atStart, { particle: name });
        }
        const text = StringUtils.fillIn(pattern, {
          time: StringUtils.fillIn(timePattern, {
            value: formatSignificant(time, ACCELERATE_VIEW.SUMMARY_TIME_DIGITS),
          }),
          particle: name,
          distance: StringUtils.fillIn(distancePattern, {
            value: formatSignificant(snapshot.position, ACCELERATE_VIEW.SUMMARY_POSITION_DIGITS),
          }),
          kinetic: formatEnergy(snapshot.kineticEnergy, ACCELERATE_VIEW.SUMMARY_KINETIC_DIGITS),
          speed: StringUtils.fillIn(speedPattern, { value: formatBeta(snapshot.beta) }),
        });
        if (!showNewton) {
          return text;
        }
        const newtonText = StringUtils.fillIn(newtonPattern, {
          newtonSpeed: StringUtils.fillIn(speedPattern, {
            value: formatSignificant(snapshot.newtonianBeta, ACCELERATE_VIEW.SUMMARY_NEWTON_BETA_DIGITS),
          }),
        });
        return StringUtils.fillIn(sentencesPattern, { first: text, second: newtonText });
      },
    );
    const summary = a11y.screenSummary;
    const whenNewtonShown = (
      shownProperty: TReadOnlyProperty<string>,
      hiddenProperty: TReadOnlyProperty<string>,
    ): TReadOnlyProperty<string> =>
      new DerivedProperty([showNewtonProperty, shownProperty, hiddenProperty], (show, shown, hidden) =>
        show ? shown : hidden,
      );

    super({
      playAreaContent: whenNewtonShown(summary.playAreaStringProperty, summary.playAreaWithoutNewtonStringProperty),
      controlAreaContent: summary.controlAreaStringProperty,
      currentDetailsContent: currentDetailsProperty,
      interactionHintContent: whenNewtonShown(
        summary.interactionHintStringProperty,
        summary.interactionHintWithoutNewtonStringProperty,
      ),
    });
  }
}
