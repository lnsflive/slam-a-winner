import { Engine } from '@babylonjs/core/Engines/engine.js';
import { Scene } from '@babylonjs/core/scene.js';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color.js';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight.js';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight.js';
import { GlowLayer } from '@babylonjs/core/Layers/glowLayer.js';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture.js';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder.js';
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder.js';
import { ImportMeshAsync } from '@babylonjs/core/Loading/sceneLoader.js';
import { HavokPlugin } from '@babylonjs/core/Physics/v2/Plugins/havokPlugin.js';
import { PhysicsBody } from '@babylonjs/core/Physics/v2/physicsBody.js';
import { PhysicsMotionType } from '@babylonjs/core/Physics/v2/IPhysicsEnginePlugin.js';
import { PhysicsShapeBox, PhysicsShapeContainer, PhysicsShapeConvexHull, PhysicsShapeMesh, PhysicsShapeSphere } from '@babylonjs/core/Physics/v2/physicsShape.js';
import '@babylonjs/core/Physics/joinedPhysicsEngineComponent.js';
import '@babylonjs/core/Physics/v2/physicsEngineComponent.js';
import '@babylonjs/loaders/glTF/glTFFileLoader.js';
import '@babylonjs/loaders/glTF/2.0/glTFLoader.js';
import HavokPhysics from '@babylonjs/havok';
import havokWasm from '@babylonjs/havok/lib/esm/HavokPhysics.wasm?url';
import cabinetAsset from './assets/cabinet.glb?url';
import { createConveyor, DROP_TUBE } from './conveyor.js';
import { createArcadeFloor } from './arcade-floor.js';
import { prizeAt, WHEEL_FACE_SIZE } from './wheel.js';
import { mix } from './theme.js';

const WHEEL_HEIGHT = 0.5965765;
const BALL_RADIUS = 0.02235;
const BALL_ROLLING_RESISTANCE = 3;
const DROP_TUBE_MESH_Z = -.326;
const SPIN_RADIANS_PER_SECOND = -Math.PI / 4;
// Offset measured from the exported guard centers to the jackpot pockets.
const JACKPOT_GUARD_ROTATION = -16.14 * Math.PI / 180;
const OVERVIEW_POSITION = new Vector3(.72, 2.35, 3.17);
const OVERVIEW_TARGET = new Vector3(0, 1.11, 0);
const CLOSEUP_POSITION = new Vector3(0, 1.66, 1.38);
const CLOSEUP_TARGET = new Vector3(0, .65, 0);
const CAMERA_FOV = 42 * Math.PI / 180;
const CLOSEUP_FOV = 35 * Math.PI / 180;
const DECK_FRONT = new Vector3(0, WHEEL_HEIGHT, .42);
const STEP_SECONDS = 1 / 120;
const CABINET_LAYER = 1;
const BALL_LAYER = 2;
// The tube collider is a ring of thin wall segments with open ends.
const TUBE_SIDES = 16;
// The Blender export uses the same material slot for several separate pieces.
const hardwareParts = new Set(['buttonBase.001', 'ticketDispensor', 'Cube', 'wheel']);
const jackpotGuardNames = ['jackpotYellow', 'jackpotYellow.001'];
const cabinetRoles = {
  purple: 'cabinet', yellow: 'deck', canopy: 'canopy', hardware: 'hardware',
  'board-edge': 'trim', 'canopy-edge': 'canopyEdge', red: 'jackpot', edge: 'jackpot',
};
const glowingEdges = new Set(['board-edge', 'canopy-edge']);

const DRAIN_Y = 0.53;
// The passage plane is just below the underside of the rotating disk.
const PASSAGE_Y = WHEEL_HEIGHT - .047;

