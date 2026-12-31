// A family of closed trajectories. u follows a revolution, v moves between
// trajectories. Projecting the folded sheet adds light at tangencies.
const path = `
uniform vec4 uBrew, uFeel, uAccent, uAlloy, uSign[12], motion, music, style;
uniform vec3 uLight, uMineral;
uniform vec2 uShift, uRes, uLook;
uniform float uScale, uWide, uZoom, uHide, uBeatPulse;
const float TAU = 6.28318530718;
mat2 rot(float a) { float c=cos(a),s=sin(a); return mat2(c,s,-s,c); }
vec4 chord(float u) {
  float sector = fract(u)*12.;
  int i = int(sector);
  return mix(uSign[i],uSign[(i+1)%12],smoothstep(0.,1.,fract(sector)));
}
vec3 orbit(float u,float v,vec4 note) {
  float t=motion.x, phase=motion.y, lift=uBrew.y*uBrew.z, twist=uBrew.y*uBrew.w;
  float a=TAU*u, b=a+.24*sin(2.*a+t*.53)+.1*sin(3.*a-phase);
  float r=music.x, f=motion.z;
  float fold=2.*a+.68*sin(t*.62)+.35*twist+.68*v;
  float petal=3.*a-phase+.7*v;
  float depth=.245+.09*music.y+.11*lift;
  float arc=.53+.16*cos(fold)+(.065+.09*f)*cos(petal)+depth*v;
  float wave=.04*sin(5.*a-2.*t+v)+.08*note.w;
  arc+=wave*style.z+.042*r*cos(4.*a-phase);
  // Open double scroll, easing towards a toroidal three-fold rosette.
  vec3 wing=vec3((.74+.14*v)*cos(b),
    (.5+.145*v)*sin(2.*b+.47*v+.35*sin(phase)),.38*sin(b)+.16*v*cos(2.*b));
  vec3 loop=vec3(arc*cos(a),arc*sin(a),.32*sin(fold)+.16*sin(petal)+.16*v*cos(fold));
  vec3 p=mix(wing,loop,f);
  p.xy+=v*vec2(.14*cos(fold+t*.31),.16*sin(petal+.2*t));
  p.xy+=uHide*.17*vec2(cos(6.*a+v),sin(6.*a+v));
  p.xz=rot(.38*sin(.47*t)+.14*twist+.09*uLook.x)*p.xz;
  p.yz=rot(.36*cos(.32*t)+.18*lift+.08*uLook.y)*p.yz;
  p.xy=rot(.42+motion.w+.16*sin(t*.34))*p.xy;
  return p;
}
vec4 projectPath(vec3 p) {
  vec2 aspect=min(uRes.x,uRes.y)/uRes;
  float size=.91*pow(max(.01,uScale)/.8,.46);
  size*=1.+.054*music.x+.028*uBeatPulse;
  p.xy*=size*vec2(1.+.23*uWide,1.-.15*uWide)/(1.-.19*p.z);
  // Keep the edge inside the desktop window even when a fold swings forward.
  vec2 xy=p.xy+1.35*uShift*max(1.,uRes.y/uRes.x);
  float extent=length(xy);
  if(extent>.69) xy*= (.69+.252*tanh((extent-.69)/.252))/extent;
  return vec4(xy*aspect/uZoom,0.,1.);
}
vec3 lightAt(float u,float v,vec4 note) {
  float a=TAU*u, t=motion.x;
  float heat=smoothstep(.18,.9,.04+.43*uFeel.y+.31*uFeel.x+.32*uBrew.y*uBrew.z);
  vec3 dawn=mix(vec3(.008,.92,.86),vec3(1.,.62,.12),heat);
  vec3 dusk=mix(vec3(.045,.175,1.),vec3(.52,.095,.95),heat);
  float x=.5+.5*sin(a*2.+t*.64+v*1.85+uBrew.y*uBrew.w);
  vec3 col=mix(dusk,dawn,smoothstep(.15,.85,x));
  col=mix(col,vec3(.55,.12,1.),.68*smoothstep(.3,1.,cos(a-t*.46+v)));
  vec3 jewel=mix(uMineral,note.rgb,note.w);
  col=mix(col,col*(.35+.9*jewel)+.08*uAlloy.rgb,uBrew.y*.52);
  return col*(.62+.53*uLight);
}
`;

