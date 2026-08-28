# Orbital Visualizer

An audio-reactive 3D orb. The surface is displaced by simplex noise in a vertex
shader, and the amplitude of that displacement is driven by the loudness of your
microphone in real time.

**[Live demo](https://tabarakmukhtar.github.io/r3f-orbital-visualizer/)**

![The orb rendered with its particle halo and bloom](docs/preview.png)

## How it works

**Displacement happens on the GPU, not the CPU.** The mesh is a 48-subdivision
icosphere, so moving it from JavaScript would mean pushing tens of thousands of
vertex positions every frame. Instead the vertex shader offsets each vertex along
its own normal by two octaves of simplex noise: a slow swell that is always
present, plus finer chop whose amplitude scales with the incoming audio level.

**Loudness is measured as RMS, not peak.** An `AnalyserNode` supplies the raw
waveform; peak amplitude jitters badly on speech, so the level is the root mean
square of the samples around the midpoint, then eased toward its target with
`THREE.MathUtils.damp` so the surface swells rather than snapping.

**The audio level lives in a ref, not React state.** It changes every frame. Held
in state it would re-render the tree 60 times a second, so the render loop reads
`level.current` directly and React never sees it.

**Colour comes from displacement.** The fragment shader mixes between two colours
based on how far each vertex was pushed, so peaks and troughs are lit differently,
and adds a fresnel rim that brightens where the surface turns away from the camera.
`Bloom` from `@react-three/postprocessing` makes the bright rim actually glow.

**It never sits still.** With the microphone off or denied, an idle sine keeps the
orb breathing. A dead-still scene reads as broken rather than idle.

## Run it

```bash
npm install
npm run dev
```

Microphone access needs a secure context, so it works on `localhost` and on HTTPS.
If you deny the permission the demo falls back to its idle animation.

## Built with

React Three Fiber, drei, @react-three/postprocessing, Three.js, TypeScript, Vite.

The simplex noise implementation in the vertex shader is the standard Ashima Arts
version (MIT).

## Licence

MIT