function addRimStops(scene, material) {
  const mountRadius = .401;
  const height = .024;
  // The footprint is a rounded pentagon with its long axis tangent to the wheel.
  const corners = [[-.029, .010], [-.016, -.014], [.019, -.014], [.031, .002], [.020, .014]];
  const lerp = (a, b, t) => a + (b - a) * t;
  const outline = corners.flatMap((corner, index) => {
    const previous = corners.at(index - 1);
    const next = corners[(index + 1) % corners.length];
    return [0, .25, .5, .75, 1].map((t) => corner.map((value, axis) => {
      const start = lerp(value, previous[axis], .23);
      const end = lerp(value, next[axis], .23);
      return lerp(lerp(start, value, t), lerp(value, end, t), t);
    }));
  });

  const count = outline.length;
  const indices = [];
  for (let i = 1; i < count - 1; i++) {
    indices.push(0, i + 1, i, count, count + i, count + i + 1);
  }
  for (let i = 0; i < count; i++) {
    const next = (i + 1) % count;
    indices.push(i, next, count + i, next, count + next, count + i);
  }

  for (const degrees of [-126, 126]) {
    const theta = degrees * Math.PI / 180;
    const sin = Math.sin(theta);
    const cos = Math.cos(theta);
    const positions = [0, height].flatMap((y) => outline.flatMap(([along, outward]) => [
      outward * sin - along * cos, y, outward * cos + along * sin,
    ]));
    const normals = [];
    VertexData.ComputeNormals(positions, indices, normals, { useRightHandedSystem: true });
    const geometry = new VertexData();
    geometry.positions = positions;
    geometry.indices = indices;
    geometry.normals = normals;

    const stop = new Mesh('rounded rim stop', scene);
    geometry.applyToMesh(stop);
    stop.position.set(mountRadius * sin, WHEEL_HEIGHT, mountRadius * cos);
    stop.material = material;

    const shape = new PhysicsShapeConvexHull(stop, scene);
    shape.filterMembershipMask = CABINET_LAYER;
    shape.filterCollideMask = BALL_LAYER;
    shape.material = { friction: 0, restitution: .32 };
    const body = new PhysicsBody(stop, PhysicsMotionType.STATIC, false, scene);
    body.shape = shape;
  }
}

export async function openCabinet(canvas, { onBallExit, onBallRelease }) {
  const engine = new Engine(canvas, true, {
    alpha: true,
    premultipliedAlpha: false,
    deterministicLockstep: true,
    lockstepMaxSteps: 6,
    timeStep: STEP_SECONDS,
  }, true);
  try {
    return await loadCabinet(engine, canvas, onBallExit, onBallRelease);
  } catch (error) {
    engine.dispose();
    throw error;
  }
}

