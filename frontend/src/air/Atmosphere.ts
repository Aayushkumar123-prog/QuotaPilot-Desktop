import { sculpt, river, altitude, distance } from "./Relief";
const common = `#version 300 es
precision highp float;
uniform vec4 cam;
uniform vec4 lens;
uniform vec4 mood;
uniform vec2 screen;
#define yaw cam.w
#define aspect lens.x
#define horizon lens.y
#define focal lens.z
#define roll lens.w
#define tm mood.x
#define dark mood.y
#define fly mood.z
#define sunX mood.w
mat2 turn(float f){return mat2(cos(f),sin(f),-sin(f),cos(f));}
`;
const vertex =
  common +
  `
layout(location=0) in vec3 point;
layout(location=1) in vec3 colour;
layout(location=2) in float kind;
out vec3 paint;
out vec3 world;
flat out int type;
void main(){
 type=kind<0.?2:kind>10.?3:int(kind);
 paint=colour;
 world=point;
 vec3 p=point-cam.xyz;
 if(type==1){
  p.z=point.z-cam.z*.06;
  p.x=point.x-cam.x*.17-yaw*p.z*.16;
  p.y=point.y-32.-cam.y*.38;
 }else{
  if(type==2)p.x+=sin(tm*.16+-kind*.1)*57.;
  if(type==3 && kind-cam.z>503.){gl_Position=vec4(2.,2.,2.,1.);return;}
  if(type==3){
    p.y+=2.4*sin(tm*.54+kind*.007);
    p.x+=6.*sin(tm*.11+kind*.009);
    if(fly<.1 && point.z<210.)p.x+=(aspect*.378- .392)*176.;
  }
  p.x-=yaw*p.z;
 }
 if(type==5 && fly<.1)p.z=-1.;
 vec2 uv=turn(roll)*p.xy*focal;
 gl_Position=vec4(uv.x*2./aspect,uv.y*2.+horizon*p.z,p.z*1.00077-1.6,p.z);
}
`;
const functions = `
float noise2(vec2 v){
 vec3 a=fract(v.xyx*vec3(.1031,.1030,.0973));
 a+=dot(a,a.yzx+33.33);
 return fract((a.x+a.y)*a.z);
}
float soft(vec2 v){
 vec2 i=floor(v),u=fract(v);
 u=u*u*(3.-2.*u);
 return mix(mix(noise2(i),noise2(i+vec2(1,0)),u.x),mix(noise2(i+vec2(0,1)),noise2(i+1.),u.x),u.y);
}
vec2 view(){
 vec2 uv=gl_FragCoord.xy/screen-.5;
 return turn(-roll)*(vec2(uv.x*aspect,uv.y-.5*horizon));
}
vec3 tint(vec3 col){
 float grain=noise2(gl_FragCoord.xy)*.043-.0215;
 return col+grain;
}
vec3 glowColour(){return mix(vec3(1.,.76,.49),vec3(.53,.66,.87),dark);}
`;
const skyVertex =
  common +
  `
void main(){
 vec2 v=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
 gl_Position=vec4(v,1.,1.);
}
`;
const sky =
  common +
  functions +
  `
out vec4 pixel;
void main(){
 vec2 uv=view();
 float h=uv.y;
 vec2 sun=uv-vec2(sunX,.149);
 float d=length(sun);
 float height=clamp((h-.045)*2.72,0.,1.);
 vec3 warm=vec3(1.,.743,.546);
 vec3 mid=mix(warm,vec3(.42,.653,.777),smoothstep(.07,.31,h));
 vec3 day=mix(mid,vec3(.105,.303,.421),smoothstep(.20,.49,h));
 vec3 night=mix(vec3(.773,.384,.363),vec3(.106,.22,.352),smoothstep(.02,.21,h));
 night=mix(night,vec3(.03,.094,.16),height);
 vec3 col=mix(day,night,dark);
 if(dark>.01){
  vec2 stars=(uv+vec2(yaw*.15,0.))*115.;
  float star=noise2(floor(stars));
  col+=step(.93,star)*smoothstep(.06,.27,h)*(1.-smoothstep(.0,.14,length(fract(stars)-.5)))*(.6+.37*sin(tm*1.2+star*532.))*dark;
  float streak=fract(tm*.067);
  vec2 a=uv-vec2(.33-streak*1.83,.41-streak*.65);
  col+=dark*exp(-1800.*abs(a.y-a.x*.355))*smoothstep(-.001,.001,a.x)*(1.-smoothstep(.0,.13,a.x));
 }
 col+=glowColour()*(.27*exp(-4.*d)+.34*exp(-12.*d))*(1.-dark*.6);
 float radius=min(.08,aspect*.112);
 col=mix(col,mix(vec3(1.,.93,.698),vec3(.98,.965,.84),dark),1.-smoothstep(radius-.001,radius+.001,d));
 if(h>.035){
  vec2 q=vec2(uv.x+yaw*.22+tm*.003,h);
  float fog=soft(q*vec2(4.,28.))*.52+soft(q*vec2(9.,57.))*.31+soft(q*vec2(22.,95.))*.17;
  float mist=smoothstep(.55,.81,fog)*.7*(1.-smoothstep(.15,.39,h));
  col=mix(col,mix(vec3(1.,.871,.697),vec3(.49,.43,.55),dark),mist);
 }
 pixel=vec4(tint(col),1.);
}
`;
const fragment =
  common +
  functions +
  `
in vec3 paint;
in vec3 world;
flat in int type;
out vec4 pixel;
void main(){
 vec2 uv=view();
 float z=1./gl_FragCoord.w;
 float sx=abs(uv.x-sunX);
 float sun=exp(-4.*sx);
 vec3 col=paint;
 float haze=1.-exp(-z*.00216);
 if(type==4){
  float depth=smoothstep(0.,490.,z);
  vec2 samplePoint=world.xz*vec2(.27,1.53);
  float ripple=soft(samplePoint+vec2(0.,tm*.72));
  vec3 lake=mix(vec3(.059,.239,.298),vec3(.486,.698,.72),depth);
  col=mix(lake,vec3(.925,.757,.559),smoothstep(170.,552.,z));
  col=mix(col,vec3(.054,.128,.233)+depth*vec3(.23,.201,.182),dark);
  float glimmer=exp(-7.*sx)*smoothstep(.04,.58,depth+.24);
  col+=glowColour()*(.027*ripple+.76*glimmer);
  col+=glowColour()*smoothstep(.68,.84,ripple)*(.14+.83*exp(-3.*sx));
  col+=vec3(.11,.15,.15)*smoothstep(.967,.998,fract(world.z*.41+ripple*.38+tm*.09))*step(.56,ripple);
 }else if(type==5){
  col=paint*1.26;
 }else{
  if(type==1){
    haze=clamp(.16+(z-800.)*.00047,.14,.71);
    col=mix(col,vec3(.83,.555,.484),.13);
  }else if(type==3){
    haze*=.45;haze=mix(haze,.97,smoothstep(330.,490.,z));
  }
  vec3 blue=col*vec3(.41,.52,.76)+vec3(.0,.022,.078);
  if(paint.r>.988 && paint.g>.70 && type!=1 && type!=3)blue=vec3(1.,.7,.27);
  col=mix(col,blue,dark);
  vec3 fog=mix(vec3(.963,.765,.622),vec3(.43,.277,.37),dark);
  fog+=sun*vec3(.19,.118,.071);
  if(type!=1 && type!=3)fog=mix(mix(vec3(.26,.447,.519),vec3(.055,.15,.27),dark),fog,smoothstep(115.,590.,z));
  col=mix(col,fog,haze);
  col+=glowColour()*exp(-5.6*length(uv-vec2(sunX,.15)))*smoothstep(30.,540.,z)*.29;
  if(type==3)col+=vec3(.13,.052,.02)*dark;
 }
 pixel=vec4(tint(col),1.);
}
`;
let model: ReturnType<typeof sculpt> | undefined;
export function atmosphere(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    depth: true,
    powerPreference: "high-performance",
    preserveDrawingBuffer: false,
  });
  if (!gl) return null;
  function compile(g: WebGL2RenderingContext, v: string, f: string) {
    const p = g.createProgram();
    if (!p) throw Error("No program");
    for (const [type, source] of [
      [g.VERTEX_SHADER, v],
      [g.FRAGMENT_SHADER, f],
    ] as const) {
      const s = g.createShader(type);
      if (!s) throw Error("No shader");
      g.shaderSource(s, source);
      g.compileShader(s);
      g.attachShader(p, s);
      g.deleteShader(s);
    }
    g.linkProgram(p);
    if (!g.getProgramParameter(p, g.LINK_STATUS))
      throw Error(g.getProgramInfoLog(p) || "Unavailable");
    return {
      p,
      c: g.getUniformLocation(p, "cam"),
      l: g.getUniformLocation(p, "lens"),
      m: g.getUniformLocation(p, "mood"),
      s: g.getUniformLocation(p, "screen"),
    };
  }
  const backdrop = compile(gl, skyVertex, sky),
    scene = compile(gl, vertex, fragment);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  model ??= sculpt();
  const { chunks } = model;
  gl.bufferData(gl.ARRAY_BUFFER, model.vertices, gl.STATIC_DRAW);
  for (let i = 0; i < 3; i++) {
    gl.vertexAttribPointer(i, i === 2 ? 1 : 3, gl.FLOAT, false, 28, i * 12);
    gl.enableVertexAttribArray(i);
  }
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const software =
    !!info &&
    /swiftshader|llvmpipe|software/i.test(
      gl.getParameter(info.UNMASKED_RENDERER_WEBGL),
    );
  function draw(
    g: WebGL2RenderingContext,
    time: number,
    night: number,
    flight: number | null,
    panX: number,
    panY: number,
    entry: number,
    quality: number,
  ) {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!h || !w) return;
    const ratio =
      Math.min(
        1.65,
        software ? devicePixelRatio : Math.max(1.32, devicePixelRatio),
        Math.sqrt((software ? 1000000 : 3000000) / (w * h)),
      ) * quality;
    const width = Math.round(w * ratio),
      height = Math.round(h * ratio);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const fly = flight !== null;
    const a = w / h;
    const zoom = Math.min(1, Math.max(0.64, a * 0.83));
    const z = fly ? flight * distance : -entry * 72;
    const drift = fly ? panX * 12 : panX * 6;
    const camX = river(z) + drift;
    const camY = altitude(z) + (fly ? panY * 8 : panY * 4 + entry * 12);
    const turn = (river(z + 115) - river(z)) / 115;
    const yaw = fly ? turn * 0.86 : 0.34 + panX * 0.027 + entry * 0.1;
    const bank = fly ? -0.115 * turn - panX * 0.06 : entry * 0.068;
    const horizon = fly
      ? 0.045 + 0.08 * Math.sin(z * 0.012)
      : 0.015 + panY * 0.029;
    const sunX =
      (fly ? -0.235 : -0.292) * Math.min(a, 2.22) - 0.054 * (yaw - 0.33);
    g.viewport(0, 0, width, height);
    g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT);
    g.enable(g.DEPTH_TEST);
    for (const item of [backdrop, scene]) {
      g.useProgram(item.p);
      g.uniform4f(item.c, camX, camY, z, yaw);
      g.uniform4f(item.l, a, horizon, zoom, bank);
      g.uniform4f(item.m, time, night, fly ? 1 : 0, sunX);
      g.uniform2f(item.s, width, height);
      if (item === backdrop) {
        g.depthFunc(g.LEQUAL);
        g.drawArrays(g.TRIANGLES, 0, 3);
      } else {
        g.depthFunc(g.LESS);
        for (const chunk of chunks) {
          if (chunk.always || (chunk.far > z && chunk.near < z + 1060)) {
            g.drawArrays(g.TRIANGLES, chunk.first, chunk.count);
          }
        }
      }
    }
  }
  return {
    software,
    paint: (
      ...params: Parameters<typeof draw> extends [unknown, ...infer Args]
        ? Args
        : never
    ) => draw(gl, ...params),
    release() {
      gl.deleteBuffer(buffer);
      gl.deleteProgram(scene.p);
      gl.deleteProgram(backdrop.p);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
