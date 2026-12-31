// Corpo em 3D calculado pelas medidas (cm). O tronco, os braços e as pernas são
// fatias elípticas empilhadas; o resto são volumes somados com emenda suave.
// O tamanho de cada parte é corrigido até a volta no 3D bater com a medida.
export const PARTES = ["peito", "cintura", "quadril", "biceps", "coxa", "panturrilha"];

const PADRAO = {
  M: { peito: 100, cintura: 86, quadril: 98, biceps: 33, coxa: 56, panturrilha: 37 },
  F: { peito: 90, cintura: 72, quadril: 100, biceps: 28, coxa: 56, panturrilha: 35 },
};
// Altura de cada medida no corpo, em fração da altura (0 = chão)
const ALTURAS = {
  M: { peito: 0.735, cintura: 0.625, quadril: 0.515, biceps: 0.705, coxa: 0.425, panturrilha: 0.215 },
  F: { peito: 0.73, cintura: 0.635, quadril: 0.515, biceps: 0.705, coxa: 0.425, panturrilha: 0.215 },
};

// Junta o que foi medido com um corpo médio, pra desenhar mesmo faltando medida
export function completar(medidas, sexo) {
  const r = { ...PADRAO[sexo] };
  PARTES.forEach((k) => {
    const v = Number(medidas?.[k]);
    if (v > 0) r[k] = Math.min(Math.max(v, r[k] * 0.55), r[k] * 1.9);
  });
  return r;
}

// Perímetro da elipse (Ramanujan) → raio de frente e de lado pra uma volta C
const raios = (C, prop) => {
  const h = ((prop - 1) / (prop + 1)) ** 2;
  const lado = C / (Math.PI * (prop + 1) * (1 + (3 * h) / (10 + Math.sqrt(4 - 3 * h))));
  return [lado * prop, lado];
};

// Interpola sem criar barrigas entre os pontos (Hermite monotônica)
function perfil(pts) {
  const n = pts.length;
  const cols = pts[0].length - 1;
  const inclina = [];
  for (let c = 1; c <= cols; c++) {
    const d = [];
    for (let i = 0; i < n - 1; i++) d.push((pts[i + 1][c] - pts[i][c]) / (pts[i + 1][0] - pts[i][0]));
    inclina.push(pts.map((_, i) => {
      if (i === 0) return d[0];
      if (i === n - 1) return d[n - 2];
      return d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]);
    }));
  }
  return (y) => {
    if (y <= pts[0][0]) return pts[0].slice(1);
    if (y >= pts[n - 1][0]) return pts[n - 1].slice(1);
    let i = 0;
    while (y > pts[i + 1][0]) i++;
    const h = pts[i + 1][0] - pts[i][0];
    const t = (y - pts[i][0]) / h;
    const t2 = t * t, t3 = t2 * t;
    return inclina.map((m, c) =>
      (2 * t3 - 3 * t2 + 1) * pts[i][c + 1] + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * pts[i + 1][c + 1] + (t3 - t2) * h * m[i + 1]);
  };
}

const junta = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - (h * h * k) / 4;
};
const elipse = (x, z, cx, cz, rx, rz) => {
  const u = (x - cx) / rx, v = (z - cz) / rz;
  const k = Math.sqrt(u * u + v * v);
  if (k < 1e-4) return -Math.min(rx, rz);
  const g = Math.sqrt((u / rx) ** 2 + (v / rz) ** 2);
  return (k * (k - 1)) / g;
};
const bola = (x, y, z, [cx, cy, cz, rx, ry, rz]) => {
  const u = (x - cx) / rx, v = (y - cy) / ry, w = (z - cz) / rz;
  const k = Math.sqrt(u * u + v * v + w * w);
  if (k < 1e-4) return -Math.min(rx, ry, rz);
  return (k * (k - 1)) / Math.sqrt((u / rx) ** 2 + (v / ry) ** 2 + (w / rz) ** 2);
};

