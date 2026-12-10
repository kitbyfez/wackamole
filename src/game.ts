/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * Whack-a-Mole: moles pop out of a 3x3 hole cabinet in front of the player;
 * whack them with a hand or controller (the toucher block) before they duck
 * back down. Golden moles are worth more; never whack the hedgehog.
 *
 * Built on the arcade-targets starter: spawner + targets + toucher for the
 * loop, score/combo, round timer, HUD and hit feedback from the blocks.
 * This file is only the glue: CONFIG, the cabinet, and the mole prefabs.
 */

import {
  BoxGeometry,
  CircleGeometry,
  Color,
  CylinderGeometry,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  World,
} from '@iwsdk/core';
import { configureFeedback } from './blocks/hit-feedback/hit-feedback.js';
import { configureHud } from './blocks/hud/hud.js';
import { configureTimer } from './blocks/round-timer/round-timer.js';
import { configureScore } from './blocks/score/score.js';
import {
  addSpawnPointProvider,
  configureWaves,
  registerPrefab,
} from './blocks/spawner/spawner.js';
import { Target, TargetMotion, liveTargets } from './blocks/targets/targets.js';
import { ToucherSystem } from './blocks/toucher/toucher.js';

export const CONFIG = {
  title: 'Whack-a-Mole',
  instructions:
    'Whack the moles with your hand or controller before they duck! Gold moles score big. Never whack the hedgehog.',
  /** Seconds per round. */
  roundSeconds: 45,
  waves: { interval: 1.1, minInterval: 0.45, rampPerSecond: 0.012, maxAlive: 4 },
  mole: { points: 10, radius: 0.16, lifetime: 2.6 },
  golden: { points: 50, radius: 0.16, lifetime: 1.8, weight: 0.5 },
  hedgehog: { points: -20, radius: 0.15, lifetime: 2.2, weight: 0.6 },
};

/** Cabinet top height; mole holes sit on it, within arm's reach. */
const TABLE_TOP = 0.88;
const HOLES: Vector3[] = [];
for (const z of [-0.45, -0.65, -0.85]) {
  for (const x of [-0.38, 0, 0.38]) {
    HOLES.push(new Vector3(x, TABLE_TOP + 0.02, z));
  }
}

function material(color: number, emissive = 0.12): MeshStandardMaterial {
  return new MeshStandardMaterial({
    color,
    emissive: new Color(color),
    emissiveIntensity: emissive,
    roughness: 0.55,
    metalness: 0.05,
  });
}

function ball(radius: number, color: number, x = 0, y = 0, z = 0): Mesh {
  const mesh = new Mesh(new SphereGeometry(radius, 24, 18), material(color));
  mesh.position.set(x, y, z);
  return mesh;
}

