/*
  Feliz Natal, Anna
  Um plano-sequência guiado pelo scroll.

  1. Utilidades
  2. Escrita à mão
  3. Papel, aquarela e desenhos
  4. WebGL
  5. O mundo: árvore, luzes, bolinhas, neve
  6. Quadro a quadro
  7. O filme (linha do tempo mestra)
  8. Toques, bilhetes e galeria
  9. Som
  10. Início
*/

(function () {
  "use strict";

  const D = window.DADOS;
  const raiz = document.documentElement;
  const $ = (seletor) => document.querySelector(seletor);
  const calmo = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  gsap.registerPlugin(ScrollTrigger, MotionPathPlugin, DrawSVGPlugin, CustomEase);
  ScrollTrigger.config({ ignoreMobileResize: true });

  // Um easing para cada material
  CustomEase.create("papel", "M0,0 C0.3,0 0.22,0.72 0.46,0.9 0.62,1.02 0.76,1 1,1");
  CustomEase.create("vidro", "M0,0 C0.5,0 0.12,1 1,1");
  CustomEase.create("luz", "M0,0 C0.05,0.62 0.2,1 1,1");
  CustomEase.create("pelucia", "M0,0 C0.18,0 0.24,1.22 0.46,1.12 0.64,1.02 0.7,0.96 1,1");
  CustomEase.create("camera", "M0,0 C0.42,0 0.36,1 1,1");


  /* ================= 1. Utilidades ================= */

  const TAU = Math.PI * 2;

  function limitar(v, a, b) {
    return v < a ? a : v > b ? b : v;
  }

  function mistura(a, b, t) {
    return a + (b - a) * t;
  }

  function suave(v) {
    const t = limitar(v, 0, 1);
    return t * t * (3 - 2 * t);
  }

  // Sorteio com semente: o desenho sai sempre igual
  function sorteador(semente) {
    let s = semente;
    return function () {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
  }

  const sorte = sorteador(20251);

  function entre(a, b) {
    return a + (b - a) * sorte();
  }

  function criarTela(l, a) {
    const c = document.createElement("canvas");
    c.width = l;
    c.height = a;
    return c;
  }

  // O Safari do iPhone tem um teto de memória para canvas: devolve logo
  function soltar(c) {
    c.width = 1;
    c.height = 1;
  }


  /* ================= 2. Escrita à mão ================= */

  // Transforma os pontos de uma letra em curva contínua
  function curvar(pontos) {
    let d = "M" + pontos[0][0] + " " + pontos[0][1];
    for (let i = 0; i < pontos.length - 1; i++) {
      const p0 = pontos[Math.max(0, i - 1)];
      const p1 = pontos[i];
      const p2 = pontos[i + 1];
      const p3 = pontos[Math.min(pontos.length - 1, i + 2)];
      const c1x = p1[0] + (p2[0] - p0[0]) / 6;
      const c1y = p1[1] + (p2[1] - p0[1]) / 6;
      const c2x = p2[0] - (p3[0] - p1[0]) / 6;
      const c2y = p2[1] - (p3[1] - p1[1]) / 6;
      d += "C" + [c1x, c1y, c2x, c2y, p2[0], p2[1]].map((n) => n.toFixed(1)).join(" ");
    }
    return d;
  }

  function tracosDe(texto) {
    const tracos = [];
    let x = 0;
    for (const letra of texto) {
      const g = D.letras[letra];
      if (!g) {
        x += 260;
        continue;
      }
      const partes = g.traco.split("M").filter((p) => p.trim());
      for (const parte of partes) {
        const n = parte.match(/-?\d+/g).map(Number);
        const pontos = [];
        for (let i = 0; i + 1 < n.length; i += 2) {
          pontos.push([n[i] + x, -n[i + 1]]);
        }
        if (pontos.length > 1) {
          tracos.push(curvar(pontos));
        }
      }
      x += g.avanco;
    }
    return { tracos: tracos, largura: x };
  }

  const CORACAO = "M0 95C-150 0-130-150-45-140-15-136 0-105 0-85 0-105 20-138 52-138 140-138 140 10 0 95";

  // Monta o SVG manuscrito. O item "*" vira um coração.
  function escrever(alvo, itens, espessura) {
    let x = 0;
    let html = "";
    for (const item of itens) {
      if (item === "*") {
        html += '<path class="coracao" transform="translate(' + (x + 170) + ' -150)" d="' + CORACAO + '"/>';
        x += 400;
        continue;
      }
      const t = tracosDe(item);
      for (const d of t.tracos) {
        html += '<path transform="translate(' + x + ' 0)" d="' + d + '"/>';
      }
      x += t.largura + 150;
    }
    alvo.innerHTML =
      '<svg class="manuscrito" role="img" stroke-width="' + espessura +
      '" viewBox="-60 -640 ' + (x + 20) + ' 900">' + html + "</svg>";
    alvo.firstChild.setAttribute("aria-label", itens.filter((i) => i !== "*").join(" "));
    return Array.from(alvo.querySelectorAll("path"));
  }

  // Uma cópia mais grossa e escura por trás, para ler sobre a árvore
  function contornar(alvo) {
    const svg = alvo.querySelector("svg");
    const tracos = Array.from(svg.querySelectorAll("path"));
    const fundo = document.createElementNS("http://www.w3.org/2000/svg", "g");
    fundo.setAttribute("class", "contorno");
    tracos.forEach((p) => fundo.appendChild(p.cloneNode()));
    svg.insertBefore(fundo, svg.firstChild);
  }

  // Desenha traço por traço, no ritmo do comprimento de cada um
  function animarEscrita(tl, lista, inicio, duracao) {
    const tracos = Array.from(lista);
    const medidas = tracos.map((p) => p.getTotalLength());
    const total = medidas.reduce((a, b) => a + b, 0);
    let t = inicio;
    tracos.forEach((p, i) => {
      const d = (medidas[i] / total) * duracao;
      tl.fromTo(p, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.001, ease: "none" }, t);
      tl.fromTo(p, { drawSVG: "0% 0%" }, { drawSVG: "0% 100%", duration: d, ease: "none" }, t);
      t += d;
    });
  }


  /* ================= 3. Papel, aquarela e desenhos ================= */

  // Manchas de aquarela que se repetem sem emenda
  function pintarAquarela(lado) {
    const c = criarTela(lado, lado);
    const x = c.getContext("2d", { willReadFrequently: true });
    x.fillStyle = "#808080";
    x.fillRect(0, 0, lado, lado);
    for (let i = 0; i < 150; i++) {
      const raio = entre(0.05, 0.27) * lado;
      const px = sorte() * lado;
      const py = sorte() * lado;
      const claro = sorte() > 0.5;
      const cor = claro ? "255,255,255" : "0,0,0";
      const forca = entre(0.04, 0.13);
      for (let ox = -1; ox <= 1; ox++) {
        for (let oy = -1; oy <= 1; oy++) {
          const gx = px + ox * lado;
          const gy = py + oy * lado;
          if (gx + raio < 0 || gx - raio > lado || gy + raio < 0 || gy - raio > lado) {
            continue;
          }
          const g = x.createRadialGradient(gx, gy, 0, gx, gy, raio);
          g.addColorStop(0, "rgba(" + cor + "," + forca * 0.5 + ")");
          g.addColorStop(0.82, "rgba(" + cor + "," + forca + ")");
          g.addColorStop(0.93, "rgba(" + cor + "," + forca * 1.5 + ")");
          g.addColorStop(1, "rgba(" + cor + ",0)");
          x.fillStyle = g;
          x.fillRect(gx - raio, gy - raio, raio * 2, raio * 2);
        }
      }
    }
    // Fibra do papel
    const dados = x.getImageData(0, 0, lado, lado);
    for (let i = 0; i < dados.data.length; i += 4) {
      const n = (sorte() - 0.5) * 20;
      dados.data[i] += n;
      dados.data[i + 1] += n;
      dados.data[i + 2] += n;
    }
    x.putImageData(dados, 0, 0);
    return c;
  }

  const aquarela = pintarAquarela(512);

  // Desfoque pronto, feito uma única vez na imagem
  function borrar(origem, fator) {
    const l = origem.width;
    const a = origem.height;
    let atual = origem;
    let pl = l;
    let pa = a;
    for (let i = 0; i < fator; i++) {
      pl = Math.max(4, Math.round(pl / 2));
      pa = Math.max(4, Math.round(pa / 2));
      const m = criarTela(pl, pa);
      const mx = m.getContext("2d");
      mx.imageSmoothingQuality = "high";
      mx.drawImage(atual, 0, 0, pl, pa);
      if (atual !== origem) {
        soltar(atual);
      }
      atual = m;
    }
    for (let i = 0; i < fator; i++) {
      pl = Math.min(l, pl * 2);
      pa = Math.min(a, pa * 2);
      const m = criarTela(pl, pa);
      const mx = m.getContext("2d");
      mx.imageSmoothingQuality = "high";
      mx.drawImage(atual, 0, 0, pl, pa);
      soltar(atual);
      atual = m;
    }
    return atual;
  }

  // Tinge o que já foi pintado com a textura de aquarela
  function molhar(x, l, a, forca) {
    x.save();
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.globalCompositeOperation = "source-atop";
    x.globalAlpha = forca;
    const padrao = x.createPattern(aquarela, "repeat");
    x.globalCompositeOperation = "overlay";
    const copia = criarTela(l, a);
    const k = copia.getContext("2d");
    k.drawImage(x.canvas, 0, 0);
    k.globalCompositeOperation = "source-in";
    k.fillStyle = padrao;
    k.fillRect(0, 0, l, a);
    x.drawImage(copia, 0, 0);
    x.restore();
    soltar(copia);
  }

  // Um recorte de papel: sombra embaixo, cor, fio de luz na borda
  function recorte(x, caminho, cor, opcoes) {
    const o = opcoes || {};
    const p = typeof caminho === "string" ? new Path2D(caminho) : caminho;
    x.save();
    if (o.sombra !== 0) {
      x.shadowColor = o.corSombra || "rgba(16,8,44,0.42)";
      x.shadowBlur = (o.sombra || 5) * 1.2;
      x.shadowOffsetY = o.sombra || 5;
      x.shadowOffsetX = (o.sombra || 5) * 0.4;
    }
    x.fillStyle = cor;
    x.fill(p);
    x.restore();
    if (o.luz !== 0) {
      x.save();
      x.clip(p);
      x.strokeStyle = "rgba(255,255,255," + (o.luz || 0.3) + ")";
      x.lineWidth = o.fio || 3;
      x.translate(1.2, 1.6);
      x.stroke(p);
      x.restore();
    }
  }

  function elipse(cx, cy, rx, ry, giro) {
    const p = new Path2D();
    p.ellipse(cx, cy, rx, ry, giro || 0, 0, TAU);
    return p;
  }

  function degrade(x, x0, y0, x1, y1, cores) {
    const g = x.createLinearGradient(x0, y0, x1, y1);
    cores.forEach((c, i) => g.addColorStop(i / (cores.length - 1), c));
    return g;
  }

  // ---------- Atlas: todos os recortes numa folha só ----------

  const ATLAS_L = 4096;
  const ATLAS_A = 2048;
  const atlas = criarTela(ATLAS_L, ATLAS_A);
  const atlasX = atlas.getContext("2d");
  const S = {};
  let fitaX = 0;
  let fitaY = 0;
  let fitaA = 0;

  function guardar(nome, imagem) {
    const l = imagem.width;
    const a = imagem.height;
    const folga = 10;
    if (fitaX + l + folga * 2 > ATLAS_L) {
      fitaX = 0;
      fitaY += fitaA;
      fitaA = 0;
    }
    atlasX.drawImage(imagem, fitaX + folga, fitaY + folga);
    S[nome] = {
      u: (fitaX + folga) / ATLAS_L,
      v: (fitaY + folga) / ATLAS_A,
      du: l / ATLAS_L,
      dv: a / ATLAS_A,
      prop: a / l
    };
    fitaX += l + folga * 2;
    fitaA = Math.max(fitaA, a + folga * 2);
    if (fitaY + fitaA > ATLAS_A) {
      console.warn("Atlas cheio em", nome);
    }
  }

  function pintar(nome, l, a, desenho, tinta, manter) {
    const c = criarTela(l, a);
    const x = c.getContext("2d");
    x.lineCap = "round";
    x.lineJoin = "round";
    desenho(x, l, a);
    if (tinta) {
      molhar(x, l, a, tinta);
    }
    guardar(nome, c);
    if (manter) {
      return c;
    }
    soltar(c);
    return null;
  }

  // ---------- Galhos ----------

  // Um ramo com agulhas recortadas, crescendo para baixo
  function ramo(comprimento, largura, dentes) {
    const p = new Path2D();
    p.moveTo(0, 0);
    for (let i = 0; i < dentes; i++) {
      const t = (i + 0.35) / dentes;
      const perfil = Math.sin(Math.PI * (0.2 + t * 0.75));
      p.lineTo(largura * perfil, comprimento * (t + 0.13));
      p.lineTo(largura * 0.24 * (1 - t), comprimento * (t + 0.09));
    }
    p.lineTo(0, comprimento);
    for (let i = dentes - 1; i >= 0; i--) {
      const t = (i + 0.35) / dentes;
      const perfil = Math.sin(Math.PI * (0.2 + t * 0.75));
      p.lineTo(-largura * 0.24 * (1 - t), comprimento * (t + 0.09));
      p.lineTo(-largura * perfil, comprimento * (t + 0.13));
    }
    p.closePath();
    return p;
  }

  const verdes = ["#0f3a33", "#14493c", "#1a5a46", "#237052", "#2f8560"];

  function desenharGalho(x, l, variante, dourado) {
    const g = sorteador(77 + variante * 31);
    const angulos = [-1.16, 1.12, -0.84, 0.86, -0.54, 0.52, -0.25, 0.27, 0.02];
    angulos.forEach((angulo, i) => {
      const comprimento = l * (0.6 + g() * 0.14 + (i > 5 ? 0.12 : 0));
      x.save();
      x.translate(l / 2, 14);
      x.rotate(angulo + (g() - 0.5) * 0.12);
      const p = ramo(comprimento, l * 0.105, 8);
      if (dourado) {
        x.strokeStyle = "#ffd88a";
        x.lineWidth = 2.6;
        x.stroke(p);
      } else {
        recorte(x, p, verdes[Math.min(4, Math.floor(i / 2) + (g() > 0.6 ? 1 : 0))], {
          sombra: 7,
          corSombra: "rgba(2,14,26,0.55)",
          luz: 0.2,
          fio: 2.4
        });
        x.strokeStyle = "rgba(190,235,190,0.26)";
        x.lineWidth = 2;
        x.beginPath();
        x.moveTo(0, comprimento * 0.12);
        x.lineTo(0, comprimento * 0.9);
        x.stroke();
        // Um pouco de neve nas pontas
        if (g() > 0.35) {
          x.fillStyle = "rgba(226,232,255,0.85)";
          x.beginPath();
          x.ellipse((g() - 0.5) * 14, comprimento * (0.5 + g() * 0.3), l * 0.028, l * 0.014, 0, 0, TAU);
          x.fill();
        }
      }
      x.restore();
    });
  }

  // ---------- Estrela, lua e flocos ----------

  function desenharEstrela(x, l) {
    const c = l / 2;
    const fora = l * 0.47;
    const dentro = l * 0.205;
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i * TAU) / 5;
      const ponta = [c + Math.cos(a) * fora, c + Math.sin(a) * fora];
      const antes = [c + Math.cos(a - Math.PI / 5) * dentro, c + Math.sin(a - Math.PI / 5) * dentro];
      const depois = [c + Math.cos(a + Math.PI / 5) * dentro, c + Math.sin(a + Math.PI / 5) * dentro];
      const faces = [
        [antes, "#fff0bf", "#ffd477"],
        [depois, "#f0ae48", "#d98f33"]
      ];
      faces.forEach((f) => {
        x.beginPath();
        x.moveTo(c, c);
        x.lineTo(f[0][0], f[0][1]);
        x.lineTo(ponta[0], ponta[1]);
        x.closePath();
        x.fillStyle = degrade(x, c, c, ponta[0], ponta[1], [f[1], f[2]]);
        x.fill();
        x.strokeStyle = "rgba(255,248,220,0.75)";
        x.lineWidth = 1.6;
        x.stroke();
      });
    }
  }

  function desenharBrilho(x, l, meio) {
    const c = l / 2;
    const g = x.createRadialGradient(c, c, 0, c, c, c);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(meio, "rgba(255,255,255,0.42)");
    g.addColorStop(meio * 2.4, "rgba(255,255,255,0.12)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = g;
    x.fillRect(0, 0, l, l);
  }

  function desenharRaios(x, l) {
    const c = l / 2;
    x.translate(c, c);
    for (let i = 0; i < 28; i++) {
      const longo = i % 7 === 0 ? 1 : entre(0.36, 0.7);
      x.save();
      x.rotate((i * TAU) / 28 + entre(-0.04, 0.04));
      const g = x.createLinearGradient(0, 0, 0, -c * longo);
      g.addColorStop(0, "rgba(255,255,255,0.5)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      x.fillStyle = g;
      x.beginPath();
      x.moveTo(-l * 0.012, 0);
      x.lineTo(0, -c * longo);
      x.lineTo(l * 0.012, 0);
      x.fill();
      x.restore();
    }
  }

  function desenharFloco(x, l, tipo) {
    const c = l / 2;
    x.translate(c, c);
    x.strokeStyle = "#ffffff";
    x.lineWidth = l * 0.05;
    for (let i = 0; i < 6; i++) {
      x.save();
      x.rotate((i * TAU) / 6);
      x.beginPath();
      x.moveTo(0, 0);
      x.lineTo(0, -c * 0.86);
      const marcas = tipo ? [0.36, 0.62] : [0.5];
      marcas.forEach((m) => {
        x.moveTo(0, -c * m);
        x.lineTo(c * 0.24, -c * (m + 0.2));
        x.moveTo(0, -c * m);
        x.lineTo(-c * 0.24, -c * (m + 0.2));
      });
      x.stroke();
      x.restore();
    }
  }

  function caminhoCoracao(cx, cy, t) {
    const p = new Path2D();
    p.moveTo(cx, cy + t * 0.9);
    p.bezierCurveTo(cx - t * 1.5, cy - t * 0.1, cx - t * 1.02, cy - t * 1.15, cx, cy - t * 0.4);
    p.bezierCurveTo(cx + t * 1.02, cy - t * 1.15, cx + t * 1.5, cy - t * 0.1, cx, cy + t * 0.9);
    p.closePath();
    return p;
  }

  function desenharSelo(x, l) {
    const c = l / 2;
    const p = new Path2D();
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * TAU;
      const r = c * (0.86 + 0.06 * Math.sin(a * 5 + 1) + 0.035 * Math.sin(a * 9));
      p.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r);
    }
    recorte(x, p, "#a52a3c", { sombra: 4, luz: 0.35 });
    x.strokeStyle = "rgba(70,6,26,0.45)";
    x.lineWidth = l * 0.035;
    x.stroke(elipse(c, c, c * 0.62, c * 0.62));
    recorte(x, caminhoCoracao(c, c * 1.02, c * 0.32), "#c4485a", { sombra: 2, luz: 0.5 });
  }

  function desenharCarta(x, l, a) {
    const m = 8;
    const corpo = new Path2D();
    corpo.rect(m, m, l - m * 2, a - m * 2);
    recorte(x, corpo, "#f8ebd3", { sombra: 5, luz: 0.6 });
    recorte(x, "M" + m + " " + (a - m) + "L" + l * 0.47 + " " + a * 0.52 + "L" + m + " " + m + "Z", "#f1e0c3", { sombra: 0 });
    recorte(x, "M" + (l - m) + " " + (a - m) + "L" + l * 0.53 + " " + a * 0.52 + "L" + (l - m) + " " + m + "Z", "#eddab9", { sombra: 0 });
    recorte(x, "M" + m + " " + m + "L" + (l - m) + " " + m + "L" + l / 2 + " " + a * 0.62 + "Z", "#f5e5c8", { sombra: 5, luz: 0.7 });
    x.save();
    x.translate(l / 2 - 32, a * 0.6 - 32);
    desenharSelo(x, 64);
    x.restore();
  }

  // ---------- Trenó e renas ----------

  function desenharTreno(x) {
    // Patins
    x.strokeStyle = "#e9b765";
    x.lineWidth = 9;
    x.stroke(new Path2D("M70 318C180 334 400 336 520 314 566 304 578 262 548 250"));
    x.lineWidth = 7;
    x.stroke(new Path2D("M170 324V282M330 326V286M440 322V280"));
    // Saco de presentes
    recorte(x, "M96 196C40 120 70 58 132 52 130 34 168 30 172 50 236 58 262 130 226 204Z", "#7d5a94", { sombra: 8 });
    recorte(x, "M126 54C140 66 164 64 178 52L172 74C158 80 142 80 130 74Z", "#e9b765", { sombra: 2 });
    recorte(x, "M62 126 104 92 134 132 92 168Z", "#f2c879", { sombra: 5 });
    recorte(x, "M196 78 238 88 228 130 186 120Z", "#8fb7c9", { sombra: 5 });
    // Papai Noel
    recorte(x, "M258 214C250 148 280 112 330 112 384 112 408 156 404 222Z", "#a52a3c", { sombra: 8 });
    recorte(x, "M266 196C310 212 360 212 402 198L404 222 260 222Z", "#3a2350", { sombra: 0 });
    recorte(x, elipse(334, 92, 34, 34), "#f0bf9f", { sombra: 4 });
    recorte(x, "M298 92C296 150 326 172 346 170 380 166 384 120 370 92 358 112 322 116 298 92Z", "#fffaf0", { sombra: 4 });
    recorte(x, "M298 82C288 30 330 10 356 26 340 24 330 34 372 74Z", "#a52a3c", { sombra: 4 });
    recorte(x, "M294 78C318 64 350 62 374 70L376 84C350 78 320 80 298 92Z", "#fffaf0", { sombra: 3 });
    recorte(x, elipse(360, 26, 12, 12), "#fffaf0", { sombra: 2 });
    x.fillStyle = "#3a2350";
    x.fill(elipse(348, 92, 4, 5));
    recorte(x, elipse(364, 101, 7, 6), "#e59a86", { sombra: 0 });
    // Braço com a rédea
    recorte(x, "M340 138C380 138 412 146 440 142L444 168C410 178 372 178 338 170Z", "#b8364a", { sombra: 5 });
    recorte(x, elipse(446, 156, 17, 14), "#fffaf0", { sombra: 3 });
    // Casco do trenó
    const casco = "M52 118C66 170 60 214 88 252 116 286 180 292 270 292H430C500 292 528 250 536 196 506 212 470 204 446 214 380 236 220 240 160 214 116 194 92 160 52 118Z";
    recorte(x, casco, degrade(x, 0, 140, 0, 300, ["#5a3a90", "#33215f"]), { sombra: 9, luz: 0.4, fio: 5 });
    x.strokeStyle = "#ffd27a";
    x.lineWidth = 5;
    x.stroke(new Path2D("M78 176C104 244 160 268 270 270H420C470 268 500 246 514 218"));
    x.lineWidth = 3.4;
    x.stroke(new Path2D("M190 256C200 226 232 226 236 250M280 260C290 230 322 230 326 254M370 258C380 230 410 228 416 250"));
  }

  function desenharRena(x, passo) {
    const pelo = "#a8734c";
    const escuro = "#7c4f38";
    x.strokeStyle = escuro;
    x.lineWidth = 13;
    const pernasTras = passo
      ? "M92 176C76 206 56 214 34 208M214 170C240 190 262 190 286 176"
      : "M92 176C100 206 96 226 112 244M214 170C214 204 232 218 224 244";
    x.stroke(new Path2D(pernasTras));
    x.strokeStyle = pelo;
    x.lineWidth = 15;
    const pernasFrente = passo
      ? "M116 180C96 212 78 232 52 236M196 178C226 204 250 210 278 206"
      : "M116 180C122 208 140 224 136 250M196 178C192 208 206 226 246 222";
    x.stroke(new Path2D(pernasFrente));
    recorte(x, "M56 124C46 116 42 104 50 96 62 100 66 112 66 124Z", "#fff1df", { sombra: 2 });
    recorte(x, "M62 156C56 112 110 106 158 112 196 114 210 92 226 66L262 84C254 126 246 180 200 190 150 200 74 196 62 156Z", pelo, { sombra: 7 });
    recorte(x, "M100 182C130 196 178 194 204 184 176 176 130 174 100 182Z", "#e2bd98", { sombra: 0 });
    // Galhada
    x.strokeStyle = "#e9cf9f";
    x.lineWidth = 7;
    x.stroke(new Path2D("M244 48C232 26 214 22 204 8M230 28C222 30 212 30 204 34M256 46C258 24 274 18 280 4M262 26C272 28 282 26 290 30"));
    // Cabeça
    recorte(x, "M222 62C226 40 262 38 278 56 294 62 316 70 314 86 308 100 280 98 262 96 238 96 218 84 222 62Z", pelo, { sombra: 5 });
    recorte(x, "M228 52C212 44 204 48 200 56 210 66 222 66 230 62Z", escuro, { sombra: 2 });
    x.fillStyle = "#2a1533";
    x.fill(elipse(268, 66, 5, 6));
    recorte(x, elipse(312, 80, 9, 8), "#a52a3c", { sombra: 0 });
    // Coleira
    x.strokeStyle = "#a52a3c";
    x.lineWidth = 10;
    x.stroke(new Path2D("M208 98C222 116 242 118 256 104"));
    x.fillStyle = "#ffd27a";
    x.fill(elipse(236, 120, 8, 8));
  }

  // ---------- Presentes ----------

  const papeis = [
    { base: "#3d2f86", lado: "#2a2064", fita: "#ffd27a" },
    { base: "#2d7a68", lado: "#1d5a4e", fita: "#fbe6c0" },
    { base: "#f1dbb4", lado: "#d8bb8b", fita: "#a52a3c" },
    { base: "#e79aae", lado: "#c87590", fita: "#fff4e0" }
  ];

  function desenharTema(x, tema, t) {
    x.save();
    x.scale(t / 200, t / 200);
    if (tema === "roda") {
      x.strokeStyle = "#7d5a94";
      x.lineWidth = 9;
      x.stroke(new Path2D("M100 92 58 192M100 92 142 192M44 192H156"));
      x.strokeStyle = "#ffd27a";
      x.lineWidth = 6;
      x.stroke(elipse(100, 90, 68, 68));
      x.lineWidth = 3;
      x.stroke(elipse(100, 90, 54, 54));
      for (let i = 0; i < 8; i++) {
        const a = (i * TAU) / 8 + 0.2;
        x.beginPath();
        x.moveTo(100, 90);
        x.lineTo(100 + Math.cos(a) * 68, 90 + Math.sin(a) * 68);
        x.stroke();
      }
      const cores = ["#f3b5c0", "#8fb7c9", "#fbe6c0", "#a52a3c"];
      for (let i = 0; i < 8; i++) {
        const a = (i * TAU) / 8 + 0.2;
        const px = 100 + Math.cos(a) * 68;
        const py = 90 + Math.sin(a) * 68;
        recorte(x, "M" + (px - 12) + " " + py + "h24l-4 17h-16z", cores[i % 4], { sombra: 2, luz: 0.5 });
      }
      recorte(x, elipse(100, 90, 11, 11), "#ffd27a", { sombra: 2 });
    }
    if (tema === "resort") {
      recorte(x, "M8 188C40 150 150 146 194 188Z", "#4d9a72", { sombra: 3 });
      // Araucária
      recorte(x, "M154 64h9l4 116h-17z", "#8a5a44", { sombra: 3 });
      recorte(x, "M112 62C126 78 146 74 158 66 172 76 190 76 202 60 186 58 174 50 158 52 142 48 126 58 112 62Z", "#1a5a46", { sombra: 3 });
      recorte(x, "M122 40C134 52 148 50 158 44 170 52 184 50 194 38 180 36 170 30 158 30 146 30 134 36 122 40Z", "#237052", { sombra: 3 });
      // Chalé
      recorte(x, "M30 112H118V176H30Z", "#f6dfb8", { sombra: 4 });
      recorte(x, "M16 118 74 58 132 118 118 122 74 78 30 122Z", "#a5594a", { sombra: 5 });
      recorte(x, "M62 136h24v40h-24z", "#7d5a94", { sombra: 0 });
      recorte(x, "M38 130h16v18h-16zM94 130h16v18h-16z", "#ffd27a", { sombra: 0 });
      recorte(x, "M20 184C50 170 110 170 136 184 110 196 46 196 20 184Z", "#8fd0dc", { sombra: 0, luz: 0.8 });
    }
    if (tema === "onibus") {
      recorte(x, "M12 74C12 58 22 50 38 50H160C180 50 190 72 192 102V144C192 150 188 154 182 154H20C15 154 12 150 12 144Z", "#8fb7c9", { sombra: 5 });
      recorte(x, "M12 118H192V136H12Z", "#fbe6c0", { sombra: 0 });
      recorte(x, "M22 66h28v34h-28zM57 66h28v34h-28zM92 66h28v34h-28z", "#33276e", { sombra: 0, luz: 0.5 });
      recorte(x, "M128 66H158C172 68 178 84 181 106H128Z", "#4a3f8e", { sombra: 0, luz: 0.6 });
      recorte(x, elipse(52, 154, 18, 18), "#2a1f4e", { sombra: 3 });
      recorte(x, elipse(52, 154, 8, 8), "#e6d2b3", { sombra: 0 });
      recorte(x, elipse(150, 154, 18, 18), "#2a1f4e", { sombra: 3 });
      recorte(x, elipse(150, 154, 8, 8), "#e6d2b3", { sombra: 0 });
      recorte(x, elipse(188, 126, 5, 7), "#ffd27a", { sombra: 0 });
      recorte(x, "M34 50V38H92V50Z", "#a5594a", { sombra: 3 });
      recorte(x, "M100 50V34H132V50Z", "#f1c36d", { sombra: 3 });
    }
    if (tema === "porquinho") {
      recorte(x, "M44 74C28 42 42 22 74 46ZM156 74C172 42 158 22 126 46Z", "#e794a6", { sombra: 3 });
      recorte(x, elipse(100, 104, 74, 66), "#f3b5c0", { sombra: 5 });
      recorte(x, elipse(100, 122, 34, 25), "#e58ba0", { sombra: 3 });
      x.fillStyle = "#7c3350";
      x.fill(elipse(88, 122, 5, 8));
      x.fill(elipse(112, 122, 5, 8));
      x.fillStyle = "#2a1533";
      x.fill(elipse(66, 92, 8, 9));
      x.fill(elipse(134, 92, 8, 9));
      x.fillStyle = "#ffffff";
      x.fill(elipse(69, 89, 3, 3));
      x.fill(elipse(137, 89, 3, 3));
    }
    x.restore();
  }

  function desenharCaixa(x, l, a, i) {
    const c = papeis[i];
    recorte(x, "M22 14H" + (l - 22) + "L" + (l - 30) + " " + (a - 12) + "H30Z", degrade(x, 0, 0, l, 0, [c.base, c.base, c.lado]), { sombra: 7, luz: 0.3 });
    recorte(x, "M" + (l / 2 - 15) + " 14h30v" + (a - 27) + "h-30z", c.fita, { sombra: 3 });
    // Etiqueta com o detalhe do tema
    recorte(x, elipse(l / 2, a * 0.56, 66, 66), "#fff7e6", { sombra: 5, luz: 0.8 });
    x.save();
    x.translate(l / 2 - 49, a * 0.56 - 50);
    desenharTema(x, D.bilhetes[i].tema, 98);
    x.restore();
  }

  function desenharTampa(x, l, a, i) {
    const c = papeis[i];
    const m = l / 2;
    recorte(x, "M" + m + " 66C" + (m - 70) + " 74 " + (m - 92) + " 22 " + (m - 50) + " 12 " + (m - 18) + " 8 " + m + " 40 " + m + " 66Z", c.fita, { sombra: 4 });
    recorte(x, "M" + m + " 66C" + (m + 70) + " 74 " + (m + 92) + " 22 " + (m + 50) + " 12 " + (m + 18) + " 8 " + m + " 40 " + m + " 66Z", c.fita, { sombra: 4 });
    recorte(x, elipse(m, 58, 14, 13), c.fita, { sombra: 4 });
    recorte(x, "M8 66H" + (l - 8) + "V" + (a - 10) + "H8Z", degrade(x, 0, 0, l, 0, [c.base, c.base, c.lado]), { sombra: 6, luz: 0.45 });
    recorte(x, "M" + (m - 15) + " 66h30v" + (a - 76) + "h-30z", c.fita, { sombra: 0 });
  }

  // ---------- Porquinhos de pelúcia ----------

  // Provisórios: desenhados a partir das fotos da família.
  // tipo: qual pelúcia; x e z: lugar na neve; l: largura
  const porquinhos = [
    { tipo: "creme", corpo: "#f3e4d2", claro: "#fff6ea", sombra: "#d9bfa6", orelha: "#efcdb6", x: -76, z: 488, l: 62 },
    { tipo: "creme", corpo: "#efd3cb", claro: "#fdeae4", sombra: "#cfa39b", orelha: "#eab6ac", x: 75, z: 504, l: 63, vira: true },
    { tipo: "almofada", corpo: "#f6b4c1", claro: "#ffdbe2", sombra: "#dd8fa2", orelha: "#ee8fa6", x: 2, z: 474, l: 50 },
    { tipo: "croche", corpo: "#f0a4b0", claro: "#fbccd3", sombra: "#d27f92", orelha: "#e58ca0", x: -36, z: 522, l: 40 },
    { tipo: "olhudo", corpo: "#f5cdd3", claro: "#ffeef0", sombra: "#d3a2ae", orelha: "#f08d9b", x: 45, z: 522, l: 39 },
    { tipo: "croche", corpo: "#f3b0ba", claro: "#fdd6db", sombra: "#d68a9b", orelha: "#e996a8", x: 18, z: 540, l: 28 },
    { tipo: "pao", corpo: "#fac3d0", claro: "#fff4f2", sombra: "#e39bb0", orelha: "#ee3d8c", x: -66, z: 546, l: 42, meio: 0.42 }
  ];

  const TINTA = "#1c0f2a";

  function desenharGorro(x, cx, cy, t) {
    x.save();
    x.translate(cx, cy);
    x.scale(t, t);
    x.translate(-140, -92);
    recorte(x, "M84 84C84 34 126 4 172 14 206 20 226 44 236 74 214 56 200 52 192 56 200 66 202 76 202 86Z", "#a52a3c", { sombra: 5 });
    recorte(x, "M74 82C108 62 172 62 208 82 214 98 204 106 194 102 160 88 122 88 88 102 76 104 70 94 74 82Z", "#fffaf0", { sombra: 4 });
    recorte(x, elipse(238, 80, 17, 17), "#fffaf0", { sombra: 4 });
    x.restore();
  }

  function desenharOlhos(x, xs, y, raio, fechado) {
    xs.forEach((ox) => {
      if (fechado) {
        x.strokeStyle = TINTA;
        x.lineWidth = Math.max(4, raio * 0.45);
        x.beginPath();
        x.arc(ox, y - raio * 0.5, raio * 1.1, 0.35, Math.PI - 0.35);
        x.stroke();
        return;
      }
      x.fillStyle = TINTA;
      x.fill(elipse(ox, y, raio, raio * 1.08));
      x.fillStyle = "#ffffff";
      x.fill(elipse(ox + raio * 0.32, y - raio * 0.4, raio * 0.32, raio * 0.32));
    });
  }

  // Pelo curto, sobre o que já foi pintado
  function pelinhos(x, quantos, comprimento, forca) {
    x.save();
    x.globalCompositeOperation = "source-atop";
    x.strokeStyle = "rgba(255,255,255," + forca + ")";
    x.lineWidth = 2;
    for (let i = 0; i < quantos; i++) {
      const lx = entre(10, 270);
      const ly = entre(50, 330);
      x.beginPath();
      x.moveTo(lx, ly);
      x.lineTo(lx + entre(-3, 3), ly + entre(0.6, 1) * comprimento);
      x.stroke();
    }
    x.restore();
  }

  // Os dois cremes: deitados, patas para a frente, focinho com aro costurado
  function desenharCreme(x, p, fechado) {
    const costura = p.sombra;
    // Rabinho e lombo atrás da cabeça
    x.strokeStyle = p.corpo;
    x.lineWidth = 11;
    x.stroke(new Path2D("M232 176C254 170 250 150 262 154 272 158 264 170 256 164"));
    recorte(x, elipse(150, 222, 98, 76), p.corpo, { sombra: 6 });
    recorte(x, elipse(238, 284, 34, 26, 0.3), p.corpo, { sombra: 5 });
    recorte(x, elipse(40, 286, 30, 24, -0.3), p.corpo, { sombra: 5 });
    // Orelhas grandes, dobradas para os lados
    recorte(x, "M74 112C44 104 22 72 10 50 2 32 22 24 42 34 72 46 98 70 106 92Z", p.corpo, { sombra: 6 });
    recorte(x, "M74 102C52 94 32 68 22 50 34 42 66 62 88 86Z", p.orelha, { sombra: 0, luz: 0.15 });
    recorte(x, "M206 112C238 106 262 88 274 66 282 48 264 38 242 44 212 50 184 70 176 92Z", p.corpo, { sombra: 6 });
    recorte(x, "M206 102C230 96 252 80 262 62 248 54 214 66 194 86Z", p.orelha, { sombra: 0, luz: 0.15 });
    // Cabeça
    recorte(x, "M140 62C204 62 236 108 232 164 230 222 190 258 140 258 90 258 50 222 48 164 44 108 76 62 140 62Z", p.corpo, { sombra: 8, luz: 0.5 });
    // Costura da testa e rugas do focinho
    x.strokeStyle = costura;
    x.lineWidth = 2.4;
    x.stroke(new Path2D("M140 64V142M66 142C96 128 184 128 214 142"));
    x.globalAlpha = 0.6;
    x.stroke(new Path2D("M76 172C82 200 92 220 108 236M66 184C72 206 80 220 90 230M204 172C198 200 188 220 172 236M214 184C208 206 200 220 190 230"));
    x.globalAlpha = 1;
    // Focinho: aro saliente e disco com duas costuras
    recorte(x, "M140 146C174 144 194 166 192 192 190 222 166 240 140 240 114 240 90 222 88 192 86 166 106 148 140 146Z", p.claro, { sombra: 6, luz: 0.7 });
    recorte(x, "M140 160C164 156 180 172 178 192 176 214 158 226 140 230 122 226 104 214 102 192 100 172 116 156 140 160Z", p.orelha, { sombra: 0, luz: 0.3 });
    x.strokeStyle = p.sombra;
    x.lineWidth = 3;
    x.stroke(new Path2D("M140 160C164 156 180 172 178 192 176 214 158 226 140 230 122 226 104 214 102 192 100 172 116 156 140 160Z"));
    x.strokeStyle = TINTA;
    x.lineWidth = 4.6;
    x.stroke(new Path2D("M130 184 132 204M149 184 149 204"));
    desenharOlhos(x, [76, 204], 130, 13, fechado);
    // Patas da frente com casco de dois dedos
    [[78, 0.14], [202, -0.14]].forEach((pata) => {
      x.save();
      x.translate(pata[0], 286);
      x.rotate(pata[1]);
      recorte(x, "M-30-46C-14-58 16-58 30-46 38-14 40 14 34 30 26 42 8 42 2 30 0 24 0 24-2 30-8 42-28 42-34 30-40 14-38-14-30-46Z", p.corpo, { sombra: 6, luz: 0.5 });
      x.strokeStyle = costura;
      x.lineWidth = 3;
      x.stroke(new Path2D("M0 32C2 20-2 12 0 2M-36-6C-16 2 16 2 36-6"));
      x.restore();
    });
    pelinhos(x, 240, 7, 0.2);
  }

  // Os de crochê: cabeça redonda, focinho largo e escuro, bracinhos abertos
  function desenharCroche(x, p, fechado) {
    const rosa = "#d85f84";
    recorte(x, elipse(92, 304, 34, 25, -0.3), p.corpo, { sombra: 5 });
    recorte(x, elipse(188, 304, 34, 25, 0.3), p.corpo, { sombra: 5 });
    recorte(x, elipse(80, 312, 18, 14, -0.3), rosa, { sombra: 0 });
    recorte(x, elipse(200, 312, 18, 14, 0.3), rosa, { sombra: 0 });
    recorte(x, elipse(66, 236, 38, 17, 0.42), p.corpo, { sombra: 5 });
    recorte(x, elipse(214, 236, 38, 17, -0.42), p.corpo, { sombra: 5 });
    recorte(x, elipse(140, 254, 62, 60), p.corpo, { sombra: 6 });
    recorte(x, elipse(66, 84, 28, 26), p.corpo, { sombra: 5 });
    recorte(x, elipse(214, 84, 28, 26), p.corpo, { sombra: 5 });
    recorte(x, elipse(66, 86, 14, 13), p.orelha, { sombra: 0 });
    recorte(x, elipse(214, 86, 14, 13), p.orelha, { sombra: 0 });
    recorte(x, elipse(140, 142, 88, 74), p.corpo, { sombra: 7, luz: 0.4 });
    recorte(x, elipse(140, 168, 46, 21), rosa, { sombra: 4, luz: 0.4 });
    // Carreiras de pontos
    x.save();
    x.globalCompositeOperation = "source-atop";
    x.lineWidth = 3.4;
    for (let ly = 62; ly < 330; ly += 13) {
      for (let lx = 14; lx < 270; lx += 15) {
        const fora = (ly / 13) % 2 < 1 ? 7 : 0;
        x.strokeStyle = "rgba(255,255,255,0.4)";
        x.beginPath();
        x.moveTo(lx + fora, ly);
        x.quadraticCurveTo(lx + fora + 5, ly + 9, lx + fora + 10, ly);
        x.stroke();
        x.strokeStyle = "rgba(150,50,86,0.17)";
        x.beginPath();
        x.moveTo(lx + fora, ly + 4);
        x.quadraticCurveTo(lx + fora + 5, ly + 13, lx + fora + 10, ly + 4);
        x.stroke();
      }
    }
    x.restore();
    x.fillStyle = "#9c2f58";
    x.fill(elipse(126, 168, 5, 6));
    x.fill(elipse(154, 168, 5, 6));
    desenharOlhos(x, [84, 196], 140, 11, fechado);
  }

  // O de olhos azuis: peludo, com manchas cinza
  function desenharOlhudo(x, p, fechado) {
    recorte(x, elipse(88, 308, 38, 22, -0.1), p.corpo, { sombra: 5 });
    recorte(x, elipse(192, 308, 38, 22, 0.1), p.corpo, { sombra: 5 });
    recorte(x, elipse(140, 262, 68, 58), p.corpo, { sombra: 6 });
    recorte(x, elipse(192, 256, 24, 32, 0.2), "#b7afbd", { sombra: 0, luz: 0.1 });
    recorte(x, elipse(100, 292, 17, 30, 0.1), p.corpo, { sombra: 4 });
    recorte(x, elipse(180, 292, 17, 30, -0.1), p.corpo, { sombra: 4 });
    recorte(x, "M64 108C36 88 30 52 38 32 66 36 96 56 104 84Z", p.corpo, { sombra: 5 });
    recorte(x, "M66 98C48 80 42 58 48 46 68 52 86 66 92 82Z", p.orelha, { sombra: 0 });
    recorte(x, "M216 108C244 88 250 52 242 32 214 36 184 56 176 84Z", p.corpo, { sombra: 5 });
    recorte(x, "M214 98C232 80 238 58 232 46 212 52 194 66 188 82Z", p.orelha, { sombra: 0 });
    const cabeca = elipse(140, 150, 88, 82);
    recorte(x, cabeca, p.corpo, { sombra: 7, luz: 0.5 });
    x.save();
    x.clip(cabeca);
    x.fillStyle = "#b7afbd";
    x.fill(elipse(202, 116, 46, 50, 0.3));
    x.fill(elipse(66, 176, 24, 40, 0.2));
    x.restore();
    pelinhos(x, 420, 13, 0.34);
    recorte(x, elipse(140, 204, 30, 21), "#f3909c", { sombra: 4, luz: 0.6 });
    x.fillStyle = "#b8405e";
    x.fill(elipse(130, 205, 4, 5));
    x.fill(elipse(150, 205, 4, 5));
    if (!fechado) {
      [92, 188].forEach((ox) => {
        recorte(x, elipse(ox, 156, 31, 32), "#3fa3cf", { sombra: 3, luz: 0.9 });
      });
    }
    desenharOlhos(x, [92, 188], 156, fechado ? 20 : 23, fechado);
  }

  // A almofada: corpo roliço e olhos brilhantes
  function desenharAlmofada(x, p, fechado) {
    recorte(x, elipse(92, 308, 26, 20), p.corpo, { sombra: 5 });
    recorte(x, elipse(188, 308, 26, 20), p.corpo, { sombra: 5 });
    recorte(x, "M76 88 62 38C88 40 112 56 122 74Z", p.orelha, { sombra: 5 });
    recorte(x, "M204 88 218 38C192 40 168 56 158 74Z", p.orelha, { sombra: 5 });
    recorte(x, "M140 64C212 64 244 112 246 178 248 256 216 308 140 308 64 308 32 256 34 178 36 112 68 64 140 64Z", p.corpo, { sombra: 8, luz: 0.5 });
    recorte(x, elipse(140, 262, 62, 38), p.claro, { sombra: 0, luz: 0.2 });
    x.fillStyle = "rgba(232,88,124,0.34)";
    x.fill(elipse(64, 196, 20, 13));
    x.fill(elipse(216, 196, 20, 13));
    recorte(x, elipse(140, 186, 30, 21), "#ee8ba3", { sombra: 4, luz: 0.5 });
    x.fillStyle = "#a83c5e";
    x.fill(elipse(130, 186, 4, 7));
    x.fill(elipse(150, 186, 4, 7));
    x.strokeStyle = "#a83c5e";
    x.lineWidth = 4;
    x.stroke(new Path2D("M126 218C132 226 148 226 154 218"));
    desenharOlhos(x, [84, 196], 158, 20, fechado);
    if (!fechado) {
      x.fillStyle = "#ffffff";
      x.fill(elipse(77, 168, 4.5, 4.5));
      x.fill(elipse(189, 168, 4.5, 4.5));
    }
    pelinhos(x, 140, 6, 0.16);
  }

  // O gordinho deitado: largo, costas brancas, orelhas e focinho pink
  function desenharPao(x, p, fechado) {
    const lilas = "#c65fae";
    // Costas brancas aparecendo por trás
    recorte(x, "M140 128C214 126 270 168 270 228 270 282 226 306 140 306 54 306 10 282 10 228 10 168 66 126 140 128Z", p.claro, { sombra: 7 });
    // Orelhas redondas, dobradas, com avesso branco
    [1, -1].forEach((lado) => {
      x.save();
      x.translate(140 - lado * 84, 146);
      x.scale(lado, 1);
      x.rotate(-0.3);
      recorte(x, "M-27 14C-40-18-32-50-4-54 24-58 40-30 28 14Z", p.claro, { sombra: 5 });
      recorte(x, "M-21 16C-32-12-25-40-3-44 19-47 33-24 23 16Z", p.orelha, { sombra: 0, luz: 0.2 });
      x.strokeStyle = "rgba(150,14,80,0.5)";
      x.lineWidth = 3;
      x.stroke(new Path2D("M4-42C-2-28 2-16 10-10M-20-2C-8 4 8 4 20 0"));
      x.restore();
    });
    // Patinhas de dois dedos
    [[62, 0.16], [218, -0.16]].forEach((pata) => {
      x.save();
      x.translate(pata[0], 300);
      x.rotate(pata[1]);
      recorte(x, "M-22-16H22C28 0 30 14 22 22 14 29 4 24 0 12-4 24-14 29-22 22-30 14-28 0-22-16Z", p.corpo, { sombra: 5, luz: 0.5 });
      x.restore();
    });
    // Rosto
    recorte(x, "M140 138C208 136 260 174 260 230 260 280 218 300 140 300 62 300 20 280 20 230 20 174 72 136 140 138Z", p.corpo, { sombra: 4, luz: 0.55 });
    x.strokeStyle = p.sombra;
    x.lineWidth = 2.4;
    x.stroke(new Path2D("M140 140V174"));
    pelinhos(x, 160, 6, 0.18);
    // Bochechas bordadas
    x.fillStyle = lilas;
    x.fill(elipse(66, 240, 11, 6.5, 0.12));
    x.fill(elipse(214, 240, 11, 6.5, -0.12));
    // Focinho com bordado lilás em volta
    recorte(x, elipse(140, 232, 43, 31), lilas, { sombra: 4, luz: 0.4 });
    recorte(x, elipse(140, 232, 37, 25), p.orelha, { sombra: 0, luz: 0.2 });
    x.fillStyle = TINTA;
    x.fill(elipse(128, 231, 3.6, 5));
    x.fill(elipse(152, 231, 3.6, 5));
    // Sobrancelhas e sorriso
    x.strokeStyle = TINTA;
    x.lineWidth = 4.4;
    x.stroke(new Path2D("M85 173C91 166 100 165 106 169M195 173C189 166 180 165 174 169M126 272C133 281 147 281 154 272"));
    desenharOlhos(x, [96, 184], 199, 11.5, fechado);
  }

  function desenharPorco(x, p, fechado) {
    x.save();
    if (p.vira) {
      x.translate(280, 0);
      x.scale(-1, 1);
    }
    const desenhos = {
      creme: desenharCreme,
      croche: desenharCroche,
      olhudo: desenharOlhudo,
      almofada: desenharAlmofada,
      pao: desenharPao
    };
    desenhos[p.tipo](x, p, fechado);
    x.restore();
    if (p.tipo === "pao") {
      desenharGorro(x, 140, 138, 0.64);
      return;
    }
    desenharGorro(x, 140, p.tipo === "croche" ? 86 : 84, p.tipo === "creme" ? 0.74 : 0.84);
  }

  function desenharLua(x, l) {
    const c = l / 2;
    const p = elipse(c, c, c * 0.86, c * 0.86);
    recorte(x, p, degrade(x, 0, 0, l, l, ["#fff6dc", "#f0cfae"]), { sombra: 0, luz: 0.9, fio: 8 });
    x.save();
    x.clip(p);
    x.fillStyle = "rgba(205,150,150,0.24)";
    [[0.36, 0.38, 0.12], [0.62, 0.3, 0.07], [0.6, 0.62, 0.16], [0.32, 0.68, 0.08], [0.76, 0.5, 0.05]].forEach((m) => {
      x.fill(elipse(m[0] * l, m[1] * l, m[2] * l, m[2] * l * 0.86));
    });
    x.restore();
  }

  function montarAtlas() {
    for (let v = 0; v < 4; v++) {
      const c = pintar("galho" + v, 300, 290, (x, l) => desenharGalho(x, l, v, false), 0.5, v === 0);
      if (c) {
        const longe = borrar(c, 4);
        guardar("galhoLonge", longe);
        soltar(longe);
        soltar(c);
      }
    }
    pintar("galhoOuro", 300, 290, (x, l) => desenharGalho(x, l, 0, true));
    pintar("estrela", 420, 420, desenharEstrela, 0.35);
    pintar("raios", 512, 512, desenharRaios);
    pintar("lua", 460, 460, desenharLua, 0.6);
    pintar("treno", 600, 350, desenharTreno, 0.4);
    pintar("rena0", 330, 262, (x) => desenharRena(x, 0), 0.4);
    pintar("rena1", 330, 262, (x) => desenharRena(x, 1), 0.4);
    pintar("carta", 320, 218, desenharCarta, 0.3);
    D.bilhetes.forEach((b, i) => {
      pintar("caixa" + i, 240, 210, (x, l, a) => desenharCaixa(x, l, a, i), 0.4);
      pintar("tampa" + i, 264, 118, (x, l, a) => desenharTampa(x, l, a, i), 0.4);
      pintar("tema" + i, 220, 220, (x) => {
        x.translate(10, 6);
        desenharTema(x, b.tema, 200);
      }, 0.35);
    });
    porquinhos.forEach((p, i) => {
      pintar("porco" + i, 280, 336, (x) => desenharPorco(x, p, false), 0.3);
      pintar("pisca" + i, 280, 336, (x) => desenharPorco(x, p, true), 0.3);
    });
    pintar("brilho", 128, 128, (x, l) => desenharBrilho(x, l, 0.14));
    pintar("macio", 128, 128, (x, l) => desenharBrilho(x, l, 0.36));
    pintar("bokeh", 128, 128, (x, l) => {
      const c = l / 2;
      const g = x.createRadialGradient(c, c, 0, c, c, c * 0.92);
      g.addColorStop(0, "rgba(255,255,255,0.5)");
      g.addColorStop(0.86, "rgba(255,255,255,0.66)");
      g.addColorStop(0.94, "rgba(255,255,255,0.9)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      x.fillStyle = g;
      x.fillRect(0, 0, l, l);
    });
    pintar("floco0", 72, 72, (x, l) => desenharFloco(x, l, 0));
    pintar("floco1", 72, 72, (x, l) => desenharFloco(x, l, 1));
    pintar("ponto", 48, 48, (x, l) => {
      x.fillStyle = "#ffffff";
      x.fill(elipse(l / 2, l / 2, l * 0.36, l * 0.34));
    });
    pintar("coracao", 90, 90, (x) => recorte(x, caminhoCoracao(45, 45, 32), "#ee8296", { sombra: 3, luz: 0.6 }), 0.3);
    pintar("lampada", 44, 60, (x) => {
      recorte(x, "M22 18C36 22 38 44 22 56 6 44 8 22 22 18Z", "#fff1cf", { sombra: 0, luz: 0.8 });
      recorte(x, "M16 8h12v12h-12z", "#8d7a4a", { sombra: 0 });
    });
    pintar("tampinha", 60, 60, (x) => {
      x.strokeStyle = "#f3cf86";
      x.lineWidth = 5;
      x.stroke(elipse(30, 18, 9, 11));
      recorte(x, "M14 30C22 26 38 26 46 30L48 54H12Z", degrade(x, 10, 0, 50, 0, ["#ffe3a0", "#c98b34"]), { sombra: 0 });
    });
    pintar("tronco", 120, 200, (x) => recorte(x, "M40 0H80L92 190H28Z", degrade(x, 0, 0, 120, 0, ["#6b4550", "#3f2740"]), { sombra: 0 }), 0.5);
    pintar("fio", 32, 8, (x) => {
      x.fillStyle = "#ffffff";
      x.fillRect(0, 2, 32, 4);
    });
  }

  // ---------- Paisagem: três faixas de papel que se repetem ----------

  const FAIXA_L = 2048;
  const FAIXA_A = 1024;
  const FAIXAS = [
    { y: 0, a: 300 },
    { y: 310, a: 340 },
    { y: 660, a: 354 }
  ];

  function pintarPaisagem() {
    const c = criarTela(FAIXA_L, FAIXA_A);
    const x = c.getContext("2d");

    function morro(faixa, base, ondas, cor, neve) {
      const p = new Path2D();
      p.moveTo(-40, faixa.y + faixa.a);
      for (let px = -40; px <= FAIXA_L + 40; px += 8) {
        let y = base;
        ondas.forEach((o) => {
          y += Math.sin((px / FAIXA_L) * TAU * o[0] + o[1]) * o[2];
        });
        p.lineTo(px, faixa.y + y);
      }
      p.lineTo(FAIXA_L + 40, faixa.y + faixa.a);
      p.closePath();
      x.save();
      x.beginPath();
      x.rect(0, faixa.y, FAIXA_L, faixa.a);
      x.clip();
      recorte(x, p, cor, { sombra: 0, luz: neve, fio: 9 });
      x.restore();
    }

    function pinheiro(px, py, t, cor) {
      [px, px - FAIXA_L, px + FAIXA_L].forEach((q) => {
        if (q < -t || q > FAIXA_L + t) {
          return;
        }
        let d = "M" + q + " " + (py - t);
        for (let k = 1; k <= 4; k++) {
          d += "L" + (q + t * 0.1 * k) + " " + (py - t + t * 0.24 * k);
          d += "L" + (q + t * 0.055 * k) + " " + (py - t + t * 0.23 * k);
        }
        d += "V" + py + "H" + (q - 4);
        for (let k = 4; k >= 1; k--) {
          d += "L" + (q - t * 0.055 * k) + " " + (py - t + t * 0.23 * k);
          d += "L" + (q - t * 0.1 * k) + " " + (py - t + t * 0.24 * k);
        }
        recorte(x, d + "Z", cor, { sombra: 3, luz: 0.24 });
      });
    }

    // Montanhas ao longe
    morro(FAIXAS[0], 150, [[3, 0.4, 62], [7, 1.2, 26], [13, 0, 9]], degrade(x, 0, 40, 0, 300, ["#8a78c4", "#6d5aa8"]), 0.5);
    morro(FAIXAS[0], 214, [[4, 2, 34], [9, 0.6, 16]], degrade(x, 0, 150, 0, 300, ["#6b57a4", "#57468f"]), 0.35);

    // Vila com a roda gigante
    const y1 = FAIXAS[1].y;
    morro(FAIXAS[1], 214, [[2, 1, 30], [5, 0.2, 14]], degrade(x, 0, y1 + 150, 0, y1 + 340, ["#a79ad8", "#7f70bb"]), 0.7);
    for (let i = 0; i < 26; i++) {
      pinheiro(entre(0, FAIXA_L), y1 + entre(214, 268), entre(46, 88), i % 2 ? "#33306f" : "#3d3a7e");
    }
    const rx = 1370;
    const ry = y1 + 118;
    x.strokeStyle = "#3a2f74";
    x.lineWidth = 7;
    x.stroke(new Path2D("M" + rx + " " + ry + "L" + (rx - 50) + " " + (ry + 128) + "M" + rx + " " + ry + "L" + (rx + 50) + " " + (ry + 128)));
    x.strokeStyle = "#ffcf8a";
    x.lineWidth = 4;
    x.stroke(elipse(rx, ry, 88, 88));
    x.lineWidth = 2;
    for (let i = 0; i < 12; i++) {
      const a = (i * TAU) / 12;
      x.beginPath();
      x.moveTo(rx, ry);
      x.lineTo(rx + Math.cos(a) * 88, ry + Math.sin(a) * 88);
      x.stroke();
      recorte(x, elipse(rx + Math.cos(a) * 88, ry + Math.sin(a) * 88 + 6, 9, 8), i % 2 ? "#f3b5c0" : "#ffe3a8", { sombra: 2 });
    }
    for (let i = 0; i < 11; i++) {
      const px = 120 + i * 178 + entre(-30, 30);
      const py = y1 + entre(238, 274);
      const t = entre(34, 48);
      if (Math.abs(px - rx) < 70) {
        continue;
      }
      recorte(x, "M" + (px - t * 0.6) + " " + py + "v" + -t * 0.6 + "h" + t * 1.2 + "v" + t * 0.6 + "z", "#54428f", { sombra: 3 });
      recorte(x, "M" + (px - t * 0.8) + " " + (py - t * 0.54) + "L" + px + " " + (py - t * 1.25) + "L" + (px + t * 0.8) + " " + (py - t * 0.54) + "Z", "#e4def9", { sombra: 3 });
      recorte(x, "M" + (px - t * 0.36) + " " + (py - t * 0.42) + "h" + t * 0.24 + "v" + t * 0.24 + "h" + -t * 0.24 + "zM" + (px + t * 0.1) + " " + (py - t * 0.42) + "h" + t * 0.24 + "v" + t * 0.24 + "h" + -t * 0.24 + "z", "#ffd27a", { sombra: 0 });
    }

    // Bosque próximo
    const y2 = FAIXAS[2].y;
    for (let i = 0; i < 46; i++) {
      pinheiro(entre(0, FAIXA_L), y2 + entre(286, 316), entre(110, 262), ["#1b2a55", "#1f2350", "#163350"][i % 3]);
    }
    morro(FAIXAS[2], 286, [[3, 0.7, 14], [8, 2, 6]], degrade(x, 0, y2 + 270, 0, y2 + 354, ["#c9c1ee", "#a59ad6"]), 0.8);
    molhar(x, FAIXA_L, FAIXA_A, 0.5);
    return c;
  }

  // ---------- Papéis usados no HTML ----------

  function imagemDe(l, a, desenho, tipo) {
    const c = criarTela(l, a);
    const x = c.getContext("2d");
    x.lineCap = "round";
    x.lineJoin = "round";
    desenho(x, l, a);
    const url = "url(" + c.toDataURL(tipo || "image/png", 0.86) + ")";
    soltar(c);
    return url;
  }

  function vestirPagina() {
    const papel = imagemDe(512, 512, (x) => {
      x.fillStyle = "#fbf0dc";
      x.fillRect(0, 0, 512, 512);
      x.globalCompositeOperation = "soft-light";
      x.globalAlpha = 0.55;
      x.drawImage(aquarela, 0, 0);
    }, "image/jpeg");
    document.querySelectorAll(".dobra, #bilhete").forEach((e) => {
      e.style.backgroundImage = papel;
    });

    const selo = imagemDe(160, 160, desenharSelo);
    document.querySelectorAll(".selo-metade, .ce-selo").forEach((e) => {
      e.style.backgroundImage = selo;
    });

    // Mesa de papel com ramos nos cantos
    const l = 800;
    const a = Math.round(l * (tela.alto / tela.largura));
    $("#mesa").style.backgroundImage = imagemDe(l, a, (x) => {
      x.fillStyle = degrade(x, 0, 0, l, a, ["#f0d9e0", "#e3c1d1"]);
      x.fillRect(0, 0, l, a);
      const k = Math.min(1, 620 / tela.largura, Math.pow(a / 1731, 1.7));
      const ramos = [
        [0, 0, -0.9], [120, -40, -0.5], [-50, 150, -1.35], [40, 60, -0.8],
        [l, a, 2.3], [l - 150 * k, a + 40 * k, 2.75], [l + 40 * k, a - 190 * k, 1.8], [l - 50 * k, a - 60 * k, 2.35]
      ];
      ramos.forEach((r, i) => {
        x.save();
        x.translate(i < 4 ? r[0] * k : r[0], i < 4 ? r[1] * k : r[1]);
        x.scale(k, k);
        x.rotate(r[2]);
        recorte(x, ramo(entre(300, 390), 46, 12), verdes[1 + (i % 4)], { sombra: 11, corSombra: "rgba(94,40,90,0.4)", luz: 0.25 });
        x.restore();
      });
      const frutas = [
        [92 * k, 176 * k], [128 * k, 202 * k], [96 * k, 220 * k],
        [l - 120 * k, a - 210 * k], [l - 84 * k, a - 236 * k], [l - 78 * k, a - 194 * k]
      ];
      frutas.forEach((f) => {
        recorte(x, elipse(f[0], f[1], 17 * k, 17 * k), "#a52a3c", { sombra: 7, luz: 0.6 });
      });
      molhar(x, l, a, 0.6);
    }, "image/jpeg");
  }


  /* ================= 4. WebGL ================= */

  const tela = {
    largura: 390,
    alto: 844,
    visivel: 844,
    foco: 970,
    dpr: 2
  };

  const canvas = $("#tela");
  const gl = canvas.getContext("webgl", {
    alpha: false,
    antialias: false,
    depth: false,
    powerPreference: "high-performance"
  });

  const VERT_CEU = `
    attribute vec2 a_pos;
    void main() {
      gl_Position = vec4(a_pos, 0.0, 1.0);
    }
  `;

  // Céu em aquarela e chão de neve, calculados pela direção da câmera
  const FRAG_CEU = `
    precision highp float;
    uniform vec2 u_centro;
    uniform float u_alto;
    uniform float u_foco;
    uniform float u_dpr;
    uniform float u_inclina;
    uniform float u_camY;
    uniform float u_dist;
    uniform float u_ang;
    uniform float u_desce;
    uniform float u_luz;
    uniform sampler2D u_ruido;

    void main() {
      vec2 p = gl_FragCoord.xy / u_dpr;
      p.y = u_alto - p.y;
      float yv = (u_centro.y - p.y + u_desce) / u_foco;
      float xv = (p.x - u_centro.x) / u_foco;
      float e = atan(yv) + u_inclina;
      float azimute = xv + u_ang * 0.5;

      float m1 = texture2D(u_ruido, vec2(azimute * 0.55, e * 0.8)).r;
      float m2 = texture2D(u_ruido, vec2(azimute * 1.4 + 0.3, e * 1.9 + 0.2)).r;
      float mancha = (m1 - 0.5) * 0.9 + (m2 - 0.5) * 0.45;
      float h = e + mancha * 0.34;

      vec3 cor = mix(vec3(0.89, 0.60, 0.66), vec3(0.55, 0.37, 0.67), smoothstep(-0.05, 0.13, h));
      cor = mix(cor, vec3(0.29, 0.21, 0.54), smoothstep(0.08, 0.34, h));
      cor = mix(cor, vec3(0.135, 0.115, 0.34), smoothstep(0.26, 0.74, h));
      cor *= 1.0 + mancha * 0.42;

      float d = u_camY / tan(max(-e, 0.004));
      if (e < 0.0 && d < 8200.0 + u_dist) {
        float lx = xv * d;
        float lz = u_dist - d;
        float r = length(vec2(lx, lz));
        float c = cos(u_ang);
        float s = sin(u_ang);
        vec2 mundo = vec2(c * lx + s * lz, c * lz - s * lx);
        float n = texture2D(u_ruido, mundo * 0.0013).r * 0.65 + texture2D(u_ruido, mundo * 0.0041).r * 0.35;
        vec3 neve = mix(vec3(0.43, 0.39, 0.71), vec3(0.75, 0.71, 0.93), smoothstep(0.28, 0.72, n));
        neve = mix(neve, vec3(1.0, 0.83, 0.68), u_luz * 0.62 * exp(-r * r / 330000.0));
        neve *= 1.0 - 0.42 * exp(-r * r / 52000.0);
        float longe = 1.0 - exp(-max(0.0, d - 700.0) / 3600.0);
        cor = mix(neve, vec3(0.42, 0.33, 0.64), longe);
      }

      gl_FragColor = vec4(cor, 1.0);
    }
  `;

  const VERT = `
    attribute vec2 a_pos;
    attribute vec2 a_uv;
    attribute vec4 a_cor;
    attribute vec4 a_info;
    attribute vec2 a_foto;
    uniform vec2 u_tela;
    varying vec2 v_uv;
    varying vec4 v_cor;
    varying vec4 v_info;
    varying vec2 v_foto;
    void main() {
      v_uv = a_uv;
      v_cor = a_cor;
      v_info = a_info;
      v_foto = a_foto;
      vec2 p = a_pos / u_tela * 2.0 - 1.0;
      gl_Position = vec4(p.x, -p.y, 0.0, 1.0);
    }
  `;

  const FRAG = `
    precision highp float;
    varying vec2 v_uv;
    varying vec4 v_cor;
    varying vec4 v_info;
    varying vec2 v_foto;
    uniform sampler2D u_atlas;
    uniform sampler2D u_fotosA;
    uniform sampler2D u_fotosB;
    uniform sampler2D u_faixa;

    const float CELULA = ${(400 / 2048).toFixed(6)};

    void main() {
      float modo = v_info.x;

      if (modo < 0.5) {
        vec4 t = texture2D(u_atlas, v_uv);
        vec4 c = vec4(t.rgb * v_cor.rgb, t.a) * v_cor.a;
        c.a *= 1.0 - v_info.y;
        gl_FragColor = c;
        return;
      }

      if (modo > 3.5) {
        vec4 t = texture2D(u_faixa, v_uv);
        float base = 1.0 - smoothstep(0.84, 1.0, v_info.y);
        gl_FragColor = vec4(t.rgb * v_cor.rgb, t.a) * v_cor.a * base;
        return;
      }

      // Bola de vidro com a foto dentro
      vec2 q = v_uv;
      float r2 = dot(q, q);
      float borda = 1.0 - smoothstep(0.955, 1.0, r2);
      if (borda <= 0.0) {
        discard;
      }
      float z = sqrt(max(0.0, 1.0 - r2));
      float giro = v_info.z;
      float foco = v_info.y;
      float brilho = v_info.w;
      float c = cos(giro);
      float s = sin(giro);
      vec3 n = vec3(c * q.x - s * z, q.y, s * q.x + c * z);

      vec3 aro = v_cor.rgb;
      vec3 cor;
      vec2 uv = n.xy * (0.8 + 0.2 * r2);
      float frente = smoothstep(0.02, 0.22, n.z);
      vec2 f = v_foto + clamp(uv * 0.5 + 0.5, 0.02, 0.98) * CELULA;
      float lod = (1.0 - foco) * 2.1 - 0.4;
      vec3 foto = modo < 1.5 ? aro : (modo < 2.5 ? texture2D(u_fotosA, f, lod).rgb : texture2D(u_fotosB, f, lod).rgb);
      foto *= mix(0.72, 1.06, foco);
      vec3 verso = aro * (0.42 + 0.4 * z);
      cor = mix(verso, foto, frente);

      // Volume, aro dourado, luz quente por baixo e reflexo que corre
      float fresnel = pow(1.0 - z, 2.6);
      cor *= 0.68 + 0.4 * z - 0.12 * q.y;
      cor = mix(cor, aro * (0.75 - 0.45 * q.y), fresnel * 0.85);
      cor += vec3(1.0, 0.7, 0.36) * smoothstep(0.55, 1.0, q.y * 0.9 + r2 * 0.35) * 0.3;
      vec2 j = q - vec2(-0.36, -0.46);
      cor += vec3(1.0, 0.97, 0.9) * smoothstep(0.17, 0.05, length(j * vec2(1.0, 1.5) + vec2(j.y * 0.5, 0.0))) * 0.72;
      float faixa = q.x * 0.86 + q.y * 0.5 - brilho;
      cor += vec3(1.0, 0.95, 0.86) * exp(-faixa * faixa * 42.0) * 0.4 * z;
      cor *= v_cor.a;
      gl_FragColor = vec4(cor * borda, borda);
    }
  `;

  const N_FLOATS = 14;
  const MAX_QUADS = 2200;
  const lote = new Float32Array(MAX_QUADS * 4 * N_FLOATS);
  let nQuads = 0;
  let progCeu;
  let prog;
  let bufCeu;
  let bufLote;
  let bufIndices;
  const uni = {};
  const uniCeu = {};

  function compilar(vert, frag) {
    const p = gl.createProgram();
    [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]].forEach((par) => {
      const s = gl.createShader(par[0]);
      gl.shaderSource(s, par[1]);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        throw new Error(gl.getShaderInfoLog(s));
      }
      gl.attachShader(p, s);
    });
    gl.linkProgram(p);
    return p;
  }

  function criarTextura(unidade, imagem, repetir) {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unidade);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, imagem);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, repetir ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, repetir === 2 ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    return t;
  }

  function prepararGL(fotos) {
    progCeu = compilar(VERT_CEU, FRAG_CEU);
    prog = compilar(VERT, FRAG);

    ["centro", "alto", "foco", "dpr", "inclina", "camY", "dist", "ang", "desce", "luz", "ruido"].forEach((n) => {
      uniCeu[n] = gl.getUniformLocation(progCeu, "u_" + n);
    });
    ["tela", "atlas", "fotosA", "fotosB", "faixa"].forEach((n) => {
      uni[n] = gl.getUniformLocation(prog, "u_" + n);
    });

    bufCeu = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, bufCeu);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);

    bufLote = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, bufLote);
    gl.bufferData(gl.ARRAY_BUFFER, lote.byteLength, gl.DYNAMIC_DRAW);

    const indices = new Uint16Array(MAX_QUADS * 6);
    for (let i = 0; i < MAX_QUADS; i++) {
      const v = i * 4;
      indices.set([v, v + 1, v + 2, v, v + 2, v + 3], i * 6);
    }
    bufIndices = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bufIndices);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);

    criarTextura(0, atlas, 0);
    criarTextura(1, fotos[0], 0);
    criarTextura(2, fotos[1], 0);
    const paisagem = pintarPaisagem();
    criarTextura(3, paisagem, 1);
    soltar(paisagem);
    criarTextura(4, aquarela, 2);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    // O atlas já está na placa de vídeo: libera a memória
    soltar(atlas);
  }

  function vertice(o, x, y, u, v, r, g, b, a, i0, i1, i2, i3, fu, fv) {
    lote[o] = x;
    lote[o + 1] = y;
    lote[o + 2] = u;
    lote[o + 3] = v;
    lote[o + 4] = r;
    lote[o + 5] = g;
    lote[o + 6] = b;
    lote[o + 7] = a;
    lote[o + 8] = i0;
    lote[o + 9] = i1;
    lote[o + 10] = i2;
    lote[o + 11] = i3;
    lote[o + 12] = fu;
    lote[o + 13] = fv;
  }

  // Um recorte na tela. ax e ay são o ponto de apoio (0 a 1).
  function por(sp, x, y, l, a, giro, r, g, b, alfa, soma, ax, ay) {
    if (nQuads >= MAX_QUADS || alfa <= 0.004) {
      return;
    }
    const raio = Math.abs(l) + Math.abs(a);
    if (x + raio < 0 || x - raio > tela.largura || y + raio < 0 || y - raio > tela.alto) {
      return;
    }
    const x0 = -l * ax;
    const x1 = l * (1 - ax);
    const y0 = -a * ay;
    const y1 = a * (1 - ay);
    const c = Math.cos(giro);
    const s = Math.sin(giro);
    const u1 = sp.u + sp.du;
    const v1 = sp.v + sp.dv;
    const o = nQuads * 4 * N_FLOATS;
    vertice(o, x + x0 * c - y0 * s, y + x0 * s + y0 * c, sp.u, sp.v, r, g, b, alfa, 0, soma, 0, 0, 0, 0);
    vertice(o + 14, x + x1 * c - y0 * s, y + x1 * s + y0 * c, u1, sp.v, r, g, b, alfa, 0, soma, 0, 0, 0, 0);
    vertice(o + 28, x + x1 * c - y1 * s, y + x1 * s + y1 * c, u1, v1, r, g, b, alfa, 0, soma, 0, 0, 0, 0);
    vertice(o + 42, x + x0 * c - y1 * s, y + x0 * s + y1 * c, sp.u, v1, r, g, b, alfa, 0, soma, 0, 0, 0, 0);
    nQuads++;
  }

  function porBola(b, x, y, raio, giro, foco, brilho, sombra) {
    if (nQuads >= MAX_QUADS) {
      return;
    }
    const o = nQuads * 4 * N_FLOATS;
    const c = b.aro;
    const g = b.tomba;
    const cs = Math.cos(g) * raio;
    const sn = Math.sin(g) * raio;
    const cantos = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let i = 0; i < 4; i++) {
      const u = cantos[i][0];
      const v = cantos[i][1];
      vertice(o + i * 14, x + u * cs - v * sn, y + u * sn + v * cs, u, v, c[0], c[1], c[2], sombra, b.modo, foco, giro, brilho, b.fu, b.fv);
    }
    nQuads++;
  }

  function porFaixa(i, y, escala, u0, r, g, b, alfa) {
    if (nQuads >= MAX_QUADS || alfa <= 0.004) {
      return;
    }
    const f = FAIXAS[i];
    const a = f.a * escala;
    const u1 = u0 + tela.largura / (FAIXA_L * escala);
    const v0 = (f.y + 2) / FAIXA_A;
    const v1 = (f.y + f.a - 2) / FAIXA_A;
    const o = nQuads * 4 * N_FLOATS;
    vertice(o, 0, y - a, u0, v0, r, g, b, alfa, 4, 0, 0, 0, 0, 0);
    vertice(o + 14, tela.largura, y - a, u1, v0, r, g, b, alfa, 4, 0, 0, 0, 0, 0);
    vertice(o + 28, tela.largura, y, u1, v1, r, g, b, alfa, 4, i > 0 ? 1 : 0, 0, 0, 0, 0);
    vertice(o + 42, 0, y, u0, v1, r, g, b, alfa, 4, i > 0 ? 1 : 0, 0, 0, 0, 0);
    nQuads++;
  }

  function despejar() {
    gl.useProgram(prog);
    gl.uniform2f(uni.tela, tela.largura, tela.alto);
    gl.uniform1i(uni.atlas, 0);
    gl.uniform1i(uni.fotosA, 1);
    gl.uniform1i(uni.fotosB, 2);
    gl.uniform1i(uni.faixa, 3);
    gl.bindBuffer(gl.ARRAY_BUFFER, bufLote);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, lote.subarray(0, nQuads * 4 * N_FLOATS));
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bufIndices);
    const passo = N_FLOATS * 4;
    [["a_pos", 2, 0], ["a_uv", 2, 8], ["a_cor", 4, 16], ["a_info", 4, 32], ["a_foto", 2, 48]].forEach((d) => {
      const l = gl.getAttribLocation(prog, d[0]);
      gl.enableVertexAttribArray(l);
      gl.vertexAttribPointer(l, d[1], gl.FLOAT, false, passo, d[2]);
    });
    gl.drawElements(gl.TRIANGLES, nQuads * 6, gl.UNSIGNED_SHORT, 0);
    nQuads = 0;
  }


  /* ================= 5. O mundo ================= */

  const TOPO = 1110;
  const ESTRELA_Y = 1172;

  function raioEm(y) {
    return 12 + 312 * Math.pow(limitar(1 - y / 1150, 0, 1), 0.92);
  }

  // Galhos em andares
  const ANDARES = 23;
  const galhos = [];
  for (let t = 0; t < ANDARES; t++) {
    const y = mistura(188, 1108, Math.pow(t / (ANDARES - 1), 0.94));
    const r = raioEm(y) * 0.84;
    const n = Math.round((TAU * r) / 60) + 5;
    for (let i = 0; i < n; i++) {
      galhos.push({
        y: y + entre(-12, 12),
        r: r * entre(0.92, 1.05),
        ang: ((i + (t % 2) * 0.5) / n) * TAU + entre(-0.09, 0.09),
        l: (62 + r * 0.52) * entre(0.92, 1.12),
        andar: t,
        sp: "galho" + Math.floor(sorte() * 4),
        lado: sorte() > 0.5 ? 1 : -1,
        fase: sorte() * TAU,
        tom: entre(0.72, 1.14)
      });
    }
  }

  function andarDe(y) {
    return Math.pow(limitar((y - 188) / 920, 0, 1), 1 / 0.94) * (ANDARES - 1);
  }

  // Cordão de luzes em espiral
  const luzes = [];
  const N_LUZES = 250;
  let voltaLuz = 0;
  for (let i = 0; i < N_LUZES; i++) {
    const t = i / (N_LUZES - 1);
    const y = mistura(1090, 78, Math.pow(t, 0.8));
    const r = raioEm(y) * 1.0 + 4;
    voltaLuz += Math.min(0.9, 46 / r);
    luzes.push({
      y: y + Math.sin(i * 1.3) * 7,
      r: r,
      ang: -voltaLuz,
      fase: sorte() * TAU,
      rosa: i % 6 === 3,
      t: entre(0.85, 1.25)
    });
  }

  // Bolinhas: fora as fotos da abertura e do final, todas entram na árvore
  const fotosNaArvore = D.fotos
    .map((f, i) => ({ foto: f, numero: i + 1 }))
    .filter((f) => f.numero !== D.fotoAbertura && f.numero !== D.fotoFinal);
  const N_BOLAS = fotosNaArvore.length;
  const aros = [
    [1.0, 0.8, 0.46],
    [0.93, 0.62, 0.66],
    [0.98, 0.88, 0.7],
    [0.66, 0.56, 0.9],
    [0.7, 0.2, 0.28]
  ];
  const bolas = [];
  let volta = 0;
  for (let i = 0; i < N_BOLAS; i++) {
    const t = N_BOLAS > 1 ? i / (N_BOLAS - 1) : 0;
    const y = mistura(1000, 150, t);
    const r = raioEm(y) + 10;
    if (i > 0) {
      volta += Math.min(1.25, 92 / r);
    }
    const lugar = i % 25;
    bolas.push({
      i: i,
      foto: fotosNaArvore[i].foto,
      numero: fotosNaArvore[i].numero,
      y: y,
      r: r,
      ang: volta,
      raio: mistura(20, 25, t),
      aro: aros[i % 9 === 4 ? 4 : i % 4],
      modo: i < 25 ? 2 : 3,
      fu: ((lugar % 5) * 409 + 4) / 2048,
      fv: (Math.floor(lugar / 5) * 409 + 4) / 2048,
      tomba: 0,
      vel: 0,
      peso: entre(0.8, 1.25),
      px: 0,
      py: 0,
      pr: 0,
      visivel: false,
      toque: null
    });
  }
  const VOLTA_TOTAL = volta;

  // Bolinhas lisas para preencher
  const lisas = [];
  for (let i = 0; i < 104; i++) {
    const t = (i + 0.5) / 104;
    const y = mistura(1060, 95, Math.pow(t, 0.72));
    lisas.push({
      y: y,
      r: raioEm(y) + 2,
      ang: i * 2.399 + 0.8,
      raio: entre(7, 11.5),
      aro: [[0.96, 0.7, 0.34], [0.5, 0.34, 0.74], [0.86, 0.5, 0.58], [0.95, 0.86, 0.72]][i % 4],
      modo: 1,
      fu: 0,
      fv: 0,
      tomba: 0,
      vel: 0,
      peso: entre(0.7, 1.4)
    });
  }

  function espiral(s) {
    const a = limitar(Math.floor(s), 0, N_BOLAS - 2);
    const t = s - a;
    return {
      y: mistura(bolas[a].y, bolas[a + 1].y, t),
      ang: mistura(bolas[a].ang, bolas[a + 1].ang, t),
      r: mistura(bolas[a].r, bolas[a + 1].r, t)
    };
  }

  // Coisas que passam rente à lente durante a descida
  const rente = [];
  for (let i = 0; i < 17; i++) {
    const p = espiral(1 + (i * (N_BOLAS - 3)) / 16);
    const lado = i % 2 ? 1 : -1;
    rente.push({
      y: p.y + entre(-46, 46),
      ang: p.ang + lado * entre(0.13, 0.24) * (150 / (p.r + 120) + 0.35),
      r: p.r + entre(170, 235),
      tipo: i % 3 === 0 ? "galhoLonge" : "bokeh",
      t: entre(0.8, 1.3)
    });
  }

  // Estrelas do céu, em ângulos
  const estrelas = [];
  for (let i = 0; i < 190; i++) {
    estrelas.push({
      az: sorte() * TAU,
      el: Math.pow(sorte(), 0.75) * 1.25 + 0.1,
      t: entre(0.6, 2.1),
      fase: sorte() * TAU,
      v: entre(0.6, 2)
    });
  }

  // Neve
  const neve = [];
  for (let i = 0; i < 150; i++) {
    const perto = i % 13 === 0;
    neve.push({
      u: sorte(),
      v: sorte(),
      z: perto ? entre(46, 120) : Math.pow(sorte(), 1.3) * 1250 + 150,
      t: entre(1.7, 4.2),
      queda: entre(26, 58),
      fase: sorte() * TAU,
      giro: entre(-0.8, 0.8),
      sp: perto ? "macio" : i % 3 === 0 ? "floco0" : i % 3 === 1 ? "floco1" : "ponto",
      perto: perto
    });
  }

  const chuva = [];
  for (let i = 0; i < 54; i++) {
    chuva.push({
      u: sorte(),
      v: sorte(),
      z: entre(180, 900),
      t: entre(7, 15),
      queda: entre(40, 90),
      fase: sorte() * TAU
    });
  }

  // Pequenas partículas de reação ao toque
  const faiscas = [];

  function soltarFaiscas(x, y, sp, quantas, cor) {
    for (let i = 0; i < quantas; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
      const v = 90 + Math.random() * 170;
      faiscas.push({
        x: x,
        y: y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        vida: 1,
        t: 9 + Math.random() * 12,
        sp: sp,
        cor: cor
      });
    }
  }

  const caixas = D.bilhetes.map((b, i) => ({
    x: [-92, -31, 32, 92][i],
    z: [352, 338, 340, 354][i],
    l: [58, 54, 58, 54][i],
    aberta: 0,
    tampaY: 0,
    tampaX: 0,
    tampaR: 0,
    aperta: 0,
    tema: 0,
    toque: null
  }));

  porquinhos.forEach((p, i) => {
    p.y = 0;
    p.sx = 1;
    p.sy = 1;
    p.rot = 0;
    p.pisca = 1.4 + i * 0.9;
    p.toque = null;
  });


  /* ================= 6. Quadro a quadro ================= */

  // Tudo o que o filme move. O GSAP anima estes números.
  const E = {
    camY: 2150,
    dist: 640,
    ang: 0,
    inclina: 0.1,
    roda: 0,
    camX: 0,
    arvore: 0,
    s: 0,
    recuo: 0,
    estrela: 1,
    fulgor: 0,
    desenho: 0,
    sobe: 0,
    acende: 0,
    tudo: 0,
    treno: -0.2,
    cartaX: 0,
    cartaY: 1000,
    cartaZ: 350,
    cartaR: 0,
    cartaV: 0,
    chao: 0,
    coracoes: 0,
    lua: 0
  };

  const cam = { y: 0, dist: 0, ang: 0, inclina: 0, roda: 0, x: 0 };
  const P = { x: 0, y: 0, e: 0, d: 0, z: 0 };
  let camC = 1;
  let camS = 0;
  let incC = 1;
  let incS = 0;
  let rodC = 1;
  let rodS = 0;

  let filme = null;
  let gatilho = null;
  let contexto = null;
  let ritmo = null;
  let relogio = 0;
  let velocidade = 0;
  let filmeAntes = 0;
  let angAntes = 0;
  let camYAntes = 0;
  let distAntes = 0;
  let ligado = false;
  let batida = 0;

  const niveis = [
    { dpr: 2, neve: 150, rastro: 46, rente: true },
    { dpr: 1.5, neve: 90, rastro: 30, rente: true },
    { dpr: 1.15, neve: 48, rastro: 18, rente: false }
  ];
  let nivel = 0;

  function projetar(X, Y, Z) {
    const x1 = camC * X - camS * Z;
    const z1 = camS * X + camC * Z;
    projetarFixo(x1, Y, z1);
  }

  // Para objetos já no eixo da câmera
  function projetarFixo(x1, Y, z1) {
    const dz = cam.dist - z1;
    const dy = Y - cam.y;
    const d = dz * incC + dy * incS;
    const yv = dy * incC - dz * incS;
    const e = tela.foco / Math.max(d, 1);
    const sx = (x1 - cam.x) * e;
    const sy = -yv * e;
    P.x = tela.largura / 2 + sx * rodC - sy * rodS;
    P.y = tela.visivel / 2 + sx * rodS + sy * rodC;
    P.e = e;
    P.d = d;
    P.z = z1;
  }

  // O tempo se demora em cada foto e acelera entre elas
  function demorar(s) {
    const i = Math.floor(s + 0.5);
    const f = s + 0.5 - i;
    const t = f < 0.5 ? 0.5 - 4 * Math.pow(0.5 - f, 3) : 0.5 + 4 * Math.pow(f - 0.5, 3);
    return i - 0.5 + mistura(f, t, 0.62);
  }

  function moverCamera() {
    const w = suave(E.arvore);
    let y = E.camY;
    let dist = E.dist;
    let ang = E.ang;
    if (w > 0) {
      const p = espiral(demorar(E.s));
      const alvoY = p.y - 34;
      const inteira = ritmo.distInteira * 0.62;
      const perto = p.r + (tela.largura > tela.visivel ? 330 : 345);
      y = mistura(y, mistura(alvoY, mistura(p.y, 560, 0.45), E.recuo), w);
      dist = mistura(dist, mistura(perto, inteira, E.recuo), w);
      ang = mistura(ang, p.ang, w);
    }
    const vivo = calmo ? 0 : 1;
    cam.y = y + Math.sin(relogio * 0.42) * 2.2 * vivo * Math.min(1, dist / 900);
    cam.dist = dist;
    cam.ang = ang + Math.sin(relogio * 0.27) * 0.007 * vivo;
    cam.inclina = E.inclina;
    cam.roda = calmo ? 0 : E.roda + limitar(velocidade * 0.006, -0.03, 0.03) * w;
    cam.x = E.camX;
    camC = Math.cos(cam.ang);
    camS = Math.sin(cam.ang);
    incC = Math.cos(cam.inclina);
    incS = Math.sin(cam.inclina);
    rodC = Math.cos(cam.roda);
    rodS = Math.sin(cam.roda);
  }

  // Onde está o rastro de luz agora
  const cometa = { on: 0, y: 0 };

  function pontoCometa(atraso) {
    if (E.desenho > 0 && E.desenho < 1) {
      const d = E.desenho - atraso * 0.0042;
      if (d <= 0) {
        return { x: 0, y: ESTRELA_Y, z: 6 };
      }
      const y = mistura(ESTRELA_Y - 20, 30, d);
      const r = raioEm(y) * 1.08 * Math.min(1, d * 12);
      const a = d * TAU * 8.5;
      return { x: Math.sin(a) * r, y: y, z: Math.cos(a) * r };
    }
    if (E.sobe > 0 && E.sobe < 1) {
      const d = Math.max(0, E.sobe - atraso * 0.007);
      const y = mistura(30, bolas[0].y + 40, d);
      const r = (raioEm(y) + 46) * Math.min(1, 0.5 + d);
      const a = TAU * 8.5 + d * TAU * 2 + d * (bolas[0].ang + 0.35);
      return { x: Math.sin(a) * r, y: y, z: Math.cos(a) * r };
    }
    const s = demorar(E.s) + 1.15 - atraso * 0.055;
    const p = espiral(limitar(s, -0.6, N_BOLAS - 1 + 0.6));
    const ond = Math.sin(s * 3.1) * 15;
    return { x: Math.sin(p.ang) * (p.r + 26), y: p.y + 34 + ond, z: Math.cos(p.ang) * (p.r + 26) };
  }

  function limiteAceso() {
    if (E.tudo >= 1) {
      return -200;
    }
    if (E.acende <= 0) {
      return 5000;
    }
    const y = espiral(limitar(demorar(E.s) + 1, 0, N_BOLAS - 1)).y;
    return mistura(y, -200, E.tudo);
  }

  // Lista reaproveitada para ordenar a árvore
  const fila = [];
  let nFila = 0;

  function enfileirar(chave, tipo, item, x, y, e, frente, extra) {
    let f = fila[nFila];
    if (!f) {
      f = {};
      fila[nFila] = f;
    }
    f.chave = chave;
    f.tipo = tipo;
    f.item = item;
    f.x = x;
    f.y = y;
    f.e = e;
    f.frente = frente;
    f.extra = extra;
    nFila++;
  }

  function balancar(b, dt, puxao) {
    if (calmo) {
      b.tomba = 0;
      return;
    }
    const passos = 2;
    const h = dt / passos;
    for (let i = 0; i < passos; i++) {
      const acel = -34 * b.peso * Math.sin(b.tomba) - 1.7 * b.vel + puxao;
      b.vel += acel * h;
      b.tomba += b.vel * h;
    }
    b.tomba = limitar(b.tomba, -0.85, 0.85);
  }

  function desenharCeu(desce) {
    gl.useProgram(progCeu);
    gl.uniform2f(uniCeu.centro, tela.largura / 2, tela.visivel / 2);
    gl.uniform1f(uniCeu.alto, tela.alto);
    gl.uniform1f(uniCeu.foco, tela.foco);
    gl.uniform1f(uniCeu.dpr, canvas.width / tela.largura);
    gl.uniform1f(uniCeu.inclina, cam.inclina);
    gl.uniform1f(uniCeu.camY, Math.max(cam.y, 8));
    gl.uniform1f(uniCeu.dist, cam.dist);
    gl.uniform1f(uniCeu.ang, cam.ang);
    gl.uniform1f(uniCeu.desce, desce);
    gl.uniform1f(uniCeu.luz, E.tudo);
    gl.uniform1i(uniCeu.ruido, 4);
    gl.bindBuffer(gl.ARRAY_BUFFER, bufCeu);
    const l = gl.getAttribLocation(progCeu, "a_pos");
    gl.enableVertexAttribArray(l);
    gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function voltaCurta(a) {
    let r = a % TAU;
    if (r > Math.PI) {
      r -= TAU;
    }
    if (r < -Math.PI) {
      r += TAU;
    }
    return r;
  }

  function desenharFundo(desce) {
    const L = tela.largura;
    const meioY = tela.visivel / 2;
    const azCam = cam.ang * 0.5;

    for (const s of estrelas) {
      const dx = voltaCurta(s.az - azCam);
      if (Math.abs(dx) > 0.95) {
        continue;
      }
      const el = s.el - cam.inclina;
      const x = L / 2 + dx * tela.foco;
      const y = meioY + desce - el * tela.foco;
      const pisca = 0.55 + 0.45 * Math.sin(relogio * s.v + s.fase);
      const alfa = (0.35 + 0.65 * pisca) * suave((s.el - 0.08) * 5);
      por(S.brilho, x, y, s.t * 7, s.t * 7, 0, 1, 0.94, 0.86, alfa, 1, 0.5, 0.5);
      por(S.ponto, x, y, s.t * 1.7, s.t * 1.7, 0, 1, 1, 1, alfa, 0, 0.5, 0.5);
    }

    if (E.lua > 0) {
      const t = Math.min(L * 0.36, tela.visivel * 0.2);
      const dx = voltaCurta(ritmo.luaAz - azCam);
      const x = L / 2 + dx * tela.foco;
      const y = meioY + desce - (0.31 - cam.inclina) * tela.foco;
      por(S.macio, x, y, t * 3.6, t * 3.6, 0, 1, 0.8, 0.72, 0.4 * E.lua, 1, 0.5, 0.5);
      por(S.lua, x, y, t, t, 0, 1, 1, 1, E.lua, 0, 0.5, 0.5);
    }

    // Montanhas, vila e bosque, cada um no seu plano
    const planos = [
      { f: 0, d: 8200, t: 7.2, g: 0.5 },
      { f: 1, d: 3700, t: 2.9, g: 0.62 },
      { f: 2, d: 2100, t: 1.95, g: 0.78 }
    ];
    for (const p of planos) {
      const dz = p.d + cam.dist;
      const d = Math.max(200, dz * incC - cam.y * incS);
      const yv = -cam.y * incC - dz * incS;
      const e = tela.foco / d;
      const y = meioY + desce - yv * e;
      const escala = p.t * e;
      const u = (cam.ang * p.g * tela.foco) / (FAIXA_L * escala) - L / 2 / (FAIXA_L * escala) + 0.18;
      por(S.macio, L / 2, y, L * 2.4, 230 * e * p.t, 0, 0.9, 0.62, 0.74, 0.16, 0, 0.5, 0.5);
      porFaixa(p.f, y + 4, escala, ((u % 1) + 1) % 1, 1, 1, 1, 1);
    }
  }

  // Clarão quente que a árvore acesa derrama na noite
  function desenharClarao() {
    if (E.tudo <= 0) {
      return;
    }
    projetar(0, 470, 0);
    const v = E.tudo * (0.8 + 0.3 * batida);
    const t = 1500 * P.e;
    por(S.macio, P.x, P.y, t, t * 1.15, 0, 1, 0.56, 0.36, 0.5 * v, 1, 0.5, 0.5);
    por(S.brilho, P.x, P.y - 160 * P.e, t * 1.5, t * 1.5, 0, 1, 0.7, 0.5, 0.42 * v, 1, 0.5, 0.5);
  }

  function desenharArvore(dt, desce) {
    const nasceu = E.desenho;
    nFila = 0;
    const cometaY = nasceu >= 1 ? -300 : nasceu <= 0 ? 9999 : mistura(ESTRELA_Y - 20, 30, nasceu);
    const limite = limiteAceso();
    const vento = calmo ? 0 : limitar(velocidade * 0.02, -0.1, 0.1);

    if (nasceu > 0) {
      if (cometaY < 160) {
        projetar(0, 0, 0);
        const v = suave((160 - cometaY) / 100);
        por(S.macio, P.x, P.y, 760 * P.e, 120 * P.e, 0, 0.12, 0.07, 0.3, 0.55 * v, 0, 0.5, 0.5);
        por(S.tronco, P.x, P.y + 6 * P.e, 104 * P.e, 250 * P.e * v, 0, 0.8, 0.8, 1, 1, 0, 0.5, 1);
      }

      for (const g of galhos) {
        const nasce = (g.y - 40 - cometaY) / 120;
        if (nasce <= 0) {
          continue;
        }
        const rel = g.ang - cam.ang;
        const frente = Math.cos(rel);
        if (frente < -0.42) {
          continue;
        }
        projetar(Math.sin(g.ang) * g.r, g.y, Math.cos(g.ang) * g.r);
        if (P.d < 40) {
          continue;
        }
        enfileirar(g.andar * 10 + frente * 4, 0, g, P.x, P.y, P.e, frente, nasce);
      }

      if (nasceu >= 1 || cometaY < 900) {
        for (const b of lisas) {
          const nasce = nasceu >= 1 ? 1 : suave((b.y - 90 - cometaY) / 90);
          const frente = Math.cos(b.ang - cam.ang);
          if (frente < -0.05 || nasce <= 0) {
            continue;
          }
          balancar(b, dt, velocidade * 1.1 * b.peso);
          projetar(Math.sin(b.ang) * b.r, b.y, Math.cos(b.ang) * b.r);
          if (P.d > 60) {
            enfileirar((andarDe(b.y) + 1.6) * 10 + 5, 1, b, P.x, P.y, P.e, frente, nasce);
          }
        }
        for (const b of bolas) {
          b.visivel = false;
          const nasce = nasceu >= 1 ? 1 : suave((b.y - 90 - cometaY) / 90);
          const rel = b.ang - cam.ang;
          const frente = Math.cos(rel);
          if (frente < 0.02 || nasce <= 0) {
            continue;
          }
          balancar(b, dt, velocidade * 1.9 * b.peso);
          projetar(Math.sin(b.ang) * b.r, b.y, Math.cos(b.ang) * b.r);
          if (P.d > 60) {
            enfileirar((andarDe(b.y) + 2.3) * 10 + 7, 2, b, P.x, P.y, P.e, frente, nasce);
          }
        }
      }

      for (const z of luzes) {
        if (z.y < cometaY + 60) {
          continue;
        }
        const frente = Math.cos(z.ang - cam.ang);
        if (frente < -0.12) {
          continue;
        }
        projetar(Math.sin(z.ang) * z.r, z.y, Math.cos(z.ang) * z.r);
        if (P.d > 50) {
          enfileirar((andarDe(z.y) + 1.9) * 10 + 6, 3, z, P.x, P.y, P.e, frente, suave((z.y - limite) / 46));
        }
      }

      for (let i = fila.length - 1; i >= nFila; i--) {
        fila[i].chave = 1e9;
      }
      fila.sort((a, b) => a.chave - b.chave);
    } else {
      for (const b of bolas) {
        b.visivel = false;
      }
    }

    const s = demorar(E.s);
    const pulso = 0.86 + batida * 0.34;

    for (let i = 0; i < nFila; i++) {
      const f = fila[i];
      const it = f.item;

      if (f.tipo === 0) {
        const aceso = suave((it.y + 30 - limite) / 150);
        const rel = it.ang - cam.ang;
        const brisa = calmo ? 0 : Math.sin(relogio * 0.8 + it.fase) * 0.014;
        const giro = -Math.sin(rel) * 0.72 + brisa + vento * (0.5 + 0.5 * Math.sin(it.fase));
        const cresce = f.extra < 1 ? limitar(f.extra * 1.25, 0, 1) : 1;
        const estica = cresce < 1 ? 1 - Math.pow(1 - cresce, 3) * (1 - cresce * 0.4) : 1;
        const tam = it.l * f.e * estica;
        const sombra = (0.46 + 0.54 * suave(f.frente * 0.8 + 0.35)) * it.tom;
        const cheia = f.extra >= 1.5 ? 1 : suave((f.extra - 0.55) / 0.75);
        const r = mistura(0.66, 1.2, aceso) * sombra;
        const g = mistura(0.78, 1.14, aceso) * sombra;
        const b = mistura(1.02, 0.9, aceso) * sombra;
        por(S[it.sp], f.x, f.y, tam * it.lado, tam * 0.967, giro, r, g, b, cheia, 0, 0.5, 0.05);
        if (f.extra < 2.6) {
          const traco = 1 - suave((f.extra - 1) / 1.6);
          por(S.galhoOuro, f.x, f.y, tam, tam * 0.967, giro, 1, 0.86, 0.6, traco, 0.55, 0.5, 0.05);
        }
        continue;
      }

      if (f.tipo === 3) {
        const aceso = f.extra;
        const respira = 0.84 + 0.16 * Math.sin(relogio * 1.5 + it.fase);
        const forca = aceso * respira * pulso * suave(f.frente * 2.4 + 0.35);
        const t = Math.max(7.5 * f.e, 5.2) * it.t;
        const apagada = mistura(0.42, 1, aceso);
        por(S.lampada, f.x, f.y, t, t * 1.36, 0, apagada, apagada * (it.rosa ? 0.78 : 0.94), apagada * (it.rosa ? 0.82 : 0.8), 1, 0, 0.5, 0.3);
        if (aceso > 0.01) {
          const h = t * mistura(8.5, 13, E.tudo * suave((1.1 - f.e) * 3)) * (0.86 + 0.14 * pulso);
          por(S.brilho, f.x, f.y + t * 0.35, h, h, 0, 1, it.rosa ? 0.52 : 0.7, it.rosa ? 0.5 : 0.32, forca * 0.72, 1, 0.5, 0.5);
        }
        continue;
      }

      // Bolinhas de vidro
      const aceso = suave((it.y + 60 - limite) / 120);
      let foco = 0;
      let extraGiro = 0;
      let brilho = -1.6 + ((relogio * 0.16 + it.ang) % 6);
      if (f.tipo === 2) {
        const perto = it.i - s;
        const w = E.arvore * (1 - E.recuo);
        foco = suave(1 - Math.abs(perto) / 0.95) * w;
        extraGiro = limitar(perto, -1.3, 1.3) * 0.95 * w;
        brilho = mistura(brilho, perto * 1.7, w);
      }
      const nitido = f.tipo === 2 ? Math.max(foco, 0.62 * (1 - E.arvore) + 0.42) : 0;
      const raio = it.raio * f.e * f.extra * (1 + foco * 0.62);
      const fio = raio * 0.42 + 4 * f.e;
      const cx = f.x - Math.sin(it.tomba) * (fio + raio);
      const cy = f.y - raio * 0.5 + Math.cos(it.tomba) * (fio + raio);
      const luz = mistura(0.62, 1.04, aceso) * (0.8 + 0.2 * f.frente);
      por(S.macio, cx + raio * 0.24, cy + raio * 0.42, raio * 3.1, raio * 3.1, 0, 0.01, 0.03, 0.09, 0.62, 0, 0.5, 0.5);
      if (foco > 0.02) {
        por(S.macio, cx, cy, raio * 4.6, raio * 4.6, 0, 1, 0.66, 0.34, foco * 0.42 * pulso, 1, 0.5, 0.5);
      }
      const tx = cx + Math.sin(it.tomba) * raio * 0.95;
      const ty = cy - Math.cos(it.tomba) * raio * 0.95;
      por(S.tampinha, tx, ty, raio * 0.6, raio * 0.6, it.tomba, luz, luz, luz, 1, 0, 0.5, 0.82);
      const rel = voltaCurta(it.ang - cam.ang);
      porBola(it, cx, cy, raio, -(f.tipo === 2 ? rel * 0.8 + extraGiro : 0), nitido, brilho, luz);
      if (f.tipo === 2) {
        it.px = cx;
        it.py = cy;
        it.pr = raio;
        it.visivel = f.frente > 0.35 && raio > 12 && nasceu >= 1;
      }
    }

    desenharEstrelaGuia(desce);
  }

  function desenharEstrelaGuia() {
    projetar(0, ESTRELA_Y, 0);
    ritmo.estrelaX = P.x;
    ritmo.estrelaY = P.y;
    ritmo.estrelaR = 70 * P.e;
    if (P.d < 60) {
      return;
    }
    const cintila = 0.88 + 0.12 * Math.sin(relogio * 2.1) * Math.sin(relogio * 1.3 + 1);
    const t = 146 * P.e * (1 + E.fulgor * 0.16);
    const luz = (0.62 + E.fulgor * 0.5) * cintila;
    por(S.macio, P.x, P.y, t * 4.4, t * 4.4, 0, 1, 0.7, 0.42, 0.42 * luz, 1, 0.5, 0.5);
    por(S.raios, P.x, P.y, t * 3.5, t * 3.5, relogio * 0.05, 1, 0.84, 0.56, 0.6 * luz, 1, 0.5, 0.5);
    por(S.raios, P.x, P.y, t * 2.5, t * 2.5, -relogio * 0.07 + 1, 1, 0.9, 0.7, 0.5 * luz, 1, 0.5, 0.5);
    const gira = calmo ? 0 : Math.sin(relogio * 0.6) * 0.05;
    por(S.estrela, P.x, P.y, t, t, gira, 1, 1, 1, 1, 0, 0.5, 0.5);
    por(S.brilho, P.x, P.y, t * 1.5, t * 1.5, 0, 1, 0.92, 0.7, 0.42 * luz, 1, 0.5, 0.5);
  }

  function desenharCometa() {
    const ativo =
      (E.desenho > 0 && E.desenho < 1) ||
      (E.sobe > 0 && E.sobe < 1) ||
      (E.acende > 0 && E.tudo < 1);
    if (!ativo) {
      return;
    }
    const n = niveis[nivel].rastro;
    const some = 1 - E.tudo;
    for (let i = n; i >= 0; i--) {
      const p = pontoCometa(i * (46 / n));
      projetar(p.x, p.y, p.z);
      if (P.d < 46) {
        continue;
      }
      const atras = P.z < -10 ? 0.16 : 1;
      const v = Math.pow(1 - i / (n + 1), 1.6);
      const t = (i === 0 ? 92 : 12 + 40 * v) * Math.min(P.e, 3.2);
      por(S.brilho, P.x, P.y, t, t, 0, 1, mistura(0.55, 0.9, v), mistura(0.3, 0.68, v), v * 0.95 * atras * some, 1, 0.5, 0.5);
      if (i % 4 === 0 && i > 0) {
        const q = Math.sin(i * 12.9 + relogio * 3) * 12 * P.e;
        por(S.ponto, P.x + q, P.y + i * 0.5 * P.e, 2.2 * P.e, 2.2 * P.e, 0, 1, 0.9, 0.66, v * atras * some, 0.4, 0.5, 0.5);
      }
    }
  }

  // Caminho do trenó na tela: x, y, tamanho
  const rota = [
    [-0.75, 0.4, 0.3],
    [-0.2, 0.31, 0.42],
    [0.2, 0.2, 0.56],
    [0.5, 0.165, 0.74],
    [0.95, 0.22, 1.02],
    [1.75, 0.4, 1.5],
    [2.9, 0.62, 2.1]
  ];

  function pontoRota(t) {
    const k = limitar(t, 0, 0.9999) * (rota.length - 1);
    const i = Math.floor(k);
    const f = k - i;
    const a = rota[Math.max(0, i - 1)];
    const b = rota[i];
    const c = rota[i + 1];
    const d = rota[Math.min(rota.length - 1, i + 2)];
    return [0, 1, 2].map((n) => {
      return 0.5 * (2 * b[n] + (c[n] - a[n]) * f + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * f * f + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * f * f * f);
    });
  }

  function desenharTrenoNoCeu() {
    if (E.treno <= -0.1 || E.treno >= 1) {
      return;
    }
    const L = tela.largura;
    const A = tela.visivel;
    const base = Math.min(L * 0.62, A * 0.34);
    const p = pontoRota(E.treno);
    const q = pontoRota(E.treno + 0.02);
    const x = p[0] * L;
    const y = p[1] * A;
    const dir = Math.atan2((q[1] - p[1]) * A, (q[0] - p[0]) * L);
    const t = base * p[2];
    const c = Math.cos(dir);
    const s = Math.sin(dir);

    // Poeira dourada
    for (let i = 1; i < 26; i++) {
      const o = pontoRota(E.treno - i * 0.009);
      const v = 1 - i / 26;
      const ond = Math.sin(i * 2.4 + relogio * 2) * 9 * o[2];
      por(S.brilho, o[0] * L - t * 0.36, o[1] * A + ond + t * 0.13, 30 * v * o[2] + 8, 30 * v * o[2] + 8, 0, 1, 0.76, 0.42, v * 0.75, 1, 0.5, 0.5);
    }

    // Rédeas e renas
    const passos = 3;
    let antesX = x + c * t * 0.26 - s * -t * 0.05;
    let antesY = y + s * t * 0.26 + c * -t * 0.05;
    for (let i = 1; i <= passos; i++) {
      const fase = relogio * 7 + i * 1.9;
      const pulo = calmo ? 0 : Math.sin(fase) * t * 0.022;
      const af = t * (0.5 + i * 0.4);
      const rx = x + c * af;
      const ry = y + s * af + pulo - t * 0.02;
      const dx = rx - antesX;
      const dy = ry - antesY;
      por(S.fio, antesX, antesY, Math.hypot(dx, dy), t * 0.02, Math.atan2(dy, dx), 1, 0.82, 0.48, 1, 0, 0, 0.5);
      antesX = rx + c * t * 0.08;
      antesY = ry + s * t * 0.08 - t * 0.02;
      const sp = !calmo && Math.sin(fase) > 0 ? S.rena1 : S.rena0;
      por(sp, rx, ry, t * 0.42, t * 0.42 * 0.794, dir + (calmo ? 0 : Math.cos(fase) * 0.05), 1, 1, 1, 1, 0, 0.5, 0.5);
    }
    por(S.treno, x, y, t * 0.74, t * 0.74 * 0.583, dir, 1, 1, 1, 1, 0, 0.5, 0.5);
    ritmo.trenoX = x;
    ritmo.trenoY = y;
  }

  function desenharChao() {
    if (E.chao <= 0) {
      return;
    }
    const v = E.chao;
    const lista = [];
    caixas.forEach((c, i) => lista.push({ z: c.z, tipo: 0, o: c, i: i }));
    porquinhos.forEach((p, i) => lista.push({ z: p.z, tipo: 1, o: p, i: i }));
    lista.push({ z: E.cartaZ, tipo: 2 });
    lista.sort((a, b) => a.z - b.z);

    for (const it of lista) {
      if (it.tipo === 0) {
        const c = it.o;
        projetarFixo(c.x, 0, c.z);
        if (P.d < 40) {
          continue;
        }
        const e = P.e;
        const l = c.l * e;
        const alt = l * 0.875 * (1 - c.aperta * 0.12);
        por(S.macio, P.x, P.y, l * 2, l * 0.5, 0, 0.16, 0.08, 0.32, 0.7 * v, 0, 0.5, 0.5);
        const topo = P.y - alt + l * 0.06;
        if (c.tema > 0.01) {
          const t = l * 0.98 * c.tema;
          const sobe = c.tema * l * 0.6;
          por(S.macio, P.x, topo - sobe * 0.5, l * 2.7, l * 2.7, 0, 1, 0.74, 0.4, 0.5 * c.tema, 1, 0.5, 0.5);
          const bal = calmo ? 0 : Math.sin(relogio * 1.6 + it.i) * 0.05;
          por(S["tema" + it.i], P.x, topo + l * 0.22 - sobe * 0.5, t, t, bal, 1, 1, 1, 1, 0, 0.5, 0.86);
        }
        por(S["caixa" + it.i], P.x, P.y, l * (1 + c.aperta * 0.06), alt, 0, 1, 1, 1, v, 0, 0.5, 0.97);
        por(S["tampa" + it.i], P.x + c.tampaX * l, topo + c.tampaY * l + l * 0.07, l * 1.1, l * 0.49, c.tampaR, 1, 1, 1, v, 0, 0.5, 0.86);
        c.px = P.x;
        c.py = P.y - alt * 0.6;
        c.pr = l * 0.62;
        continue;
      }
      if (it.tipo === 1) {
        const p = it.o;
        projetarFixo(p.x, 0, p.z);
        if (P.d < 34) {
          continue;
        }
        const e = P.e;
        const l = p.l * e;
        por(S.macio, P.x, P.y, l * 1.8 * (1 - p.y * 0.006), l * 0.42, 0, 0.16, 0.08, 0.32, 0.72 * v, 0, 0.5, 0.5);
        const respira = calmo ? 1 : 1 + Math.sin(relogio * 1.7 + it.i * 1.4) * 0.012;
        const olhos = relogio % (3.1 + it.i * 0.7) < 0.13 ? "pisca" : "porco";
        por(S[(p.feliz ? "pisca" : olhos) + it.i], P.x, P.y - p.y * e, l * p.sx, l * 1.2 * p.sy * respira, p.rot, 1, 1, 1, v, 0, 0.5, 0.97);
        p.px = P.x;
        p.py = P.y - l * (p.meio || 0.62);
        p.pr = l * 0.55;
        continue;
      }
      desenharCartaNoMundo();
    }
  }

  function desenharCartaNoMundo() {
    if (E.cartaV <= 0) {
      return;
    }
    projetarFixo(E.cartaX, E.cartaY, E.cartaZ);
    if (P.d < 30) {
      return;
    }
    const l = Math.max(46 * P.e, 50);
    const altura = Math.max(0, E.cartaY - 16);
    const tomba = Math.min(1, altura / 120);
    const vira = 1 - 0.34 * tomba * (0.5 + 0.5 * Math.sin(E.cartaY * 0.028));
    por(S.macio, P.x, P.y, l * 2.7, l * 2.7, 0, 1, 0.78, 0.5, 0.3 * E.cartaV, 1, 0.5, 0.5);
    por(S.carta, P.x, P.y, l, l * 0.681 * vira, E.cartaR, 1, 1, 1, E.cartaV, 0, 0.5, 0.5);
  }

  function desenharNeve(dt, frente) {
    const L = tela.largura;
    const A = tela.alto;
    const n = niveis[nivel].neve;
    const dAng = voltaCurta(cam.ang - angAntes);
    const dY = cam.y - camYAntes;
    const rajada = calmo ? 0 : limitar(velocidade, -9, 9);
    for (let i = 0; i < n; i++) {
      const f = neve[i];
      const naFrente = f.z < 420;
      if (naFrente !== frente) {
        continue;
      }
      const e = tela.foco / f.z;
      const cai = (calmo ? 0.35 : 1) * f.queda * dt;
      const vento = Math.sin(relogio * 0.5 + f.fase) * 14 * dt + rajada * 7 * dt;
      f.v += ((cai + limitar(dY, -60, 60) * 0.55) * e) / (A + 60);
      f.u += ((vento - limitar(dAng, -0.2, 0.2) * f.z * 0.75) * e) / (L + 60);
      f.v -= Math.floor(f.v);
      f.u -= Math.floor(f.u);
      const x = f.u * (L + 60) - 30;
      const y = f.v * (A + 60) - 30;
      const estica = 1 + Math.min(1.6, Math.abs(rajada) * 0.16);
      if (f.perto) {
        const t = Math.min(64, f.t * e * 1.15);
        por(S.macio, x, y, t, t * estica, -rajada * 0.05, 0.93, 0.91, 1, 0.34, 0, 0.5, 0.5);
      } else {
        const t = Math.max(2.4, Math.min(17, f.t * e * 0.9));
        por(S[f.sp], x, y, t, t * (f.sp === "ponto" ? estica : 1), f.sp === "ponto" ? -rajada * 0.05 : relogio * f.giro + f.fase, 0.97, 0.96, 1, mistura(0.9, 0.5, f.z / 1400), 0, 0.5, 0.5);
      }
    }
  }

  function desenharCoracoes(dt) {
    if (E.coracoes <= 0) {
      return;
    }
    const n = Math.round(chuva.length * E.coracoes * (nivel > 1 ? 0.6 : 1));
    for (let i = 0; i < n; i++) {
      const f = chuva[i];
      const e = tela.foco / f.z;
      f.v += (f.queda * (calmo ? 0.3 : 1) * dt * e) / (tela.alto + 80);
      f.v -= Math.floor(f.v);
      const x = f.u * tela.largura + Math.sin(relogio * 0.9 + f.fase) * 14 * e;
      const y = f.v * (tela.alto + 80) - 40;
      const t = f.t * e;
      por(S.coracao, x, y, t, t, Math.sin(relogio * 1.2 + f.fase) * 0.42, 1, 1, 1, limitar(E.coracoes * 1.3, 0, 1) * 0.94, 0, 0.5, 0.5);
    }
  }

  function desenharRente() {
    if (!niveis[nivel].rente || calmo || E.arvore <= 0.02) {
      return;
    }
    for (const p of rente) {
      if (Math.cos(p.ang - cam.ang) < 0.5) {
        continue;
      }
      projetar(Math.sin(p.ang) * p.r, p.y, Math.cos(p.ang) * p.r);
      if (P.d < 44 || P.d > 420) {
        continue;
      }
      const some = suave((P.d - 44) / 60) * E.arvore;
      if (p.tipo === "bokeh") {
        const t = 17 * p.t * P.e;
        por(S.bokeh, P.x, P.y, t, t, 0, 1, 0.68, 0.34, 0.24 * some * (0.8 + batida * 0.4), 1, 0.5, 0.5);
      } else {
        const t = 74 * p.t * P.e;
        const lado = P.x < tela.largura / 2 ? -1 : 1;
        por(S.galhoLonge, P.x + lado * t * 0.3, P.y - t * 0.3, t, t, lado * -0.5, 0.5, 0.62, 0.72, 0.9 * some, 0, 0.5, 0.2);
      }
    }
  }

  function desenharFaiscas(dt) {
    for (let i = faiscas.length - 1; i >= 0; i--) {
      const f = faiscas[i];
      f.vida -= dt * 0.8;
      if (f.vida <= 0) {
        faiscas.splice(i, 1);
        continue;
      }
      f.vy += 180 * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      const soma = f.sp === "brilho" ? 1 : 0;
      por(S[f.sp], f.x, f.y, f.t * (soma ? 2.4 : 1.4), f.t * (soma ? 2.4 : 1.4), Math.sin(f.vida * 6) * 0.4, f.cor[0], f.cor[1], f.cor[2], Math.min(1, f.vida * 1.8), soma, 0.5, 0.5);
    }
  }

  function medirVelocidade(dt) {
    const agora = filme ? filme.time() : 0;
    const bruta = limitar((agora - filmeAntes) / Math.max(dt, 0.004), -9, 9);
    filmeAntes = agora;
    velocidade += (bruta - velocidade) * Math.min(1, dt * 7);
    if (Math.abs(velocidade) < 0.002) {
      velocidade = 0;
    }
  }

  // Se o aparelho engasgar, simplifica sem perder cena
  let somaTempo = 0;
  let contaTempo = 0;

  function vigiar(ms) {
    if (ms > 200 || nivel >= niveis.length - 1) {
      return;
    }
    somaTempo += ms;
    contaTempo++;
    if (contaTempo < 80) {
      return;
    }
    const media = somaTempo / contaTempo;
    somaTempo = 0;
    contaTempo = 0;
    if (media > 23) {
      nivel++;
      ajustarCanvas();
    }
  }

  function quadro(tempo, delta) {
    if (!ligado || document.hidden) {
      return;
    }
    const dt = Math.min(delta / 1000, 0.05);
    relogio += dt;
    medirVelocidade(dt);
    ouvirBatida();
    moverCamera();

    const desce = suave((cam.y - 640) / 760) * tela.visivel * 0.74;
    desenharCeu(desce);
    desenharFundo(desce);
    if (E.treno < 0.34) {
      desenharTrenoNoCeu();
    }
    desenharNeve(dt, false);
    desenharClarao();
    if (E.estrela > 0) {
      desenharArvore(dt, desce);
    }
    desenharCometa();
    if (E.chao > 0) {
      desenharChao();
    } else {
      desenharCartaNoMundo();
    }
    if (E.treno >= 0.34) {
      desenharTrenoNoCeu();
    }
    desenharRente();
    desenharNeve(dt, true);
    desenharCoracoes(dt);
    desenharFaiscas(dt);
    despejar();

    angAntes = cam.ang;
    camYAntes = cam.y;
    distAntes = cam.dist;
    moverToques();
    vigiar(delta);
  }


  /* ================= 7. O filme ================= */

  const envelope = $("#envelope");
  const mesa = $("#mesa");
  const buraco = { k: 1, aberto: 0, solta: 0, fx: 0, fy: 0, fs: 1, fr: -2 };
  const fotoAbertura = $("#foto-abertura");

  // A aba aberta é um recorte na mesa: por ela se vê o céu de verdade
  function recortarCeu() {
    if (!buraco.aberto) {
      mesa.style.clipPath = "";
      return;
    }
    const L = tela.largura;
    const A = tela.alto;
    const m = ritmo.envelope;
    const cx = m.x + m.l / 2;
    const h = m.a * 0.62;
    const k = buraco.k;
    const esq = cx - (m.l / 2) * k;
    const dir = cx + (m.l / 2) * k;
    // O envelope desce para fora da tela enquanto a ponta da aba sobe
    const base = m.y + (A - m.y + 40) * ((k - 1) / 2);
    const ponta = m.y - h - h * (k - 1);
    mesa.style.clipPath =
      "polygon(evenodd, 0 0, " + L + "px 0, " + L + "px " + A + "px, 0 " + A + "px, 0 0, " +
      // Entra 3 px atrás do envelope, para a dobra não mostrar a mesa
      esq + "px " + base + "px, " + (esq + 3) + "px " + (base + 3) + "px, " +
      (dir - 3) + "px " + (base + 3) + "px, " + dir + "px " + base + "px, " + cx + "px " + ponta + "px, " +
      esq + "px " + base + "px, 0 0)";
    $("#borda-aba polyline").setAttribute("points", esq + "," + base + " " + cx + "," + ponta + " " + dir + "," + base);
    gsap.set(envelope, { y: base - m.y, scale: k, transformOrigin: "50% 0" });
    // Fora da tela, só a foto continua aparecendo
    const caiu = base > A + 20;
    envelope.style.visibility = caiu ? "hidden" : "";

    // A foto mora no envelope, mas fica no lugar enquanto ele cai
    if (buraco.solta) {
      const meio = fotoAbertura.offsetTop + fotoAbertura.offsetHeight / 2;
      gsap.set(fotoAbertura, {
        x: buraco.fx / k,
        y: (m.y + meio - m.a * 0.78 + buraco.fy - base) / k - meio,
        scale: buraco.fs / k,
        rotation: buraco.fr,
        visibility: caiu && k < 16.9 ? "visible" : "inherit"
      });
    }
  }

  function quebrarEmLetras(alvo, texto) {
    alvo.textContent = "";
    alvo.setAttribute("aria-label", texto);
    texto.split(" ").forEach((palavra, i) => {
      if (i) {
        alvo.appendChild(document.createTextNode(" "));
      }
      const p = document.createElement("span");
      p.className = "palavra";
      p.setAttribute("aria-hidden", "true");
      for (const l of palavra) {
        const s = document.createElement("span");
        s.className = "letra";
        s.textContent = l;
        p.appendChild(s);
      }
      alvo.appendChild(p);
    });
  }

  // Divide a carta nas linhas reais desta tela
  function montarCarta() {
    const caixa = $("#carta-texto");
    caixa.textContent = "";
    D.carta.forEach((paragrafo) => {
      const p = document.createElement("p");
      paragrafo.split("\n").forEach((trecho, i) => {
        if (i) {
          p.appendChild(document.createElement("br"));
        }
        trecho.split(" ").forEach((palavra, j) => {
          if (j) {
            p.appendChild(document.createTextNode(" "));
          }
          const s = document.createElement("span");
          s.textContent = palavra;
          p.appendChild(s);
        });
      });
      caixa.appendChild(p);
    });
    caixa.querySelectorAll("p").forEach((p) => {
      const linhas = [];
      let topo = null;
      p.querySelectorAll("span").forEach((s) => {
        if (topo === null || Math.abs(s.offsetTop - topo) > 6) {
          linhas.push([]);
          topo = s.offsetTop;
        }
        linhas[linhas.length - 1].push(s.textContent);
      });
      p.textContent = "";
      linhas.forEach((l) => {
        const e = document.createElement("span");
        e.className = "linha";
        e.textContent = l.join(" ") + " ";
        p.appendChild(e);
      });
    });
    return Array.from(caixa.querySelectorAll(".linha"));
  }

  // Medidas exatas, com frações, para a aba casar com o envelope
  function medirEnvelope() {
    const e = getComputedStyle(envelope);
    return {
      x: parseFloat(e.left),
      y: parseFloat(e.top),
      l: parseFloat(e.width),
      a: parseFloat(e.height)
    };
  }

  function montarFilme() {
    const L = tela.largura;
    const A = tela.visivel;
    const f = tela.foco;
    const angFim = VOLTA_TOTAL + 0.7;

    ritmo = {
      distInteira: Math.max((f * 1290) / (0.84 * A), (f * 700) / (0.99 * L)),
      luaAz: angFim * 0.5 + Math.min(0.13, (L * 0.27) / f),
      estrelaX: 0,
      estrelaY: 0,
      estrelaR: 0,
      trenoX: 0,
      trenoY: 0,
      envelope: medirEnvelope()
    };

    const tl = gsap.timeline({ paused: true, defaults: { ease: "none" } });
    const lc = Math.min(L * 0.82, 400);

    /* --- 0 a 1,6: a aba vira o céu --- */
    tl.fromTo(buraco, { fs: 1, fy: 0 }, { fs: 1.22, fy: -A * 0.05, duration: 0.7, ease: "sine.inOut" }, 0.05);
    tl.fromTo(buraco, { fx: 0, fr: -2 }, { fx: -L * 0.62 - Math.min(L, 560), fr: -24, duration: 0.72, ease: "power2.in" }, 0.55);
    tl.to(buraco, { fs: 2, duration: 0.55, ease: "power1.in" }, 0.75);
    tl.fromTo(buraco, { k: 1 }, { k: 17, duration: 1.45, ease: "power2.in", onUpdate: recortarCeu }, 0.05);
    tl.to("#convite", { autoAlpha: 0, duration: 0.2 }, 0.05);
    tl.fromTo("#abertura", { autoAlpha: 1 }, { autoAlpha: 0, duration: 0.02 }, 1.5);

    /* --- Céu: a câmera desce entre os flocos --- */
    tl.fromTo(E, { camY: 2150, inclina: 0.1, dist: 760 }, { camY: ESTRELA_Y - 190, inclina: 0, dist: 700, duration: 2.6, ease: "camera" }, 0.3);

    gsap.set("#titulo", { autoAlpha: 1 });
    const letras = $("#titulo-texto").querySelectorAll(".letra");
    tl.fromTo(letras, { rotationX: -112, autoAlpha: 0, z: -40 }, {
      rotationX: 0,
      autoAlpha: 1,
      z: 0,
      duration: 0.5,
      stagger: 0.045,
      ease: "papel"
    }, 1.95);
    animarEscrita(tl, $("#nomes").querySelectorAll("path"), 2.95, 1.15);
    tl.fromTo("#natal", { clipPath: "inset(-20% 100% -20% 0%)" }, { clipPath: "inset(-20% -4% -20% 0%)", duration: 0.45 }, 4.1);

    /* --- Estrela --- */
    tl.to("#titulo-texto", { y: -A * 0.75, z: 220, duration: 0.8, ease: "power2.in" }, 5.05);
    tl.to("#nomes", { y: -A * 0.95, duration: 0.86, ease: "power2.in" }, 5.12);
    tl.to("#natal", { y: -A * 1.15, duration: 0.92, ease: "power2.in" }, 5.16);
    tl.to("#titulo", { autoAlpha: 0, duration: 0.02 }, 6.1);
    tl.to(E, { camY: ESTRELA_Y - 34, dist: Math.max(400, (f * 146 * 1.0) / Math.min(L * 0.56, A * 0.34)), duration: 1.25, ease: "camera" }, 5.1);
    tl.to(E, { fulgor: 1, duration: 0.7, ease: "luz" }, 6.4);

    /* --- Primeiro ápice: o rastro desenha a árvore --- */
    tl.to(E, { desenho: 1, duration: 3.1, ease: "sine.inOut" }, 7.0);
    tl.to(E, { camY: 575, dist: ritmo.distInteira, duration: 2.3, ease: "camera" }, 7.15);
    tl.to(E, { ang: 1.1, duration: 3.2, ease: "sine.inOut" }, 7.0);
    tl.fromTo(E, { roda: 0 }, { roda: -0.055, duration: 1.1, ease: "sine.inOut" }, 7.1);
    tl.to(E, { roda: 0, duration: 1.3, ease: "sine.inOut" }, 8.3);
    tl.to(E, { fulgor: 0.35, duration: 1 }, 8.6);

    /* --- O rastro sobe e a câmera mergulha --- */
    tl.to(E, { sobe: 1, duration: 0.95, ease: "power1.inOut" }, 10.6);
    tl.fromTo(E, { arvore: 0 }, { arvore: 1, duration: 1.15, ease: "sine.inOut" }, 10.75);
    tl.fromTo(E, { acende: 0 }, { acende: 1, duration: 0.05 }, 11.5);

    /* --- A espiral das fotos: corre, respira, corre --- */
    let t = 11.95;
    const grupos = Math.max(1, Math.round(N_BOLAS / 11));
    const porGrupo = (N_BOLAS - 1) / grupos;
    for (let g = 0; g < grupos; g++) {
      const de = g * porGrupo;
      const ate = (g + 1) * porGrupo;
      const corre = porGrupo - (g < grupos - 1 ? 1.4 : 0);
      tl.fromTo(E, { s: de }, { s: de + corre, duration: corre * 0.27, immediateRender: false }, t);
      t += corre * 0.27;
      if (g < grupos - 1) {
        tl.to(E, { s: ate, duration: 1.15 }, t);
        tl.to(E, { recuo: 1, duration: 0.55, ease: "sine.inOut" }, t - 0.05);
        tl.to(E, { recuo: 0, duration: 0.6, ease: "sine.inOut" }, t + 0.62);
        t += 1.15;
      }
    }
    ritmo.fimFotos = t;

    /* --- Segundo ápice: tudo aceso --- */
    tl.set(E, { camY: 575, ang: angFim, dist: ritmo.distInteira }, t - 0.4);
    tl.to(E, { arvore: 0, duration: 1.5, ease: "sine.inOut" }, t + 0.1);
    tl.to(E, { tudo: 1, duration: 1.0, ease: "sine.in" }, t + 0.35);
    tl.to(E, { fulgor: 1, duration: 0.5, ease: "luz" }, t + 1.15);
    tl.to(E, { lua: 1, duration: 0.8 }, t + 0.5);
    t += 2.35;

    /* --- Trenó: cruza a lua, contorna a árvore e solta a carta --- */
    const tTreno = t;
    tl.fromTo(E, { treno: 0 }, { treno: 1, duration: 2.7, ease: "sine.inOut" }, tTreno);
    tl.to(E, { inclina: 0.045, duration: 0.9, ease: "sine.inOut" }, tTreno);
    tl.to(E, { roda: 0.04, duration: 0.9, ease: "sine.inOut" }, tTreno + 0.3);
    tl.to(E, { roda: 0, inclina: 0, duration: 1.0, ease: "sine.inOut" }, tTreno + 1.3);

    /* --- A carta cai balançando e a câmera vai junto --- */
    const tCai = tTreno + 1.38;
    const cai = 3.1;
    // Ponto do mundo que coincide com o trenó naquele instante
    const saiY = 575 + ((A * 0.5 - A * 0.17) * (ritmo.distInteira - 350)) / f;
    tl.fromTo(E, { cartaV: 0 }, { cartaV: 1, duration: 0.05 }, tCai);
    tl.fromTo(E, { cartaZ: 350 }, { cartaZ: 500, duration: cai, ease: "sine.inOut" }, tCai);
    const saiX = (L * 0.06 * (ritmo.distInteira - 350)) / f;
    tl.fromTo(E, { cartaX: saiX, cartaY: saiY }, {
      duration: cai,
      ease: "sine.inOut",
      motionPath: {
        path: [
          { cartaX: 44, cartaY: saiY * 0.86 },
          { cartaX: -52, cartaY: saiY * 0.7 },
          { cartaX: 50, cartaY: saiY * 0.52 },
          { cartaX: -42, cartaY: saiY * 0.34 },
          { cartaX: 24, cartaY: saiY * 0.17 },
          { cartaX: -6, cartaY: 15 }
        ],
        curviness: 1.5
      }
    }, tCai);
    const giros = [0.42, -0.46, 0.44, -0.36, 0.22, -0.07];
    giros.forEach((g, i) => {
      tl.to(E, { cartaR: g, duration: cai / 6, ease: "sine.inOut" }, tCai + (i * cai) / 6);
    });
    tl.to(E, { dist: 1010, duration: 1.7, ease: "camera" }, tCai + 0.35);
    tl.to(E, { camY: 318, duration: 2.5, ease: "sine.inOut" }, tCai + 0.45);
    tl.fromTo(E, { chao: 0 }, { chao: 1, duration: 0.4 }, tCai + 0.7);
    tl.to(E, { inclina: -0.315, dist: Math.max(960, 352 + (f * 126) / (L / 2) - 65), duration: 1.5, ease: "sine.inOut" }, tCai + 1.7);
    t = tCai + cai;
    ritmo.presentes = t - 0.35;

    /* --- Pausa para os presentes e os porquinhos --- */
    tl.to(E, { ang: angFim + 0.16, duration: 1.8, ease: "sine.inOut" }, t);
    t += 1.8;
    ritmo.fimPresentes = t + 0.15;

    /* --- A carta se abre --- */
    const escala = lc / 46;
    tl.to(E, { cartaY: 34, cartaX: 0, cartaR: 0, duration: 0.95, ease: "sine.inOut" }, t);
    tl.to(E, { dist: 500 + f / escala, camY: 34, inclina: 0, duration: 1.05, ease: "camera" }, t);
    t += 1.06;
    ritmo.carta = t;
    const linhas = montarCarta();
    const folha = $("#folha");
    const altFolha = folha.offsetHeight;
    const folga = Math.max(22, (A - altFolha) / 2);
    const inicioFolha = Math.max(folga, 26);
    const dobrada = (lc * 0.86) / folha.offsetWidth;
    const terco = altFolha / 3;
    const centro = A / 2 - terco * 1.5;

    tl.fromTo("#carta", { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.06 }, t);
    tl.set(E, { cartaV: 0 }, t + 0.07);
    tl.set("#carta-envelope", { y: 0, rotation: 0 }, 0);
    tl.fromTo(".ce-selo", { scale: 1, rotation: 0, autoAlpha: 1, y: 0 }, { scale: 1.12, rotation: 24, y: A * 0.7, duration: 0.42, ease: "power2.in" }, t + 0.14);
    tl.fromTo(".ce-aba", { rotationX: 0, zIndex: 3 }, { rotationX: 178, duration: 0.5, ease: "papel" }, t + 0.24);
    tl.set(".ce-aba", { zIndex: 0 }, t + 0.42);

    gsap.set(folha, { transformOrigin: "50% 50%" });
    tl.fromTo(folha, { y: centro, scaleX: dobrada, scaleY: Math.min(dobrada, (lc * 0.56) / terco), autoAlpha: 0 }, { autoAlpha: 1, duration: 0.02 }, t + 0.4);
    tl.fromTo("#carta-envelope", { zIndex: 2 }, { zIndex: 0, duration: 0.01 }, t + 0.98);
    tl.fromTo(folha, { zIndex: 1 }, { zIndex: 3, duration: 0.01 }, t + 0.98);
    tl.set(".ce-frente", { zIndex: 2 }, 0);
    tl.to(folha, { y: centro - lc * 0.62, duration: 0.52, ease: "papel" }, t + 0.46);
    tl.to("#carta-envelope", { y: A * 1.05, rotation: 5, duration: 0.75, ease: "power2.in" }, t + 0.98);
    tl.to(folha, { y: inicioFolha, scaleX: 1, scaleY: 1, duration: 0.8, ease: "camera" }, t + 1.0);
    tl.fromTo(".dobra-1", { rotationX: -179 }, { rotationX: 0, duration: 0.62, ease: "papel" }, t + 1.2);
    tl.fromTo(".dobra-3", { rotationX: 179 }, { rotationX: 0, duration: 0.62, ease: "papel" }, t + 1.42);
    tl.fromTo("#carta-texto", { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.02 }, t + 1.7);
    // Atrás do papel, a câmera volta para a árvore inteira
    tl.to(E, { dist: ritmo.distInteira, camY: 575, inclina: 0, duration: 1.4, ease: "camera" }, t + 1.2);
    t += 2.0;

    const letrasTotal = linhas.reduce((n, l) => n + l.textContent.length, 0);
    const escrita = 5.4;
    const tEscrita = t;
    linhas.forEach((l) => {
      const d = (l.textContent.length / letrasTotal) * escrita;
      tl.fromTo(l, { clipPath: "inset(-15% 100% -25% -2%)" }, { clipPath: "inset(-15% -6% -25% -2%)", duration: d }, t);
      t += d;
    });
    const sobra = altFolha + inicioFolha + 34 - A;
    if (sobra > 0) {
      const espera = escrita * limitar((A * 0.62) / altFolha, 0.2, 0.8);
      tl.to(folha, { y: inicioFolha - sobra, duration: escrita - espera, ease: "sine.inOut" }, tEscrita + espera);
    }
    t += 0.75;

    /* --- Terceiro ápice: a melhor foto e a chuva de corações --- */
    tl.to(folha, { y: -altFolha - A * 0.25, rotation: -5, duration: 1.1, ease: "power1.in" }, t);
    tl.to("#carta", { autoAlpha: 0, duration: 0.02 }, t + 1.12);
    tl.fromTo("#final", { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.02 }, t + 0.42);
    tl.fromTo("#foto-final", { y: -A * 1.05, rotation: 17 }, { y: 0, rotation: -2.5, duration: 1.15, ease: "papel" }, t + 0.45);
    animarEscrita(tl, $("#te-amo").querySelectorAll(".contorno path"), t + 1.44, 1.15);
    animarEscrita(tl, $("#te-amo").querySelectorAll("svg > path"), t + 1.45, 1.15);
    tl.to(E, { coracoes: 1, duration: 1.5, ease: "sine.in" }, t + 0.8);
    tl.to(E, { ang: angFim + 0.55, duration: 2.8, ease: "sine.inOut" }, t);
    tl.fromTo("#de-novo", { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3 }, t + 2.65);
    t += 3.1;
    tl.to({}, { duration: 0.01 }, t);

    ritmo.total = tl.duration();
    return tl;
  }

  function ligarScroll(progresso) {
    const px = Math.round(ritmo.total * tela.visivel * 0.74);
    $("#rolo").style.height = px + tela.visivel + "px";
    gatilho = ScrollTrigger.create({
      animation: filme,
      trigger: "#rolo",
      start: 0,
      end: px,
      scrub: calmo ? true : 0.85
    });
    ScrollTrigger.refresh();
    if (progresso) {
      window.scrollTo(0, progresso * px);
      filme.progress(progresso);
    }
  }

  function ajustarCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, niveis[nivel].dpr);
    canvas.width = Math.round(tela.largura * dpr);
    canvas.height = Math.round(tela.alto * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
  }

  function medirTela() {
    tela.largura = raiz.clientWidth;
    tela.visivel = $("#regua-svh").offsetHeight || window.innerHeight;
    tela.alto = Math.max($("#regua-lvh").offsetHeight, window.innerHeight, tela.visivel);
    tela.foco = tela.visivel * 1.15;
    raiz.style.setProperty("--alto", tela.alto + "px");
    raiz.style.setProperty("--visivel", tela.visivel + "px");
  }

  function refazer() {
    const progresso = gatilho ? gatilho.progress : 0;
    if (gatilho) {
      gatilho.kill();
    }
    if (contexto) {
      contexto.revert();
    }
    Object.assign(E, estadoInicial);
    medirTela();
    ajustarCanvas();
    vestirPagina();
    buraco.k = 1;
    contexto = gsap.context(() => {
      filme = montarFilme();
    });
    if (aberto) {
      poseAberta();
      ligarScroll(progresso);
    }
  }

  const estadoInicial = Object.assign({}, E);
  let aberto = false;
  let tamanhoAntes = "";

  function aoRedimensionar() {
    // A barra do Safari só muda a altura: nada precisa ser refeito
    const agora = raiz.clientWidth + "x" + (window.innerWidth > window.innerHeight);
    const altura = Math.abs(window.innerHeight - tela.alto) / tela.alto;
    if (agora === tamanhoAntes && altura < 0.24) {
      return;
    }
    tamanhoAntes = agora;
    refazer();
  }

  /* ---------- Abertura ---------- */

  function poseAberta() {
    const m = ritmo.envelope;
    gsap.set(".env-aba", { autoAlpha: 0 });
    gsap.set(".env-selo", { autoAlpha: 0 });
    gsap.set("#foto-abertura", { autoAlpha: 1, y: -m.a * 0.78, rotation: -2 });
    gsap.set("#borda-aba", { autoAlpha: 1 });
    gsap.set("#estado", { autoAlpha: 0 });
    buraco.aberto = 1;
    buraco.solta = 1;
    recortarCeu();
  }

  function abrirEnvelope() {
    if (aberto) {
      return;
    }
    aberto = true;
    envelope.disabled = true;
    tocarMusica();
    ligado = true;
    const m = ritmo.envelope;
    const v = calmo ? 3 : 1;
    const tl = gsap.timeline();
    tl.to("#estado", { autoAlpha: 0, duration: 0.25 }, 0);
    tl.to(envelope, { scale: 0.965, duration: 0.12, ease: "power2.out" }, 0);
    tl.to(envelope, { scale: 1, duration: 0.5, ease: "pelucia" }, 0.12);
    tl.to(".selo-a", { x: -m.l * 0.34, y: m.a * 1.7, rotation: -130, duration: 0.95, ease: "power2.in" }, 0.16);
    tl.to(".selo-b", { x: m.l * 0.3, y: m.a * 1.8, rotation: 150, duration: 1.0, ease: "power2.in" }, 0.2);
    const aba = $(".env-aba");
    tl.to(aba, {
      rotationX: 180,
      duration: 1.05,
      ease: "papel",
      onUpdate: () => {
        // Passou de 90 graus: aparece o lado de dentro
        const virou = gsap.getProperty(aba, "rotationX") > 90;
        $(".env-aba-fora").style.visibility = virou ? "hidden" : "visible";
        $(".env-aba-dentro").style.visibility = virou ? "visible" : "hidden";
      }
    }, 0.42);
    tl.set(".env-aba", { zIndex: 0 }, 0.7);
    // A foto começa menor, inteira dentro do envelope, e cresce ao sair
    const meioFoto = fotoAbertura.offsetTop + fotoAbertura.offsetHeight / 2;
    tl.set(fotoAbertura, { autoAlpha: 1, y: m.a * 0.55 - meioFoto, scale: 0.62, rotation: 0 }, 0.62);
    tl.add(() => {
      buraco.aberto = 1;
      recortarCeu();
      gsap.set("#borda-aba", { autoAlpha: 1 });
    }, 1.47);
    tl.to(".env-aba", { autoAlpha: 0, duration: 0.5 }, 1.48);
    tl.to(fotoAbertura, { y: -m.a * 0.78, scale: 1, rotation: -2, duration: 1.05, ease: "papel" }, 1.0);
    tl.set(".env-selo", { autoAlpha: 0 }, 1.3);
    tl.add(() => {
      buraco.solta = 1;
      raiz.classList.remove("fechado");
      window.scrollTo(0, 0);
      ligarScroll(0);
      gsap.to("#convite", { autoAlpha: 1, duration: 0.6 });
    }, 2.08);
    tl.timeScale(v);
  }

  // "Ver de novo": tudo volta a ser como ao abrir a página
  let recomecando = false;

  function recomecar() {
    if (recomecando) {
      return;
    }
    recomecando = true;
    gsap.to("#palco", {
      autoAlpha: 0,
      duration: 0.45,
      ease: "sine.in",
      onComplete: () => {
        voltarAoEnvelope();
        gsap.to("#palco", {
          autoAlpha: 1,
          duration: 0.6,
          ease: "sine.out",
          clearProps: "opacity,visibility",
          onComplete: () => {
            recomecando = false;
          }
        });
      }
    });
  }

  function voltarAoEnvelope() {
    ligado = false;
    aberto = false;
    esconderBilhete();
    fecharTempo();
    mostrarDica("");
    if (caixaAberta >= 0) {
      caixaAberta = -1;
    }
    caixas.forEach((c) => {
      gsap.killTweensOf(c);
      Object.assign(c, { tema: 0, tampaX: 0, tampaY: 0, tampaR: 0, aperta: 0 });
    });
    Object.keys(usados).forEach((u) => delete usados[u]);
    faiscas.length = 0;
    if (som.audio) {
      som.audio.pause();
      som.audio.currentTime = 0;
    }

    if (gatilho) {
      gatilho.kill();
      gatilho = null;
    }
    contexto.revert();
    window.scrollTo({ top: 0, behavior: "instant" });
    $("#rolo").style.height = "";
    raiz.classList.add("fechado");

    const partes = [envelope, "#foto-abertura", ".env-aba", ".env-aba span", ".env-selo", ".selo-metade", "#borda-aba", "#estado", "#convite", "#abertura"];
    gsap.killTweensOf(partes);
    gsap.set(partes, { clearProps: "all" });
    mesa.style.clipPath = "";
    Object.assign(buraco, { k: 1, aberto: 0, solta: 0, fx: 0, fy: 0, fs: 1, fr: -2 });
    Object.assign(E, estadoInicial);
    contexto = gsap.context(() => {
      filme = montarFilme();
    });
    ligado = true;
    quadro(0, 16);
    ligado = false;
    envelope.disabled = false;
  }


  /* ================= 8. Toques, bilhetes e galeria ================= */

  function criarToque(rotulo, acao) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "toque";
    b.setAttribute("aria-label", rotulo);
    b.addEventListener("click", acao);
    $("#toques").appendChild(b);
    return b;
  }

  function posicionar(b, x, y, raio, visivel) {
    const dentro = visivel && x > -raio && x < tela.largura + raio && y > -raio && y < tela.visivel + raio;
    if (!dentro) {
      if (b.style.visibility !== "hidden") {
        b.style.visibility = "hidden";
      }
      return;
    }
    const e = Math.max(raio * 2, 46) / 100;
    b.style.visibility = "visible";
    b.style.transform = "translate3d(" + x.toFixed(1) + "px," + y.toFixed(1) + "px,0) scale(" + e.toFixed(3) + ")";
  }

  let toqueEstrela = null;
  const usados = {};
  let dicaAtual = "";

  function mostrarDica(texto) {
    if (texto === dicaAtual) {
      return;
    }
    dicaAtual = texto;
    const d = $("#dica");
    if (texto) {
      d.textContent = texto;
    }
    d.classList.toggle("vista", Boolean(texto));
  }

  function moverToques() {
    const t = filme ? filme.time() : 0;
    const naEstrela = t > 2.6 && t < 7.6;
    posicionar(toqueEstrela, ritmo.estrelaX, ritmo.estrelaY, ritmo.estrelaR, naEstrela);
    if (!naEstrela && !$("#tempo").hidden) {
      fecharTempo();
    }

    const naArvore = E.arvore > 0.75 || (E.tudo > 0.9 && t < ritmo.fimFotos + 2.6);
    for (const b of bolas) {
      posicionar(b.toque, b.px, b.py, b.pr, naArvore && b.visivel);
    }

    const nosPresentes = t > ritmo.presentes && t < ritmo.fimPresentes;
    for (const c of caixas) {
      posicionar(c.toque, c.px || 0, c.py || 0, c.pr || 0, nosPresentes);
    }
    for (const p of porquinhos) {
      posicionar(p.toque, p.px || 0, p.py || 0, p.pr || 0, nosPresentes);
    }
    // Rolou a página: o bilhete se fecha sozinho
    if (bilheteVisto && (!nosPresentes || Math.abs(window.scrollY - bilheteEm) > 24)) {
      fecharBilhete();
    }

    let dica = "";
    if (t > 6.05 && t < 7.05 && !usados.estrela) {
      dica = "Toque na estrela";
    } else if (t > 12.1 && t < 14.6 && !usados.bola) {
      dica = "Toque nas fotos para abrir";
    } else if (nosPresentes && !usados.caixa && t > ritmo.presentes + 0.2) {
      dica = "Toque nos presentes e porquinhos";
    }
    mostrarDica(dica);
  }

  /* ---------- Tempo juntos ---------- */

  function plural(n, um, varios) {
    return n + " " + (n === 1 ? um : varios);
  }

  // Conta no calendário de Brasília (UTC-3)
  function tempoJuntos(agora) {
    const fuso = 3 * 3600000;
    const a = new Date(new Date(D.inicio).getTime() - fuso);
    const b = new Date(agora - fuso);
    let anos = b.getUTCFullYear() - a.getUTCFullYear();
    let meses = b.getUTCMonth() - a.getUTCMonth();
    let dias = b.getUTCDate() - a.getUTCDate();
    if (dias < 0) {
      meses--;
      dias += new Date(Date.UTC(b.getUTCFullYear(), b.getUTCMonth(), 0)).getUTCDate();
    }
    if (meses < 0) {
      anos--;
      meses += 12;
    }
    return {
      anos: anos,
      meses: meses,
      dias: dias,
      horas: b.getUTCHours(),
      minutos: b.getUTCMinutes(),
      segundos: b.getUTCSeconds()
    };
  }

  let relogioTempo = 0;

  function escreverTempo() {
    const t = tempoJuntos(Date.now());
    $(".tempo-data").textContent =
      plural(t.anos, "ano", "anos") + ", " +
      plural(t.meses, "mês", "meses") + " e " +
      plural(t.dias, "dia", "dias");
    $(".tempo-hora").textContent =
      plural(t.horas, "hora", "horas") + ", " +
      plural(t.minutos, "minuto", "minutos") + " e " +
      plural(t.segundos, "segundo", "segundos");
  }

  function abrirTempo() {
    usados.estrela = true;
    const caixa = $("#tempo");
    soltarFaiscas(ritmo.estrelaX, ritmo.estrelaY, "brilho", 22, [1, 0.8, 0.46]);
    if (!caixa.hidden) {
      return;
    }
    escreverTempo();
    caixa.hidden = false;
    clearInterval(relogioTempo);
    relogioTempo = setInterval(escreverTempo, 1000);
    gsap.killTweensOf(["#tempo", "#tempo p"]);
    gsap.set("#tempo", { autoAlpha: 1 });
    gsap.fromTo("#tempo p", { scale: 0.3, y: -tela.visivel * 0.26, autoAlpha: 0 }, {
      scale: 1,
      y: 0,
      autoAlpha: 1,
      duration: 0.9,
      stagger: 0.12,
      ease: "luz"
    });
  }

  function fecharTempo() {
    clearInterval(relogioTempo);
    $("#tempo").hidden = true;
  }

  /* ---------- Presentes ---------- */

  let caixaAberta = -1;
  let bilheteVisto = false;
  let bilheteEm = 0;

  function abrirCaixa(i) {
    usados.caixa = true;
    if (caixaAberta === i) {
      fecharBilhete();
      return;
    }
    if (caixaAberta >= 0) {
      guardarCaixa(caixaAberta);
    }
    caixaAberta = i;
    const c = caixas[i];
    const lado = i < 2 ? -1 : 1;
    gsap.killTweensOf(c);
    const tl = gsap.timeline();
    tl.to(c, { aperta: 1, duration: 0.13, ease: "power2.out" });
    tl.to(c, { aperta: 0, duration: 0.5, ease: "pelucia" });
    tl.to(c, { tampaY: -1.05, duration: 0.36, ease: "power2.out" }, 0.13);
    tl.to(c, { tampaX: lado * 0.62, tampaR: lado * 1.0, duration: 0.8, ease: "sine.out" }, 0.13);
    tl.to(c, { tampaY: 0.42, duration: 0.5, ease: "bounce.out" }, 0.5);
    tl.to(c, { tema: 1, duration: 0.8, ease: "pelucia" }, 0.24);
    tl.add(() => soltarFaiscas(c.px, c.py - c.pr * 0.6, "brilho", 14, [1, 0.78, 0.44]), 0.16);
    abrirBilhete(i, c);
  }

  function guardarCaixa(i) {
    const c = caixas[i];
    gsap.killTweensOf(c);
    gsap.to(c, { tema: 0, tampaX: 0, tampaY: 0, tampaR: 0, aperta: 0, duration: 0.55, ease: "papel" });
  }

  function abrirBilhete(i, c) {
    const b = $("#bilhete");
    b.querySelector("p").textContent = D.bilhetes[i].texto;
    b.hidden = false;
    bilheteVisto = true;
    bilheteEm = window.scrollY;
    gsap.killTweensOf(b);
    const dx = c.px - tela.largura / 2;
    const dy = c.py - b.offsetTop - b.offsetHeight / 2;
    gsap.fromTo(b, { x: dx, y: dy, scale: 0.08, rotation: i % 2 ? 24 : -24, scaleY: 0.02, autoAlpha: 1 }, {
      x: 0,
      y: 0,
      scaleX: 1,
      scaleY: 1,
      rotation: i % 2 ? 1.2 : -1.4,
      duration: calmo ? 0.01 : 0.95,
      delay: 0.22,
      ease: "papel"
    });
  }

  function esconderBilhete() {
    const b = $("#bilhete");
    bilheteVisto = false;
    gsap.killTweensOf(b);
    gsap.set(b, { clearProps: "transform,opacity,visibility" });
    b.hidden = true;
  }

  function fecharBilhete() {
    const b = $("#bilhete");
    // Só uma vez: chamada a cada quadro, a saída nunca terminaria
    bilheteVisto = false;
    if (caixaAberta >= 0) {
      guardarCaixa(caixaAberta);
      caixaAberta = -1;
    }
    gsap.killTweensOf(b);
    gsap.to(b, {
      autoAlpha: 0,
      scaleY: 0.1,
      duration: 0.25,
      ease: "power2.in",
      onComplete: esconderBilhete
    });
  }

  function pularPorco(i) {
    usados.porco = true;
    const p = porquinhos[i];
    gsap.killTweensOf(p);
    p.feliz = true;
    const lado = i % 2 ? 1 : -1;
    const tl = gsap.timeline({
      onComplete: () => {
        p.feliz = false;
      }
    });
    tl.to(p, { sy: 0.78, sx: 1.16, duration: 0.13, ease: "power2.out" });
    tl.to(p, { sy: 1.12, sx: 0.92, duration: 0.14, ease: "power2.out" });
    tl.to(p, { y: 34, rot: lado * 0.2, duration: 0.3, ease: "power2.out" }, 0.13);
    tl.to(p, { y: 0, rot: 0, duration: 0.27, ease: "power2.in" }, 0.43);
    tl.to(p, { sy: 0.8, sx: 1.17, duration: 0.09, ease: "power1.out" }, 0.7);
    tl.to(p, { sy: 1, sx: 1, duration: 0.6, ease: "pelucia" }, 0.79);
    soltarFaiscas(p.px, p.py - p.pr * 0.6, "coracao", 6, [1, 1, 1]);
  }

  /* ---------- Galeria ---------- */

  const galeria = $("#galeria");
  const trilho = $(".galeria-trilho");
  const quadros = [];
  let fotoAtual = 0;
  let focoAntes = null;

  function montarGaleria() {
    bolas.forEach((b) => {
      const q = document.createElement("div");
      q.className = "quadro";
      const fig = document.createElement("figure");
      fig.className = "polaroide";
      fig.style.setProperty("--prop", b.foto.largura / b.foto.altura);
      const img = document.createElement("img");
      img.alt = b.foto.legenda;
      img.width = b.foto.largura;
      img.height = b.foto.altura;
      img.decoding = "async";
      img.draggable = false;
      const leg = document.createElement("figcaption");
      leg.textContent = b.foto.legenda;
      if (b.foto.data) {
        const d = document.createElement("time");
        d.dateTime = b.foto.data.split("/").reverse().join("-");
        d.textContent = b.foto.data;
        leg.appendChild(d);
      }
      fig.appendChild(img);
      fig.appendChild(leg);
      q.appendChild(fig);
      trilho.appendChild(q);
      quadros.push({ q: q, fig: fig, img: img, src: "fotos/" + b.foto.arquivo });
    });

    let espera = 0;
    trilho.addEventListener("scroll", () => {
      if (espera) {
        return;
      }
      espera = requestAnimationFrame(() => {
        espera = 0;
        const i = Math.round(trilho.scrollLeft / trilho.clientWidth);
        if (i !== fotoAtual && !galeria.hidden) {
          fotoAtual = i;
          carregarPerto(i);
          atualizarSetas();
        }
      });
    }, { passive: true });

    $(".galeria-antes").addEventListener("click", () => irPara(fotoAtual - 1));
    $(".galeria-depois").addEventListener("click", () => irPara(fotoAtual + 1));
    galeria.querySelector(".fechar").addEventListener("click", fecharGaleria);
    trilho.addEventListener("click", (e) => {
      if (e.target.classList.contains("quadro")) {
        fecharGaleria();
      }
    });
    document.addEventListener("keydown", (e) => {
      if (galeria.hidden) {
        return;
      }
      if (e.key === "Escape") {
        fecharGaleria();
      }
      if (e.key === "ArrowRight") {
        irPara(fotoAtual + 1);
      }
      if (e.key === "ArrowLeft") {
        irPara(fotoAtual - 1);
      }
      if (e.key === "Tab") {
        const botoes = Array.from(galeria.querySelectorAll("button:not(:disabled)"));
        const i = botoes.indexOf(document.activeElement);
        e.preventDefault();
        botoes[(i + (e.shiftKey ? -1 : 1) + botoes.length) % botoes.length].focus();
      }
    });
  }

  function carregarPerto(i) {
    [i, i + 1, i - 1, i + 2].forEach((n) => {
      const q = quadros[n];
      if (q && !q.img.getAttribute("src")) {
        q.img.src = q.src;
      }
    });
    // Solta as fotos distantes: poupa a memória do celular
    quadros.forEach((q, n) => {
      if (Math.abs(n - i) > 4 && q.img.getAttribute("src")) {
        q.img.removeAttribute("src");
      }
    });
  }

  function atualizarSetas() {
    $(".galeria-antes").disabled = fotoAtual <= 0;
    $(".galeria-depois").disabled = fotoAtual >= quadros.length - 1;
  }

  function irPara(i) {
    const n = limitar(i, 0, quadros.length - 1);
    trilho.scrollTo({ left: n * trilho.clientWidth, behavior: calmo ? "auto" : "smooth" });
  }

  function trajeto(b, fig) {
    const r = fig.querySelector("img").getBoundingClientRect();
    const c = fig.getBoundingClientRect();
    const menor = Math.min(r.width, r.height) / 2;
    return {
      x: b.px - (r.left + r.width / 2),
      y: b.py - (r.top + r.height / 2),
      escala: b.pr / menor,
      raio: menor,
      cx: r.left + r.width / 2 - c.left,
      cy: r.top + r.height / 2 - c.top,
      total: Math.hypot(c.width, c.height)
    };
  }

  async function abrirFoto(i) {
    usados.bola = true;
    const b = bolas[i];
    const q = quadros[i];
    focoAntes = document.activeElement;
    fotoAtual = i;
    carregarPerto(i);
    galeria.hidden = false;
    galeria.style.visibility = "hidden";
    raiz.classList.add("parado");
    trilho.scrollLeft = i * trilho.clientWidth;
    atualizarSetas();
    try {
      await Promise.race([q.img.decode(), new Promise((r) => setTimeout(r, 700))]);
    } catch (erro) {
      // A polaroide abre mesmo assim e a foto entra quando chegar
    }
    galeria.style.visibility = "";
    const t = trajeto(b, q.fig);
    gsap.killTweensOf([q.fig, ".galeria-fundo", "#galeria > button"]);
    gsap.fromTo(".galeria-fundo", { opacity: 0 }, { opacity: 1, duration: 0.6 });
    gsap.fromTo("#galeria > button", { opacity: 0 }, { opacity: (n, e) => (e.disabled ? 0.25 : 1), duration: 0.4, delay: 0.55, clearProps: "opacity" });
    gsap.fromTo(q.fig, {
      transformOrigin: t.cx + "px " + t.cy + "px",
      x: t.x,
      y: t.y,
      scale: t.escala,
      rotationY: -70,
      rotation: 0,
      clipPath: "circle(" + t.raio + "px at " + t.cx + "px " + t.cy + "px)"
    }, {
      x: 0,
      y: 0,
      scale: 1,
      rotationY: 0,
      rotation: i % 2 ? 1.4 : -1.6,
      duration: calmo ? 0.01 : 0.95,
      ease: "vidro"
    });
    gsap.to(q.fig, {
      clipPath: "circle(" + t.total + "px at " + t.cx + "px " + t.cy + "px)",
      duration: calmo ? 0.01 : 0.6,
      delay: calmo ? 0 : 0.36,
      ease: "power2.inOut",
      onComplete: () => gsap.set(q.fig, { clipPath: "none" })
    });
    galeria.querySelector(".fechar").focus({ preventScroll: true });
  }

  function fecharGaleria() {
    if (galeria.hidden || galeria.dataset.saindo) {
      return;
    }
    galeria.dataset.saindo = "1";
    const b = bolas[fotoAtual];
    const q = quadros[fotoAtual];
    const volta = b.visivel && b.px > 0 && b.px < tela.largura && b.py > 0 && b.py < tela.visivel;
    const t = trajeto(b, q.fig);
    gsap.killTweensOf(q.fig);
    gsap.to(".galeria-fundo", { opacity: 0, duration: 0.45 });
    const fim = () => {
      galeria.hidden = true;
      delete galeria.dataset.saindo;
      gsap.set(q.fig, { clearProps: "transform,clipPath,opacity" });
      raiz.classList.remove("parado");
      if (focoAntes) {
        focoAntes.focus({ preventScroll: true });
      }
    };
    if (volta && !calmo) {
      gsap.set(q.fig, { transformOrigin: t.cx + "px " + t.cy + "px", clipPath: "circle(" + t.total + "px at " + t.cx + "px " + t.cy + "px)" });
      gsap.to(q.fig, {
        x: t.x,
        y: t.y,
        scale: t.escala,
        rotation: 0,
        clipPath: "circle(" + t.raio + "px at " + t.cx + "px " + t.cy + "px)",
        duration: 0.55,
        ease: "power2.inOut",
        onComplete: fim
      });
    } else {
      gsap.to(q.fig, { y: tela.visivel * 0.5, rotation: 9, opacity: 0, duration: 0.4, ease: "power2.in", onComplete: fim });
    }
  }

  function criarToques() {
    toqueEstrela = criarToque("Ver há quanto tempo estamos juntos", abrirTempo);
    bolas.forEach((b, i) => {
      b.toque = criarToque("Abrir foto: " + b.foto.legenda, () => abrirFoto(i));
      b.toque.classList.add("toque-foto");
    });
    caixas.forEach((c, i) => {
      c.toque = criarToque("Abrir presente: " + D.bilhetes[i].nome, () => abrirCaixa(i));
      c.toque.classList.add("toque-caixa");
    });
    porquinhos.forEach((p, i) => {
      p.toque = criarToque("Fazer o porquinho " + (i + 1) + " pular", () => pularPorco(i));
      p.toque.classList.add("toque-porco");
    });
  }


  /* ================= 9. Som ================= */

  const som = {
    audio: null,
    contexto: null,
    ganho: null,
    analise: null,
    dados: null,
    mudo: false,
    baixo: false,
    media: 0.3
  };

  function prepararMusica() {
    if (!D.musica || !D.musica.arquivo) {
      return;
    }
    const a = new Audio();
    a.src = D.musica.arquivo;
    a.loop = true;
    a.preload = "auto";
    a.addEventListener("error", () => {
      console.warn("Música não encontrada:", D.musica.arquivo);
      som.audio = null;
      $("#som").hidden = true;
    });
    som.audio = a;
    $("#som").hidden = false;
  }

  function volumeAlvo() {
    if (som.mudo) {
      return 0;
    }
    return som.baixo ? D.musica.volumeNaCarta : D.musica.volume;
  }

  function ajustarVolume(segundos) {
    if (!som.audio) {
      return;
    }
    const alvo = volumeAlvo();
    if (som.ganho) {
      const g = som.ganho.gain;
      const agora = som.contexto.currentTime;
      g.cancelScheduledValues(agora);
      g.setValueAtTime(g.value, agora);
      g.linearRampToValueAtTime(alvo, agora + segundos);
    } else {
      gsap.to(som.audio, { volume: alvo, duration: segundos, overwrite: true });
    }
  }

  function tocarMusica() {
    if (!som.audio) {
      return;
    }
    if (som.contexto) {
      som.contexto.resume();
      if (som.ganho) {
        som.ganho.gain.value = 0;
      }
      som.audio.play().then(() => ajustarVolume(4)).catch(() => alternarSom(true));
      return;
    }
    const Contexto = window.AudioContext || window.webkitAudioContext;
    try {
      som.contexto = new Contexto();
      const fonte = som.contexto.createMediaElementSource(som.audio);
      som.ganho = som.contexto.createGain();
      som.ganho.gain.value = 0;
      som.analise = som.contexto.createAnalyser();
      som.analise.fftSize = 256;
      som.dados = new Uint8Array(som.analise.frequencyBinCount);
      fonte.connect(som.analise);
      fonte.connect(som.ganho);
      som.ganho.connect(som.contexto.destination);
      som.contexto.resume();
    } catch (erro) {
      som.ganho = null;
      som.audio.volume = 0;
    }
    som.audio.play().then(() => ajustarVolume(4)).catch(() => {
      // O navegador recusou: o botão de som tenta de novo
      alternarSom(true);
    });
  }

  function alternarSom(mudo) {
    som.mudo = typeof mudo === "boolean" ? mudo : !som.mudo;
    const b = $("#som");
    b.setAttribute("aria-pressed", String(som.mudo));
    b.setAttribute("aria-label", som.mudo ? "Ligar a música" : "Desligar a música");
    if (!som.mudo && som.audio && som.audio.paused && aberto) {
      som.audio.play().catch(() => {});
    }
    if (som.audio) {
      som.audio.muted = som.mudo;
    }
    ajustarVolume(0.3);
  }

  // Sem música, as luzes só respiram
  function ouvirBatida() {
    const respira = 0.4 + 0.22 * Math.sin(relogio * 1.15);
    if (!som.analise || som.mudo || som.audio.paused) {
      batida += (respira - batida) * 0.05;
    } else {
      som.analise.getByteFrequencyData(som.dados);
      const grave = (som.dados[1] + som.dados[2] + som.dados[3]) / 765;
      som.media += (grave - som.media) * 0.02;
      const alvo = limitar(0.4 + (grave - som.media) * 2.4, 0, 1);
      // Sobe rápido, desce devagar: pulsa sem piscar
      batida += (alvo - batida) * (alvo > batida ? 0.22 : 0.06);
    }
    const naCarta = filme && ritmo.carta && filme.time() > ritmo.carta;
    if (Boolean(naCarta) !== som.baixo) {
      som.baixo = Boolean(naCarta);
      ajustarVolume(1.6);
    }
  }


  /* ================= 10. Início ================= */

  // Cópias das miniaturas em texto, só para quando a hospedagem
  // (ou o arquivo aberto direto do zip) não deixa ler as imagens
  let reserva = null;

  function carregarReserva() {
    if (!reserva) {
      reserva = new Promise((ok) => {
        const s = document.createElement("script");
        s.onload = () => ok(window.MINIATURAS || {});
        s.onerror = () => ok({});
        s.src = "fotos/reserva.js";
        document.head.appendChild(s);
      });
    }
    return reserva;
  }

  function abrirImagem(url) {
    return new Promise((ok, falha) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => falha(new Error("Não abriu: " + url.slice(0, 60)));
      i.src = url;
    });
  }

  // A placa de vídeo só aceita imagens que a página pode ler
  function podeLer(imagem) {
    const x = criarTela(1, 1).getContext("2d");
    x.drawImage(imagem, 0, 0, 1, 1);
    try {
      x.getImageData(0, 0, 1, 1);
      return true;
    } catch (erro) {
      return false;
    }
  }

  // Tenta o arquivo direto; se não servir, usa a cópia de reserva
  async function carregarImagem(src) {
    try {
      const direta = await abrirImagem(src);
      if (podeLer(direta)) {
        return direta;
      }
    } catch (erro) {
      // Segue para a reserva
    }
    const copias = await carregarReserva();
    return abrirImagem(copias[src.split("/").pop()] || src);
  }

  async function carregarFotos(avancar) {
    const folhas = [criarTela(2048, 2048), criarTela(2048, 2048)];
    folhas.forEach((c) => {
      const x = c.getContext("2d");
      x.fillStyle = "#c98b5a";
      x.fillRect(0, 0, 2048, 2048);
    });
    const total = bolas.length + 2;
    let prontas = 0;
    const contar = () => {
      prontas++;
      avancar(prontas / total);
    };
    const tarefas = bolas.map(async (b) => {
      try {
        const i = await carregarImagem("fotos/mini/" + b.foto.arquivo);
        const x = folhas[b.i < 25 ? 0 : 1].getContext("2d");
        const lugar = b.i % 25;
        x.drawImage(i, (lugar % 5) * 409 + 4, Math.floor(lugar / 5) * 409 + 4, 400, 400);
      } catch (erro) {
        console.warn("Foto não carregou:", b.foto.arquivo);
      }
      contar();
    });
    [["#foto-abertura img", D.fotoAbertura], ["#foto-final img", D.fotoFinal]].forEach((par) => {
      const foto = D.fotos[par[1] - 1];
      const img = $(par[0]);
      img.alt = foto.legenda;
      img.width = foto.largura;
      img.height = foto.altura;
      tarefas.push(new Promise((ok) => {
        img.onload = ok;
        img.onerror = ok;
        img.src = "fotos/" + foto.arquivo;
      }).then(contar));
    });
    await Promise.all(tarefas);
    return folhas;
  }

  // Enquanto ela assiste, as fotos grandes chegam sem pressa
  function carregarResto() {
    let i = 0;
    const proxima = () => {
      const q = quadros[i];
      i++;
      if (!q) {
        return;
      }
      const img = new Image();
      img.onload = proxima;
      img.onerror = proxima;
      img.src = q.src;
    };
    proxima();
    proxima();
  }

  // Aparelho sem WebGL: o presente vira uma página simples, completa
  function versaoSimples() {
    raiz.classList.remove("fechado");
    const p = $("#palco");
    p.style.cssText = "position:static;height:auto;overflow:visible;padding:40px 20px;max-width:560px;margin:0 auto";
    p.textContent = "";
    const por = (tag, texto) => {
      const e = document.createElement(tag);
      e.textContent = texto;
      e.style.margin = "0 0 18px";
      p.appendChild(e);
      return e;
    };
    por("h1", D.textos.titulo).style.font = "900 46px/1 var(--titulo)";
    por("p", D.dela + " " + D.textos.ligacao + " " + D.meu + ", " + D.textos.natal);
    D.fotos.forEach((f) => {
      const i = document.createElement("img");
      i.src = "fotos/" + f.arquivo;
      i.alt = f.legenda;
      i.loading = "lazy";
      i.width = f.largura;
      i.height = f.altura;
      i.style.cssText = "width:100%;height:auto;border-radius:4px";
      p.appendChild(i);
      por("p", f.legenda + (f.data ? " " + f.data : ""));
    });
    D.bilhetes.forEach((b) => por("p", b.texto));
    D.carta.forEach((c) => {
      por("p", c).style.whiteSpace = "pre-line";
    });
    por("p", D.textos.final);
  }

  async function iniciar() {
    if (!gl) {
      versaoSimples();
      return;
    }

    if ("scrollRestoration" in history) {
      history.scrollRestoration = "manual";
    }
    window.scrollTo(0, 0);

    escrever($(".env-para"), [D.textos.paraQuem], 36);
    quebrarEmLetras($("#titulo-texto"), D.textos.titulo);
    escrever($("#nomes"), [D.dela, "*", D.meu], 44);
    escrever($("#te-amo"), [D.textos.final], 48);
    contornar($("#te-amo"));
    $("#natal").textContent = D.textos.natal;
    $(".tempo-abre").textContent = D.textos.tempo;

    medirTela();
    tamanhoAntes = raiz.clientWidth + "x" + (window.innerWidth > window.innerHeight);
    vestirPagina();
    montarAtlas();
    montarGaleria();
    criarToques();
    prepararMusica();

    const estado = $("#estado");
    const espera = document.fonts && document.fonts.load
      ? Promise.all([
        document.fonts.load("600 24px Caveat", "áçã"),
        document.fonts.load("900 48px 'Elsie Swash Caps'", "áçã"),
        document.fonts.load("400 48px 'Elsie Swash Caps'", "áçã")
      ]).catch(() => {})
      : Promise.resolve();
    const limite = new Promise((ok) => setTimeout(ok, 6000));
    const [folhas] = await Promise.all([
      carregarFotos((p) => {
        estado.textContent = "Preparando o seu presente, " + Math.round(p * 100) + "%";
      }),
      Promise.race([espera, limite])
    ]);

    prepararGL(folhas);
    ajustarCanvas();
    folhas.forEach(soltar);

    contexto = gsap.context(() => {
      filme = montarFilme();
    });

    // Um quadro de aquecimento, para nada engasgar no toque
    ligado = true;
    quadro(0, 16);
    ligado = false;
    gsap.ticker.lagSmoothing(500, 33);
    gsap.ticker.add(quadro);

    window.addEventListener("resize", aoRedimensionar);
    canvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      ligado = false;
    });
    canvas.addEventListener("webglcontextrestored", () => location.reload());
    document.addEventListener("visibilitychange", () => {
      if (!som.audio || !aberto) {
        return;
      }
      if (document.hidden) {
        som.audio.pause();
      } else if (!som.mudo) {
        som.audio.play().catch(() => {});
      }
    });

    envelope.addEventListener("click", abrirEnvelope);
    $("#som").addEventListener("click", () => alternarSom());
    $("#bilhete .fechar").addEventListener("click", fecharBilhete);
    $("#de-novo").addEventListener("click", recomecar);

    envelope.disabled = false;
    envelope.setAttribute("aria-label", D.textos.paraQuem + ". Abrir envelope");
    estado.textContent = "Toque para abrir";
    carregarResto();
  }

  // Janela para os testes automáticos
  window.CENA = {
    E: E,
    bolas: bolas,
    caixas: caixas,
    porquinhos: porquinhos,
    som: som,
    tempoJuntos: tempoJuntos,
    ver: () => ({
      tempo: filme && filme.time(),
      total: ritmo && ritmo.total,
      ritmo: ritmo,
      nivel: nivel,
      velocidade: velocidade
    })
  };

  iniciar().catch((erro) => {
    console.error(erro);
    versaoSimples();
  });
})();
