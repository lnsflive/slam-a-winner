import { mix } from './theme.js';
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder.js';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder.js';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import { Color3 } from '@babylonjs/core/Maths/math.color.js';

// Pulley centers and chute entrance measured from the converted cabinet in meters.
const BELT_X = -.3;
const BELT_Z = -.382;
const BOTTOM = .575;
const TOP = 1.914;
const RADIUS = .047;
const STRAIGHT = TOP - BOTTOM;
const HALF_WRAP = Math.PI * RADIUS;
const TURN = 2 * (STRAIGHT + HALF_WRAP);
const CLEAT_COUNT = 6;
const CLEAT_ANGLE = -26.5 * Math.PI / 180;
const CLEAT_OFFSET = RADIUS + .016;
const BALL_OFFSET = .080;
const BALL_CLEARANCE = .027 / Math.cos(CLEAT_ANGLE) +
  (CLEAT_OFFSET - BALL_OFFSET) * Math.tan(CLEAT_ANGLE);
const CLEAT_PITCH = TURN / CLEAT_COUNT;
const BALL_COUNT = 3;
const BELT_SPEED = CLEAT_PITCH / .7;
const TIP_ANGLE = 1.33;
const TIP_DISTANCE = STRAIGHT + (Math.PI - TIP_ANGLE) * RADIUS;
// Match the height difference on the two runs to the slope of the cabinet's cleats.
const CLEAT_HEIGHT_DIFFERENCE = 2 * CLEAT_OFFSET * Math.tan(CLEAT_ANGLE);
const PARKED_DISTANCE = (TURN - HALF_WRAP - CLEAT_PITCH - CLEAT_HEIGHT_DIFFERENCE) / 2;
const RELEASE_TRAVEL = TIP_DISTANCE - PARKED_DISTANCE;
const PICKUP_DISTANCE = .05;
const PICKUP_TRAVEL = PICKUP_DISTANCE - (PARKED_DISTANCE - BALL_COUNT * CLEAT_PITCH);
const TIP = new Vector3(
  BELT_X + (BALL_OFFSET + .067) * Math.cos(TIP_ANGLE),
  TOP + (BALL_OFFSET + .067) * Math.sin(TIP_ANGLE), BELT_Z,
);
export const DROP_TUBE = { z: -.323, top: 1.898, bottom: 1.149, innerRadius: .028 };
const CHUTE = [
  TIP,
  new Vector3(-.21, 2.055, -.370),
  new Vector3(-.14, 2.012, -.350),
  new Vector3(-.075, 1.968, -.335),
  new Vector3(-.013, 1.941, DROP_TUBE.z),
  new Vector3(0, 1.922, DROP_TUBE.z),
  new Vector3(0, DROP_TUBE.top + .006, DROP_TUBE.z),
];
const CHUTE_LENGTHS = CHUTE.slice(1).map((point, index) => Vector3.Distance(CHUTE[index], point));
const CHUTE_LENGTH = CHUTE_LENGTHS.reduce((sum, length) => sum + length, 0);
const ENTRY_SPEED = .35;
// A rolling sphere accelerates at 5/7 of the gravity component along the chute.
const ROLL_ACCELERATION = 5 / 7 * 9.81;

function beltPose(distance, offset, position) {
  const phase = distance % TURN;
  const descending = STRAIGHT + HALF_WRAP;
  const bottomWrap = descending + STRAIGHT;
  let y;
  let angle;
  if (phase < STRAIGHT) {
    y = BOTTOM + phase;
    angle = Math.PI;
  } else if (phase < descending) {
    y = TOP;
    angle = Math.PI - (phase - STRAIGHT) / RADIUS;
  } else if (phase < bottomWrap) {
    y = TOP - (phase - descending);
    angle = 0;
  } else {
    y = BOTTOM;
    angle = -(phase - bottomWrap) / RADIUS;
  }
  position.set(BELT_X + offset * Math.cos(angle), y + offset * Math.sin(angle), BELT_Z);
  return angle;
}

function chutePosition(distance, position) {
  for (let i = 0; i < CHUTE_LENGTHS.length; i++) {
    const length = CHUTE_LENGTHS[i];
    if (distance <= length) {
      Vector3.LerpToRef(CHUTE[i], CHUTE[i + 1], distance / length, position);
      return;
    }
    distance -= length;
  }
  position.copyFrom(CHUTE.at(-1));
}

