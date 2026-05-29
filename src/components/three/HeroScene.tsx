import { Canvas, useFrame } from "@react-three/fiber";
import { Float, Environment, MeshDistortMaterial, Text3D, Center } from "@react-three/drei";
import { Suspense, useRef } from "react";
import * as THREE from "three";

function Coin({ position, color, scale = 1 }: { position: [number, number, number]; color: string; scale?: number }) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    if (!ref.current) return;
    ref.current.rotation.y += 0.01;
    ref.current.rotation.x = Math.sin(state.clock.elapsedTime * 0.5) * 0.2;
  });
  return (
    <Float speed={1.6} rotationIntensity={0.6} floatIntensity={1.4}>
      <mesh ref={ref} position={position} scale={scale}>
        <cylinderGeometry args={[0.55, 0.55, 0.12, 64]} />
        <meshStandardMaterial
          color={color}
          metalness={0.95}
          roughness={0.15}
          emissive={color}
          emissiveIntensity={0.15}
        />
      </mesh>
    </Float>
  );
}

function CenterOrb() {
  const ref = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    if (!ref.current) return;
    ref.current.rotation.y = state.clock.elapsedTime * 0.25;
  });
  return (
    <Float speed={1} rotationIntensity={0.4} floatIntensity={0.8}>
      <mesh ref={ref}>
        <icosahedronGeometry args={[1.05, 4]} />
        <MeshDistortMaterial
          color="#0d7a5f"
          emissive="#c9a84c"
          emissiveIntensity={0.25}
          metalness={0.9}
          roughness={0.2}
          distort={0.32}
          speed={1.2}
        />
      </mesh>
    </Float>
  );
}

function VLogo() {
  const ref = useRef<THREE.Group>(null);
  useFrame((s) => {
    if (!ref.current) return;
    ref.current.rotation.y = Math.sin(s.clock.elapsedTime * 0.5) * 0.35;
  });
  return (
    <group ref={ref} position={[0, 0.05, 0.6]}>
      <Center>
        <Text3D
          font="/fonts/helvetiker.json"
          size={0.85}
          height={0.18}
          curveSegments={10}
          bevelEnabled
          bevelThickness={0.03}
          bevelSize={0.02}
          bevelSegments={4}
        >
          V
          <meshStandardMaterial color="#f0d78c" metalness={1} roughness={0.18} emissive="#c9a84c" emissiveIntensity={0.4} />
        </Text3D>
      </Center>
    </group>
  );
}

export default function HeroScene() {
  return (
    <Canvas
      dpr={[1, 1.6]}
      camera={{ position: [0, 0, 4.4], fov: 45 }}
      gl={{ antialias: true, alpha: true }}
    >
      <ambientLight intensity={0.4} />
      <directionalLight position={[5, 5, 5]} intensity={1.2} color="#f0d78c" />
      <directionalLight position={[-5, -3, 2]} intensity={0.6} color="#0d7a5f" />
      <Suspense fallback={null}>
        <CenterOrb />
        <Coin position={[1.9, 0.9, 0.2]} color="#f0d78c" scale={0.7} />
        <Coin position={[-1.95, -0.6, 0.4]} color="#c9a84c" scale={0.6} />
        <Coin position={[1.6, -1.1, -0.5]} color="#0d7a5f" scale={0.55} />
        <Coin position={[-1.5, 1.05, -0.6]} color="#0d7a5f" scale={0.5} />
        <Environment preset="city" />
      </Suspense>
    </Canvas>
  );
}
