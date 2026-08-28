import { useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { Bloom, EffectComposer } from '@react-three/postprocessing'
import { Orb, Particles } from './Orb'
import { useAudioLevel, type MicState } from './useAudioLevel'

/**
 * With the mic off the orb would sit dead still, which reads as broken rather
 * than idle. This breathes it on a slow sine so the scene always has life.
 */
function IdlePulse({ level, active }: { level: React.RefObject<number>; active: boolean }) {
  useFrame((state) => {
    if (!active) return
    const t = state.clock.elapsedTime
    level.current = 0.12 + Math.sin(t * 0.7) * 0.06 + Math.sin(t * 1.9) * 0.03
  })
  return null
}

const LABEL: Record<MicState, string> = {
  idle: 'Click "Use microphone" and speak. The surface reacts to your voice.',
  listening: 'Listening. Speak, and the orb responds.',
  denied: 'Microphone blocked, so it is running on its idle animation.',
  unsupported: 'This browser has no microphone API, so it is running idle.',
}

export default function App() {
  const { level, state, start, stop } = useAudioLevel()
  const reduced = useRef(
    typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
  )

  return (
    <>
      <Canvas
        camera={{ position: [0, 0, 4.2], fov: 45 }}
        dpr={[1, 2]}
        gl={{ antialias: true }}
      >
        <color attach="background" args={['#07070c']} />
        <IdlePulse level={level} active={state !== 'listening'} />
        <Orb level={level} />
        <Particles />
        <OrbitControls
          enablePan={false}
          enableZoom={false}
          autoRotate={!reduced.current}
          autoRotateSpeed={0.35}
        />
        <EffectComposer>
          <Bloom intensity={0.9} luminanceThreshold={0.25} luminanceSmoothing={0.5} mipmapBlur />
        </EffectComposer>
      </Canvas>

      <div className="title">Orbital Visualizer</div>

      <div className="ui">
        {state === 'listening' ? (
          <button onClick={stop}>Stop microphone</button>
        ) : (
          <button onClick={start} disabled={state === 'unsupported'}>
            Use microphone
          </button>
        )}
        <span className="hint">{LABEL[state]}</span>
      </div>
    </>
  )
}
