/**
 * accessibility.spec.ts
 *
 * What a keyboard and screen-reader user meets: named velocity pads whose arrow keys
 * return a body exactly to rest, and live screen summaries that match the screen.
 */

import { expect, type Page, test } from "@playwright/test";
import type { AccelerateModel } from "../../src/accelerate/model/AccelerateModel.js";
import type { CollisionsModel } from "../../src/collisions/model/CollisionsModel.js";
import type { EnergyMomentumModel } from "../../src/energy-momentum/model/EnergyMomentumModel.js";
import type { ReactionId } from "../../src/thresholds/model/reactions.js";
import type { ThresholdsModel } from "../../src/thresholds/model/ThresholdsModel.js";

type SimulationWindow<Model> = {
  phet: { joist: { sim: { selectedScreenProperty: { value: { model: Model } } } } };
};

const pad = (page: Page, body: number) => page.getByRole("application", { name: `Velocity of Body ${body}` });

test("velocity pads are named, and arrow keys return a body exactly to rest", async ({ page }) => {
  await page.goto("/?screens=3&ea");
  await expect(pad(page, 1)).toBeAttached();
  await pad(page, 2).focus();
  const speed2 = () =>
    page.evaluate(
      () =>
        (window as unknown as SimulationWindow<CollisionsModel>).phet.joist.sim.selectedScreenProperty.value.model
          .velocity2Property.value.magnitude,
    );
  for (let i = 1; i <= 4; i++) {
    await page.keyboard.press("ArrowRight");
    await expect.poll(speed2).toBeCloseTo(0.05 * i, 12);
  }
  for (let i = 3; i >= 1; i--) {
    await page.keyboard.press("ArrowLeft");
    await expect.poll(speed2).toBeCloseTo(0.05 * i, 12);
  }
  await page.keyboard.press("ArrowLeft");
  await expect.poll(speed2).toBe(0);
});

test("the Collisions summary tells an elastic collision from a sticking one", async ({ page }) => {
  await page.goto("/?screens=3&ea");
  await expect(
    page.getByText(
      /^Elastic collision, viewed from the lab frame\. Body 1: mass 1 m₀, moving at 0\.800 c at 0 degrees\./,
    ),
  ).toBeAttached();
  await expect(page.getByText(/Body 2: mass 1 m₀, at rest\..*opening angle of 81\.8 degrees\./)).toBeAttached();
  await page.getByRole("button", { name: "Head-on, sticking" }).press("Enter");
  await expect(
    page.getByText(
      /^Perfectly inelastic collision,.*rest energy 2, kinetic energy 0\.5\..*rest energy 2\.5, kinetic energy 0\..*one body of mass 2\.5 m₀, from masses that add to 2 m₀\./,
    ),
  ).toBeAttached();
});

test("the Energy–Momentum summary says which way the observer moves", async ({ page }) => {
  await page.goto("/?screens=2&ea");
  const setObserver = (beta: number) =>
    page.evaluate((value) => {
      (
        window as unknown as SimulationWindow<EnergyMomentumModel>
      ).phet.joist.sim.selectedScreenProperty.value.model.frameBetaProperty.value = value;
    }, beta);
  await expect(page.getByText(/^Electron with momentum/)).toBeAttached();
  await setObserver(-0.5);
  await expect(page.getByText(/moving at 0\.500 c in the opposite direction to the particle/)).toBeAttached();
  await setObserver(0.5);
  await expect(page.getByText(/moving at 0\.500 c in the same direction as the particle/)).toBeAttached();
});

for (const { query, newton } of [
  { query: "", newton: 1 },
  { query: "&hideNewton", newton: 0 },
]) {
  test(`the Accelerate summary mentions Newton only when shown (${query || "default"})`, async ({ page }) => {
    await page.goto(`/?screens=1&ea${query}`);
    await expect(page.getByText(/^Electron: at rest at the start/)).toBeAttached();
    await page.evaluate(() => {
      (
        window as unknown as SimulationWindow<AccelerateModel>
      ).phet.joist.sim.selectedScreenProperty.value.model.timeProperty.value = 20;
    });
    await expect(page.getByText(/^At 20 ns/)).toBeAttached();
    await expect(page.getByText(/Newton would give it speed/)).toHaveCount(newton);
    await expect(page.getByText(/three lanes/)).toHaveCount(newton);
    await expect(page.getByText(/watch the Newtonian particle/)).toHaveCount(newton);
  });
}

test("Go to threshold is off only for the reaction that has no threshold", async ({ page }) => {
  await page.goto("/?screens=4&ea");
  const button = page.getByRole("button", { name: "Go to threshold" });
  const choose = (id: ReactionId) =>
    page.evaluate((value) => {
      (
        window as unknown as SimulationWindow<ThresholdsModel>
      ).phet.joist.sim.selectedScreenProperty.value.model.reactionIdProperty.value = value;
    }, id);
  await expect(button).toBeEnabled();
  await choose("annihilationOnePhoton");
  await expect(button).toBeDisabled();
  await expect(page.getByText(/There is no threshold/)).toBeAttached();
  await choose("pairProductionNucleus");
  await expect(button).toBeEnabled();
  await button.press("Enter");
  await expect(page.getByText(/That is exactly what they need\. The reaction can happen\./)).toBeAttached();
});
