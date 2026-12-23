/**
 * AccelerateScreenView.ts
 *
 * Layout for the Accelerate screen:
 *
 *   top     the three-lane race along the track
 *   bottom  speed (or momentum) against time; speed² against kinetic energy
 *   right   particle, field, chart and data options, the worked example, readouts
 *   foot    time controls and restart; Reset All
 */

import { DerivedProperty } from "scenerystack/axon";
import { Range } from "scenerystack/dot";
import { type EmptySelfOptions, optionize } from "scenerystack/phet-core";
import { StringUtils } from "scenerystack/phetcommon";
import { HBox, Node, VBox } from "scenerystack/scenery";
import { ResetAllButton, RestartButton, TimeControlNode } from "scenerystack/scenery-phet";
import { ScreenView, type ScreenViewOptions } from "scenerystack/sim";
import { gammaOfBeta } from "../../common/model/kinematics.js";
import {
  FLAT_PLAY_PAUSE_STEP_BUTTON_OPTIONS,
  FLAT_RECTANGULAR_BUTTON_OPTIONS,
  FLAT_RESET_ALL_BUTTON_OPTIONS,
  TIME_CONTROL_SPEED_RADIO_OPTIONS,
} from "../../common/RelativisticDynamicsButtonOptions.js";
import { RelativisticDynamicsPanel } from "../../common/RelativisticDynamicsPanel.js";
import { formatBeta, formatEnergy, formatSignificant } from "../../common/view/chartUtils.js";
import {
  createCheckbox,
  createNumberControl,
  createPushButton,
  createRadioButtonGroup,
  createReadoutRow,
  createSectionHeader,
} from "../../common/view/controlHelpers.js";
import { StringManager } from "../../i18n/StringManager.js";
import type { RelativisticDynamicsPreferencesModel } from "../../preferences/RelativisticDynamicsPreferencesModel.js";
import RelativisticDynamicsColors from "../../RelativisticDynamicsColors.js";
import { ACCELERATE, ACCELERATE_VIEW, CONTROL_WIDTH, SCREEN_VIEW_MARGIN } from "../../RelativisticDynamicsConstants.js";

import type { AccelerateModel } from "../model/AccelerateModel.js";
import { AccelerateChartsNode } from "./AccelerateChartsNode.js";
import { AccelerateScreenSummaryContent } from "./AccelerateScreenSummaryContent.js";
import { AccelerateTrackNode } from "./AccelerateTrackNode.js";

export type AccelerateScreenViewOptions = ScreenViewOptions;

/** Width of the play area to the left of the control column. */
const PLAY_AREA_WIDTH: number = ACCELERATE_VIEW.PLAY_AREA_WIDTH;

