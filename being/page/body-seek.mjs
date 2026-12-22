// being/page/body-seek.mjs - a small pass before the body: for every 8 x 8 tile of its picture, how far a ray may go before it could
// touch anything, or -1 when no ray of the tile can. The body fills a fraction of its window, so most of its pixels used to march
// through empty space to find nothing; with this they stop at once, and the others start beside the surface.
// It marches a cone (the tile's rays, widening with distance) through the body's own map() without its surface layers, keeping
// clear by the most those can add (their clamp, .12) and the hit distance. Off while rising or in ether, whose forms it does not know.
// A second pass at 1/4 size then walks on from there through the whole map(), surface and all, to within a few of its own pixels of the
// body, so the full-size rays only finish the last step or two (most of the body's time was that walk).
import { directionFragment, faceSize } from './body-direction.mjs';
export const TILE = 8, FINE = 4;
const MAIN = `
  void main() {
    vec2 px = floor( gl_FragCoord.xy ) * ${TILE}. + ${TILE / 2}., uv = ( ( px - .5 * uRes ) / uRes.y - uShift ) / uScale;   // the tile's middle ray, as the body's main() makes it
    vec3 ro = vec3( 0., 0., 4.2 * uZoom );
    ro.yz *= rot( uLook.y * .35 ); ro.xz *= rot( uLook.x * .55 );
    vec3 ww = normalize( - ro ), uu = normalize( cross( ww, vec3( 0., 1., 0. ) ) ), vv = cross( uu, ww ), rd = normalize( uu * uv.x + vv * uv.y + ww * 1.6 );
    float far = 4.2 * uZoom + uBound, t = max( 4.2 * uZoom - uBound, 0. ), found = 0.;
    float slope = min( 1., 1. + uWide ) / ( 1. + 3. * length( uPressure.xy ) + 2. * abs( uPressure.z ) );   // how much steeper than a true distance map() can be
    float cone = ${(TILE * Math.SQRT1_2 + .1).toFixed(3)} / ( uRes.y * uScale * 1.6 * slope );   // half the tile's diagonal, at distance 1
    for ( int i = 0; i < 48; i ++ ) {
      float d = map( ro + rd * t ) - .1236 - cone * t;
      if ( d < .004 ) break;
      t += d * .75 * slope;
      if ( t > far ) { found = - 1.; break; }
    }
    gl_FragColor = vec4( found < 0. ? - 1. : max( t - .006, 0. ), 0., 0., 1. );   // (.006: the half-float step at this distance)
  }
`;
const NEAR = `
  void main() {
    float seek = texelFetch( uPre, ivec2( gl_FragCoord.xy ) * ${FINE} / ${TILE}, 0 ).r; if ( seek < 0. ) { gl_FragColor = vec4( - 1. ); return; }
    vec2 px = floor( gl_FragCoord.xy ) * ${FINE}. + ${FINE / 2}., uv = ( ( px - .5 * uRes ) / uRes.y - uShift ) / uScale;
    vec3 ro = vec3( 0., 0., 4.2 * uZoom );
    ro.yz *= rot( uLook.y * .35 ); ro.xz *= rot( uLook.x * .55 );
    vec3 ww = normalize( - ro ), uu = normalize( cross( ww, vec3( 0., 1., 0. ) ) ), vv = cross( uu, ww ), rd = normalize( uu * uv.x + vv * uv.y + ww * 1.6 );
    float far = 4.2 * uZoom + uBound, t = max( max( 4.2 * uZoom - uBound, 0. ), seek ), found = 0.;
    float k = clamp( .8 - .36 * min( uChaos, 1.15 ) - uDisp * 3., .3, .8 );   // the body's own step
    float cone = ${((FINE * Math.SQRT1_2 + .1) * 2.5).toFixed(3)} / ( uRes.y * uScale * 1.6 );   // 2.5: the surface layers are steeper than a true distance
    for ( int i = 0; i < 64; i ++ ) {
      float d = MARCH( ro + rd * t ) - .0016 - cone * t;
      if ( d < .002 ) break;
      t += d * k;
      if ( t > far ) { found = - 1.; break; }
    }
    gl_FragColor = vec4( found < 0. ? - 1. : t, 0., 0., 1. );
  }
`;
/** The second pass's fragment shader: the body's whole map(), from where the first pass stopped. */
export function nearFragment(src) {
  const i = src.indexOf('  void main() {'); if (i < 1) throw new Error('body-seek: the body shader has no main()');
  return src.slice(0, i) + NEAR;
}
/** The pass's fragment shader, from the body's own (bodyFragment()): everything up to main(), map() without its surface layers. */
export function seekFragment(src) {
  const cut = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); if (i < 0 || j < 0) throw new Error('body-seek: the body shader has no "' + (i < 0 ? a : b).trim() + '"'); return s.slice(0, i) + s.slice(j); };
  let s = src.slice(0, src.indexOf('  void main() {')); if (s.length === src.length || !s.length) throw new Error('body-seek: the body shader has no main()');
  s = cut(s, '  uniform highp samplerCube uDir;', '  vec3 normalAt( vec3 p ) {');   // (mapD() is not used here)
  s = cut(s, '    if ( d < .45 ) {', '    if ( uRise > .001 ) d = riseBody( p, d );').replace('    if ( uRise > .001 ) d = riseBody( p, d );', '');
  const near = / && length\( p - uTB\[ i \]\.xyz \) < uTB\[ i \]\.w \)/; if (!near.test(s)) throw new Error('body-seek: the tendrils changed');
  s = s.replace(near, ' )').replace(' && length( p - uSerB[ s ].xyz ) - uSerB[ s ].w < .2 )', ' )');   // whole tendrils and serpents: a part that appears inside its bounding sphere would be jumped over
  return s + MAIN;
}
/** The pass itself. draw() leaves uPre and uPreOn (its tile's size in pixels, 0 = none) ready for the body's next draw into a picture of uRes. */
export function createSeek(THREE, U, src) {
  const target = (type) => new THREE.WebGLRenderTarget(1, 1, { type, depthBuffer: false, magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter, generateMipmaps: false });
  const rt = target(THREE.HalfFloatType), rt2 = target(THREE.FloatType);   // (the second needs steps finer than a half float's at this distance)
  U.uPre ??= { value: null }; U.uPreOn ??= { value: 0 }; U.uDir ??= { value: null }; U.uDirF ??= { value: 0 }; U.uDirN ??= { value: 1 }; let cube = null;
  const material = (fragmentShader) => new THREE.ShaderMaterial({ uniforms: U, defines: { BODY_LITE: '', DIR_CUBE: '' }, depthTest: false, depthWrite: false, vertexShader: 'void main() { gl_Position = vec4( position.xy, 0., 1. ); }', fragmentShader });
  const stage = (m) => { const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m)); return s; };
  const mat = material(seekFragment(src)), scene = stage(mat), mat2 = material(nearFragment(src)), scene2 = stage(mat2), mat3 = material(directionFragment(src)), scene3 = stage(mat3);
  function direction(renderer, camera) {   // body-direction.mjs: the direction layers, once for this frame
    const n = faceSize(U.uRes.value.y); if (!cube || cube.width !== n) { cube?.dispose(); cube = new THREE.WebGLCubeRenderTarget(n, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); }
    U.uDirN.value = n; for (let f = 0; f < 6; f++) { U.uDirF.value = f; renderer.setRenderTarget(cube, f); renderer.render(scene3, camera); }
    U.uDir.value = cube.texture;
  }
  return { rt, rt2, scene, scene2, scene3, mat, mat2, mat3, on: true, near: true, draw(renderer, camera) {
    U.uPreOn.value = 0; U.uPre.value = null; if (U.uHide.value < .5) direction(renderer, camera);   // the march needs it, searched or not
    if (!this.on || U.uRise.value > .001 || U.uEther.value > .01 || U.uHide.value >= .5 || U.uProp.value > .5) return false;
    const w = Math.ceil(U.uRes.value.x / TILE), h = Math.ceil(U.uRes.value.y / TILE); if (rt.width !== w || rt.height !== h) rt.setSize(w, h);
    const prev = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.render(scene, camera); U.uPre.value = rt.texture; U.uPreOn.value = TILE;
    if (this.near && renderer.extensions.has('EXT_color_buffer_float')) {
      const w2 = Math.ceil(U.uRes.value.x / FINE), h2 = Math.ceil(U.uRes.value.y / FINE); if (rt2.width !== w2 || rt2.height !== h2) rt2.setSize(w2, h2);
      renderer.setRenderTarget(rt2); renderer.render(scene2, camera); U.uPre.value = rt2.texture; U.uPreOn.value = FINE;
    }
    renderer.setRenderTarget(prev); return true;
  } };
}
