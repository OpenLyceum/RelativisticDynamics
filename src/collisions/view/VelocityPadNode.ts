/**
 * VelocityPadNode.ts
 *
 * A two-dimensional velocity control: a disk whose rim is the speed of light,
 * with a draggable handle at the body's lab-frame velocity. Dragging (pointer or
 * keyboard) sets the velocity; the handle cannot leave the disk, so no setting
 * reaches c. The pad *is* velocity space, which makes "faster than light" a place
 * the student can see but not get to.
 */

import { Multilink, type TReadOnlyProperty } from "scenerystack/axon";
import { roundSymmetric, Vector2 as V2, type Vector2, type Vector2Property } from "scenerystack/dot";
import { ModelViewTransform2, StringUtils } from "scenerystack/phetcommon";
import { Circle, InteractiveHighlighting, Line, Node, RichDragListener, Text, type TPaint } from "scenerystack/scenery";
import { formatSignificant } from "../../common/view/chartUtils.js";
import { StringManager } from "../../i18n/StringManager.js";
import RelativisticDynamicsColors from "../../RelativisticDynamicsColors.js";
import { COLLISIONS, COLLISIONS_VIEW, FONTS } from "../../RelativisticDynamicsConstants.js";

/** Radius of the c circle, px. */
const RADIUS: number = COLLISIONS_VIEW.PAD_RADIUS;
const HANDLE_RADIUS: number = COLLISIONS_VIEW.PAD_HANDLE_RADIUS;
/** Keyboard step, as a fraction of c. */
const KEYBOARD_STEP: number = COLLISIONS_VIEW.PAD_KEYBOARD_STEP;

class Handle extends InteractiveHighlighting(Circle) {}

export class VelocityPadNode extends Node {
  public readonly handle: Node;

  public constructor(
    velocityProperty: Vector2Property,
    fill: TPaint,
    labelProperty: TReadOnlyProperty<string>,
    accessibleName: TReadOnlyProperty<string>,
  ) {
    // Lives as long as its screen and links to the screen's model without unlinking: never dispose it.
    super({ isDisposable: false });
    const a11y = StringManager.getInstance().getCollisionsA11yStrings().controls;
    const strings = StringManager.getInstance().getCollisionsStrings();
    const common = StringManager.getInstance().getCommonStrings();

    const lightCircle = new Circle(RADIUS, {
      fill: RelativisticDynamicsColors.chartBackgroundColorProperty,
      stroke: RelativisticDynamicsColors.lightColorProperty,
      lineWidth: COLLISIONS_VIEW.PAD_LIGHT_LINE_WIDTH,
    });
    const maxCircle = new Circle(RADIUS * COLLISIONS.MAX_SPEED, {
      stroke: RelativisticDynamicsColors.chartGridColorProperty,
      lineDash: [COLLISIONS_VIEW.PAD_LIGHT_DASH, COLLISIONS_VIEW.PAD_LIGHT_DASH],
    });
    const axes = new Node({
      children: [
        new Line(-RADIUS, 0, RADIUS, 0, { stroke: RelativisticDynamicsColors.chartGridColorProperty }),
        new Line(0, -RADIUS, 0, RADIUS, { stroke: RelativisticDynamicsColors.chartGridColorProperty }),
      ],
    });
    const cLabel = new Text("c", {
      font: FONTS.TICK_LABEL,
      fill: RelativisticDynamicsColors.lightColorProperty,
      left: RADIUS * COLLISIONS_VIEW.PAD_C_LABEL_LEFT_FACTOR + 2,
      bottom: -RADIUS * COLLISIONS_VIEW.PAD_C_LABEL_BOTTOM_FACTOR - 2,
    });
    const spoke = new Line(0, 0, 0, 0, { stroke: fill, lineWidth: COLLISIONS_VIEW.PAD_SPOKE_LINE_WIDTH });

    const handle = new Handle(HANDLE_RADIUS, {
      fill,
      stroke: RelativisticDynamicsColors.backgroundColorProperty,
      cursor: "pointer",
      tagName: "div",
      focusable: true,
      ariaRole: "application",
      accessibleName,
      accessibleHelpText: a11y.velocityHelpStringProperty,
    });
    this.handle = handle;

    const title = new Text(labelProperty, {
      font: FONTS.READOUT_VALUE,
      fill,
      maxWidth: 2 * RADIUS + COLLISIONS_VIEW.PAD_TITLE_WIDTH_INSET,
      centerX: 0,
      bottom: -RADIUS - COLLISIONS_VIEW.PAD_TITLE_BOTTOM_GAP,
    });
    const valueText = new Text("", {
      font: FONTS.TICK_LABEL,
      fill: RelativisticDynamicsColors.textColorProperty,
      maxWidth: 2 * RADIUS + COLLISIONS_VIEW.PAD_VALUE_WIDTH_INSET,
      centerX: 0,
      top: RADIUS + COLLISIONS_VIEW.PAD_VALUE_TOP_GAP,
    });

    this.children = [lightCircle, maxCircle, axes, cLabel, spoke, handle, title, valueText];

    // Model (velocity, y up) to pad coordinates (pixels, y down).
    const transform = ModelViewTransform2.createSinglePointScaleInvertedYMapping(V2.ZERO, V2.ZERO, RADIUS);
    const clampToDisk = (v: Vector2): Vector2 =>
      v.magnitude > COLLISIONS.MAX_SPEED ? v.withMagnitude(COLLISIONS.MAX_SPEED) : v;
    handle.addInputListener(
      new RichDragListener({
        positionProperty: velocityProperty,
        transform,
        mapPosition: clampToDisk,
        keyboardDragListenerOptions: {
          dragDelta: KEYBOARD_STEP * RADIUS,
          shiftDragDelta: (KEYBOARD_STEP * RADIUS) / COLLISIONS_VIEW.PAD_FINE_STEP_DIVISOR,
        },
        end: (event) => {
          // A pointer can't land exactly on the origin, so a release near it means "at rest".
          // Keyboard steps reach zero exactly and need small fine steps away from it, so they don't snap.
          if (event && !event.isFromPDOM() && velocityProperty.value.magnitude < COLLISIONS_VIEW.PAD_SNAP_SPEED) {
            velocityProperty.value = V2.ZERO;
          }
          handle.addAccessibleObjectResponse(valueResponse);
        },
      }),
    );

    // Spoken when a drag ends. Not written into the handle's PDOM content while dragging:
    // rewriting the focused element's description on every step drops keyboard focus.
    let valueResponse = "";

    Multilink.multilink(
      [
        velocityProperty,
        a11y.velocityValueStringProperty,
        strings.velocityValuePatternStringProperty,
        common.speedValuePatternStringProperty,
      ],
      (velocity, pattern, valuePattern, speedPattern) => {
        const view = transform.modelToViewPosition(velocity);
        handle.center = view;
        spoke.setLine(0, 0, view.x, view.y);
        const speed = formatSignificant(velocity.magnitude, COLLISIONS_VIEW.PAD_SPEED_DIGITS);
        const angle =
          velocity.magnitude < 1e-6 ? 0 : roundSymmetric((Math.atan2(velocity.y, velocity.x) * 180) / Math.PI);
        valueText.string = StringUtils.fillIn(valuePattern, {
          speed: StringUtils.fillIn(speedPattern, { value: speed }),
          angle,
        });
        valueResponse = StringUtils.fillIn(pattern, { speed, angle });
      },
    );
  }
}
