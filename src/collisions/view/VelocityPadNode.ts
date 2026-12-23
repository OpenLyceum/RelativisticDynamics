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
import { Vector2 as V2, type Vector2, type Vector2Property } from "scenerystack/dot";
import { ModelViewTransform2, StringUtils } from "scenerystack/phetcommon";
import { Circle, InteractiveHighlighting, Line, Node, RichDragListener, Text, type TPaint } from "scenerystack/scenery";
import { AccessibleDraggableOptions } from "scenerystack/scenery-phet";
import { formatSignificant } from "../../common/view/chartUtils.js";
import { StringManager } from "../../i18n/StringManager.js";
import RelativisticDynamicsColors from "../../RelativisticDynamicsColors.js";
import { COLLISIONS, COLLISIONS_VIEW, FONTS } from "../../RelativisticDynamicsConstants.js";

import { snapVelocityToGrid } from "../model/collisionGeometry.js";
import { directionDegrees } from "./directionDegrees.js";

/** Radius of the c circle, px. */
const RADIUS: number = COLLISIONS_VIEW.PAD_RADIUS;
const HANDLE_RADIUS: number = COLLISIONS_VIEW.PAD_HANDLE_RADIUS;
/** Keyboard step, as a fraction of c. */
const KEYBOARD_STEP: number = COLLISIONS_VIEW.PAD_KEYBOARD_STEP;
/** Keyboard step with Shift held, which is also the grid that keyboard steps land on. */
const FINE_KEYBOARD_STEP: number = KEYBOARD_STEP / COLLISIONS_VIEW.PAD_FINE_STEP_DIVISOR;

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
      fill: RelativisticDynamicsColors.lightTextColorProperty,
      left: RADIUS * COLLISIONS_VIEW.PAD_C_LABEL_LEFT_FACTOR + 2,
      bottom: -RADIUS * COLLISIONS_VIEW.PAD_C_LABEL_BOTTOM_FACTOR - 2,
    });
    const spoke = new Line(0, 0, 0, 0, { stroke: fill, lineWidth: COLLISIONS_VIEW.PAD_SPOKE_LINE_WIDTH });

    const handle = new Handle(HANDLE_RADIUS, {
      ...AccessibleDraggableOptions,
      fill,
      stroke: RelativisticDynamicsColors.backgroundColorProperty,
      cursor: "pointer",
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

    // The strings change length with the velocity and the language.
    for (const text of [title, valueText]) {
      text.boundsProperty.lazyLink(() => {
        text.centerX = 0;
      });
    }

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
          shiftDragDelta: FINE_KEYBOARD_STEP * RADIUS,
          mapPosition: (v) => snapVelocityToGrid(v, FINE_KEYBOARD_STEP, COLLISIONS.MAX_SPEED),
        },
        end: (event) => {
          // A pointer can't land exactly on the origin, so a release near it means "at rest".
          // Keyboard steps land on a grid that includes zero and need small fine steps away from it, so they don't snap.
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
        const atRest = velocity.magnitude < COLLISIONS_VIEW.REST_SPEED_TOLERANCE;
        const speed = formatSignificant(atRest ? 0 : velocity.magnitude, COLLISIONS_VIEW.PAD_SPEED_DIGITS);
        const angle = directionDegrees(velocity);
        valueText.string = StringUtils.fillIn(valuePattern, {
          speed: StringUtils.fillIn(speedPattern, { value: speed }),
          angle,
        });
        valueResponse = StringUtils.fillIn(pattern, { speed, angle });
      },
    );
  }
}
