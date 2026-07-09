import { Stage } from "./Stage";
import { ParticleProtagonist } from "./ParticleProtagonist";
import { CameraRig } from "./CameraRig";
import { HeroDirector } from "./HeroDirector";

/**
 * Single 3D scene. Hero objects are the subject of every beat; the particle
 * protagonist orbits them as continuous cinematic effect.
 */
export function Scene3D() {
  return (
    <Stage>
      <CameraRig />
      <HeroDirector />
      <ParticleProtagonist count={18000} />
    </Stage>
  );
}
