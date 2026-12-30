// PBR texture library. Loads the CC0 Poly Haven textures in assets/textures/
// (diffuse + normal + ARM: ambient occlusion / roughness / metalness) and
// hands out tiling variants so every surface can share the same maps.
// See assets/textures/CREDITS.txt for the source of each set.

import * as THREE from 'three';

const BASE = './assets/textures/';
export const SET_IDS = {
  grass: 'aerial_grass_rock',
  dirt: 'grass_path_2',
  rock: 'rock_face',
  wood: 'wood_planks',
  plaster: 'painted_plaster_wall',
  roof: 'clay_roof_tiles',
};

let aniso = 4;
const variants = new Map(); // "kind|rx|ry" -> { diff, nor, arm }
const shadows = new Map(); // "kind|rx|ry" -> { nor, arm } (no colour map, for vertex-coloured ground)

function loadTex(url, srgb, rx, ry) {
  const t = new THREE.TextureLoader().load(url);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = aniso;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function getSet(kind, rx, ry, color = true) {
  const key = `${kind}|${rx}|${ry}|${color ? 1 : 0}`;
  let set = variants.get(key);
  if (set) return set;
  const id = SET_IDS[kind];
  if (!id) throw new Error(`Unknown texture set: ${kind}`);
  set = {
    diff: color ? loadTex(`${BASE}${id}_diff.jpg`, true, rx, ry) : null,
    nor: loadTex(`${BASE}${id}_nor.jpg`, false, rx, ry),
    arm: loadTex(`${BASE}${id}_arm.jpg`, false, rx, ry),
  };
  variants.set(key, set);
  return set;
}

// Call once with the renderer so textures get the best filtering the device allows.
export function initTextures(renderer) {
  try {
    aniso = Math.max(1, Math.min(8, renderer.capabilities.getMaxAnisotropy()));
  } catch {
    aniso = 4;
  }
}

// A tiling MeshStandardMaterial for one surface family.
//   repeat: texture tiles across the surface (per metre for extruded boxes)
//   tint:   colour multiplied with the diffuse map (use 0xffffff for the raw texture)
export function pbr(kind, o = {}) {
  const {
    color = 0xffffff, repeat = [1, 1], normalScale = 1, roughness = 1, metalness = 0,
    tintMap = true, ao = 0.6, ...rest
  } = o;
  const set = getSet(kind, repeat[0], repeat[1], tintMap);
  return new THREE.MeshStandardMaterial({
    color, roughness, metalness,
    map: tintMap ? set.diff : null,
    normalMap: set.nor,
    normalScale: new THREE.Vector2(normalScale, normalScale),
    roughnessMap: set.arm,
    metalnessMap: metalness > 0 ? set.arm : null,
    aoMap: set.arm,
    aoMapIntensity: ao,
    ...rest,
  });
}

// Just the scalar detail maps, for vertex-coloured ground meshes.
export function detailMaps(kind, repeat = [1, 1], normalScale = 1) {
  const set = getSet(kind, repeat[0], repeat[1], false);
  return { normalMap: set.nor, normalScale: new THREE.Vector2(normalScale, normalScale), roughnessMap: set.arm, aoMap: set.arm };
}
