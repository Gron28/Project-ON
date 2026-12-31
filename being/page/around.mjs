// being/page/around.mjs - light round the body, never on it: one canvas behind ON's own transparent one, so the body always
// covers it. Everything lies flat, facing the viewer, a circle round the body. Loaded only once it is switched on (the page's
// setAround()); it reads the page's live state and writes nothing back except the floors of the orchestra, laid only while a frame is
// drawn. Off, it fades out, then its loop stops and its canvas is gone.
//   rays       = the sound itself, travelling: light leaves the body as it is heard and moves outward, so distance is time (~2 s
//                to the edge). Twelve beams, one per note, in fifths as ON's own note lobes are; between them the spectrum, low to
//                high round each half; a kick is a warm front, a snare a thin crest, hats a fine glitter. A held chord is a smooth
//                beam, a staccato one is dashes, a rest is a gap.
//   orchestra  = every effect of ON always plays: each has a soft floor under it, raised by the instrument it belongs to (PARTS)
//   threads    = the chord's telling interval: p lobes over q turns
//   grains     = light carried along the rays: outward, drawn in as tension builds, thrown out by a drop
//   afterimage = when the music cuts out after a build, the last rays and threads stay in the opposite colour
/** ui: the study window's strip of switches (scratch/around-layers.cjs) */
import { heatOf, raspOf, wallOf, PARTS, roomFor, sizeOf, raise, lower, gradeOf, createStroke } from './orchestra.mjs';
export function createAround({ ui = false, calm = () => false } = {}) {
  if (window.__around) return window.__around;
  const TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), sm = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
  const HEX = ['#ff2400', '#ff5300', '#ff8c00', '#ffbf00', '#e5ff00', '#9acd32', '#00a651', '#00a693', '#0050ff', '#2e0a8c', '#8b00ff', '#b0004a'];   // being/cosmos/tables.mjs
  const NOTE = HEX.map((h) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255), l = .3 * c[0] + .59 * c[1] + .11 * c[2], m = clamp((.4 - l) / (1 - l)); return c.map((x) => x + (1 - x) * m); });
  const NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
  // semitones above the stronger note -> just ratio, roughness, name
  const IV = [null, [16, 15, 1, 'minor second'], [9, 8, .5, 'second'], [6, 5, .1, 'minor third'], [5, 4, .05, 'major third'], [4, 3, 0, 'fourth'], [7, 5, 1, 'tritone'], [3, 2, 0, 'fifth'], [8, 5, .1, 'minor sixth'], [5, 3, .05, 'sixth'], [9, 5, .4, 'minor seventh'], [15, 8, .8, 'major seventh']];
  const FIFTHS = [0, 7, 2, 9, 4, 11, 6, 1, 8, 3, 10, 5], PIT = new Float32Array(12);
  const CHORDS = [[7, [[0, 1], [7, .8]]], [4, [[0, 1], [4, .8], [7, .8]]], [3, [[0, 1], [3, .8], [7, .8]]], [6, [[0, 1], [6, .9]]], [5, [[0, 1], [5, .8], [7, .8]]]].map(([semi, t]) => { const l = Math.hypot(...t.map((x) => x[1])); return [semi, t.map(([k, w]) => [k, w / l])]; });
  const on = { rays: true, orchestra: true, threads: true, grains: true, after: true }, cfg = { amount: 1, alone: false };

  // the rays bend a little on the way out, and the whole circle turns slowly; the grains ride the same curve
  const BEND = `float bend( float q ) { return .035 * uT + .1 * sin( 1.5 * q - .33 * uT ) + .02 * sin( 3.1 * q + .22 * uT ); }`;
  const bent = (q, t) => .035 * t + .1 * Math.sin(1.5 * q - .33 * t) + .02 * Math.sin(3.1 * q + .22 * t);   // the same, here: a beam's light must fall from where the beam is
  const QV = `#version 300 es
void main() { gl_Position = vec4( vec2( ( gl_VertexID << 1 ) & 2, gl_VertexID & 2 ) * 2. - 1., 0., 1. ); }`;
  const ROWS = 128, RATE = 60;   // the history: 60 rows a second
  const RF = `#version 300 es
precision highp float; const float TAU = 6.2831853; uniform vec2 uRes, uC; uniform float uT, uR, uK, uReach, uInv, uHead, uWarm, uGrit, uSoft, uFine, uKick, uStruck, uDrum, uNoise, uMist; uniform vec3 uNc[ 12 ], uSun; uniform sampler2D uHist; out vec4 O;
${BEND}
float g( float x ) { return exp( - x * x ); }
float h2( vec2 p ) { vec3 q = fract( p.xyx * vec3( .1031, .1030, .0973 ) ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
float n2( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3. - 2. * f ); return mix( mix( h2( i ), h2( i + vec2( 1, 0 ) ), f.x ), mix( h2( i + vec2( 0, 1 ) ), h2( i + 1. ), f.x ), f.y ); }
vec4 row( int c, float ago ) { float y = uHead - ago; int a = int( floor( y ) ); return mix( texelFetch( uHist, ivec2( c, a & 127 ), 0 ), texelFetch( uHist, ivec2( c, ( a + 1 ) & 127 ), 0 ), fract( y ) ); }
float soft( float ago, float w ) { return ( row( 28, max( 1., ago - w ) ).r + 2. * row( 28, max( 1., ago - .5 * w ) ).r + 2.6 * row( 28, ago ).r + 2. * row( 28, ago + .5 * w ).r + row( 28, ago + w ).r ) / 8.6; }   // the kick, spread as the air spreads it
void main() {
  vec2 p = ( gl_FragCoord.xy * 2. - uRes ) / min( uRes.x, uRes.y ) - uC; float edge = 1. - smoothstep( .74, .99, length( p + uC ) ); if ( edge <= 0. ) { O = vec4( 0. ); return; }
  float r = length( p ), q = r / uR, a = atan( p.y, p.x ) + bend( q ), s = a / TAU * 12., x = fract( s + .5 ) - .5; int i = int( mod( floor( s + .5 ), 12. ) );
  float out_ = max( q - .72, 0. ), ago = clamp( 1. + out_ * 74., 1., 125. ), far = smoothstep( .7, 2., q );   // how long ago what is seen here left the body
  x += uGrit * .16 * ( n2( vec2( a * 26., q * 9. - uT * 3. ) ) - .5 ) * ( .3 + far );   // distortion frays the beams
  float n = row( i, ago ).r, still = row( i, 1. ).a; vec4 now_ = row( 28, ago ), hat_ = row( 29, ago );
  float ac = x / ( ( .085 + .11 * far ) * ( .8 + .5 * uSoft ) ) - .1, v = abs( ac ), cool = smoothstep( - .1, .4, ac ), fall = exp( - out_ * out_ / ( uReach * uReach * 1.7 ) );
  vec3 amber = mix( vec3( .24, .5, 1.05 ), vec3( 1., .42, .05 ), uWarm ), cream = mix( vec3( .85, 1.05, 1.3 ), vec3( 1.28, 1.02, .64 ), uWarm ), note = uNc[ i ]; amber = mix( amber, uSun, .22 );
  vec3 c = cream * exp( - v * v * 9. ) * 1.3 + mix( amber, note, .4 + .35 * n ) * exp( - v * v * 1.5 ) * ( .75 - .3 * cool );
  c += ( vec3( 1.2, .1, .02 ) * g( ( v - 1.26 ) * 3.2 ) + vec3( 1.1, .5, .03 ) * g( ( v - .98 ) * 4. ) + vec3( .1, .7, .3 ) * g( ( v - .76 ) * 5.5 ) + vec3( .05, .5, 1.1 ) * g( ( v - .58 ) * 6. ) + vec3( .45, .1, .9 ) * g( ( v - .42 ) * 7. ) ) * far * ( .1 + .75 * cool );
  // what is struck leaves in pieces: each hit is a dash on every beam, so the closer the dashes the faster the drums; what is held stays whole
  float hit = max( hat_.g, .75 * max( row( 29, ago + 1.5 ).g, row( 29, max( 1., ago - 1.5 ) ).g ) ); float str = uStruck * smoothstep( .06, .3, out_ ); hit *= hit;
  c *= fall * ( ( .16 + .1 * still + 1.45 * n ) * mix( 1., .1 + 1.3 * hit, str ) + 1.1 * str * hit * uDrum );   // (a drum has no note and strikes all twelve; a plucked or bowed note only its own)
  // where there is a kick to follow, the light dims between one and the next: distance is time, so the gaps are the beat
  float kw = 2.5 + 3. * out_, kb = min( 1., 1.25 * soft( min( ago, 110. ), kw ) ), gap = 1. - uKick * ( 1. - smoothstep( .03, .3, kb ) ); c *= .3 + .7 * gap;
  // the spectrum between them: 28 bands of ON's own ear, low to high round each half, as fine filaments
  // each is a string: still and nearly dark while its band is silent, and swinging as wide as its band is loud when it sounds
  float m = abs( fract( a / TAU ) * 2. - 1. ) * 27.999, id = floor( m ), band = row( int( id ), ago ).g, open_ = smoothstep( 0., .5, out_ ), cloud = 1.;
  if ( uMist > .01 ) {   // a haze has no edge: it swells and thins over a good part of a second, and drifts
    float mw = 7. + 16. * out_, sum = 0.; for ( int k = - 3; k <= 3; k ++ ) sum += row( int( id ), clamp( ago + mw * float( k ), 1., 125. ) ).g; band = mix( band, sum / 7., uMist );
    cloud = mix( 1., .35 + 1.3 * n2( vec2( a * 3.5 + uT * .07, q * 2.2 - uT * .35 ) ), uMist ) * mix( 1., smoothstep( .0, .5, out_ ), .6 * uMist ); }
  float swing = .17 * band * open_ * sin( ago * ( .15 + .006 * id ) - uT * ( 5. + .35 * id ) + id * 2.4 ), fi = abs( fract( m ) - .5 - swing ), w = ( .035 + .025 * uSoft + .03 * band ) * ( 1. + 5. * uMist ), aa = 27.999 / ( TAU * .5 * r * min( uRes.x, uRes.y ) * .5 ) * 1.1;
  vec3 fil = mix( mix( amber, vec3( 1.1, .2, .04 ), .6 * ( 1. - id / 27. ) ), cream, id / 27. * .85 );
  c += fil * cloud * ( 1. - .5 * uMist ) * ( .012 + 2.1 * band * band ) * ( g( fi / ( w + aa ) ) + .14 * band * g( fi / .2 ) ) * exp( - out_ * .95 / uReach ) * smoothstep( .55, .95, q ) * uFine * ( .15 + .85 * gap );
  if ( uNoise > .01 ) { float st = n2( vec2( a * 60., ( uHead - ago ) * .9 ) ) * n2( vec2( a * 23. + 7., ( uHead - ago ) * .35 + 3. ) ); c += mix( cream, vec3( .95, 1., 1.1 ), .7 ) * uNoise * now_.a * ( .05 + 5. * st * st * st ) * exp( - out_ * .7 / uReach ) * smoothstep( .45, .8, q ); }   // noise is every pitch at once: static pours out on all sides and leaves no dark
  float dust = .55 + .45 * n2( vec2( a * 5., q * 3. - uT * .5 ) );                                                                             // light seen through a little air, never a flat disc
  float kf = max( 0., kb - soft( min( ago + kw, 110. ), kw ) );
  c += mix( amber, vec3( 1., .3, .06 ), .4 ) * ( .4 * kf + ( .25 + 2.6 * uKick ) * kb * kb ) * dust * exp( - out_ * .55 / uReach ) * smoothstep( .4, .86, q );   // kick: a warm swell, brightest where it is arriving, soft on both sides
  float sn_ = max( hat_.r, .6 * max( row( 29, ago + 1. ).r, row( 29, max( 1., ago - 1. ) ).r ) ); c += cream * sn_ * sn_ * .85 * ( .7 + .3 * dust ) * exp( - out_ * .5 / uReach ) * smoothstep( .4, .86, q );   // a snare is also a thin white ring: many close together are a fast break, few are room
  c += cream * now_.g * now_.g * .3 * ( .35 + .65 * pow( .5 + .5 * sin( a * 84. + 3. * dust ), 3. ) ) * exp( - out_ * 1. / uReach );              // snare: a crest of fine strokes
  vec2 gp = vec2( a / TAU * 150., ( uHead - ago ) * .16 ), gc = fract( gp ) - .5; float cell = h2( floor( gp ) ); c += vec3( 1., .97, .9 ) * smoothstep( .9, 1., cell ) * now_.b * now_.b * 1.5 * exp( - 22. * dot( gc, gc ) ) * exp( - out_ / uReach );   // hats: round glints
  c += amber * ( .02 + .16 * now_.a * now_.a ) * dust * exp( - out_ * 2.4 );                                                                   // the body's own light on the air
  c = mix( c, max( vec3( 0. ), vec3( .95, .9, 1.05 ) * max( c.r, max( c.g, c.b ) ) - c * .85 ), uInv ) * uK * edge; c = 1. - exp( - 1.25 * c ); c *= smoothstep( .3, .74, q );   // the light leaves the body's surface: none is drawn across it, where thin metal would show it
  O = vec4( c, max( c.r, max( c.g, c.b ) ) ) + ( h2( gl_FragCoord.xy + fract( uT ) ) - .5 ) / 255.;
}`;
  const LV = `#version 300 es
precision highp float; const float TAU = 6.2831853; uniform vec2 uRes, uC; uniform vec4 uIv; uniform float uT, uAmp, uK, uW; uniform vec3 uCol; out vec3 vC; out float vS; const float SEG = 520.;
float h1( float n ) { return fract( sin( n * 127.1 + 1.3 ) * 43758.5453 ); }
vec2 at( float a, float s ) { float f = uIv.x / uIv.y * a + s * .75 + uT * .22, r = 1. + uAmp * sin( f ) + .035 * s + uIv.z * .012 * sin( 37. * a + uT * 21. + s * 9. ); return vec2( cos( a - uT * .03 ), sin( a - uT * .03 ) ) * r * uIv.w; }
void main() { float a = float( gl_VertexID >> 1 ) / SEG * TAU * uIv.y, sd = float( gl_VertexID & 1 ) * 2. - 1., id = float( gl_InstanceID ), s = id / 15. * 2. - 1.; vec2 k = min( uRes.x, uRes.y ) / uRes, A = at( a, s ), d = normalize( at( a + .008, s ) - A );
  float seed = h1( id + 3. ), run = pow( .5 + .5 * sin( a * 2. / uIv.y + uT * ( .7 + seed ) + seed * TAU ), 22. );
  vC = uCol * ( .3 + 1.1 * run ) * uK * ( .55 + .45 * seed ) * ( 1. - .5 * s * s ) * ( 1. - smoothstep( .8, .98, length( A + uC ) ) ); vS = sd; gl_Position = vec4( ( A + uC ) * k + vec2( - d.y, d.x ) * sd * uW * 2. / uRes, 0., 1. ); }`;
  const LF = `#version 300 es
precision highp float; in vec3 vC; in float vS; out vec4 O; void main() { float x = abs( vS ); vec3 c = vC * ( exp( - 9. * x * x ) - .0001 ); O = vec4( c, max( c.r, max( c.g, c.b ) ) ); }`;
  const GV = `#version 300 es
precision highp float; const float TAU = 6.2831853; uniform vec2 uRes, uC; uniform float uT, uR, uK, uFlow, uPx, uReach, uN[ 12 ]; uniform vec3 uNc[ 12 ]; out vec3 vC;
${BEND}
float h1( float n ) { return fract( sin( n * 127.1 + 1.3 ) * 43758.5453 ); }
void main() { float i = float( gl_VertexID ), a1 = h1( i ), a2 = h1( i + .37 ), a3 = h1( i + .71 ), a4 = h1( i * 1.3 + 9. ), u = fract( a1 - uFlow * ( .5 + a4 ) ), r = mix( uR * .9, 1., u ); int k = gl_VertexID % 12; float n = uN[ k ];
  float a = ( float( k ) + ( a2 + a3 - 1. ) * .42 ) / 12. * TAU - bend( r / uR ); vec2 P = vec2( cos( a ), sin( a ) ) * r + uC; gl_Position = vec4( P * min( uRes.x, uRes.y ) / uRes, 0., 1. ); gl_PointSize = max( 1.5, ( 1.6 + 2.6 * pow( a4, 12. ) ) * uPx );
  vC = mix( uNc[ k ], vec3( 1., .85, .55 ), .55 ) * uK * ( .25 + n ) * ( .55 + .45 * sin( uT * ( 1. + 3. * a3 ) + a2 * TAU ) ) * sin( 3.14159 * u ) * ( 1. - smoothstep( .8, .98, length( P ) ) ); }`;
  const GF = `#version 300 es
precision highp float; in vec3 vC; out vec4 O; void main() { vec2 p = gl_PointCoord * 2. - 1.; vec3 c = vC * exp( - 3.5 * dot( p, p ) ); O = vec4( c, max( c.r, max( c.g, c.b ) ) ); }`;

  // under everything (z-index -1): ON's canvas, its buttons and its words keep their own order
  const canvas = document.createElement('canvas'); canvas.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:-1'; document.getElementById('c').before(canvas);
  const build = (c) => {
    const gl = c.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: 'low-power' }); if (!gl) { c.remove(); throw new Error('no WebGL 2 for the light'); }
    const prog = (v, f) => { const p = gl.createProgram(); for (const [k, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(k); gl.shaderSource(h, src); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) console.log('[around] ' + gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) console.log('[around] ' + gl.getProgramInfoLog(p));
      p.u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const a = gl.getActiveUniform(p, i); p.u[a.name.replace('[0]', '')] = [gl.getUniformLocation(p, a.name), a.type, a.size]; } return p; };
    const RAY = prog(QV, RF), LINE = prog(LV, LF), GRAIN = prog(GV, GF); gl.bindVertexArray(gl.createVertexArray()); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR);   // light adds up without burning out
    const use = (p, o) => { gl.useProgram(p); for (const k in o) { const u = p.u[k]; if (!u) continue; const v = o[k]; u[1] === gl.FLOAT ? (u[2] > 1 ? gl.uniform1fv(u[0], v) : gl.uniform1f(u[0], v)) : u[1] === gl.FLOAT_VEC2 ? gl.uniform2fv(u[0], v) : u[1] === gl.FLOAT_VEC3 ? gl.uniform3fv(u[0], v) : gl.uniform4fv(u[0], v); } };
    const hist = new Uint8Array(32 * ROWS * 4), tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 32, ROWS); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
    let blank = false; c.width = 0;
    return { c, hist, wipe() { hist.fill(0); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 32, ROWS, gl.RGBA, gl.UNSIGNED_BYTE, hist); }, put(y) { gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, 32, 1, gl.RGBA, gl.UNSIGNED_BYTE, hist, y * 128); }, draw(s) { if (gl.isContextLost()) return; const none = H.fade < .004 && s.back < .004; if (none && blank) return; blank = none; const W = innerWidth, tall = innerHeight; if (c.width !== W || c.height !== tall) { c.width = W; c.height = tall; gl.viewport(0, 0, W, tall); }   // one pixel per point: soft light needs no more
      gl.clearColor(0, 0, 0, s.back); gl.clear(gl.COLOR_BUFFER_BIT); if (H.fade < .004) return; const px = Math.min(W, tall) / 640, base = { uRes: [W, tall], uC: s.c, uR: s.R, uT: s.t, uN: s.n, uNc: s.nc, uSun: s.sun, uReach: s.reach };
      if (s.rk > .004) { use(RAY, { ...base, uK: s.rk, uFine: s.fine, uInv: s.inv, uHead: s.h.head, uWarm: s.h.warm, uGrit: s.h.grit, uSoft: s.h.soft, uKick: s.h.kick, uStruck: s.h.struck || 0, uDrum: clamp(1.6 * Math.max(s.h.kick || 0, s.h.crack || 0)), uNoise: clamp((s.h.noise || 0) * 1.8 - .6), uMist: s.h.mist || 0 }); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      for (const l of s.lines) if (l.k > .004) { use(LINE, { ...base, ...l.o, uK: l.k, uW: (l.w || 1) * Math.max(1.6, 1.5 * px) }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 1042, 16); }
      if (s.gk > .004) { use(GRAIN, { ...base, uFlow: s.flow, uK: s.gk, uPx: Math.max(1, px) }); gl.drawArrays(gl.POINTS, 0, 2400); }
    } };
  };
  let light = build(canvas); canvas.addEventListener('webglcontextlost', (e) => e.preventDefault()); canvas.addEventListener('webglcontextrestored', () => { light = build(canvas); light.wipe(); });

  // a chord's figure leaves the body when the chord comes, and travels out with the rest of the light; a held chord sends it again
  const AGAIN = 2.6, sent = (age) => ({ r: .92 + .81 * age, k: sm(clamp(age / .18)) * Math.exp(-((age / .85) ** 2)) });
  // ---- what it hears, from ON's own ear and mind
  const H = { head: 1, row: 0, warm: .7, grit: 0, soft: .5, pk: .05, kick: 0, noise: 0, fade: 0, bp: new Float32Array(28).fill(.02), ba: new Float32Array(28), dr: { kick: 0, snare: 0, hat: 0 }, now: new Float32Array(128), was: new Float32Array(128), en: 0, n: new Float32Array(12), ch: new Float32Array(12), pc: 0, iv: 7, cand: '', candT: 0, dwell: 9, x: 1, pv: { pc: 0, iv: 7 }, clear: 0, tens: 0, tPeak: 0, drop: 0, lvl: 0, lvlAvg: .001, quiet: 0, hold: 0, ghost: null, flow: 0, E: 0, t: 0, R: .6 };
  const kicks = createStroke(), snares = createStroke(), hats = createStroke();
  // the history: every row is what is sounding now; the loudness envelope is kept fast, so what is short looks short
  function remember(dt, b, st, holding) {
    const e = b.earFrame, amp = e && e.amp, lvl = Math.max(0, +(e && e.level) || 0); H.pk = Math.max(lvl, H.pk * Math.exp(-dt / 6), .02); const env = clamp(lvl / H.pk) ** .7, quiet = clamp(b.S.awake * 1.7 - .7);
    H.env = eased(H.env || 0, env, dt, .008, .035 + .2 * H.soft); H.kickStroke = kicks.step(dt, clamp((st.drums || {}).kick), b.beat || 0, clamp(b.mind.lock) * clamp(b.S.awake), H.kick, H.tight || 0); H.snareStroke = snares.step(dt, clamp((st.drums || {}).snare)); H.pulse = Math.max(H.kickStroke, H.snareStroke * (.35 + .65 * (H.crack || 0)) * (1 - .85 * (H.tight || 0)), .7 * hats.step(dt, clamp((st.drums || {}).hat)));
    H.pulsePk = Math.max(H.pulse, (H.pulsePk || 0) * Math.exp(-dt / 1.5)); H.struck = eased(H.struck || 0, sm(clamp(H.pulsePk * 2 - .5)) * clamp(1.25 - 1.1 * H.soft), dt, .6, 1.5);   // how much of this is struck, not held
    H.head += holding ? 0 : dt * RATE; const last = Math.floor(H.head) + 1; if (last - H.row > ROWS) H.row = last - ROWS; if (last <= H.row) return;
    const d = st.drums || {}, now = H.now, was = H.was; was.set(now);
    for (let j = 0; j < 12; j++) { now[j * 4] = H.n[j] * H.env * quiet; now[j * 4 + 3] = H.n[j] * quiet; }
    if (amp) for (let i = 0; i < 28; i++) { H.bp[i] = Math.max(amp[i], H.bp[i] * .9985, .004); /* against the loudest band of late: the ear's quiet bands never fall below about half of it, so only what is above that is sounding */ H.ba[i] = eased(H.ba[i], sm(clamp((amp[i] / H.top - .47) / .5)), dt, .01, .03 + .14 * H.soft); now[i * 4 + 1] = H.ba[i] * quiet; }
    for (const [i, k] of [[112, 'kick'], [113, 'snare'], [114, 'hat']]) H.dr[k] = eased(H.dr[k], clamp(d[k]), dt, .014, .06), now[i] = H.dr[k] * quiet; H.hush = eased(H.hush ?? 1, calm() ? .3 : 1, dt, .5); now[112] = H.kickStroke * quiet * H.hush; now[116] = H.snareStroke * H.crack * quiet * H.hush; now[117] = H.pulse * quiet * H.hush; now[118] = now[114]; now[115] = H.env * quiet;   // (Settings > Calm: the hits stay, as soft swells)
    const n = last - H.row, h = light.hist; for (let k = 1; k <= n; k++) { H.row++; const y = H.row & (ROWS - 1), o = y * 128, f = k / n; for (let i = 0; i < 128; i++) h[o + i] = 255 * clamp(was[i] + (now[i] - was[i]) * f); light.put(y); }
    H.top = 0; for (let i = 0; i < 28; i++) H.top = Math.max(H.top, H.bp[i]);
    if (amp) { H.avg ||= new Float32Array(28); for (let i = 0; i < 28; i++) H.avg[i] = eased(H.avg[i], amp[i], dt, 2.5); H.wall = wallOf(H.avg); }
  }
  // ---- the orchestra (being/page/orchestra.mjs): the instrument each effect belongs to raises the floor under it
  const FLOOR = { limbs: 0 }; for (const k in PARTS) FLOOR[k] = 0;
  function conduct(dt, b, q) {
    const go = on.orchestra && !cfg.alone ? clamp((b.S.awake - .42) / .5) * cfg.amount ** .5 : 0;
    for (const k in PARTS) { const [lo, hi, who] = PARTS[k]; FLOOR[k] = eased(FLOOR[k], go * (lo + (hi - lo) * clamp(who(q)) * (.35 + .65 * H.en)), dt, .25, .9); }
    FLOOR.on = eased(FLOOR.on || 0, go, dt, .4); FLOOR.limbs = FLOOR.on * .62 * (1 - .75 * Math.max(clamp(H.soft) ** 1.3, H.tight || 0));   // calm music has few limbs: one still form, not horns and handles
    if (!go) for (const k in FLOOR) if (FLOOR[k] < 1e-3) FLOOR[k] = 0;
  }
  const eased = (a, b, dt, up, dn = up) => a + (b - a) * (1 - Math.exp(-dt / (b > a ? up : dn)));
  function listen(dt, b) {
    const st = window.__behave().an.state, ch = st.character || {}, dr = st.drums || {}, c0 = (k, d = .4) => (Number.isFinite(ch[k]) ? clamp(ch[k]) : d);
    const m = b.mind, S = b.S, shell = b.U.uShellR.value; H.t += dt; if (S.drop < .15 && !st.notes) for (let j = 0; j < 12; j++) { const v = b.U.uL.value[j]; PIT[FIFTHS[j]] = v.w > 0 ? Math.sqrt(Math.max(0, Math.hypot(v.x, v.y, v.z) - shell - .04)) : 0; }
    if (st.notes) for (let i = 0; i < 12; i++) PIT[i] = +st.notes[i] || 0;
    let sum = 0, mx = 0; for (let i = 0; i < 12; i++) { H.ch[i] = eased(H.ch[i], PIT[i], dt, .45); sum += H.ch[i]; mx = Math.max(mx, H.ch[i]); }
    let best = -1, a = H.pc, iv = H.iv; const len = Math.hypot(...H.ch) || 1;   // the root and kind of chord whose notes fit best; its telling interval is the one drawn
    for (let p = 0; p < 12; p++) for (const [semi, tpl] of CHORDS) { let d = 0; for (const [k, w] of tpl) d += w * H.ch[(p + k) % 12]; const v = d / len + (p === H.pc && semi === H.iv ? .03 : 0); if (v > best) { best = v; a = p; iv = semi; } }
    const key = a + '/' + iv; H.fit = best; H.dwell += dt; if (key === H.cand) H.candT += dt; else { H.cand = key; H.candT = 0; }
    if (mx > .05 && H.candT > .4 && H.dwell > 1.5 && (a !== H.pc || iv !== H.iv)) { H.pv = { pc: H.pc, iv: H.iv, age: H.dwell % AGAIN }; H.pc = a; H.iv = iv; H.x = 0; H.dwell = 0; }   // a new interval must last, and each figure stays at least 1.5 s
    H.x = Math.min(1, H.x + dt / .9); H.clear = eased(H.clear, mx > .02 ? sm((mx - sum / 12) / Math.max(.05, mx) * 1.6 - .15) : 0, dt, .8);
    const tension = clamp(Math.max(+S.tension || 0, .8 * (m.daAnticipation || 0))); H.tens = eased(H.tens, tension, dt, .5, 1.2); H.tPeak = Math.max(H.tens, H.tPeak * Math.exp(-dt / 4));
    if (S.drop > (H.sDrop || 0) + .25) { H.drop = calm() ? .3 : 1; H.drops = (H.drops || 0) + 1; } H.sDrop = S.drop; H.drop = Math.max(0, H.drop - dt / 3.2);   // its rise, since it fades in ~0.4 s and a slow frame can miss the top
    const lvl = b.earFrame ? +b.earFrame.level || 0 : 0; H.lvl = eased(H.lvl, lvl, dt, .02, .05); H.lvlAvg = eased(H.lvlAvg, lvl, dt, 1.5, 6);
    H.quiet = H.lvl < .12 * H.lvlAvg ? H.quiet + dt : 0;
    const holding = H.quiet > .1 && H.quiet < 3.5 && H.tPeak > .3 && H.lvlAvg > .004; if (holding && !H.ghost) H.ghost = { pc: H.pc, iv: H.iv, t: H.t }; H.hold = eased(H.hold, holding ? 1 : 0, dt, .12, .25); if (H.hold < .01) H.ghost = null;
    H.E = eased(H.E, clamp(+b.intensity || 0) * clamp(S.awake), dt, .5, 1.2);
    H.top = H.top || .05; H.flow += dt * (-.045 - .05 * H.E + .4 * H.tens * (1 - H.drop) - .8 * H.drop) * (1 - H.hold);
    let top = .1; for (let i = 0; i < 12; i++) top = Math.max(top, PIT[i]);
    for (let j = 0; j < 12; j++) H.n[j] = holding ? H.n[j] : eased(H.n[j], sm((PIT[FIFTHS[j]] / top - .3) / .6), dt, .03, .12);   // the notes as they sound now, for the beams
    // how it feels: warm or cold, clean or frayed, held or struck, and how much of it there is, in absolute terms
    H.en = eased(H.en, clamp(.6 * (b.intensityAbs ?? b.intensity ?? .4) + .4 * (m.arousal ?? .4)), dt, .5, 1.5); H.mode = eased(H.mode || 0, H.iv === 4 ? 1 : H.iv === 3 || H.iv === 6 ? -1 : 0, dt, 1.5);   // major warms, minor and the tritone cool (valence is centred near .1 where the music model reads it, near .75 where only the mind guesses)
    H.warm = eased(H.warm, clamp(.5 + .6 * (.42 - c0('brightness')) + .32 * (c0('bassWeight') - .4) + .2 * (c0('tonality') - .6) - .35 * Math.max(0, .6 - c0('tonality')) * c0('brightness') + .25 * Math.tanh(((m.valence || 0) - .75 + .5 * clamp(m.contagion || 0)) * 1.6) + .12 * H.mode * H.clear), dt, 1.6);   // what is heard first, the mood after: a valence near its top must not make everything warm
    H.noise = eased(H.noise, clamp(c0('noisiness', 0) * (1 - .6 * c0('tonality')) * (1 - .6 * c0('density', 0))), dt, 1);   // (dense drums are noisy too, and are not noise)
    H.crack = eased(H.crack || 0, clamp(1.5 * c0('noisiness', 0)) * clamp(1.6 * c0('brightness') - .15), dt, 1);   // how much bright noise there is for a snare to be made of (a piano's notes and a synth's stabs are taken for snares too, and are not)
    H.tight = eased(H.tight || 0, clamp((.16 - c0('dynamics', 1)) * 12) * clamp(m.lock || 0) * clamp(c0('tonality') * 1.3) * clamp(c0('density') * 3 - 1.7) * (1 - (H.heat || 0)), dt, 1.5, 2.5);   // a machine: unbroken, even, locked to its beat
    H.clean = eased(H.clean || 0, clamp(1 - 6 * c0('noisiness', 1)), dt, 1.5);   // no drum, no breath, no grit in it: only notes
    H.mist = eased(H.mist || 0, H.clean * clamp(1 - 2.6 * c0('density')), dt, 1.5);   // held and nothing in it that starts: the strings lose their edges and become a haze
    H.deep = eased(H.deep || 0, c0('bassWeight'), dt, 1.5);
    H.liquid = eased(H.liquid || 0, clamp(1.1 * c0('bassWeight') - 1.3 * c0('brightness')), dt, 1.5);   // deep and dark: heavy liquid, not crumpled foil
    H.heat = eased(H.heat || 0, heatOf({ noisiness: c0('noisiness', 0), tonality: c0('tonality'), density: c0('density', 0), wall: H.wall }), dt, 1.2, 2.5);   // rough, pitched and unbroken at once: distorted guitars
    H.kickPk = Math.max(dr.kick || 0, (H.kickPk || 0) * Math.exp(-dt / 2.5)); H.kick = eased(H.kick, clamp((H.kickPk - .15) * 1.6) * clamp(2.2 * c0('bassWeight') - .35 + .6 * (H.heat || 0)), dt, .4, 1.5);
    const rasp = raspOf({ noisiness: c0('noisiness'), tonality: c0('tonality'), density: c0('density') });
    H.grit = eased(H.grit, clamp(1.8 * Math.max(c0('roughness') - .15, rasp - .38) + .7 * Math.max(0, c0('brightness') * c0('density') - .4)), dt, 1); H.soft = eased(H.soft, clamp(.5 + .8 * (c0('tonality') - .4) - .8 * (c0('density') - .4) - .9 * H.grit - .5 * Math.max(0, rasp - .3) + .35 * clamp(1 - 6 * c0('noisiness', 1))), dt, 1);   // (nothing noisy in it at all: clean metal, however short its notes)
    conduct(dt, b, { form: H.E, pads: +st.pads || 0, lead: +st.lead || 0, voice: +st.voice || 0, bass: +st.bass || 0, busy: c0('density'), tens: H.tens, grit: H.grit, flow: H.soft, hat: Math.max(dr.hat || 0, .5 * c0('brightness')), snare: Math.max(dr.snare || 0, .4 * H.grit) });
    remember(dt, b, st, holding);
  }
  const NC = new Float32Array(36), wheel = (pc, light) => NOTE[pc].map((x, i) => x + (light[i] - x) * .28);   // the note, leaning to ON's own light
  function frame(dt) {
    const b = window.__being && window.__being(); if (!b || !b.mind || !b.U.uScale) return; listen(dt, b);
    H.fade = eased(H.fade, cfg.alone ? 0 : 1, dt, .35); const U = b.U, sc = roomFor(U.uScale.value) * sizeOf(H.en), sh = U.uShift.value, l = U.uLight.value, light_ = [l.r, l.g, l.b], col = wheel(H.pc, light_), awake = clamp((b.S.awake - .42) / .5) , amp = .1 + .05 * H.E;
    H.R = eased(H.R, clamp(2 * (U.uShellR ? U.uShellR.value : .3) * sc, .2, .8), dt, .15);
    const R = clamp(H.R, .34, .62), rr = clamp(R * 1.32, .5, .74), k = cfg.amount * awake * H.fade, live = k * (1 - H.hold), x = sm(H.x), lines = [], tk = on.threads ? live * H.clear * (.4 + .3 * H.E) : 0;
    const base = (iv) => [IV[iv][0], IV[iv][1], IV[iv][2], rr], gone = H.ghost && on.after ? k * H.hold * Math.exp(-(H.t - H.ghost.t) / 2.2) : 0;
    const now = sent(H.dwell % AGAIN), old = sent((H.pv.age || 0) + H.dwell), out = (iv, a) => [IV[iv][0], IV[iv][1], IV[iv][2], R * a.r], th = tk * .55 * (1 - .5 * (H.struck || 0));   // faint: a colour passing through the light, never an event of its own (brighter, it reads as a drum in calm music)
    lines.push({ k: th * now.k, o: { uIv: out(H.iv, now), uAmp: amp, uCol: col } }, { k: th * old.k, o: { uIv: out(H.pv.iv, old), uAmp: amp, uCol: wheel(H.pv.pc, light_) } });
    if (gone) lines.push({ k: gone * .7, w: 1.4, o: { uIv: base(H.ghost.iv), uAmp: amp, uCol: NOTE[H.ghost.pc].map((c) => 1.05 - .85 * c) } });
    for (let j = 0; j < 12; j++) NC.set(NOTE[FIFTHS[j]], j * 3);
    light.draw({ back: U.uImm.value, h: H, t: H.t, c: [2 * sh.x, 2 * sh.y], R, lines, n: H.n, nc: NC, sun: light_, inv: H.hold, fine: (.55 + .45 * H.en) * (1 - .6 * (H.tight || 0)),
      rk: on.rays ? live * (.3 + H.en + .2 * H.tens + .5 * H.drop) + gone * .5 : 0, reach: .2 + 1.25 * H.en - .25 * H.tens * (1 - H.drop) + .7 * H.drop, flow: H.flow, gk: on.grains ? live * (.5 + .4 * H.E + .5 * H.tens + .6 * H.drop) : 0 });
    if (info && H.t - (H.said || 0) > .2) { H.said = H.t; info.textContent = cfg.alone ? 'ON alone' : `chord on ${NAMES[H.pc]}, ${IV[H.iv][3]}   ·   tension ${Math.round(H.tens * 100)}%${H.hold > .1 ? '   ·   hold' : ''}`; }
  }
  let info = null; if (ui) strip();
  const beams = () => [...H.n.keys()].sort((a, b) => H.n[b] - H.n[a]).slice(0, 2).map((i) => ({ x: Math.cos(i / 12 * TAU - bent(.9, H.t)), y: Math.sin(i / 12 * TAU - bent(.9, H.t)), v: 2.2 * H.n[i] * H.env, c: NC.slice(i * 3, i * 3 + 3).map((x) => .35 + .65 * x) }));   // where the two loudest notes shine from
  let last = 0, raf = 0, lifted = []; const stat = { n: 0, ms: 0 };
  const still = () => cfg.alone && !ui && H.fade < .004 && Object.values(FLOOR).every((x) => x === 0);
  function loop(now) { raf = requestAnimationFrame(loop);   // first, so an error in one frame never leaves the light stuck on
    const raw = now - last; last = now; if (raw > 0) { stat.n++; stat.ms += raw; frame(Math.min(.1, raw / 1000)); } if (still()) { cancelAnimationFrame(raf); raf = 0; canvas.style.display = 'none'; } }
  function start() { if (raf) return; canvas.style.display = ''; light.wipe(); last = performance.now(); raf = requestAnimationFrame(loop); }
  start();
  function strip() {   // each layer, how much, ON alone
    const bar = document.createElement('div'); bar.style.cssText = 'position:fixed;left:12px;bottom:10px;z-index:9;display:flex;gap:10px;align-items:center;flex-wrap:wrap;font:13px/1.4 system-ui,sans-serif;color:#cfd3dc;background:#000a;padding:7px 11px;border-radius:8px';
    bar.innerHTML = '<button type="button" style="font:inherit;color:#111;background:#e9ebf0;border:0;border-radius:6px;padding:4px 11px;cursor:pointer">ON alone</button>' + [['rays', 'Sound rays'], ['orchestra', 'Orchestra'], ['threads', 'Threads'], ['grains', 'Grains'], ['after', 'Afterimage']].map(([k, n]) => `<label style="cursor:pointer"><input type="checkbox" data-k="${k}" checked> ${n}</label>`).join('') + '<label>Amount <input type="range" min="0" max="2" step=".05" value="1" style="width:90px;vertical-align:middle"></label><span style="white-space:pre;color:#8f95a5"></span>';
    info = bar.querySelector('span'); const btn = bar.querySelector('button'); btn.onclick = () => { cfg.alone = !cfg.alone; btn.textContent = cfg.alone ? 'With layers' : 'ON alone'; };
    bar.onchange = bar.oninput = (e) => { const k = e.target.dataset.k; if (k) on[k] = e.target.checked; else cfg.amount = +e.target.value; }; for (const ev of ['pointerdown', 'dblclick', 'wheel']) bar.addEventListener(ev, (e) => e.stopPropagation());
    document.body.append(bar); document.body.classList.add('pet');   // ON's own dials step aside
  }
  return (window.__around = { H, cfg, on, stat, FLOOR, PARTS, get running() { return raf !== 0; }, set(v) { cfg.alone = !v; if (v) start(); },
    raise(U, g, may) { if (lifted.length) lower(U, lifted); lifted = raf ? raise(U, g, FLOOR, may, { k: FLOOR.on || 0, smooth: Math.max(H.soft ** 1.3, H.liquid || 0, .8 * (H.clean || 0)), clean: H.clean || 0, energy: H.en, deep: H.deep || 0, heat: H.heat || 0, calm: Math.max(sm(clamp((H.soft - .5) * 2.4)), .85 * (H.tight || 0)), tight: H.tight || 0, pump: .7 * (H.tight || 0) * (1 - clamp(H.kickStroke * 1.3)), beams: on.rays ? beams() : [], grade: gradeOf({ warm: H.warm, energy: H.en, noise: H.noise, heat: H.heat }) }) : lifted; }, lower(U) { lower(U, lifted); } });   // the page calls these round each drawn frame
}