/** A mole facing +Z (the spawner turns it toward the player), origin at the hole. */
function createMole(bodyColor: number, helmetColor: number): Group {
  const group = new Group();
  const body = ball(0.13, bodyColor, 0, 0.13, 0);
  body.scale.set(1, 1.15, 0.95);
  group.add(body);
  group.add(ball(0.085, 0xf2d8b3, 0, 0.09, 0.075)); // belly / muzzle patch
  group.add(ball(0.045, 0xf2d8b3, 0, 0.17, 0.11)); // snout
  group.add(ball(0.022, 0xff7d9c, 0, 0.195, 0.15)); // nose
  group.add(ball(0.018, 0x14141c, -0.05, 0.225, 0.105)); // eyes
  group.add(ball(0.018, 0x14141c, 0.05, 0.225, 0.105));
  const teeth = new Mesh(new BoxGeometry(0.035, 0.04, 0.012), material(0xffffff, 0.2));
  teeth.position.set(0, 0.125, 0.145);
  group.add(teeth);
  group.add(ball(0.04, 0xf2d8b3, -0.13, 0.07, 0.04)); // paws
  group.add(ball(0.04, 0xf2d8b3, 0.13, 0.07, 0.04));
  const helmet = new Mesh(
    new SphereGeometry(0.115, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    material(helmetColor, 0.25),
  );
  helmet.position.y = 0.245;
  group.add(helmet);
  const brim = new Mesh(new CylinderGeometry(0.135, 0.135, 0.015, 24), material(helmetColor, 0.25));
  brim.position.y = 0.245;
  group.add(brim);
  return group;
}

/** The 3x3 hole cabinet the moles pop out of. */
function createCabinet(): Group {
  const group = new Group();
  const cabinet = new Mesh(
    new BoxGeometry(1.3, TABLE_TOP - 0.05, 0.85),
    material(0xc93b4a, 0.08),
  );
  cabinet.position.set(0, (TABLE_TOP - 0.05) / 2, -0.65);
  group.add(cabinet);
  const grass = new Mesh(new BoxGeometry(1.34, 0.05, 0.89), material(0x3fae5a, 0.1));
  grass.position.set(0, TABLE_TOP - 0.025, -0.65);
  group.add(grass);
  const trim = new Mesh(new BoxGeometry(1.34, 0.07, 0.89), material(0xffd23f, 0.2));
  trim.position.set(0, 0.1, -0.65);
  group.add(trim);
  for (const hole of HOLES) {
    const disc = new Mesh(new CircleGeometry(0.14, 28), material(0x241a12, 0));
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(hole.x, TABLE_TOP + 0.002, hole.z);
    group.add(disc);
    const rim = new Mesh(new TorusGeometry(0.14, 0.018, 10, 28), material(0x8a5a33, 0.05));
    rim.rotation.x = Math.PI / 2;
    rim.position.set(hole.x, TABLE_TOP + 0.004, hole.z);
    group.add(rim);
  }
  return group;
}

/** Wire the blocks for this game. Called once from src/index.ts. */
export function setupGame(world: World): void {
  configureHud({
    title: CONFIG.title,
    instructions: CONFIG.instructions,
    startHint: 'Press Start, then whack away!',
  });
  configureTimer(CONFIG.roundSeconds);
  configureScore({ comboStep: 5, maxMultiplier: 4, storageKey: 'whack-a-mole-best' });
  configureFeedback({ particles: 30 });

  // Gentle whacks count too; the default 0.25 m/s is a firm swing.
  const toucher = world.getSystem(ToucherSystem);
  if (toucher) toucher.config.minSpeed.value = 0.15;

  world.createTransformEntity(createCabinet());

  // Moles only ever pop out of a free hole.
  addSpawnPointProvider(() => {
    const live = liveTargets()
      .map((entity) => entity.object3D?.position)
      .filter((p): p is Vector3 => p !== undefined);
    return HOLES.filter(
      (hole) => !live.some((p) => Math.abs(p.x - hole.x) < 0.1 && Math.abs(p.z - hole.z) < 0.1),
    ).map((hole) => ({ position: hole.clone() }));
  });

  registerPrefab('mole', {
    create: () => createMole(0x8a5a33, 0xffd23f),
    setup: (entity, { elapsed }) =>
      entity.addComponent(Target, {
        points: CONFIG.mole.points,
        radius: CONFIG.mole.radius,
        // Duck faster as the round goes on, but never unfairly fast.
        lifetime: Math.max(1.4, CONFIG.mole.lifetime - elapsed * 0.025),
        motion: TargetMotion.Bob,
        speed: 0.55,
        amplitude: 0.055,
      }),
    weight: 3,
  });
  registerPrefab('golden-mole', {
    create: () => createMole(0xffc21f, 0xff4f6d),
    setup: (entity) =>
      entity.addComponent(Target, {
        points: CONFIG.golden.points,
        radius: CONFIG.golden.radius,
        lifetime: CONFIG.golden.lifetime,
        motion: TargetMotion.Bob,
        speed: 0.7,
        amplitude: 0.055,
      }),
    weight: CONFIG.golden.weight,
  });
  registerPrefab('hedgehog', {
    create: () => {
      const group = new Group();
      group.add(ball(0.115, 0x5b4632, 0, 0.115, 0));
      const spikes = new Mesh(
        new IcosahedronGeometry(0.135, 0),
        material(0x2e2118, 0.05),
      );
      spikes.position.y = 0.13;
      spikes.scale.set(1, 0.9, 1);
      (spikes.material as MeshStandardMaterial).wireframe = true;
      group.add(spikes);
      group.add(ball(0.05, 0xf2d8b3, 0, 0.11, 0.095)); // face
      group.add(ball(0.016, 0x14141c, -0.028, 0.14, 0.135));
      group.add(ball(0.016, 0x14141c, 0.028, 0.14, 0.135));
      group.add(ball(0.018, 0x14141c, 0, 0.1, 0.145)); // nose
      return group;
    },
    setup: (entity) =>
      entity.addComponent(Target, {
        points: CONFIG.hedgehog.points,
        radius: CONFIG.hedgehog.radius,
        lifetime: CONFIG.hedgehog.lifetime,
        missOnExpire: false,
        motion: TargetMotion.Bob,
        speed: 0.45,
        amplitude: 0.04,
      }),
    weight: CONFIG.hedgehog.weight,
  });
  configureWaves({
    prefabs: ['mole', 'golden-mole', 'hedgehog'],
    preferProviders: true,
    ...CONFIG.waves,
  });
}
