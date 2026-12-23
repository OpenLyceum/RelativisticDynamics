/**
 * CollisionsScreenView.ts
 *
 * Layout for the Collisions screen:
 *
 *   left    the collision in the viewing frame; momentum diagram and invariants below it
 *   middle  before/after totals; the two bodies' masses and velocity pads
 *   right   presets; collision type and angle; viewing frame
 *   foot    time controls and restart; Reset All
 */

import { DerivedProperty, type TReadOnlyProperty } from "scenerystack/axon";
import { Range } from "scenerystack/dot";
import { type EmptySelfOptions, optionize } from "scenerystack/phet-core";
import { StringUtils } from "scenerystack/phetcommon";
import { HBox, Node, VBox } from "scenerystack/scenery";
import { ResetAllButton, RestartButton, TimeControlNode } from "scenerystack/scenery-phet";
import { ScreenView, type ScreenViewOptions } from "scenerystack/sim";
import { Utterance } from "scenerystack/utterance-queue";
import {
  FLAT_PLAY_PAUSE_STEP_BUTTON_OPTIONS,
  FLAT_RECTANGULAR_BUTTON_OPTIONS,
  FLAT_RESET_ALL_BUTTON_OPTIONS,
  TIME_CONTROL_SPEED_RADIO_OPTIONS,
} from "../../common/RelativisticDynamicsButtonOptions.js";
import { RelativisticDynamicsPanel } from "../../common/RelativisticDynamicsPanel.js";
import { formatSignificant } from "../../common/view/chartUtils.js";
import {
  createNumberControl,
  createPushButton,
  createRadioButtonGroup,
  createReadoutRow,
  createSectionHeader,
} from "../../common/view/controlHelpers.js";
import { StringManager } from "../../i18n/StringManager.js";
import type { RelativisticDynamicsPreferencesModel } from "../../preferences/RelativisticDynamicsPreferencesModel.js";
import RelativisticDynamicsColors from "../../RelativisticDynamicsColors.js";
import { COLLISIONS, COLLISIONS_VIEW, CONTROL_WIDTH, SCREEN_VIEW_MARGIN } from "../../RelativisticDynamicsConstants.js";

import type { CollisionsModel } from "../model/CollisionsModel.js";
import { openingAngle } from "../model/collisionGeometry.js";
import { CollisionPlayAreaNode } from "./CollisionPlayAreaNode.js";
import { CollisionsScreenSummaryContent } from "./CollisionsScreenSummaryContent.js";
import { ConservationPanel } from "./ConservationPanel.js";
import { MomentumDiagramNode } from "./MomentumDiagramNode.js";
import { VelocityPadNode } from "./VelocityPadNode.js";

export type CollisionsScreenViewOptions = ScreenViewOptions;

const PLAY_WIDTH: number = COLLISIONS_VIEW.PLAY_WIDTH;
const PLAY_HEIGHT: number = COLLISIONS_VIEW.PLAY_HEIGHT;
const DIAGRAM_SIZE: number = COLLISIONS_VIEW.DIAGRAM_SIZE;
/** Width of the narrow readout column under the play area. */
const READOUT_WIDTH: number = COLLISIONS_VIEW.READOUT_WIDTH;
/** Width of each body's mass control, so the two sit side by side under their pads. */
const MASS_CONTROL_WIDTH: number = COLLISIONS_VIEW.MASS_CONTROL_WIDTH;