const silkVertex = path + `
varying vec3 tint;
varying vec3 loom;
void main(){
  float u=uv.x, v=uv.y*2.-1.;
  vec4 note=chord(u);
  vec3 p=orbit(u,v,note);
  gl_Position=projectPath(p);
  loom=vec3(uv,p.z);
  tint=lightAt(u,v,note)*(.84+.72*note.w*uBrew.y);
}`;
const silkFragment = `
uniform vec4 motion, music, style, uAccent, uFeel;
varying vec3 tint, loom;
void main(){
  float a=6.2831853*loom.x, y=loom.y, t=motion.x;
  float flow=cos(3.*a-2.2*t+4.*y+sin(2.*a+t));
  float ray=pow(max(0.,flow),8.);
  float sweep=pow(max(0.,cos(2.*a-3.4*t-3.*y)),12.);
  float thread=37.*y+.24*sin(5.*a+11.*y-t);
  float w=max(fwidth(thread),.001);
  float line=1.-smoothstep(.02,.16+.3*w,abs(fract(thread)-.5));
  line=mix(line,.17,smoothstep(.08,.6,w));
  float band=pow(.5+.5*cos(37.7*y+sin(a*3.-t)+y*9.),4.);
  float edge=min(y,1.-y);
  float rim=1.-smoothstep(.0,.003+fwidth(y),edge);
  float sheen=.14+.45*band+(.36+style.y)*line+.28*ray;
  float power=(.26+.74*smoothstep(-.54,.38,loom.z))*(.62+.38*flow);
  float flash=(.4+music.z*2.)*sweep+uFeel.w*.38+music.x*.25;
  float alpha=(sheen*smoothstep(0.,.08,edge)+rim*1.3)*power*(.49+flash+.6*ray);
  gl_FragColor=vec4(tint*alpha*(1.-.52*style.w),1.);
}`;

// Very thin satellite orbits intersect the main sheet at the outer folds.
// Independent strips leave the central aperture clear.
const haloVertex = path + `
varying vec3 tint;
varying vec2 track;
void main(){
  float u=uv.x, v=uv.y*2.-1., a=TAU*u;
  float t=motion.x, phase=motion.y;
  float r=.815+.046*v+.035*cos(3.*a+t)+.04*music.x;
  vec3 p=vec3(r*cos(a),r*sin(a),0.);
  p.yz=rot(.95+.22*sin(.38*t)+.12*v)*p.yz;
  p.xy=rot(-.49+motion.w-.12*cos(t*.45))*p.xy;
  gl_Position=projectPath(p);
  track=vec2(a,v);
  tint=lightAt(u,v,chord(u))*(.48+.46*p.z);
}`;
const haloFragment = `
varying vec3 tint;
varying vec2 track;
uniform vec4 motion, music, style;
void main(){
  float a=track.x, v=track.y, f=motion.y;
  float w=max(fwidth(v),.015);
  float d=min(abs(v+.62),min(abs(v-.71),abs(v)));
  float arc=.5+.5*cos(2.*a-f+.6*v);
  float beam=pow(max(0.,cos(a-1.6*f)),36.);
  float hair=exp(-d*d/(w*w*.5))*.058/w;
  gl_FragColor=vec4(tint*style.x*hair*(arc*arc+.4*music.z+beam*4.),1.);
}`;

const starsVertex = path + `
varying vec3 tint;
varying float flare;
void main(){
  float h=position.z;
  float u=fract(position.x+motion.y*(.05+.018*h)+.03*sin(position.y+motion.x));
  vec4 note=chord(u);
  vec3 p=orbit(u,position.y,note);
  // The outer tracks carry a few travelling pinpoints.
  flare=step(.988,h);
  float dust=sin(173.*h)*cos(73.*h);
  p.xy+=vec2(cos(90.*h),sin(90.*h))*dust*dust*(.22+.12*music.z)*(1.-flare);
  gl_Position=projectPath(p);
  float twinkle=.5+.5*sin(140.*h+motion.x*3.);
  tint=lightAt(u,position.y,note)*(.18+.8*twinkle+music.w)*(1.+flare*4.);
  gl_PointSize=max(1.,min(uRes.x,uRes.y)*(.002+.003*twinkle+.028*flare));
}`;
const starsFragment = `
varying vec3 tint;
varying float flare;
void main(){
  vec2 p=abs(gl_PointCoord-.5)*2.;
  float d=dot(p,p);
  float g=exp(-d*mix(4.,85.,flare));
  g+=flare*.36*exp(-min(p.x,p.y)*50.-d*4.);
  gl_FragColor=vec4(tint*g,1.);
}`;