export function createConveyor(scene, createBall, releaseBall) {
  const cleatMaterial = new StandardMaterial('conveyor cleats', scene);

  const pulleyMaterial = new StandardMaterial('pulley metal', scene);
  const pulleys = [BOTTOM, TOP].map((height) => {
    const mesh = CreateCylinder('belt pulley', {
      diameter: 2 * RADIUS, height: .052, tessellation: 16,
    }, scene);
    mesh.rotation.x = Math.PI / 2;
    mesh.bakeCurrentTransformIntoVertices();
    mesh.position.set(BELT_X, height, BELT_Z);
    mesh.material = pulleyMaterial;
    return mesh;
  });

  const cleats = Array.from({ length: CLEAT_COUNT }, (_, index) => {
    const mesh = CreateBox('belt cleat', { width: .050, height: .010, depth: .055 }, scene);
    mesh.material = cleatMaterial;
    return { mesh, offset: PARKED_DISTANCE + index * CLEAT_PITCH };
  });

  const carriers = Array.from({ length: BALL_COUNT }, (_, index) => {
    const mesh = createBall();
    return { mesh, start: PARKED_DISTANCE - index * CLEAT_PITCH };
  });
  let queued = 0;
  let advancing = false;
  let travel = 0;
  let beltPhase = 0;
  let pulleyAngle = 0;
  let chuteBall = null;

  function poseCleats() {
    for (const { mesh, offset } of cleats) {
      const beltAngle = beltPose(beltPhase + travel + offset, CLEAT_OFFSET, mesh.position);
      mesh.rotation.z = beltAngle + CLEAT_ANGLE;
    }
  }

  function poseCarriers() {
    for (const { mesh, start } of carriers) {
      const distance = start + travel;
      // The lead cleat tips as it approaches the upper chute.
      const approach = Math.max(0, 1 - (TIP_DISTANCE - distance) / .22);
      beltPose(distance, BALL_OFFSET + .067 * approach ** 2, mesh.position);
      mesh.position.y += BALL_CLEARANCE * (1 - approach);
    }
  }

  function startAdvance() {
    queued -= 1;
    advancing = true;
  }

  poseCarriers();
  poseCleats();
  return {
    setTheme({ accent, canopy }) {
      cleatMaterial.diffuseColor = Color3.FromHexString(mix(accent, '#ffffff', .44));
      cleatMaterial.specularColor = Color3.FromHexString(accent).scale(.35);
      pulleyMaterial.diffuseColor = Color3.FromHexString(mix(canopy, accent, .28));
    },
    enqueue() {
      queued += 1;
      if (!advancing) startAdvance();
    },
    advance(seconds) {
      if (chuteBall) {
        const { mesh, distance } = chuteBall;
        const speed = Math.sqrt(ENTRY_SPEED ** 2 + 2 * ROLL_ACCELERATION * (TIP.y - mesh.position.y));
        chuteBall.distance = Math.min(CHUTE_LENGTH, distance + speed * seconds);
        chutePosition(chuteBall.distance, mesh.position);
        if (chuteBall.distance === CHUTE_LENGTH) {
          releaseBall(mesh, -speed);
          chuteBall = null;
        }
      }

      if (!advancing) return;
      const previous = travel;
      travel = Math.min(CLEAT_PITCH, travel + BELT_SPEED * seconds);
      pulleyAngle = (pulleyAngle - (travel - previous) / RADIUS) % (2 * Math.PI);
      for (const pulley of pulleys) pulley.rotation.z = pulleyAngle;

      if (previous < RELEASE_TRAVEL && travel >= RELEASE_TRAVEL) {
        const { mesh } = carriers.shift();
        mesh.position.copyFrom(TIP);
        chuteBall = { mesh, distance: 0 };
      }
      if (previous < PICKUP_TRAVEL && travel >= PICKUP_TRAVEL) {
        carriers.push({ mesh: createBall(), start: PARKED_DISTANCE - BALL_COUNT * CLEAT_PITCH });
      }
      if (travel === CLEAT_PITCH) {
        beltPhase = (beltPhase + CLEAT_PITCH) % TURN;
        carriers.forEach((carrier, index) => { carrier.start = PARKED_DISTANCE - index * CLEAT_PITCH; });
        travel = 0;
        advancing = false;
        if (queued) startAdvance();
      }
      poseCleats();
      poseCarriers();
    },
  };
}
