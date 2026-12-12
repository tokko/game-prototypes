import { createBattle } from '../battle';
import type { PlayerInput } from '../contracts';
import { createMagic } from '../magic';
import { createMelee } from '../melee';
import { createView } from '../view';
import { createScenario } from './scenario';
import { createSimulation, STEP_SECONDS } from './simulation';

const idleInput = { moveX: 0, moveZ: 0, lookYaw: 0, lookPitch: 0 };
const host = document.querySelector<HTMLElement>('#game')!;
const scenario = createScenario();
const view = createView(host, scenario);

function startSimulation() {
  return createSimulation(scenario, createBattle(scenario), createMelee(scenario), createMagic(scenario));
}

let simulation = startSimulation();
let previousTime: number | undefined;
let accumulator = 0;
let pending: PlayerInput = idleInput;
let latestFrame = simulation.frame();

function animate(time: number) {
  const input = view.sampleInput();
  if (view.isReady?.() === false) {
    previousTime = undefined;
    accumulator = 0;
    pending = idleInput;
    view.render(latestFrame);
    requestAnimationFrame(animate);
    return;
  }
  pending = {
    ...input,
    camera: input.camera ?? pending.camera,
    lookYaw: pending.lookYaw + input.lookYaw,
    lookPitch: pending.lookPitch + input.lookPitch,
    melee: [...(pending.melee ?? []), ...(input.melee ?? [])],
    commands: [...(pending.commands ?? []), ...(input.commands ?? [])],
    spells: [...(pending.spells ?? []), ...(input.spells ?? [])],
  };

  accumulator += Math.min((time - (previousTime ?? time)) / 1000, 0.2);
  previousTime = time;
  if (input.restart) {
    simulation = startSimulation();
    latestFrame = simulation.frame();
    pending = idleInput;
    accumulator = 0;
  }
  while (accumulator >= STEP_SECONDS) {
    simulation.step(pending);
    accumulator -= STEP_SECONDS;
    pending = { moveX: pending.moveX, moveZ: pending.moveZ, lookYaw: 0, lookPitch: 0 };
    latestFrame = simulation.frame();
  }
  view.render(latestFrame);
  requestAnimationFrame(animate);
}

view.render(latestFrame);
requestAnimationFrame(animate);
