/**
 * CollisionsScreenSummaryContent.ts
 *
 * Screen summary for the Collisions screen. "Current details" states the kind of
 * collision and the viewing frame, each body's mass and velocity in that frame, the
 * momentum and the total, rest and kinetic energy before and after, how the bodies
 * leave (opening angle or composite mass) and the invariant mass, plus Newton's
 * momentum when it is shown: the comparison the bars and readouts make.
 */

import { DerivedProperty, type TReadOnlyProperty } from "scenerystack/axon";
import { StringUtils } from "scenerystack/phetcommon";
import { ScreenSummaryContent } from "scenerystack/sim";
import { formatBeta, formatSignificant } from "../../common/view/chartUtils.js";
import { StringManager } from "../../i18n/StringManager.js";
import { COLLISIONS_VIEW } from "../../RelativisticDynamicsConstants.js";
import type { CollisionsModel } from "../model/CollisionsModel.js";
import { type Body, openingAngle } from "../model/collisionGeometry.js";
import { directionDegrees } from "./directionDegrees.js";

const f = (value: number): string =>
  formatSignificant(Math.abs(value) < 1e-9 ? 0 : value, COLLISIONS_VIEW.SUMMARY_DIGITS);

export class CollisionsScreenSummaryContent extends ScreenSummaryContent {
  /**
   * @param newtonShownProperty - whether Newton's Σmu is on screen (the screen checkbox AND the sim preference)
   * @param newtonPreferenceProperty - whether the sim preference allows Newton's predictions at all
   */
  public constructor(
    model: CollisionsModel,
    newtonShownProperty: TReadOnlyProperty<boolean>,
    newtonPreferenceProperty: TReadOnlyProperty<boolean>,
  ) {
    const sm = StringManager.getInstance();
    const a11y = sm.getCollisionsA11yStrings();
    const strings = sm.getCollisionsStrings();
    const frames = a11y.frameNames;
    const modes = a11y.modeNames;
    const speedPatternProperty = sm.getCommonStrings().speedValuePatternStringProperty;
    const sentencesPatternProperty = sm.getCommonStrings().sentencesPatternStringProperty;

    const massText = (mass: number): string =>
      StringUtils.fillIn(strings.massValuePatternStringProperty.value, { value: f(mass) });
    const bodyText = (nameProperty: TReadOnlyProperty<string>, body: Body | undefined): string => {
      if (!body) {
        return "";
      }
      const values = { body: nameProperty.value, mass: massText(body.mass) };
      return body.velocity.magnitude < COLLISIONS_VIEW.REST_SPEED_TOLERANCE
        ? StringUtils.fillIn(a11y.bodyAtRestPatternStringProperty.value, values)
        : StringUtils.fillIn(a11y.bodyMovingPatternStringProperty.value, {
            ...values,
            speed: StringUtils.fillIn(speedPatternProperty.value, { value: formatBeta(body.velocity.magnitude) }),
            angle: directionDegrees(body.velocity),
          });
    };
    const frameText = (): string => {
      switch (model.frameProperty.value) {
        case "lab":
          return frames.labStringProperty.value;
        case "centerOfMomentum":
          return frames.centerOfMomentumStringProperty.value;
        case "moving":
          return StringUtils.fillIn(frames.movingStringProperty.value, {
            beta: formatSignificant(model.frameBetaProperty.value, COLLISIONS_VIEW.FRAME_NAME_DIGITS),
          });
      }
    };
    /** How the bodies leave; empty when the opening angle is undefined because one of them is at rest. */
    const outcomeText = (): string => {
      const { incoming, outgoing } = model.viewStateProperty.value;
      if (model.modeProperty.value === "inelastic") {
        return StringUtils.fillIn(a11y.compositePatternStringProperty.value, {
          mass: massText(outgoing[0]?.mass ?? 0),
          sum: massText(incoming.reduce((sum, body) => sum + body.mass, 0)),
        });
      }
      const angle = openingAngle(outgoing);
      return angle === null
        ? ""
        : StringUtils.fillIn(a11y.openingAnglePatternStringProperty.value, {
            angle: formatSignificant((angle * 180) / Math.PI, COLLISIONS_VIEW.OPENING_ANGLE_DIGITS),
          });
    };

    // More dependencies than DerivedProperty's typed form allows, so derive from `.value`s.
    const currentDetailsProperty = DerivedProperty.deriveAny(
      [
        model.modeProperty,
        model.frameProperty,
        model.frameBetaProperty,
        model.viewStateProperty,
        model.totalsBeforeProperty,
        model.totalsAfterProperty,
        model.invariantMassProperty,
        newtonShownProperty,
        a11y.currentDetailsPatternStringProperty,
        a11y.newtonDetailsPatternStringProperty,
        a11y.bodyMovingPatternStringProperty,
        a11y.bodyAtRestPatternStringProperty,
        a11y.openingAnglePatternStringProperty,
        a11y.compositePatternStringProperty,
        modes.elasticStringProperty,
        modes.inelasticStringProperty,
        frames.labStringProperty,
        frames.centerOfMomentumStringProperty,
        frames.movingStringProperty,
        strings.body1StringProperty,
        strings.body2StringProperty,
        strings.massValuePatternStringProperty,
        speedPatternProperty,
        sentencesPatternProperty,
      ],
      () => {
        const [body1, body2] = model.viewStateProperty.value.incoming;
        const before = model.totalsBeforeProperty.value;
        const after = model.totalsAfterProperty.value;
        const mode =
          model.modeProperty.value === "elastic" ? modes.elasticStringProperty : modes.inelasticStringProperty;
        const sentences = [
          StringUtils.fillIn(a11y.currentDetailsPatternStringProperty.value, {
            mode: mode.value,
            frame: frameText(),
            body1: bodyText(strings.body1StringProperty, body1),
            body2: bodyText(strings.body2StringProperty, body2),
            px: f(before.momentum.x),
            py: f(before.momentum.y),
            energy: f(before.energy),
            rest: f(before.restEnergy),
            kinetic: f(before.kineticEnergy),
            pxAfter: f(after.momentum.x),
            pyAfter: f(after.momentum.y),
            energyAfter: f(after.energy),
            restAfter: f(after.restEnergy),
            kineticAfter: f(after.kineticEnergy),
            sqrtS: f(model.invariantMassProperty.value),
          }),
          outcomeText(),
          newtonShownProperty.value
            ? StringUtils.fillIn(a11y.newtonDetailsPatternStringProperty.value, {
                nx: f(before.newtonianMomentum.x),
                ny: f(before.newtonianMomentum.y),
                nxAfter: f(after.newtonianMomentum.x),
                nyAfter: f(after.newtonianMomentum.y),
              })
            : "",
        ];
        return sentences
          .filter((sentence) => sentence.length > 0)
          .reduce((first, second) => StringUtils.fillIn(sentencesPatternProperty.value, { first, second }));
      },
    );
    const interactionHintProperty = new DerivedProperty(
      [
        newtonPreferenceProperty,
        a11y.screenSummary.interactionHintStringProperty,
        a11y.screenSummary.interactionHintWithoutNewtonStringProperty,
      ],
      (newton, hint, hintWithoutNewton) => (newton ? hint : hintWithoutNewton),
    );

    super({
      playAreaContent: a11y.screenSummary.playAreaStringProperty,
      controlAreaContent: a11y.screenSummary.controlAreaStringProperty,
      currentDetailsContent: currentDetailsProperty,
      interactionHintContent: interactionHintProperty,
    });
  }
}
