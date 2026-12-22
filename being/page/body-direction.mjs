// being/page/body-direction.mjs - the surface layers that depend only on the direction from the body's centre (its harmonics, the
// drums' waves, cymatics, the regions, the grown form, the engraving, the living skin, the automaton), drawn once a frame into a
// small cube map instead of being worked out again at every step of every ray. The march reads the map (mapD()); the surface's
// slope, which the light shows, still comes from the layers themselves (map()), so the metal is as smooth as before. Pure strings.
const A = '      if ( d < .3 ) disp += shDisp(', END = '      d -= clamp( disp,', SONG = '      if ( uSongAmt', MAP = '  float map( vec3 p ) {', NORMAL = '  vec3 normalAt( vec3 p ) {', MAIN = '  void main() {';
/** The layers' own text in map(), by the reach of their fade: near .3, .25 and .15 of the surface. */
export function directionLayers(src) {
  const i = src.indexOf(A), j = src.indexOf(END, i), block = i < 0 || j < 0 ? '' : src.slice(i, j);
  const at = ['      if ( uHitA', '      if ( uCyA', SONG, '      if ( uMorphA'].map((s) => block.indexOf(s));
  if (at.some((x, k) => x < 0 || (k && x < at[k - 1]))) throw new Error('body-direction: the surface layers changed');
  const [hit, cy, song, tex] = at, groups = [block.slice(0, hit) + block.slice(cy, song), block.slice(hit, cy), block.slice(tex)];
  groups.forEach((g, k) => { const reach = [.3, .25, .15][k]; for (const m of g.matchAll(/smoothstep\( (\.\d+), 0\., d \)/g)) if (+m[1] !== reach) throw new Error('body-direction: a layer fades over ' + m[1] + ', not ' + reach); });
  return { block, song: block.slice(song, tex), groups };
}
/** The body's shader with mapD() beside map(): the same body, its direction layers read from uDir. */
export function withDirection(src) {
  const { block, song } = directionLayers(src), a = src.indexOf(MAP), b = src.indexOf(NORMAL, a); if (a < 0 || b < 0) throw new Error('body-direction: the body shader has no map()');
  const read = '      if ( d < .3 ) { vec3 q = textureLod( uDir, normalize( p ), 0. ).rgb; disp += q.r * smoothstep( .3, 0., d ) + q.g * smoothstep( .25, 0., d ) + q.b * smoothstep( .15, 0., d ); }\n';
  return src.slice(0, b) + '  uniform highp samplerCube uDir;   // the layers that depend only on direction, drawn once a frame (body-direction.mjs)\n'
    + src.slice(a, b).replace('float map(', 'float mapD(').replace(block, () => song + read) + '#ifdef DIR_CUBE\n#define MARCH mapD\n#else\n#define MARCH map\n#endif\n' + src.slice(b);   // without the cube (lab harnesses), the march works them out itself
}
/** The cube's own pass: each texel is a direction, each channel the sum of one group at the surface itself (d = 0: no fade). */
export function directionFragment(src) {
  const { groups } = directionLayers(src), i = src.indexOf(MAIN); if (i < 1) throw new Error('body-direction: the body shader has no main()');
  return src.slice(0, i) + `  uniform float uDirF, uDirN;   // the face, its size
  void main() {
    vec2 q = gl_FragCoord.xy / uDirN * 2. - 1.;
    vec3 p = normalize( uDirF < .5 ? vec3( 1., - q.y, - q.x ) : uDirF < 1.5 ? vec3( - 1., - q.y, q.x ) : uDirF < 2.5 ? vec3( q.x, 1., q.y ) : uDirF < 3.5 ? vec3( q.x, - 1., - q.y ) : uDirF < 4.5 ? vec3( q.x, - q.y, 1. ) : vec3( - q.x, - q.y, - 1. ) );
    float d = 0.; vec3 sum;
` + groups.map((g, k) => `    { float disp = 0.;\n${g}      sum[ ${k} ] = disp; }\n`).join('') + '    gl_FragColor = vec4( sum, 1. );\n  }\n';
}
/** Texels a face for a body drawn h pixels tall: about one for each pixel it covers. */
export const faceSize = (h) => Math.min(256, Math.max(96, Math.round(h * .3 / 32) * 32));