export class AccelerateScreenView extends ScreenView {
  public constructor(
    model: AccelerateModel,
    preferences: RelativisticDynamicsPreferencesModel,
    providedOptions?: AccelerateScreenViewOptions,
  ) {
    const options = optionize<AccelerateScreenViewOptions, EmptySelfOptions, ScreenViewOptions>()(
      { screenSummaryContent: new AccelerateScreenSummaryContent(model, preferences.showNewtonProperty) },
      providedOptions,
    );
    super(options);

    const bounds = this.layoutBounds;
    const sm = StringManager.getInstance();
    const common = sm.getCommonStrings();
    const strings = sm.getAccelerateStrings();
    const a11yAll = sm.getAccelerateA11yStrings();
    const a11y = a11yAll.controls;
    const a11yResponses = a11yAll.responses;

    // ── Play area ──────────────────────────────────────────────────────────────
    const track = new AccelerateTrackNode(model, preferences.showNewtonProperty, PLAY_AREA_WIDTH);
    track.left = bounds.minX + SCREEN_VIEW_MARGIN;
    track.top = bounds.minY + SCREEN_VIEW_MARGIN + ACCELERATE_VIEW.TRACK_TOP_INSET;

    const charts = new AccelerateChartsNode(model, preferences.showNewtonProperty);
    charts.left = bounds.minX + SCREEN_VIEW_MARGIN + ACCELERATE_VIEW.CHARTS_LEFT_INSET;
    charts.top = track.bottom + 24;

    // ── Controls ───────────────────────────────────────────────────────────────
    const particleRadio = createRadioButtonGroup(
      model.particleProperty,
      [
        {
          value: "electron" as const,
          labelProperty: common.particles.electronStringProperty,
          accessibleName: common.particles.electronStringProperty,
        },
        {
          value: "proton" as const,
          labelProperty: common.particles.protonStringProperty,
          accessibleName: common.particles.protonStringProperty,
        },
      ],
      { accessibleName: a11y.particleStringProperty, accessibleHelpText: a11y.particleHelpStringProperty },
    );
    const fieldControl = createNumberControl(
      model.fieldProperty,
      new Range(ACCELERATE.FIELD_MIN_MV_PER_M, ACCELERATE.FIELD_MAX_MV_PER_M),
      {
        titleProperty: strings.fieldStringProperty,
        valuePatternProperty: strings.fieldValuePatternStringProperty,
        accessibleName: a11y.fieldStringProperty,
        accessibleHelpText: a11y.fieldHelpStringProperty,
        decimalPlaces: ACCELERATE_VIEW.FIELD_DECIMAL_PLACES,
        delta: ACCELERATE_VIEW.FIELD_DELTA,
      },
    );
    const chartRadio = createRadioButtonGroup(
      model.chartQuantityProperty,
      [
        {
          value: "speed" as const,
          labelProperty: strings.chartSpeedStringProperty,
          accessibleName: strings.chartSpeedStringProperty,
        },
        {
          value: "momentum" as const,
          labelProperty: strings.chartMomentumStringProperty,
          accessibleName: strings.chartMomentumStringProperty,
        },
      ],
      { accessibleName: a11y.chartQuantityStringProperty, accessibleHelpText: a11y.chartQuantityHelpStringProperty },
    );
    const bertozziCheckbox = createCheckbox(
      model.showBertozziProperty,
      strings.showBertozziStringProperty,
      a11y.showBertozziStringProperty,
      undefined,
      {
        checked: a11yResponses.bertozziShownStringProperty,
        unchecked: a11yResponses.bertozziHiddenStringProperty,
      },
    );
    bertozziCheckbox.enabledProperty = new DerivedProperty([model.particleProperty], (p) => p === "electron");
    const workedExampleButton = createPushButton(strings.workedExampleStringProperty, {
      accessibleName: a11y.workedExampleStringProperty,
      accessibleHelpText: a11y.workedExampleHelpStringProperty,
      accessibleContextResponse: a11yResponses.workedExampleStringProperty,
      listener: () => model.showWorkedExample(),
    });

    const controlPanel = new RelativisticDynamicsPanel(
      new VBox({
        align: "left",
        spacing: ACCELERATE_VIEW.CONTROL_PANEL_SPACING,
        children: [
          createSectionHeader(strings.particleHeadingStringProperty),
          particleRadio,
          fieldControl,
          createSectionHeader(strings.chartHeadingStringProperty),
          chartRadio,
          bertozziCheckbox,
          workedExampleButton,
        ],
      }),
      { minWidth: CONTROL_WIDTH + ACCELERATE_VIEW.CONTROL_PANEL_WIDTH_PAD },
    );
    controlPanel.right = bounds.maxX - SCREEN_VIEW_MARGIN;
    controlPanel.top = bounds.minY + SCREEN_VIEW_MARGIN;

    // ── Readouts for the real particle ─────────────────────────────────────────
    const q = common.quantities;
    const snapshot = model.snapshotProperty;
    const readoutValues = {
      time: new DerivedProperty([model.timeProperty, common.timeValuePatternStringProperty], (t, pattern) =>
        StringUtils.fillIn(pattern, { value: formatSignificant(t, ACCELERATE_VIEW.READOUT_DIGITS) }),
      ),
      distance: new DerivedProperty([snapshot, common.distanceValuePatternStringProperty], (s, pattern) =>
        StringUtils.fillIn(pattern, { value: formatSignificant(s.position, ACCELERATE_VIEW.POSITION_DIGITS) }),
      ),
      speed: new DerivedProperty([snapshot, common.speedValuePatternStringProperty], (s, pattern) =>
        StringUtils.fillIn(pattern, { value: formatBeta(s.beta) }),
      ),
      gamma: new DerivedProperty([snapshot], (s) =>
        formatSignificant(gammaOfBeta(s.beta), ACCELERATE_VIEW.GAMMA_DIGITS),
      ),
      momentum: new DerivedProperty([snapshot], (s) => formatEnergy(s.momentum, ACCELERATE_VIEW.MOMENTUM_DIGITS, "/c")),
      kinetic: new DerivedProperty([snapshot], (s) =>
        formatEnergy(s.kineticEnergy, ACCELERATE_VIEW.KINETIC_ENERGY_DIGITS),
      ),
    };
    const readoutPanel = new RelativisticDynamicsPanel(
      new VBox({
        align: "left",
        spacing: ACCELERATE_VIEW.READOUT_PANEL_SPACING,
        children: [
          createSectionHeader(strings.readoutsHeadingStringProperty),
          createReadoutRow(strings.timeStringProperty, readoutValues.time),
          createReadoutRow(strings.distanceStringProperty, readoutValues.distance),
          createReadoutRow(
            q.speedStringProperty,
            readoutValues.speed,
            RelativisticDynamicsColors.relativisticColorProperty,
          ),
          createReadoutRow(q.gammaStringProperty, readoutValues.gamma),
          createReadoutRow(
            q.momentumStringProperty,
            readoutValues.momentum,
            RelativisticDynamicsColors.momentumColorProperty,
          ),
          createReadoutRow(
            q.kineticEnergyStringProperty,
            readoutValues.kinetic,
            RelativisticDynamicsColors.kineticEnergyColorProperty,
          ),
        ],
      }),
      { minWidth: CONTROL_WIDTH + ACCELERATE_VIEW.READOUT_PANEL_WIDTH_PAD },
    );
    readoutPanel.right = controlPanel.right;
    readoutPanel.top = controlPanel.bottom + 10;

    // ── Time controls ──────────────────────────────────────────────────────────
    const timeControlNode = new TimeControlNode(model.isPlayingProperty, {
      timeSpeedProperty: model.timeSpeedProperty,
      ...TIME_CONTROL_SPEED_RADIO_OPTIONS,
      playPauseStepButtonOptions: {
        ...FLAT_PLAY_PAUSE_STEP_BUTTON_OPTIONS,
        stepForwardButtonOptions: {
          ...FLAT_PLAY_PAUSE_STEP_BUTTON_OPTIONS.stepForwardButtonOptions,
          listener: () => model.stepTime(1 / 30),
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
      spacing: ACCELERATE_VIEW.TIME_ROW_SPACING,
      children: [restartButton, timeControlNode],
    });
    timeRow.centerX = bounds.minX + SCREEN_VIEW_MARGIN + PLAY_AREA_WIDTH / 2;
    timeRow.bottom = bounds.maxY - SCREEN_VIEW_MARGIN;

    const resetAllButton = new ResetAllButton({
      ...FLAT_RESET_ALL_BUTTON_OPTIONS,
      listener: () => {
        this.interruptSubtreeInput();
        model.reset();
      },
      right: bounds.maxX - SCREEN_VIEW_MARGIN,
      bottom: bounds.maxY - SCREEN_VIEW_MARGIN,
    });

    this.children = [
      track,
      charts,
      controlPanel,
      readoutPanel,
      timeRow,
      resetAllButton,
      new Node({
        pdomOrder: [
          timeControlNode,
          restartButton,
          particleRadio,
          fieldControl,
          chartRadio,
          bertozziCheckbox,
          workedExampleButton,
          resetAllButton,
        ],
      }),
    ];
  }
}
