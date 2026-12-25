// GlassFold adapted from Aura / GradFlow https://gradflow.meerbahadin.dev
(()=>{
const VERTEX = `
  attribute vec2 position;
  varying vec2 vUv;
  void main() {
    vUv = position * 0.5 + 0.5;
    gl_Position = vec4(position, 0.0, 1.0);
  }
`

const FRAGMENT = `
  precision highp float;

  uniform float u_time;
  uniform vec3 u_color1;
  uniform vec3 u_color2;
  uniform vec3 u_color3;
  uniform float u_scale;
  uniform float u_noise;
  uniform vec2 u_resolution;
  varying vec2 vUv;

  float grain(vec2 st) {
    return fract(sin(dot(st, vec2(12.9898, 78.233))) * 43758.5453);
  }

  // centered coordinates, y in [-0.5, 0.5], x stretched by the aspect ratio
  vec2 centered(vec2 uv) {
    vec2 p = uv - 0.5;
    p.x *= u_resolution.x / max(u_resolution.y, 1.0);
    return p;
  }

  mat2 rot(float a) {
    float s = sin(a);
    float c = cos(a);
    return mat2(c, -s, s, c);
  }

  // panes of glass folded over each other. Each pane has one creased edge
  // that catches the light and thins out to nothing behind it; panes screen
  // over one another, so overlaps get brighter instead of darker.
  vec3 shade(vec2 uv, float time) {
    vec2 q = rot(0.6) * centered(uv) * 2.0 * u_scale;
    float t = time * 0.6;
    float pixel = 2.0 * u_scale / max(u_resolution.y, 1.0);

    vec3 color = mix(u_color2, u_color2 * 0.45, clamp(length(centered(uv)) * 1.3, 0.0, 1.0));

    for (int i = 0; i < 6; i++) {
      float fi = float(i);
      float bend = mod(fi, 2.0) * 2.0 - 1.0;

      float crease = (fi - 2.5) * 0.4
                   + 0.26 * sin(q.x * (1.05 + 0.12 * fi) + fi * 1.9 + t * (0.25 + 0.05 * fi))
                   + 0.1 * bend * q.x * q.x;
      float s = q.y - crease;
      float pane = smoothstep(-pixel, pixel, s);
      float back = max(s, 0.0);

      // thick near the crease, clear further in
      float body = exp(-back * 1.7);
      float fresnel = exp(-back * 8.0);
      // the lit edge, and a fainter line just inside it for the glass's thickness
      float rim = exp(-back * 80.0);
      float inner = exp(-pow((back - 0.045) / 0.014, 2.0));
      float bloom = exp(-abs(s) * 20.0);

      vec3 tint = mix(u_color1, u_color3, clamp(fresnel * 0.6 + 0.08 + 0.14 * sin(fi * 2.1 + q.x * 0.8 + t * 0.2), 0.0, 1.0));
      vec3 light = tint * pane * (body * 0.42 + fresnel * 0.4)
                 + u_color3 * (pane * (rim * 0.6 + inner * 0.12) + bloom * 0.1);

      // screen blend
      color += light * (1.0 - color);
    }

    return clamp(color, 0.0, 1.0);
  }

  void main() {
    vec3 color = shade(vUv, u_time);
    if (u_noise > 0.001) {
      float g = grain(vUv * 200.0 + u_time * 0.1);
      color *= 1.0 - u_noise * 0.4 + u_noise * g * 0.4;
    }
    gl_FragColor = vec4(color, 1.0);
  }
`
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
try{
if(!sessionStorage.getItem('aura:greeted') && (!location.hash||location.hash==='#today')){
sessionStorage.setItem('aura:greeted','1');
const hi=document.createElement('div');hi.id='aura-hi';
hi.innerHTML='<strong>Привет, я Аура</strong><span>Помогу найти новые контакты</span>';
document.body.append(hi);
function close(){hi.remove();window.removeEventListener('keydown',close)}
hi.onclick=close;window.addEventListener('keydown',close);setTimeout(close,reduced?950:2200);
}
}catch{}
const c=document.createElement('canvas');c.id='aura-bg';document.body.prepend(c);
const g=c.getContext('webgl');if(!g)return;
const p=g.createProgram();
for(const [type,s] of [[g.VERTEX_SHADER,VERTEX],[g.FRAGMENT_SHADER,FRAGMENT]]){
const a=g.createShader(type);g.shaderSource(a,s);g.compileShader(a);if(!g.getShaderParameter(a,g.COMPILE_STATUS))return;g.attachShader(p,a)}
g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))return;g.useProgram(p);
g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),g.STATIC_DRAW);
const i=g.getAttribLocation(p,'position');g.enableVertexAttribArray(i);g.vertexAttribPointer(i,2,g.FLOAT,false,0,0);
const u=k=>g.getUniformLocation(p,'u_'+k);
[[30,60,200],[6,8,30],[150,215,255]].forEach((v,i)=>g.uniform3fv(u('color'+(i+1)),v.map(x=>x/255)));
g.uniform1f(u('scale'),1);g.uniform1f(u('noise'),.12);
function draw(){g.uniform1f(u('time'),performance.now()/2000);g.drawArrays(g.TRIANGLES,0,3)}
function resize(){c.width=innerWidth*.6;c.height=innerHeight*.6;g.viewport(0,0,c.width,c.height);g.uniform2f(u('resolution'),c.width,c.height);draw()}
resize();window.addEventListener('resize',resize);if(!reduced)setInterval(()=>{if(!document.hidden&&c.offsetWidth)draw()},50);
})();
