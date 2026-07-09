import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

interface Props {
  visible: boolean;
  /** 0..1 — during reid, cycles through which feed holds the highlighted match */
  matchProgress: number;
  /** if true (locateTarget), the winning feed stays highlighted with a lock ring */
  locked: boolean;
}

interface Cam {
  pos: THREE.Vector3;
  look: THREE.Vector3;
  screen: THREE.Vector3; // where its feed plane sits
}

/**
 * Four surveillance cameras with attached feed planes. During reid a
 * highlight ring travels between feeds; on lock, one feed stays selected
 * with a check-mark ring — clearly narrating the re-identification logic.
 */
export function CameraFeeds({ visible, matchProgress, locked }: Props) {
  const group = useRef<THREE.Group>(null);
  const rings = useRef<THREE.Mesh[]>([]);
  const feedPlanes = useRef<THREE.Mesh[]>([]);
  const feedTex = useMemo(() => makeFeedTextures(4), []);

  const cams = useMemo<Cam[]>(() => [
    { pos: new THREE.Vector3(-1.6, 0.4, 1.0), look: new THREE.Vector3(0,0,0), screen: new THREE.Vector3(-1.4, 0.9, 0.6) },
    { pos: new THREE.Vector3(1.6, 0.4, 1.0),  look: new THREE.Vector3(0,0,0), screen: new THREE.Vector3(1.4, 0.9, 0.6) },
    { pos: new THREE.Vector3(-1.6, 0.4, -1.0),look: new THREE.Vector3(0,0,0), screen: new THREE.Vector3(-1.4, -0.9, 0.6) },
    { pos: new THREE.Vector3(1.6, 0.4, -1.0), look: new THREE.Vector3(0,0,0), screen: new THREE.Vector3(1.4, -0.9, 0.6) },
  ], []);

  useFrame((_, dt) => {
    const g = group.current;
    if (!g) return;
    const targetVis = visible ? 1 : 0;
    const s = g.scale.x + (targetVis - g.scale.x) * Math.min(1, dt * 6);
    g.scale.setScalar(Math.max(0.001, s));
    g.visible = s > 0.01;

    // which feed is highlighted right now
    const idx = locked ? 2 : Math.floor(matchProgress * cams.length) % cams.length;
    for (let i = 0; i < rings.current.length; i++) {
      const r = rings.current[i];
      if (!r) continue;
      const mat = r.material as THREE.MeshBasicMaterial;
      const active = i === idx ? 1 : 0;
      mat.opacity += (active - mat.opacity) * Math.min(1, dt * 8);
      mat.color.setStyle(locked && i === idx ? "#3ee089" : "#ffb84d");
      const scPulse = 1 + Math.sin(performance.now() * 0.006) * 0.05;
      r.scale.setScalar(0.6 + mat.opacity * 0.6 * scPulse);
    }
  });

  return (
    <group ref={group} scale={0.001}>
      {cams.map((cam, i) => {
        const dir = cam.look.clone().sub(cam.pos).normalize();
        const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, -1), dir);
        return (
          <group key={i}>
            {/* camera body */}
            <group position={cam.pos.toArray()} quaternion={q.toArray() as unknown as [number,number,number,number]}>
              <mesh>
                <boxGeometry args={[0.08, 0.08, 0.14]} />
                <meshStandardMaterial color="#111826" metalness={0.6} roughness={0.4} />
              </mesh>
              {/* lens */}
              <mesh position={[0, 0, -0.08]}>
                <cylinderGeometry args={[0.03, 0.03, 0.03, 16]} />
                <meshStandardMaterial color="#050608" metalness={0.9} roughness={0.3} />
              </mesh>
              {/* frustum lines */}
              <lineSegments>
                <bufferGeometry>
                  <bufferAttribute
                    attach="attributes-position"
                    args={[new Float32Array([
                      0,0,0,  0.6,0.35,-1.4,
                      0,0,0, -0.6,0.35,-1.4,
                      0,0,0,  0.6,-0.35,-1.4,
                      0,0,0, -0.6,-0.35,-1.4,
                    ]), 3]}
                  />
                </bufferGeometry>
                <lineBasicMaterial color="#7ad9ff" transparent opacity={0.35} />
              </lineSegments>
            </group>

            {/* feed plane */}
            <group position={cam.screen.toArray()}>
              <mesh ref={(el) => { if (el) feedPlanes.current[i] = el; }}>
                <planeGeometry args={[0.5, 0.35]} />
                <meshBasicMaterial
                  map={feedTex[i]}
                  toneMapped={false}
                  transparent
                  depthWrite={false}
                />
              </mesh>
              {/* frame */}
              <mesh position={[0, 0, -0.002]}>
                <planeGeometry args={[0.54, 0.39]} />
                <meshBasicMaterial color="#0a1220" transparent opacity={0.9} />
              </mesh>
              {/* highlight/lock ring */}
              <mesh ref={(el) => { if (el) rings.current[i] = el; }} position={[0, 0, 0.002]}>
                <ringGeometry args={[0.28, 0.32, 32]} />
                <meshBasicMaterial
                  color="#ffb84d"
                  transparent
                  opacity={0}
                  toneMapped={false}
                  side={THREE.DoubleSide}
                />
              </mesh>
            </group>
          </group>
        );
      })}
    </group>
  );
}

function makeFeedTextures(n: number): THREE.CanvasTexture[] {
  const out: THREE.CanvasTexture[] = [];
  for (let k = 0; k < n; k++) {
    const c = document.createElement("canvas");
    c.width = 256; c.height = 180;
    const ctx = c.getContext("2d")!;
    // greenish night-vision or grey CCTV variants
    const bg = k % 2 === 0 ? "#0b1418" : "#101820";
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, c.width, c.height);
    // scanlines
    ctx.fillStyle = "rgba(255,255,255,0.03)";
    for (let y = 0; y < c.height; y += 3) ctx.fillRect(0, y, c.width, 1);
    // subject figure — same red-jacket person in each feed
    ctx.fillStyle = "#ff5a6a";
    ctx.fillRect(110, 70, 30, 60); // jacket
    ctx.fillStyle = "#2a2018";
    ctx.fillRect(115, 130, 8, 30); // legs L
    ctx.fillRect(127, 130, 8, 30); // legs R
    ctx.fillStyle = "#f4e8dc";
    ctx.beginPath(); ctx.arc(125, 60, 10, 0, Math.PI * 2); ctx.fill(); // head
    // camera label
    ctx.fillStyle = "#7ad9ff";
    ctx.font = "600 12px ui-monospace, SFMono-Regular, monospace";
    ctx.fillText(`CAM 0${k + 1}`, 8, 16);
    ctx.fillStyle = "rgba(122,217,255,0.6)";
    ctx.font = "500 10px ui-monospace, SFMono-Regular, monospace";
    ctx.fillText(`14:23:${(7 + k * 3).toString().padStart(2, "0")}`, 8, c.height - 8);
    // record dot
    ctx.fillStyle = "#ff5a6a";
    ctx.beginPath(); ctx.arc(c.width - 14, 12, 4, 0, Math.PI * 2); ctx.fill();
    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    out.push(tex);
  }
  return out;
}
