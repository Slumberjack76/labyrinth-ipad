import * as THREE from "three";
import type { Faction } from "../game/types";
import { FACTION_HEX } from "../game/types";

/**
 * Tabletop adventurer. Local front is −z so World.animateWalk's yaw
 * (atan2(−dx, −dz)) faces the figure along its travel.
 */
export function createPawn(faction: Faction): THREE.Group {
  const g = new THREE.Group();
  const color = new THREE.Color(FACTION_HEX[faction]);
  const cloak = new THREE.MeshStandardMaterial({
    color: color.clone().lerp(new THREE.Color("#140c0a"), 0.12),
    emissive: color,
    emissiveIntensity: 0.28,
    roughness: 0.55,
    metalness: 0.06,
  });
  const metal = new THREE.MeshStandardMaterial({
    color: 0xe6c57a,
    metalness: 0.72,
    roughness: 0.32,
  });
  const skin = new THREE.MeshStandardMaterial({
    color: 0xf2c7a0,
    roughness: 0.58,
    metalness: 0,
  });
  const leather = new THREE.MeshStandardMaterial({
    color: 0x3a2416,
    roughness: 0.78,
    metalness: 0.04,
  });
  const gemMat = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 1.15,
    roughness: 0.22,
    metalness: 0.25,
  });

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.11, 0.2, 28),
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.02;
  g.add(ring);

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.045, 16), metal);
  base.position.y = 0.028;
  base.castShadow = true;
  g.add(base);

  const boots = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.045, 0.08), leather);
  boots.position.set(0, 0.07, -0.01);
  boots.castShadow = true;
  g.add(boots);

  const robe = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.24, 8), cloak);
  robe.position.y = 0.2;
  robe.castShadow = true;
  g.add(robe);

  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.012, 6, 14), metal);
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 0.16;
  g.add(belt);

  const shoulders = new THREE.Mesh(new THREE.SphereGeometry(0.078, 12, 8), cloak);
  shoulders.scale.set(1.45, 0.55, 0.9);
  shoulders.position.y = 0.3;
  shoulders.castShadow = true;
  g.add(shoulders);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), skin);
  head.position.set(0, 0.37, -0.012);
  head.castShadow = true;
  g.add(head);

  const hood = new THREE.Mesh(new THREE.SphereGeometry(0.064, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58), cloak);
  hood.position.set(0, 0.385, 0.012);
  g.add(hood);

  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1a120c });
  const eyeGeo = new THREE.SphereGeometry(0.008, 6, 6);
  for (const x of [-0.016, 0.016]) {
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(x, 0.375, -0.052);
    g.add(eye);
  }

  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.026, 0), gemMat);
  gem.position.set(0, 0.24, -0.085);
  g.add(gem);

  // Character's right hand is −x when the face looks down −z.
  const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.012, 0.36, 6), leather);
  staff.position.set(-0.1, 0.24, -0.015);
  staff.rotation.z = 0.08;
  staff.castShadow = true;
  g.add(staff);

  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), gemMat);
  orb.position.set(-0.105, 0.44, -0.02);
  g.add(orb);

  const plume = new THREE.Mesh(
    new THREE.ConeGeometry(0.028, 0.11, 5),
    new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.55,
      roughness: 0.4,
      side: THREE.DoubleSide,
    })
  );
  plume.position.set(0.01, 0.48, 0.01);
  g.add(plume);

  g.userData.bob = Math.random() * Math.PI * 2;
  g.scale.setScalar(1.72);
  return g;
}
