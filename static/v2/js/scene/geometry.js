const THREE = window.THREE;

function roundedRectShape(width, depth, radius, segments = 5) {
  const x = -width / 2;
  const y = -depth / 2;
  const r = Math.max(0, Math.min(radius, width / 2, depth / 2));
  const shape = new THREE.Shape();
  shape.moveTo(x + r, y);
  shape.lineTo(x + width - r, y);
  shape.absarc(x + width - r, y + r, r, -Math.PI / 2, 0, false);
  shape.lineTo(x + width, y + depth - r);
  shape.absarc(
    x + width - r,
    y + depth - r,
    r,
    0,
    Math.PI / 2,
    false,
  );
  shape.lineTo(x + r, y + depth);
  shape.absarc(x + r, y + depth - r, r, Math.PI / 2, Math.PI, false);
  shape.lineTo(x, y + r);
  shape.absarc(x + r, y + r, r, Math.PI, (Math.PI * 3) / 2, false);
  return shape;
}

export function roundedBoxGeometry(width, height, depth, radius = 0.2) {
  const shape = roundedRectShape(width, depth, radius);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: false,
    curveSegments: 5,
    steps: 1,
  });
  geometry.rotateX(-Math.PI / 2);
  geometry.computeVertexNormals();
  return geometry;
}

export function boxGeometry(width, height, depth, radius = 0.08) {
  if (radius <= 0) return new THREE.BoxGeometry(width, height, depth);
  return new THREE.BoxGeometry(width, height, depth);
}

export function makeStandardMaterial(color, options = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    map: options.map ?? null,
    roughness: options.roughness ?? 0.82,
    metalness: options.metalness ?? 0,
    transparent: options.transparent ?? false,
    opacity: options.opacity ?? 1,
    depthWrite: options.depthWrite ?? true,
    emissive: options.emissive ?? 0x000000,
    emissiveIntensity: options.emissiveIntensity ?? 0,
  });
}

export function setShadowMaterial(material) {
  if (!material) return;
  material.transparent = true;
  material.opacity = Math.min(material.opacity, 0.72);
}

export function roundedRectPoints(width, depth, radius, segments = 5) {
  const shape = roundedRectShape(width, depth, radius, segments);
  return shape
    .getPoints(segments * 4)
    .map((point) => new THREE.Vector3(point.x, 0, -point.y));
}

