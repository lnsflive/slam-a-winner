import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import { mix } from './theme.js';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js';
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder.js';

const vertexSource = `
  attribute vec3 position;
  uniform mat4 worldViewProjection;
  varying vec2 floorPosition;

  void main() {
    floorPosition = position.xz;
    gl_Position = worldViewProjection * vec4(position, 1.0);
  }
`;

const fragmentSource = `
  #ifdef GL_OES_standard_derivatives
  #extension GL_OES_standard_derivatives : enable
  #endif
  precision highp float;
  varying vec2 floorPosition;
  uniform vec3 floorBase;
  uniform vec3 floorGlow;
  uniform vec3 gridInk;

  float grid(vec2 position, float spacing) {
    vec2 cells = position / spacing;
    vec2 pixel = max(fwidth(cells), vec2(0.0001));
    vec2 distanceToLine = abs(fract(cells + 0.5) - 0.5);
    vec2 lines = 1.0 - smoothstep(pixel * 0.55, pixel * 1.45, distanceToLine);
    return max(lines.x, lines.y);
  }

  void main() {
    float distanceFromCabinet = length(floorPosition);
    float floorFade = 1.0 - smoothstep(3.0, 12.0, distanceFromCabinet);
    float gridFade = 1.0 - smoothstep(1.8, 8.5, distanceFromCabinet);
    float thinLines = grid(floorPosition, 0.48);
    float majorLines = grid(floorPosition, 1.92);

    vec2 poolPosition = floorPosition - vec2(-0.85, 0.65);
    float lightPool = exp(-dot(poolPosition, poolPosition) * 0.36);
    vec3 base = mix(floorBase, floorGlow, lightPool);
    vec3 floorColor = mix(base, gridInk, (thinLines * 0.35 + majorLines * 0.18) * gridFade);

    vec2 shadowOffset = (floorPosition - vec2(-0.12, -0.12)) * vec2(1.1, 0.87);
    float shadow = 1.0 - smoothstep(0.24, 0.74, length(shadowOffset));
    floorColor *= 1.0 - shadow * 0.76;
    gl_FragColor = vec4(floorColor, floorFade);
  }
`;

export function createArcadeFloor(scene) {
  const floor = CreateGround('arcade floor', { width: 32, height: 32 }, scene);
  floor.position.y = -.012;
  floor.isPickable = false;
  floor.alphaIndex = 0;

  const material = new ShaderMaterial('arcade floor', scene, { vertexSource, fragmentSource }, {
    attributes: ['position'],
    uniforms: ['worldViewProjection', 'floorBase', 'floorGlow', 'gridInk'],
    needAlphaBlending: true,
  });

  floor.material = material;
  return function setFloorTheme({ stage, accent }) {
    const base = mix(stage, '#08131f', .56);
    material.setColor3('floorBase', Color3.FromHexString(base));
    material.setColor3('floorGlow', Color3.FromHexString(mix(base, accent, .23)));
    material.setColor3('gridInk', Color3.FromHexString(mix(accent, '#c9f1ff', .19)));
  };
}