// Devolve a função de distância. x é sempre ≥ 0 (o corpo é espelhado)
function montar(m, sexo, H) {
  const F = sexo === "F";
  const f = (v) => v * H;
  const e = H / 175; // escala do que não é medido (cabeça, mão, pé)
  const [pX, pZ] = raios(m.peito, F ? 1.32 : 1.42);
  const [cX, cZ] = raios(m.cintura, F ? 1.34 : 1.3);
  const [qX, qZ] = raios(m.quadril, F ? 1.38 : 1.34);
  const bR = m.biceps / 2 / Math.PI;
  const [xX, xZ] = raios(m.coxa, 0.96);
  const [nX, nZ] = raios(m.panturrilha, 0.94);
  const joelho = Math.min(xX * 0.74, nX * 1.08);
  const tornozelo = 3.5 * e * (F ? 0.9 : 1);
  const pescoco = (F ? 5 : 6.4) * e;

  const tronco = perfil([
    [f(0.462), qX * 0.72, qZ * 0.6, -0.4],
    [f(0.49), qX * 0.95, qZ * 0.92, -0.8],
    [f(0.515), qX, qZ, -0.9],
    [f(0.555), qX * 0.93 + cX * 0.05, qZ * 0.92, -0.6],
    [f(F ? 0.635 : 0.625), cX, cZ, 0.3],
    [f(0.68), cX * 0.45 + pX * 0.53, cZ * 0.45 + pZ * 0.53, 0.1],
    [f(F ? 0.73 : 0.735), pX, pZ, -0.2],
    [f(0.77), pX * 1.03, pZ * 0.86, -0.9],
    [f(0.797), pX * 0.94, pZ * 0.68, -1.6],
    [f(0.819), pX * 0.72, pZ * 0.54, -2],
    [f(0.838), pX * 0.38 + pescoco * 0.5, pescoco * 1.2, -1.8],
    [f(0.86), pescoco * 1.08, pescoco * 1.04, -1],
    [f(0.88), pescoco * 0.95, pescoco * 0.98, -0.2],
    [f(0.9), pescoco * 0.95, pescoco, 0.4],
  ]);
  const abre = Math.max(0, qX - pX) * 0.75;
  const xOmbro = pX * 1.02 + bR * (F ? 0.3 : 0.42);
  const xBraco = xOmbro + 2.6 * e;
  const xMao = xOmbro + 8.2 * e + abre;
  const braco = perfil([
    [f(0.45), bR * 0.42, bR * 0.5, xMao, 2.4],
    [f(0.485), bR * 0.5, bR * 0.52, xMao - 0.4, 2],
    [f(0.53), bR * 0.66, bR * 0.68, xMao - 1.2 - abre * 0.2, 1.2],
    [f(0.59), bR * 0.86, bR * 0.86, xBraco + 2.4 + abre * 0.45, 0],
    [f(0.63), bR * 0.8, bR * 0.84, xBraco + 1.4 + abre * 0.2, -0.8],
    [f(0.705), bR, bR, xBraco, -1],
    [f(0.75), bR * 1.06, bR * 1.1, xOmbro + 0.8, -1.2],
    [f(0.785), bR * 0.86, bR * 0.96, xOmbro - 1.4, -1.3],
  ]);
  const xCoxa = Math.max(qX - xX * 0.98, xX * 0.93);
  const xPe = Math.max(xCoxa * 1.04, nX + 1.6);
  const perna = perfil([
    [f(0.03), tornozelo * 1.02, tornozelo * 1.2, xPe, -1.6],
    [f(0.055), tornozelo, tornozelo * 1.15, xPe, -1.6],
    [f(0.12), nX * 0.72, nZ * 0.74, xPe, -1.7],
    [f(0.215), nX, nZ, xPe + 0.3, -1.6],
    [f(0.262), joelho * 0.98, joelho, xPe, -0.5],
    [f(0.288), joelho * 1.02, joelho * 1.06, xPe, 0.1],
    [f(0.34), xX * 0.84, xZ * 0.85, xCoxa * 0.98, 0.3],
    [f(0.425), xX, xZ, xCoxa, 0],
    [f(0.485), xX * 1.02, xZ * 1.04, xCoxa * 0.99, -0.6],
  ]);

  const yP = f(F ? 0.733 : 0.752);
  const volumes = F
    ? [
        [pX * 0.46, yP, pZ * 0.62, pX * 0.44, f(0.036), pZ * 0.56, 4],
        [qX * 0.47, f(0.51), -qZ * 0.62, qX * 0.46, f(0.045), qZ * 0.5, 4],
      ]
    : [
        [pX * 0.44, yP, pZ * 0.46, pX * 0.52, f(0.04), pZ * 0.52, 2.2],
        [pX * 0.62, f(0.735), -pZ * 0.45, pX * 0.42, f(0.07), pZ * 0.5, 4],
        [qX * 0.46, f(0.505), -qZ * 0.6, qX * 0.44, f(0.042), qZ * 0.48, 3],
      ];
  const cabeca = [
    [0, f(0.944), 0.2, 7.9 * e, 9.7 * e, 9.4 * e, 3],
    [0, f(0.903), 3.2 * e, (F ? 4.9 : 5.8) * e, 6.6 * e, 5.8 * e, 4],
  ];
  const ombro = [xOmbro - 0.2, f(0.769), -1.2, bR * (F ? 1.02 : 1.24), f(0.042), bR * (F ? 1.05 : 1.24)];
  const mao = [xMao + 0.4, f(0.432), 2.9, 2.1 * e, f(0.046), 4 * e];
  const dedao = [xMao - 0.6, f(0.442), 6 * e, 1.3 * e, f(0.024), 1.5 * e];
  const pe = [xPe + 0.9, f(0.013), 5 * e, 4.3 * e, 4 * e, 11.6 * e];
  const calcanhar = [xPe, f(0.02), -2.8 * e, 3.3 * e, 4.2 * e, 4 * e];

  // Uma fatia por vez: os raios daquela altura são calculados uma vez só
  return (y) => {
    const t = tronco(y), b = braco(y), p = perna(y);
    const forT = Math.max(f(0.462) - y, y - f(0.9)), forB = Math.max(f(0.45) - y, y - f(0.785)), forP = Math.max(f(0.03) - y, y - f(0.485));
    const fim = (d, fora) => (fora > 0 ? Math.sqrt(Math.max(d, 0) ** 2 + fora * fora) + Math.min(d, 0) * 0.2 : d);
    const soTronco = (x, z) => {
      let d = fim(elipse(x, z, 0, t[2], t[0], t[1]), forT);
      for (const v of volumes) d = junta(d, bola(x, y, z, v), v[6]);
      return d;
    };
    const soBraco = (x, z) => {
      let d = fim(elipse(x, z, b[2], b[3], b[0], b[1]), forB);
      d = junta(d, bola(x, y, z, ombro), 4);
      d = junta(d, bola(x, y, z, mao), 3);
      return junta(d, bola(x, y, z, dedao), 1.6);
    };
    const soPerna = (x, z) => {
      let d = fim(elipse(x, z, p[2], p[3], p[0], p[1]), forP);
      d = junta(d, bola(x, y, z, pe), 4);
      return junta(d, bola(x, y, z, calcanhar), 3);
    };
    return {
      soTronco, soBraco, soPerna, centroBraco: [b[2], b[3]], centroPerna: [p[2], p[3]],
      tudo: (x, z) => {
        let d = soTronco(x, z);
        for (const v of cabeca) d = junta(d, bola(x, y, z, v), v[6]);
        // A perna e o braço de um lado não grudam no outro
        d = junta(d, soPerna(x, z), y > f(0.44) ? 3.5 : 0.8);
        return junta(d, soBraco(x, z), y > f(0.74) ? 5 : 0.6);
      },
    };
  };
}

