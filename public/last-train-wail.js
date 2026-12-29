// Fired from a cannon, a traveller screams and cries: a wailing mouth, screwed-up eyes,
// flailing arms and fountains of tears. It sits on top of whatever clip is playing.
import * as T from '/vendor/three-0.170.0.module.min.js';
import { face } from './last-train-face.js';

const DROPS = 26; // for each eye
export function wail(model, id) {
  const head = model.getObjectByName('Head');
  if (!head) return () => {};
  const bone = (name) => model.getObjectByName(name);
  const eyes = [bone('eyeR'), bone('eyeL')],
    arms = [bone('Arm_R'), bone('Arm_L')],
    legs = [bone('Leg_R'), bone('Leg_L')],
    grin = bone('MouthOpen'),
    talk = grin ? null : face(head, id);
  // Turned over, the happy grin becomes a howl.
  const mouth = grin && { y: grin.position.y, z: grin.position.z, turn: grin.rotation.z, scale: grin.scale.clone() };
  if (mouth) {
    const box = new T.Box3();
    grin.traverse((m) => {
      if (!m.isMesh) return;
      m.geometry.computeBoundingBox();
      box.union(m.geometry.boundingBox.clone().applyMatrix4(m === grin ? new T.Matrix4() : m.matrix));
    });
    mouth.drop = box.isEmpty() ? 0 : box.min.y + box.max.y;
  }
  const at = eyes[0] ? eyes.map((e) => e.position.clone()) : [-0.14, 0.14].map((x) => new T.Vector3(x, id === 'ghost' ? 0.09 : 0.23, 0.31));
  const water = new T.MeshBasicMaterial({ color: 0x8fdcff, transparent: true, opacity: 0.92, fog: false });
  const ball = new T.SphereGeometry(1, 10, 8);
  const tears = new T.InstancedMesh(ball, water, DROPS * 2 + 2);
  tears.frustumCulled = false;
  tears.visible = false;
  head.add(tears);
  const pose = new T.Object3D(),
    turn = new T.Quaternion(),
    axis = new T.Vector3();
  const twist = (joint, x, y, z, angle) => joint?.quaternion.multiply(turn.setFromAxisAngle(axis.set(x, y, z), angle));
  // amount: 0 is calm, 1 is a full wail.
  return (amount, time, still) => {
    tears.visible = amount > 0.02;
    const shake = still ? 0 : Math.sin(time * 31),
      sob = still ? 0.9 : 0.8 + 0.2 * Math.sin(time * 13);
    if (mouth) {
      const howl = amount > 0.02;
      grin.rotation.z = mouth.turn + (howl ? Math.PI : 0);
      grin.position.y = mouth.y + (howl ? mouth.drop * 2.1 * sob * amount + 0.012 * amount : 0);
      grin.position.z = mouth.z + (howl ? 0.012 : 0);
      if (howl) grin.scale.set(1 + 0.5 * amount, Math.max(0.02, 2.1 * sob * amount), 1);
      else grin.scale.copy(mouth.scale);
    } else talk?.(amount > 0.02 ? sob * amount : 0);
    if (!tears.visible) return;
    // Squeezed shut between gasps.
    const squeeze = still ? 0.65 : 0.6 + 0.25 * Math.max(0, Math.sin(time * 5));
    for (const e of eyes) if (e) e.scale.y = T.MathUtils.lerp(e.scale.y, squeeze, amount);
    twist(head, 1, 0, 0, amount * (-0.16 + 0.05 * shake));
    twist(head, 0, 0, 1, amount * 0.07 * (still ? 0 : Math.sin(time * 9)));
    arms.forEach((arm, k) => {
      const side = k ? 1 : -1;
      twist(arm, 0, 0, 1, side * amount * (still ? 1.7 : 1.75 + 0.55 * Math.sin(time * 19 + k * 2.4)));
      twist(arm, 1, 0, 0, amount * (still ? 0 : 0.5 * Math.sin(time * 16 + k * 1.7)));
    });
    legs.forEach((leg, k) => twist(leg, 1, 0, 0, amount * (still ? 0 : 0.65 * Math.sin(time * 17 + k * Math.PI))));
    let n = 0;
    for (let k = 0; k < 2; k++) {
      const side = k ? 1 : -1,
        from = at[k];
      // A brimming pool under the eye, then drops thrown up and out in an arc.
      pose.position.set(from.x + side * 0.018, from.y - 0.05, from.z + 0.024);
      pose.scale.set(0.046, 0.017, 0.02).multiplyScalar(amount);
      pose.updateMatrix();
      tears.setMatrixAt(n++, pose.matrix);
      for (let i = 0; i < DROPS; i++) {
        const u = (i / DROPS + (still ? 0 : time * 1.7)) % 1,
          wide = 0.7 + 0.5 * ((i * 7) % 5) / 4;
        pose.position.set(from.x + side * (0.04 + 0.5 * u * wide), from.y - 0.02 + 0.62 * u * wide - 1.15 * u * u, from.z + 0.03 + 0.16 * u);
        const size = (0.026 - 0.012 * u) * Math.min(1, u * 9) * Math.min(1, (1 - u) * 5) * amount * (0.8 + 0.4 * ((i * 3) % 4) / 3);
        pose.scale.set(size, size * 1.35, size);
        pose.updateMatrix();
        tears.setMatrixAt(n++, pose.matrix);
      }
    }
    tears.instanceMatrix.needsUpdate = true;
  };
}
