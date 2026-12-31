// Desenha o corpo do corpo3d.js com WebGL puro (sem biblioteca)
const VS = `attribute vec3 p;attribute vec3 n;uniform float giro,h,asp;varying vec3 vn,vp;varying float vy;
void main(){float c=cos(giro),s=sin(giro);mat3 r=mat3(c,0.,-s,0.,1.,0.,s,0.,c);vec3 q=r*p;vn=r*n;vp=q;vy=p.y/h;
float inc=.07;vec3 k=vec3(q.x,q.y-h*.495,q.z);k=vec3(k.x,k.y*cos(inc)-k.z*sin(inc),k.y*sin(inc)+k.z*cos(inc));
float dist=h*3.6;float w=dist-k.z;float f=6.75;
gl_Position=vec4(k.x*f/asp,k.y*f,(k.z*-1.)*.9,w);}`;
const FS = `precision mediump float;varying vec3 vn,vp;varying float vy;uniform vec4 cor;uniform float anel;
void main(){if(anel>.5){gl_FragColor=vec4(cor.rgb*cor.a,cor.a);return;}
vec3 n=normalize(vn);vec3 v=vec3(0.,0.,1.);
float a=max(dot(n,normalize(vec3(-.55,.6,.75))),0.);float b=max(dot(n,normalize(vec3(.8,.1,.35))),0.);
float r=pow(1.-max(dot(n,v),0.),2.4);float e=pow(max(dot(n,normalize(vec3(-.4,.55,1.2))),0.),26.);
vec3 base=mix(vec3(.17,.19,.33),vec3(.30,.32,.52),smoothstep(0.,1.,vy));
vec3 c=base*(.14+1.35*a*a+.25*a)+vec3(.03,.34,.38)*b*b*.6+vec3(.45,.49,.98)*r*.8+vec3(.8,.83,1.)*e*.22;
gl_FragColor=vec4(c,1.);}`;

export function criarCena(canvas) {
  const gl = canvas.getContext("webgl", { antialias: true, alpha: true, premultipliedAlpha: true });
  if (!gl) return null;
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS));
  gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
  gl.useProgram(pr);
  gl.getExtension("OES_element_index_uint");
  const A = { p: gl.getAttribLocation(pr, "p"), n: gl.getAttribLocation(pr, "n") };
  const U = Object.fromEntries(["giro", "h", "asp", "cor", "anel"].map((u) => [u, gl.getUniformLocation(pr, u)]));
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  let buffers = [], corpo = null, malha = null, aneis = {};
  const buf = (alvo, dados) => {
    const b = gl.createBuffer();
    buffers.push(b);
    gl.bindBuffer(alvo, b);
    gl.bufferData(alvo, dados, gl.STATIC_DRAW);
    return b;
  };
  const limpar = () => { buffers.forEach((b) => gl.deleteBuffer(b)); buffers = []; };
  const peca = (x) => ({
    p: buf(gl.ARRAY_BUFFER, x.pos), n: x.nor && buf(gl.ARRAY_BUFFER, x.nor), i: buf(gl.ELEMENT_ARRAY_BUFFER, x.idx),
    total: x.idx.length, tipo: x.idx instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT,
  });
  const desenhar = (x) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, x.p);
    gl.enableVertexAttribArray(A.p);
    gl.vertexAttribPointer(A.p, 3, gl.FLOAT, false, 0, 0);
    if (x.n) {
      gl.bindBuffer(gl.ARRAY_BUFFER, x.n);
      gl.enableVertexAttribArray(A.n);
      gl.vertexAttribPointer(A.n, 3, gl.FLOAT, false, 0, 0);
    } else gl.disableVertexAttribArray(A.n);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, x.i);
    gl.drawElements(gl.TRIANGLES, x.total, x.tipo, 0);
  };
  return {
    carregar(c) {
      limpar();
      corpo = c;
      malha = peca(c);
      aneis = Object.fromEntries(Object.entries(c.aneis).map(([k, a]) => [k, peca(a)]));
    },
    pintar(giro, cores, sel) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
      if (!corpo || !w || !h) return;
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform1f(U.giro, giro);
      gl.uniform1f(U.h, corpo.altura);
      gl.uniform1f(U.asp, w / h);
      gl.uniform1f(U.anel, 0);
      desenhar(malha);
      gl.uniform1f(U.anel, 1);
      Object.entries(aneis).forEach(([k, a]) => {
        const n = parseInt(cores[k].slice(1), 16);
        gl.uniform4f(U.cor, (n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, !sel || sel === k ? 1 : 0.4);
        desenhar(a);
      });
    },
    // Onde a volta encosta no lado do rótulo, em % da tela (mesma conta do shader)
    ponta(parte, giro, lado) {
      if (!corpo) return null;
      const h = corpo.altura, asp = canvas.clientWidth / canvas.clientHeight;
      const c = Math.cos(giro), s = Math.sin(giro), ci = Math.cos(0.07), si = Math.sin(0.07);
      let m = null;
      corpo.aneis[parte].linha.forEach(([x, y, z]) => {
        const qx = c * x + s * z, qz = -s * x + c * z, ky = y - h * 0.495;
        const w = h * 3.6 - (ky * si + qz * ci);
        const px = (qx * 6.75) / asp / w, py = ((ky * ci - qz * si) * 6.75) / w;
        if (!m || px * lado > m[0] * lado) m = [px, py];
      });
      return [50 + m[0] * 50, 50 - m[1] * 50];
    },
    fechar: limpar,
  };
}