// A volta de uma medida: pontos na pele, todos na mesma altura
function volta(campo, parte, y) {
  const s = campo(y);
  const [fn, c] = parte === "biceps" ? [s.soBraco, s.centroBraco] : parte === "coxa" || parte === "panturrilha" ? [s.soPerna, s.centroPerna] : [s.soTronco, [0, 0]];
  const pts = [];
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * 2 * Math.PI;
    const dx = Math.cos(a), dz = Math.sin(a);
    let de = 0, ate = 60;
    for (let k = 0; k < 18; k++) {
      const r = (de + ate) / 2;
      const x = c[0] + dx * r;
      if (fn(c[0] ? x : Math.abs(x), c[1] + dz * r) < 0) de = r;
      else ate = r;
    }
    pts.push([c[0] + dx * de, c[1] + dz * de]);
  }
  return pts;
}
const perimetro = (p) => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + Math.hypot(a[0] - b[0], a[1] - b[1]); }, 0);

export function gerarCorpo(medidas, sexo, alturaCm, passo = 1.5) {
  const H = alturaCm;
  const alvo = completar(medidas, sexo);
  const usa = { ...alvo };
  let campo, voltas;
  for (let k = 0; k < 5; k++) {
    campo = montar(usa, sexo, H);
    voltas = {};
    PARTES.forEach((p) => {
      voltas[p] = volta(campo, p, ALTURAS[sexo][p] * H);
      if (k < 4) usa[p] *= alvo[p] / perimetro(voltas[p]);
    });
  }

  // Malha (surface nets). Só metade é calculada: a outra é o espelho
  const meia = Math.ceil(Math.max(alvo.peito * 0.24 + alvo.biceps * 0.36 + 16, alvo.quadril * 0.21 + 18) / passo);
  const nx = meia * 2 + 1;
  const zMax = Math.ceil(Math.max(20, alvo.cintura * 0.19 + 6, alvo.peito * 0.17 + 6, alvo.quadril * 0.17 + 7) / passo);
  const nz = zMax * 2 + 1;
  const ny = Math.ceil((H * 1.01 + 5) / passo) + 1;
  const y0 = -4;
  const V = new Float32Array(nx * ny * nz);
  const id = (i, j, k) => (j * nz + k) * nx + i;
  for (let j = 0; j < ny; j++) {
    const y = y0 + j * passo;
    const { tudo } = campo(y);
    for (let k = 0; k < nz; k++) {
      for (let i = 0; i <= meia; i++) {
        // chão reto embaixo do pé
        const d = Math.max(tudo(i * passo, (k - zMax) * passo), -y);
        V[id(meia + i, j, k)] = d;
        V[id(meia - i, j, k)] = d;
      }
    }
  }
  // Alisa na vertical, senão aparecem dobras onde o perfil muda de repente (pescoço)
  const camada = nx * nz;
  for (let vez = 0; vez < 3; vez++) {
    let antes = V.slice(0, camada);
    for (let j = 1; j < ny - 1; j++) {
      const esta = V.slice(j * camada, (j + 1) * camada);
      for (let q = 0; q < camada; q++) V[j * camada + q] = (antes[q] + 2 * esta[q] + V[(j + 1) * camada + q]) / 4;
      antes = esta;
    }
  }
  const pos = [], nor = [], idx = [];
  const vert = new Int32Array(nx * ny * nz).fill(-1);
  for (let j = 0; j < ny - 1; j++) for (let k = 0; k < nz - 1; k++) for (let i = 0; i < nx - 1; i++) {
    const c = [];
    let dentro = 0;
    for (let q = 0; q < 8; q++) {
      const v = V[id(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))];
      c.push(v);
      if (v < 0) dentro++;
    }
    if (!dentro || dentro === 8) continue;
    let n = 0, px = 0, py = 0, pz = 0;
    for (let a = 0; a < 8; a++) for (const bit of [1, 2, 4]) {
      if (a & bit) continue;
      const b = a | bit;
      if (c[a] < 0 === c[b] < 0) continue;
      const t = c[a] / (c[a] - c[b]);
      px += (a & 1) + (bit === 1 ? t : 0);
      py += ((a >> 1) & 1) + (bit === 2 ? t : 0);
      pz += (a >> 2) + (bit === 4 ? t : 0);
      n++;
    }
    px /= n; py /= n; pz /= n;
    let gx = 0, gy = 0, gz = 0;
    for (let q = 0; q < 8; q++) {
      const wx = q & 1 ? px : 1 - px, wy = (q >> 1) & 1 ? py : 1 - py, wz = q >> 2 ? pz : 1 - pz;
      gx += (q & 1 ? 1 : -1) * c[q] * wy * wz;
      gy += ((q >> 1) & 1 ? 1 : -1) * c[q] * wx * wz;
      gz += (q >> 2 ? 1 : -1) * c[q] * wx * wy;
    }
    const g = Math.hypot(gx, gy, gz) || 1;
    vert[id(i, j, k)] = pos.length / 3;
    pos.push((i + px - meia) * passo, y0 + (j + py) * passo, (k + pz - zMax) * passo);
    nor.push(gx / g, gy / g, gz / g);
  }
  const face = (a, b, c, d, vira) => (vira ? idx.push(a, c, b, a, d, c) : idx.push(a, b, c, a, c, d));
  for (let j = 1; j < ny - 1; j++) for (let k = 1; k < nz - 1; k++) for (let i = 1; i < nx - 1; i++) {
    const v = V[id(i, j, k)] < 0;
    if (v !== V[id(i + 1, j, k)] < 0) face(vert[id(i, j, k)], vert[id(i, j - 1, k)], vert[id(i, j - 1, k - 1)], vert[id(i, j, k - 1)], v);
    if (v !== V[id(i, j + 1, k)] < 0) face(vert[id(i, j, k)], vert[id(i, j, k - 1)], vert[id(i - 1, j, k - 1)], vert[id(i - 1, j, k)], v);
    if (v !== V[id(i, j, k + 1)] < 0) face(vert[id(i, j, k)], vert[id(i - 1, j, k)], vert[id(i - 1, j - 1, k)], vert[id(i, j - 1, k)], v);
  }

  // Fita brilhante em volta de cada medida. `lado` -1 = o braço/perna da esquerda da tela
  const aneis = {};
  PARTES.forEach((p) => {
    const y = ALTURAS[sexo][p] * H;
    const lado = p === "biceps" || p === "coxa" || p === "panturrilha" ? -1 : 1;
    const linha = voltas[p].map(([x, z]) => [x * lado, y, z]);
    const cx = linha.reduce((s, q) => s + q[0], 0) / 72, cz = linha.reduce((s, q) => s + q[2], 0) / 72;
    const ap = [], ai = [];
    linha.forEach(([x, , z], i) => {
      const r = Math.hypot(x - cx, z - cz) || 1;
      const ox = (x - cx) / r, oz = (z - cz) / r;
      for (let q = 0; q < 6; q++) {
        const a = (q / 6) * 2 * Math.PI;
        const s = 0.6 + 0.6 * Math.cos(a);
        ap.push(x + ox * s, y + 0.75 * Math.sin(a), z + oz * s);
        const b = ((i + 1) % 72) * 6, q2 = (q + 1) % 6;
        ai.push(i * 6 + q, i * 6 + q2, b + q, i * 6 + q2, b + q2, b + q);
      }
    });
    aneis[p] = { linha, pos: new Float32Array(ap), idx: new Uint16Array(ai), volta: perimetro(voltas[p]) };
  });
  const grande = pos.length / 3 > 65535;
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), idx: grande ? new Uint32Array(idx) : new Uint16Array(idx), aneis, altura: H };
}
