import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

/** Ashima Arts 3D simplex noise (MIT). Standard reference implementation. */
const NOISE = `
vec3 mod289(vec3 x){return x - floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x - floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159 - 0.85373472095314 * r;}
float snoise(vec3 v){
  const vec2 C = vec2(1.0/6.0, 1.0/3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i  = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod289(i);
  vec4 p = permute(permute(permute(
             i.z + vec4(0.0, i1.z, i2.z, 1.0))
           + i.y + vec4(0.0, i1.y, i2.y, 1.0))
           + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0)*2.0 + 1.0;
  vec4 s1 = floor(b1)*2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2,p2), dot(p3,p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m*m, vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3)));
}`

const VERT = `
uniform float uTime;
uniform float uLevel;
varying float vDisp;
varying vec3 vViewNormal;
${NOISE}
void main() {
  // Two octaves: a slow rolling swell, plus finer chop that only shows when loud.
  float n1 = snoise(position * 1.6 + vec3(0.0, uTime * 0.22, 0.0));
  float n2 = snoise(position * 4.1 - vec3(uTime * 0.35, 0.0, 0.0));
  float disp = n1 * (0.10 + uLevel * 0.42) + n2 * uLevel * 0.16;

  vec3 displaced = position + normal * disp;
  vDisp = disp;
  vViewNormal = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
}`

const FRAG = `
uniform vec3 uColorA;
uniform vec3 uColorB;
uniform float uLevel;
varying float vDisp;
varying vec3 vViewNormal;
void main() {
  vec3 base = mix(uColorA, uColorB, smoothstep(-0.18, 0.30, vDisp));
  // Fresnel rim: brighter where the surface turns away from the camera.
  float rim = pow(1.0 - abs(vViewNormal.z), 2.4);
  vec3 col = base + rim * (0.42 + uLevel * 0.5);
  gl_FragColor = vec4(col, 1.0);
}`

export function Orb({ level }: { level: React.RefObject<number> }) {
  const mesh = useRef<THREE.Mesh>(null)

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uLevel: { value: 0 },
      uColorA: { value: new THREE.Color('#312e81') },
      uColorB: { value: new THREE.Color('#22d3ee') },
    }),
    []
  )

  useFrame((state, dt) => {
    uniforms.uTime.value = state.clock.elapsedTime
    // Ease toward the incoming level so the surface swells instead of snapping.
    uniforms.uLevel.value = THREE.MathUtils.damp(uniforms.uLevel.value, level.current, 6, dt)
    if (mesh.current) mesh.current.rotation.y += dt * 0.12
  })

  return (
    <mesh ref={mesh}>
      {/* Dense icosphere: displacement needs vertices to push around. */}
      <icosahedronGeometry args={[1, 48]} />
      <shaderMaterial uniforms={uniforms} vertexShader={VERT} fragmentShader={FRAG} />
    </mesh>
  )
}

export function Particles({ count = 1400 }: { count?: number }) {
  const points = useRef<THREE.Points>(null)

  const positions = useMemo(() => {
    const arr = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      // Even spread over a spherical shell, not a cube, so the halo reads round.
      const theta = Math.acos(2 * Math.random() - 1)
      const phi = Math.random() * Math.PI * 2
      const r = 1.7 + Math.random() * 1.5
      arr[i * 3] = r * Math.sin(theta) * Math.cos(phi)
      arr[i * 3 + 1] = r * Math.sin(theta) * Math.sin(phi)
      arr[i * 3 + 2] = r * Math.cos(theta)
    }
    return arr
  }, [count])

  useFrame((_, dt) => {
    if (points.current) {
      points.current.rotation.y -= dt * 0.04
      points.current.rotation.x += dt * 0.012
    }
  })

  return (
    <points ref={points}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial size={0.016} color="#818cf8" transparent opacity={0.75} sizeAttenuation />
    </points>
  )
}