async function loadCabinet(engine, canvas, onBallExit, onBallRelease) {
  const scene = new Scene(engine);
  scene.useRightHandedSystem = true;
  scene.clearColor = new Color4(0, 0, 0, 0);

  const camera = new FreeCamera('camera', OVERVIEW_POSITION.clone(), scene);
  const cameraTarget = OVERVIEW_TARGET.clone();
  camera.setTarget(cameraTarget);
  camera.minZ = 0.025;
  camera.maxZ = 24;

  const ambient = new HemisphericLight('ambient', new Vector3(0.4, 1, 0.6), scene);
  ambient.intensity = .78;
  const key = new DirectionalLight('key', new Vector3(-.6, -1, -.8), scene);
  key.intensity = .7;

  const [havok, model] = await Promise.all([
    HavokPhysics({ locateFile: () => havokWasm }),
    ImportMeshAsync(cabinetAsset, scene, { pluginExtension: '.glb' }),
  ]);
  const sourceMaterials = new Set();
  const cabinetMaterials = new Map();
  const glowLayer = new GlowLayer('neon trim and balls', scene, {
    mainTextureRatio: .4, blurKernelSize: 28, excludeByDefault: true,
  });
  glowLayer.intensity = .58;
  glowLayer.isEnabled = false;

  for (const mesh of model.meshes) {
    const imported = mesh.material;
    if (!imported) continue;
    sourceMaterials.add(imported);
    const part = mesh.name.replace(/_primitive\d+$/, '');
    let slot = imported.name;
    if (slot === 'yellow' && hardwareParts.has(part)) slot = 'hardware';
    if (slot === 'purple' && part === 'top') slot = 'canopy';
    if (jackpotGuardNames.includes(part)) slot = 'board-edge';

    if (!cabinetMaterials.has(slot)) {
      const material = new StandardMaterial(slot, scene);
      material.diffuseColor = imported.albedoColor.toGammaSpace();
      material.specularColor = Color3.FromHexString('#344768');
      material.alpha = imported.alpha;
      material.backFaceCulling = false;
      cabinetMaterials.set(slot, material);
    }
    mesh.material = cabinetMaterials.get(slot);
    if (glowingEdges.has(slot)) glowLayer.addIncludedOnlyMesh(mesh);
  }
  for (const imported of sourceMaterials) imported.dispose();
  const wheelFace = cabinetMaterials.get('wheel');
  const wheelTexture = new DynamicTexture('wheel UV artwork', WHEEL_FACE_SIZE, scene, true);
  wheelFace.diffuseColor = Color3.White();
  wheelFace.diffuseTexture = wheelTexture;

  const plugin = new HavokPlugin(true, havok);
  if (!scene.enablePhysics(new Vector3(0, -9.81, 0), plugin)) {
    throw new Error("Could not initialize Havok physics.");
  }
  scene.getPhysicsEngine().setTimeStep(STEP_SECONDS);

  const wheel = new TransformNode('wheel pivot', scene);
  const rotatingShape = new PhysicsShapeContainer(scene);
  rotatingShape.filterMembershipMask = CABINET_LAYER;
  rotatingShape.filterCollideMask = BALL_LAYER;
  // glTF splits a mesh into children when it uses multiple materials.
  const pieces = (name) => model.meshes.filter((mesh) => mesh.getTotalVertices() &&
    (mesh.name === name || mesh.parent?.name === name));

  const jackpotGuards = new TransformNode('jackpot guard alignment', scene);
  jackpotGuards.parent = wheel;
  jackpotGuards.rotation.y = JACKPOT_GUARD_ROTATION;
  const rotatingParts = [
    ['wheel', wheel],
    ...jackpotGuardNames.map((name) => [name, jackpotGuards]),
  ];
  for (const [name, parent] of rotatingParts) {
    for (const mesh of pieces(name)) {
      mesh.parent = parent;
      // Keep the mesh openings in the collider so a centered ball can pass through.
      const shape = new PhysicsShapeMesh(mesh, scene);
      shape.filterMembershipMask = CABINET_LAYER;
      shape.filterCollideMask = BALL_LAYER;
      shape.material = { friction: .55, restitution: .58 };
      rotatingShape.addChildFromParent(wheel, shape, mesh);
    }
  }

  wheel.position.y = WHEEL_HEIGHT;
  wheel.rotationQuaternion = Quaternion.Identity();
  const wheelBody = new PhysicsBody(wheel, PhysicsMotionType.ANIMATED, false, scene);
  wheelBody.shape = rotatingShape;

  // Round the glass-to-deck joint so it steers balls back onto the wheel.
  const glassBase = CreateTorus('glass base', { diameter: .816, thickness: .022, tessellation: 48 }, scene);
  glassBase.position.y = WHEEL_HEIGHT - .0025;
  glassBase.material = cabinetMaterials.get('glass');
  for (const mesh of pieces('stopper')) mesh.setEnabled(false);
  addRimStops(scene, cabinetMaterials.get('yellow'));
  for (const mesh of [...pieces('bigGlass'), glassBase]) {
    const shape = new PhysicsShapeMesh(mesh, scene);
    const body = new PhysicsBody(mesh, PhysicsMotionType.STATIC, false, scene);
    shape.filterMembershipMask = CABINET_LAYER;
    shape.filterCollideMask = BALL_LAYER;
    shape.material = { friction: 0, restitution: .58 };
    body.shape = shape;
  }

  // These imported faces are wound inward. Correct the lighting normals only.
  for (const mesh of jackpotGuards.getChildMeshes()) {
    const normals = mesh.getVerticesData('normal');
    mesh.setVerticesData('normal', normals.map((component) => -component));
  }

  for (const mesh of pieces('conveyerBelt')) {
    if (mesh.name.endsWith('_primitive1')) mesh.setEnabled(false);
  }
  for (const mesh of pieces('tubeGlass')) {
    mesh.position.z += DROP_TUBE.z - DROP_TUBE_MESH_Z;
  }

  const tube = new TransformNode('drop tube collider', scene);
  tube.position.set(0, (DROP_TUBE.top + DROP_TUBE.bottom) / 2, DROP_TUBE.z);
  const tubeShape = new PhysicsShapeContainer(scene);
  tubeShape.filterMembershipMask = CABINET_LAYER;
  tubeShape.filterCollideMask = BALL_LAYER;
  const tubeThickness = .006;
  const wallRadius = DROP_TUBE.innerRadius + tubeThickness / 2;
  for (let side = 0; side < TUBE_SIDES; side++) {
    const angle = side * 2 * Math.PI / TUBE_SIDES;
    const wall = new PhysicsShapeBox(
      Vector3.Zero(), Quaternion.Identity(),
      new Vector3(2 * wallRadius * Math.tan(Math.PI / TUBE_SIDES), DROP_TUBE.top - DROP_TUBE.bottom, tubeThickness),
      scene,
    );
    wall.filterMembershipMask = CABINET_LAYER;
    wall.filterCollideMask = BALL_LAYER;
    wall.material = { friction: .12, restitution: .08 };
    tubeShape.addChild(
      wall,
      new Vector3(wallRadius * Math.sin(angle), 0, wallRadius * Math.cos(angle)),
      Quaternion.RotationAxis(Vector3.Up(), angle),
    );
  }
  const tubeBody = new PhysicsBody(tube, PhysicsMotionType.STATIC, false, scene);
  tubeBody.shape = tubeShape;

  const ballMaterial = new StandardMaterial('ball enamel', scene);
  ballMaterial.specularColor = Color3.White();
  const ballShape = new PhysicsShapeSphere(Vector3.Zero(), BALL_RADIUS, scene);
  ballShape.filterMembershipMask = BALL_LAYER;
  ballShape.filterCollideMask = CABINET_LAYER | BALL_LAYER;
  ballShape.material = { friction: .55, restitution: .72 };

  const setFloorTheme = createArcadeFloor(scene);

  let angle = 0;
  // Slight runout in the turntable keeps a ball from balancing at a fixed contact point.
  const spinAxis = new Vector3(.007, 1, 0).normalize();
  const targetRotation = Quaternion.Identity();
  const balls = new Set();
  const inverseWheel = Matrix.Identity();
  const passagePoint = new Vector3();
  const wheelPoint = new Vector3();
  let inPlay = 0;
  const conveyor = createConveyor(scene, () => {
    const mesh = CreateSphere('ball', { diameter: BALL_RADIUS * 2, segments: 16 }, scene);
    mesh.material = ballMaterial;
    glowLayer.addIncludedOnlyMesh(mesh);
    return mesh;
  }, (mesh, verticalSpeed) => {
    const body = new PhysicsBody(mesh, PhysicsMotionType.DYNAMIC, false, scene);
    body.shape = ballShape;
    body.setMassProperties({ mass: 1 });
    // Rolling resistance lets the wheel regain traction if a ball spins in place.
    body.setAngularDamping(BALL_ROLLING_RESISTANCE);
    body.setLinearVelocity(new Vector3(0, verticalSpeed, 0));
    balls.add({ mesh, body, previous: mesh.position.clone(), prize: null });
    onBallRelease();
  });

  scene.onBeforePhysicsObservable.add(() => {
    angle = (angle + SPIN_RADIANS_PER_SECOND * STEP_SECONDS) % (2 * Math.PI);
    Quaternion.RotationAxisToRef(spinAxis, angle, targetRotation);
    wheelBody.setTargetTransform(wheel.position, targetRotation);
    conveyor.advance(STEP_SECONDS);
  });

  scene.onAfterPhysicsObservable.add(() => {
    for (const ball of balls) {
      const { x, y, z } = ball.mesh.position;
      if (ball.previous.y >= PASSAGE_Y && y < PASSAGE_Y) {
        const crossing = (ball.previous.y - PASSAGE_Y) / (ball.previous.y - y);
        Vector3.LerpToRef(ball.previous, ball.mesh.position, crossing, passagePoint);
        wheel.computeWorldMatrix(true).invertToRef(inverseWheel);
        Vector3.TransformCoordinatesToRef(passagePoint, inverseWheel, wheelPoint);
        ball.prize = prizeAt(wheelPoint.x, wheelPoint.z);
      }
      const drained = y < DRAIN_Y && Math.hypot(x, z) < .43;
      if (drained || y < -0.25 || Math.hypot(x, z) > .9) {
        ball.body.dispose();
        ball.mesh.dispose();
        balls.delete(ball);
        inPlay -= 1;
        onBallExit(drained ? ball.prize : null, inPlay);
      } else {
        ball.previous.copyFrom(ball.mesh.position);
      }
    }
  });

  function setZoom(zoom) {
    Vector3.LerpToRef(OVERVIEW_POSITION, CLOSEUP_POSITION, zoom, camera.position);
    Vector3.LerpToRef(OVERVIEW_TARGET, CLOSEUP_TARGET, zoom, cameraTarget);
    camera.setTarget(cameraTarget);

    const height = canvas.clientHeight;
    const aspect = height > 0 ? canvas.clientWidth / height : 1;
    // Widen the lens on narrow screens to leave room for both sides of the deck.
    const forward = cameraTarget.subtract(camera.position).normalize();
    const deckDepth = Vector3.Dot(DECK_FRONT.subtract(camera.position), forward);
    const zoomFov = CAMERA_FOV + (CLOSEUP_FOV - CAMERA_FOV) * zoom;
    camera.fov = Math.max(zoomFov, 2 * Math.atan(.5 / (deckDepth * aspect)));
  }

  function setTheme(colors, wheelArtwork, effects) {
    const surfaces = {
      black: mix(colors.stage, colors.cabinet, .26),
      metal: mix('#a1bfd3', colors.hardware, .38),
      glass: mix('#8299b3', colors.accent, .45),
    };
    for (const [slot, material] of cabinetMaterials) {
      const role = cabinetRoles[slot];
      const hex = role ? colors[role] : surfaces[slot];
      if (!hex) continue;
      const color = Color3.FromHexString(hex);
      material.diffuseColor = color;
      material.emissiveColor = color.scale(effects.edgeGlow && glowingEdges.has(slot) ? .68 : 0);
    }

    ambient.groundColor = Color3.FromHexString(mix('#8191ab', colors.stage, .41));
    ballMaterial.diffuseColor = Color3.FromHexString(colors.jackpot);
    ballMaterial.emissiveColor = ballMaterial.diffuseColor.scale(effects.ballGlow ? .82 : 0);
    glowLayer.isEnabled = effects.edgeGlow || effects.ballGlow;
    conveyor.setTheme(colors);
    setFloorTheme(colors);

    wheelTexture.getContext().drawImage(wheelArtwork, 0, 0, WHEEL_FACE_SIZE, WHEEL_FACE_SIZE);
    wheelTexture.update(false);
  }

  engine.runRenderLoop(() => scene.render());
  return {
    resize() {
      engine.resize();
    },
    setZoom,
    setTheme,
    drop() {
      conveyor.enqueue();
      inPlay += 1;
      return inPlay;
    },
  };
}
