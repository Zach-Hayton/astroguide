import { Box3, Group, Vector3, type Object3D } from 'three';

// The close-up and Explorer use the same orientation and display proportions.
export function frameObservatoryModel(scene: Object3D, displaySize: number) {
  const bounds = new Box3().setFromObject(scene);
  const size = bounds.getSize(new Vector3());
  const model = new Group();
  const centered = new Group();
  centered.position.copy(bounds.getCenter(new Vector3())).negate();
  centered.add(scene);
  model.add(centered);
  model.scale.setScalar(displaySize / Math.max(size.x, size.y, size.z));
  model.rotation.set(0.3, -0.5, 0.15);
  return model;
}
