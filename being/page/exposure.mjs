// being/page/exposure.mjs - the eye adapting to a bright body. In the loudest light the whole metal sits high on the brightness curve
// and burns to one flat cream; an eye would adapt, so its relief and hue stay readable while glints still reach white. The body's
// brightness is read back from a 16 x 16 picture of it, a few times a second and never waiting for the GPU, and the exposure (uExpo in
// the body's shader, 1 = as it is) eases toward it: quick to close, slow to open. It only ever dims.
export const AIM = .5, LEAST = .42;   // the mean brightness it settles near; how far it may close
const GAIN = 1.22;   // the body's own curve: 1 - exp( - x * 1.22 )
/** The exposure that suits a body whose mean brightness was `mean` (0..1, after the curve) when it was drawn at exposure `at`. */
export function exposureFor(mean, at = 1) {
  if (!(mean > 0) || !(at > 0)) return 1;
  const light = (m) => -Math.log(1 - Math.min(m, .985)) / GAIN, raw = light(mean) / at;
  return Math.max(LEAST, Math.min(1, (light(AIM) / raw) ** .85));   // (.85: a louder body stays a little brighter)
}
/** One step of the easing. */
export const adapt = (e, want, dt) => e + (want - e) * (1 - Math.exp(-dt / (want < e ? .25 : 1.1)));
/** From the 16 x 16 read-back (r: summed brightness of the body in the cell, g: how much of the cell is body). */
export function meanOf(px) {
  let l = 0, n = 0; for (let i = 0; i < px.length; i += 4) { l += px[i]; n += px[i + 1]; }
  return n > px.length / 4 * 255 * .01 ? l / n : 0;   // under 1% of the picture: no body to judge
}
export function createExposure(THREE, renderer, U) {
  const N = 16, rt = new THREE.WebGLRenderTarget(N, N, { depthBuffer: false, generateMipmaps: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), px = new Uint8Array(N * N * 4);
  const uu = { uScene: { value: null } }, scene = new THREE.Scene(), X = { on: true, want: 1, mean: 0, n: 0, busy: false };
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: uu, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0., 1. ); }',
    fragmentShader: `varying vec2 vUv; uniform sampler2D uScene;
    void main() { float l = 0., n = 0.;
      for ( int j = 0; j < 4; j ++ ) for ( int i = 0; i < 4; i ++ ) { vec4 c = texture2D( uScene, vUv + ( vec2( float( i ), float( j ) ) - 1.5 ) / ${4 * N}. ); float b = smoothstep( .45, .8, c.a ); n += b; l += b * clamp( dot( c.rgb, vec3( .2126, .7152, .0722 ) ), 0., 1. ); }
      gl_FragColor = vec4( l / 16., n / 16., 0., 1. ); }` })));
  /** after the body is drawn into `tex`: measures it every 6th drawn frame, and sets uExpo for the next one */
  X.step = (tex, camera, dt) => {
    if (!X.on) { X.want = U.uExpo.value = 1; return; }
    if (!X.busy && X.n++ % 6 === 0) {
      const at = U.uExpo.value, prev = renderer.getRenderTarget(); uu.uScene.value = tex; renderer.setRenderTarget(rt); renderer.render(scene, camera); renderer.setRenderTarget(prev); X.busy = true;
      renderer.readRenderTargetPixelsAsync(rt, 0, 0, N, N, px).then(() => { X.mean = meanOf(px); X.want = exposureFor(X.mean, at); X.busy = false; }, () => { X.busy = false; });
    }
    U.uExpo.value = adapt(U.uExpo.value, X.want, dt);
  };
  return X;
}