export class CollisionsScreenView extends ScreenView {
  public constructor(
    model: CollisionsModel,
    preferences: RelativisticDynamicsPreferencesModel,
    providedOptions?: CollisionsScreenViewOptions,
  ) {
    // Newton's Σmu shows only when the screen's checkbox is on AND the sim preference allows Newton at all.
    const newtonShownProperty = DerivedProperty.and([model.showNewtonProperty, preferences.showNewtonProperty]);
    const options = optionize<CollisionsScreenViewOptions, EmptySelfOptions, ScreenViewOptions>()(
      {
        screenSummaryContent: new CollisionsScreenSummaryContent(
          model,
          newtonShownProperty,
          preferences.showNewtonProperty,
        ),
      },
      providedOptions,
    );
    super(options);

    const bounds = this.layoutBounds;
    const sm = StringManager.getInstance();
    const strings = sm.getCollisionsStrings();
    const a11yAll = sm.getCollisionsA11yStrings();
    const a11y = a11yAll.controls;
    const a11yResponses = a11yAll.responses;

    // ── Left column: play area, momentum diagram, invariants ─────────────────
    const playArea = new CollisionPlayAreaNode(model, PLAY_WIDTH, PLAY_HEIGHT);
    playArea.left = bounds.minX + SCREEN_VIEW_MARGIN + COLLISIONS_VIEW.PLAY_AREA_LEFT_INSET;
    playArea.top = bounds.minY + SCREEN_VIEW_MARGIN;

    const momentumDiagram = new MomentumDiagramNode(model, DIAGRAM_SIZE);
    momentumDiagram.left = bounds.minX + SCREEN_VIEW_MARGIN;
    momentumDiagram.top = playArea.bottom + COLLISIONS_VIEW.DIAGRAM_TOP_GAP;

    const sqrtSTextProperty = new DerivedProperty([model.invariantMassProperty], (m) =>
      formatSignificant(m, COLLISIONS_VIEW.SQRT_S_DIGITS),
    );
    const openingTextProperty = new DerivedProperty(
      [model.viewStateProperty, strings.degreesPatternStringProperty],
      (state, degreesPattern) => {
        const angle = openingAngle(state.outgoing);
        return angle === null
          ? "—"
          : StringUtils.fillIn(degreesPattern, {
              value: formatSignificant((angle * 180) / Math.PI, COLLISIONS_VIEW.OPENING_ANGLE_DIGITS),
            });
      },
    );
    const compositeTextProperty = new DerivedProperty(
      [model.labStateProperty, model.mass1Property, model.mass2Property, strings.compositeMassPatternStringProperty],
      (s, m1, m2, pattern) =>
        StringUtils.fillIn(pattern, {
          mass: formatSignificant(s.outgoing[0]?.mass ?? 0, COLLISIONS_VIEW.COMPOSITE_MASS_DIGITS),
          sum: formatSignificant(m1 + m2, COLLISIONS_VIEW.REST_MASS_SUM_DIGITS),
        }),
    );
    // Newton's 90° holds for equal masses with the target at rest in the lab. Masses come from a
    // stepped slider, so compare them with a tolerance; a pointer release near the pad's centre snaps to rest.
    // A head-on or a missed collision leaves one body at rest, so there Newton has no opening angle either.
    const newtonReferenceVisibleProperty = new DerivedProperty(
      [
        model.modeProperty,
        model.mass1Property,
        model.mass2Property,
        model.velocity2Property,
        model.frameProperty,
        model.viewStateProperty,
        preferences.showNewtonProperty,
      ],
      (mode, m1, m2, u2, frame, state, showNewton) =>
        showNewton &&
        mode === "elastic" &&
        Math.abs(m1 - m2) < COLLISIONS_VIEW.EQUAL_MASS_TOLERANCE &&
        u2.magnitude < COLLISIONS_VIEW.REST_SPEED_TOLERANCE &&
        frame === "lab" &&
        openingAngle(state.outgoing) !== null,
    );
    const openingRow = createReadoutRow(
      strings.openingAngleStringProperty,
      openingTextProperty,
      undefined,
      READOUT_WIDTH,
    );
    openingRow.visibleProperty = new DerivedProperty([model.modeProperty], (mode) => mode === "elastic");
    const newtonRow = createReadoutRow(
      strings.newtonOpeningAngleStringProperty,
      new DerivedProperty([strings.degreesPatternStringProperty], (p) => StringUtils.fillIn(p, { value: 90 })),
      RelativisticDynamicsColors.newtonianColorProperty,
      READOUT_WIDTH,
    );
    newtonRow.visibleProperty = newtonReferenceVisibleProperty;
    const compositeRow = createReadoutRow(
      strings.compositeMassStringProperty,
      compositeTextProperty,
      undefined,
      READOUT_WIDTH,
    );
    compositeRow.visibleProperty = new DerivedProperty([model.modeProperty], (mode) => mode === "inelastic");

    const readouts = new VBox({
      align: "left",
      spacing: COLLISIONS_VIEW.READOUTS_SPACING,
      children: [
        createSectionHeader(strings.readoutsHeadingStringProperty),
        createReadoutRow(
          strings.invariantMassStringProperty,
          sqrtSTextProperty,
          RelativisticDynamicsColors.invariantColorProperty,
          READOUT_WIDTH,
        ),
        openingRow,
        newtonRow,
        compositeRow,
      ],
    });
    readouts.left = momentumDiagram.right + COLLISIONS_VIEW.READOUTS_LEFT_GAP;
    readouts.top = momentumDiagram.top - COLLISIONS_VIEW.READOUTS_TOP_RAISE;

    // ── Middle column: conservation, bodies ──────────────────────────────────
    const conservation = new ConservationPanel(model, newtonShownProperty, preferences.showNewtonProperty);
    conservation.left = playArea.right + COLLISIONS_VIEW.CONSERVATION_LEFT_GAP;
    conservation.top = bounds.minY + SCREEN_VIEW_MARGIN;

    const massControl = (
      property: typeof model.mass1Property,
      title: TReadOnlyProperty<string>,
      body: TReadOnlyProperty<string>,
    ) =>
      createNumberControl(property, new Range(COLLISIONS.MASS_MIN, COLLISIONS.MASS_MAX), {
        titleProperty: title,
        valuePatternProperty: strings.massValuePatternStringProperty,
        accessibleName: new DerivedProperty([a11y.massStringProperty, body], (pattern, name) =>
          StringUtils.fillIn(pattern, { body: name }),
        ),
        accessibleHelpText: a11y.massHelpStringProperty,
        decimalPlaces: 1,
        delta: COLLISIONS_VIEW.MASS_CONTROL_DELTA,
        width: MASS_CONTROL_WIDTH,
      });
    const mass1Control = massControl(model.mass1Property, strings.mass1StringProperty, strings.body1StringProperty);
    const mass2Control = massControl(model.mass2Property, strings.mass2StringProperty, strings.body2StringProperty);
    const velocityName = (body: TReadOnlyProperty<string>) =>
      new DerivedProperty([a11y.velocityStringProperty, body], (pattern, name) =>
        StringUtils.fillIn(pattern, { body: name }),
      );
    const pad1 = new VelocityPadNode(
      model.velocity1Property,
      RelativisticDynamicsColors.body1ColorProperty,
      strings.body1StringProperty,
      velocityName(strings.body1StringProperty),
    );
    const pad2 = new VelocityPadNode(
      model.velocity2Property,
      RelativisticDynamicsColors.body2ColorProperty,
      strings.body2StringProperty,
      velocityName(strings.body2StringProperty),
    );
    const bodiesPanel = new RelativisticDynamicsPanel(
      new VBox({
        align: "left",
        spacing: COLLISIONS_VIEW.BODIES_PANEL_SPACING,
        children: [
          createSectionHeader(strings.bodiesHeadingStringProperty),
          new HBox({
            spacing: COLLISIONS_VIEW.BODIES_INNER_SPACING,
            align: "top",
            children: [
              new VBox({
                spacing: COLLISIONS_VIEW.BODIES_PANEL_SPACING,
                children: [pad1, mass1Control],
              }),
              new VBox({
                spacing: COLLISIONS_VIEW.BODIES_PANEL_SPACING,
                children: [pad2, mass2Control],
              }),
            ],
          }),
        ],
      }),
    );
    bodiesPanel.left = conservation.left;
    bodiesPanel.top = conservation.bottom + COLLISIONS_VIEW.BODIES_PANEL_TOP_GAP;

    // ── Right column: presets, collision, frame ──────────────────────────────
    // The mode radio buttons announce their change. Presets and Reset All change the mode too but have
    // their own responses, so they run with the mode announcement silenced.
    let announceModeChange = true;
    const withoutModeAnnouncement = (action: () => void): void => {
      announceModeChange = false;
      action();
      announceModeChange = true;
    };

    const presetButtons = [
      createPushButton(strings.presets.derivationStringProperty, {
        accessibleName: strings.presets.derivationStringProperty,
        accessibleHelpText: a11y.presetHelpStringProperty,
        accessibleContextResponse: a11yResponses.presetLoadedStringProperty,
        listener: () => withoutModeAnnouncement(() => model.applyDerivationPreset()),
      }),
      createPushButton(strings.presets.targetAtRestStringProperty, {
        accessibleName: strings.presets.targetAtRestStringProperty,
        accessibleHelpText: a11y.presetHelpStringProperty,
        accessibleContextResponse: a11yResponses.presetLoadedStringProperty,
        listener: () => withoutModeAnnouncement(() => model.applyTargetAtRestPreset()),
      }),
      createPushButton(strings.presets.headOnStringProperty, {
        accessibleName: strings.presets.headOnStringProperty,
        accessibleHelpText: a11y.presetHelpStringProperty,
        accessibleContextResponse: a11yResponses.presetLoadedStringProperty,
        listener: () => withoutModeAnnouncement(() => model.applyHeadOnPreset()),
      }),
    ];
    const presetPanel = new RelativisticDynamicsPanel(
      new VBox({
        align: "left",
        spacing: COLLISIONS_VIEW.PRESET_PANEL_SPACING,
        children: [createSectionHeader(strings.presetsHeadingStringProperty), ...presetButtons],
      }),
      { minWidth: CONTROL_WIDTH + COLLISIONS_VIEW.PRESET_PANEL_WIDTH_PAD },
    );

    const modeRadio = createRadioButtonGroup(
      model.modeProperty,
      [
        {
          value: "elastic" as const,
          labelProperty: strings.modes.elasticStringProperty,
          accessibleName: strings.modes.elasticStringProperty,
        },
        {
          value: "inelastic" as const,
          labelProperty: strings.modes.inelasticStringProperty,
          accessibleName: strings.modes.inelasticStringProperty,
        },
      ],
      { accessibleName: a11y.modeStringProperty, accessibleHelpText: a11y.modeHelpStringProperty },
    );
    const angleControl = createNumberControl(
      model.cmAngleProperty,
      new Range(COLLISIONS_VIEW.ANGLE_CONTROL_MIN, COLLISIONS_VIEW.ANGLE_CONTROL_MAX),
      {
        titleProperty: strings.cmAngleStringProperty,
        valuePatternProperty: strings.degreesPatternStringProperty,
        accessibleName: a11y.cmAngleStringProperty,
        accessibleHelpText: a11y.cmAngleHelpStringProperty,
        decimalPlaces: 0,
        delta: 1,
      },
    );
    angleControl.enabledProperty = new DerivedProperty([model.modeProperty], (mode) => mode === "elastic");
    const collisionPanel = new RelativisticDynamicsPanel(
      new VBox({
        align: "left",
        spacing: COLLISIONS_VIEW.COLLISION_PANEL_SPACING,
        children: [createSectionHeader(strings.collisionHeadingStringProperty), modeRadio, angleControl],
      }),
      { minWidth: CONTROL_WIDTH + COLLISIONS_VIEW.COLLISION_PANEL_WIDTH_PAD },
    );

    const frameRadio = createRadioButtonGroup(
      model.frameProperty,
      [
        {
          value: "lab" as const,
          labelProperty: strings.frames.labStringProperty,
          accessibleName: strings.frames.labStringProperty,
        },
        {
          value: "centerOfMomentum" as const,
          labelProperty: strings.frames.centerOfMomentumStringProperty,
          accessibleName: strings.frames.centerOfMomentumStringProperty,
        },
        {
          value: "moving" as const,
          labelProperty: strings.frames.movingStringProperty,
          accessibleName: strings.frames.movingStringProperty,
        },
      ],
      { accessibleName: a11y.frameStringProperty, accessibleHelpText: a11y.frameHelpStringProperty },
    );
    const frameSpeedControl = createNumberControl(
      model.frameBetaProperty,
      new Range(-COLLISIONS.MAX_FRAME_BETA, COLLISIONS.MAX_FRAME_BETA),
      {
        titleProperty: strings.frameSpeedStringProperty,
        valuePatternProperty: sm.getCommonStrings().speedValuePatternStringProperty,
        accessibleName: a11y.frameSpeedStringProperty,
        accessibleHelpText: a11y.frameSpeedHelpStringProperty,
        decimalPlaces: COLLISIONS_VIEW.FRAME_SPEED_DECIMAL_PLACES,
        delta: COLLISIONS_VIEW.FRAME_SPEED_DELTA,
      },
    );
    frameSpeedControl.enabledProperty = new DerivedProperty([model.frameProperty], (frame) => frame === "moving");
    const framePanel = new RelativisticDynamicsPanel(
      new VBox({
        align: "left",
        spacing: COLLISIONS_VIEW.FRAME_PANEL_SPACING,
        children: [createSectionHeader(strings.frameHeadingStringProperty), frameRadio, frameSpeedControl],
      }),
      { minWidth: CONTROL_WIDTH + COLLISIONS_VIEW.FRAME_PANEL_WIDTH_PAD },
    );

    const rightColumn = new VBox({
      spacing: COLLISIONS_VIEW.RIGHT_COLUMN_SPACING,
      align: "right",
      children: [presetPanel, collisionPanel, framePanel],
    });
    rightColumn.right = bounds.maxX - SCREEN_VIEW_MARGIN;
    rightColumn.top = bounds.minY + SCREEN_VIEW_MARGIN;

    // ── Time controls ──────────────────────────────────────────────────────────
    const timeControlNode = new TimeControlNode(model.isPlayingProperty, {
      timeSpeedProperty: model.timeSpeedProperty,
      ...TIME_CONTROL_SPEED_RADIO_OPTIONS,
      playPauseStepButtonOptions: {
        ...FLAT_PLAY_PAUSE_STEP_BUTTON_OPTIONS,
        stepForwardButtonOptions: {
          ...FLAT_PLAY_PAUSE_STEP_BUTTON_OPTIONS.stepForwardButtonOptions,
          listener: () => model.stepTime(COLLISIONS_VIEW.STEP_FORWARD_DT),
        },
      },
    });
    const restartButton = new RestartButton({
      ...FLAT_RECTANGULAR_BUTTON_OPTIONS,
      baseColor: RelativisticDynamicsColors.controlSurfaceColorProperty,
      listener: () => model.restart(),
      accessibleName: a11y.restartStringProperty,
      accessibleHelpText: a11y.restartHelpStringProperty,
      accessibleContextResponse: a11yResponses.restartedStringProperty,
    });
    const timeRow = new HBox({
      spacing: COLLISIONS_VIEW.TIME_ROW_SPACING,
      children: [restartButton, timeControlNode],
    });
    timeRow.centerX = playArea.centerX;
    timeRow.bottom = bounds.maxY - SCREEN_VIEW_MARGIN;

    const resetAllButton = new ResetAllButton({
      ...FLAT_RESET_ALL_BUTTON_OPTIONS,
      listener: () => {
        this.interruptSubtreeInput();
        withoutModeAnnouncement(() => model.reset());
      },
      right: bounds.maxX - SCREEN_VIEW_MARGIN,
      bottom: bounds.maxY - SCREEN_VIEW_MARGIN,
    });

    this.children = [
      playArea,
      momentumDiagram,
      readouts,
      conservation,
      bodiesPanel,
      rightColumn,
      timeRow,
      resetAllButton,
      new Node({
        pdomOrder: [
          timeControlNode,
          restartButton,
          ...presetButtons,
          pad1.handle,
          pad2.handle,
          mass1Control,
          mass2Control,
          modeRadio,
          angleControl,
          frameRadio,
          frameSpeedControl,
          conservation.newtonCheckbox,
          resetAllButton,
        ],
      }),
    ];

    const modeUtterance = new Utterance();
    model.modeProperty.lazyLink((mode) => {
      if (!announceModeChange) {
        return;
      }
      modeUtterance.alert =
        mode === "elastic" ? a11yResponses.modeElasticStringProperty : a11yResponses.modeInelasticStringProperty;
      this.addAccessibleContextResponse(modeUtterance);
    });
  }
}