const develop = `
uniform sampler2D field, body;
uniform float amount;
uniform float exposure, halo;
varying vec2 st;
void main(){
  vec3 c=texture2D(field,st).rgb;
  vec2 d=9./vec2(textureSize(field,0));
  vec3 glow=textureLod(field,st,2.).rgb*.39+textureLod(field,st,3.5).rgb*.36;
  glow+=.215*(textureLod(field,st+d,4.65).rgb+textureLod(field,st-d,4.65).rgb
    +textureLod(field,st+vec2(-d.x,d.y),4.65).rgb+textureLod(field,st+vec2(d.x,-d.y),4.65).rgb);
  c=(c+glow*halo)*exposure;
  c=1.-exp(-c);
  c=pow(max(c,vec3(0.)),vec3(.78));
  float opacity=max(c.r,max(c.g,c.b));
  vec4 light=vec4(c,1.-(1.-opacity)*(1.-opacity));
  gl_FragColor=amount<1. ? mix(texture2D(body,st),light,amount) : light;
}`;

export function createOrbits(THREE,renderer,camera,U) {
  const scene=new THREE.Scene(), output=new THREE.Scene();
  const field=new THREE.WebGLRenderTarget(2,2,{
    type:renderer.extensions.has('EXT_color_buffer_float') ? THREE.HalfFloatType : THREE.UnsignedByteType,
    depthBuffer:false,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter
  });
  const motion=new THREE.Vector4(0,0,.5,0), music=new THREE.Vector4(), style=new THREE.Vector4();
  const uniforms={...U,motion:{value:motion},music:{value:music},style:{value:style}};
  const layer=(vertexShader,fragmentShader)=>new THREE.ShaderMaterial({
    uniforms,vertexShader,fragmentShader,depthTest:false,depthWrite:false,
    transparent:true,side:THREE.DoubleSide,forceSinglePass:true,blending:THREE.AdditiveBlending
  });
  const sheet=new THREE.Mesh(new THREE.PlaneGeometry(2,2,240,64),layer(silkVertex,silkFragment));
  sheet.frustumCulled=false;
  scene.add(sheet);
  const halo=new THREE.Mesh(new THREE.PlaneGeometry(2,2,192,6),layer(haloVertex,haloFragment));
  halo.frustumCulled=false;
  scene.add(halo);
  const samples=new Float32Array(900*3);
  for(let i=0;i<samples.length/3;i++){
    samples[3*i]=(i*.618033989)%1;
    samples[3*i+1]=Math.sin(i*1.732);
    samples[3*i+2]=(i*.41421356)%1;
  }
  const geom=new THREE.BufferGeometry();
  geom.setAttribute('position',new THREE.BufferAttribute(samples,3));
  const stars=new THREE.Points(geom,layer(starsVertex,starsFragment));
  stars.frustumCulled=false;
  scene.add(stars);
  let body;
  const post={amount:{value:1},body:{value:null},field:{value:field.texture},exposure:{value:1},halo:{value:1}};
  output.add(new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
    uniforms:post,depthTest:false,depthWrite:false,
    vertexShader:'varying vec2 st; void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:develop
  })));
  return {
    step(dt,T,mix,fx){
      const feel=U.uFeel.value, a=U.uAccent.value, brew=U.uBrew.value;
      const energy=feel.x+.32*mix.lead;
      motion.x+=dt*(.29+.66*energy+.16*mix.pads)*T.turbSpeed;
      motion.y+=dt*(.38+.75*energy+.36*mix.bass+.35*a.x);
      motion.w+=dt*(.055+.21*energy+.14*a.x)*T.spin;
      const shape=.57+.72*(mix.lead-mix.bass)+.42*Math.sin(.61*motion.x-.78)+.3*brew.y*brew.w;
      motion.z+=(Math.min(1,Math.max(0,shape))-motion.z)*(-Math.expm1(-dt*2.3));
      music.set(Math.max(a.x,U.uKick.value)*T.pulse,mix.bass,a.y,a.z);
      halo.visible=fx.rings && T.ring>0;
      style.set(T.ring,T.fibers,T.detail,U.uHide.value);
      stars.visible=fx.sparks && T.motes>0;
      geom.setDrawRange(0,Math.min(samples.length/3,Math.floor(395*T.motes)));
      post.exposure.value=(.72+.46*U.uAwake.value+.38*energy)*T.bright;
      post.halo.value=.58*T.halo*T.glow;
    },
    draw(amount = 1, original){
      post.amount.value = amount;
      if (amount < 1) {
        body ??= new THREE.WebGLRenderTarget(2, 2, { depthBuffer: false });
        body.setSize(U.uRes.value.x, U.uRes.value.y);
        renderer.setRenderTarget(body);
        renderer.render(original, camera);
        post.body.value = body.texture;
      }
      field.setSize(U.uRes.value.x,U.uRes.value.y);
      renderer.setRenderTarget(field);
      renderer.render(scene,camera);
      renderer.setRenderTarget(null);
      renderer.render(output,camera);
    }
  };
}
