import * as T from "three";

const VERT = "varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }";
// Kuwahara-filter: kiest per punt het rustigste kwart van de omgeving. Dat geeft vlakken als van een penseel.
const FRAG = `
uniform sampler2D t; uniform vec2 px; uniform float dim; varying vec2 v;
const int R=2;
vec3 s(vec2 o){ return texture2D(t,v+o*px).rgb; }
float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
void main(){
  vec3 m0=vec3(0.),m1=vec3(0.),m2=vec3(0.),m3=vec3(0.),q0=vec3(0.),q1=vec3(0.),q2=vec3(0.),q3=vec3(0.);
  for(int i=0;i<=R;i++) for(int j=0;j<=R;j++){
    vec2 o=vec2(float(i),float(j)); vec3 c;
    c=s(vec2(-o.x,-o.y)); m0+=c; q0+=c*c; c=s(vec2(o.x,-o.y)); m1+=c; q1+=c*c;
    c=s(vec2(o.x,o.y)); m2+=c; q2+=c*c; c=s(vec2(-o.x,o.y)); m3+=c; q3+=c*c;
  }
  const float n=9.; vec3 best=vec3(0.); float bv=1e9; vec3 a; float d;
  a=m0/n; d=dot(abs(q0/n-a*a),vec3(1.)); if(d<bv){bv=d;best=a;}
  a=m1/n; d=dot(abs(q1/n-a*a),vec3(1.)); if(d<bv){bv=d;best=a;}
  a=m2/n; d=dot(abs(q2/n-a*a),vec3(1.)); if(d<bv){bv=d;best=a;}
  a=m3/n; d=dot(abs(q3/n-a*a),vec3(1.)); if(d<bv){bv=d;best=a;}
  vec3 c=mix(best,s(vec2(0.)),.28);
  float l=dot(c,vec3(.3,.59,.11));
  c=mix(vec3(l),c,1.02);                       // iets voller
  c=(c-.5)*1.07+.5; c*=mix(vec3(.96,.97,1.06),vec3(1.05,1.01,.93),smoothstep(.1,.8,l));
  vec2 g=floor(v/px); c+=(h(g)-.5)*.022;       // korrel
  c=mix(c,vec3(.07,.11,.24)+l*vec3(.28,.34,.55),dim);
  gl_FragColor=vec4(c,1.);
}`;

export class Painter {
  private rt: T.WebGLRenderTarget; private s = new T.Scene(); private c = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); private m: T.ShaderMaterial; private mid: T.WebGLRenderTarget; private tone: T.ShaderMaterial; private quad: T.Mesh;
  constructor(private gl: T.WebGLRenderer, w: number, h: number) {
    this.rt = new T.WebGLRenderTarget(w, h, { samples: 4, type: T.HalfFloatType });
    this.mid = new T.WebGLRenderTarget(w, h);
    // Eerst belichting en kleurruimte, dan pas schilderen: het filter kijkt naar wat het oog ziet.
    this.tone = new T.ShaderMaterial({ uniforms: { t: { value: this.rt.texture } }, vertexShader: VERT, fragmentShader: `uniform sampler2D t; varying vec2 v;
      vec3 f(vec3 x){ x*=.92; return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
      void main(){ vec3 c=f(texture2D(t,v).rgb); gl_FragColor=vec4(pow(c,vec3(1./2.2)),1.); }`, depthTest: false, toneMapped: false });
    this.m = new T.ShaderMaterial({ uniforms: { t: { value: this.mid.texture }, px: { value: new T.Vector2(1 / w, 1 / h) }, dim: { value: 0 } }, vertexShader: VERT, fragmentShader: FRAG, depthTest: false, toneMapped: false });
    this.quad = new T.Mesh(new T.PlaneGeometry(2, 2), this.m); this.quad.frustumCulled = false; this.s.add(this.quad);
  }
  render(w: T.Scene, cam: T.Camera, dim: number) {
    this.gl.setRenderTarget(this.rt); this.gl.render(w, cam);
    this.quad.material = this.tone; this.gl.setRenderTarget(this.mid); this.gl.render(this.s, this.c);
    this.m.uniforms.dim.value = dim; this.quad.material = this.m; this.gl.setRenderTarget(null); this.gl.render(this.s, this.c);
  }
  dispose() { this.rt.dispose(); this.mid.dispose(); this.m.dispose(); this.tone.dispose(); this.quad.geometry.dispose(); }
}
