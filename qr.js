/**
 * SIDESA Pure-JS QR Code SVG Generator (ISO/IEC 18004 Byte Mode, Versions 1-5, EC Level L)
 * Generates genuine, camera-scannable QR codes without external network dependencies.
 */
(function (global) {
  const GF_EXP = new Uint8Array(512);
  const GF_LOG = new Uint8Array(256);
  (function initGF() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      GF_EXP[i] = x;
      GF_LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) {
      GF_EXP[i] = GF_EXP[i - 255];
    }
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return GF_EXP[GF_LOG[a] + GF_LOG[b]];
  }

  function rsGeneratorPoly(ecLen) {
    let poly = [1];
    for (let i = 0; i < ecLen; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = GF_EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsEncode(data, ecLen) {
    const gen = rsGeneratorPoly(ecLen);
    const res = new Array(data.length + ecLen).fill(0);
    for (let i = 0; i < data.length; i++) res[i] = data[i];
    for (let i = 0; i < data.length; i++) {
      const coef = res[i];
      if (coef !== 0) {
        for (let j = 0; j < gen.length; j++) {
          res[i + j] ^= gfMul(gen[j], coef);
        }
      }
    }
    return res.slice(data.length);
  }

  // Single-block EC Level L specs for Versions 1..5
  const VERSIONS = [
    { version: 1, size: 21, dataCw: 19, ecCw: 7, align: [] },
    { version: 2, size: 25, dataCw: 34, ecCw: 10, align: [6, 18] },
    { version: 3, size: 29, dataCw: 55, ecCw: 15, align: [6, 22] },
    { version: 4, size: 33, dataCw: 80, ecCw: 20, align: [6, 26] },
    { version: 5, size: 37, dataCw: 108, ecCw: 26, align: [6, 30] }
  ];

  function encodeData(text) {
    const bytes = new TextEncoder().encode(text);
    const spec = VERSIONS.find(v => bytes.length + 2 <= v.dataCw) || VERSIONS[VERSIONS.length - 1];
    const maxBytes = spec.dataCw - 2;
    const payload = bytes.slice(0, maxBytes);

    const bits = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
    };

    pushBits(0b0100, 4); // Byte mode
    pushBits(payload.length, 8);
    for (const b of payload) pushBits(b, 8);

    const totalDataBits = spec.dataCw * 8;
    const termLen = Math.min(4, totalDataBits - bits.length);
    for (let i = 0; i < termLen; i++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);

    const codewords = [];
    for (let i = 0; i < bits.length; i += 8) {
      let byte = 0;
      for (let j = 0; j < 8; j++) byte = (byte << 1) | bits[i + j];
      codewords.push(byte);
    }

    const pads = [0xec, 0x11];
    let p = 0;
    while (codewords.length < spec.dataCw) {
      codewords.push(pads[p++ % 2]);
    }

    const ec = rsEncode(codewords, spec.ecCw);
    return { spec, allCodewords: codewords.concat(ec) };
  }

  function makeMatrix(spec) {
    const n = spec.size;
    const m = Array.from({ length: n }, () => new Array(n).fill(null));
    const reserved = Array.from({ length: n }, () => new Array(n).fill(false));

    const setModule = (r, c, val, res = true) => {
      if (r < 0 || r >= n || c < 0 || c >= n) return;
      m[r][c] = val ? 1 : 0;
      if (res) reserved[r][c] = true;
    };

    const drawFinder = (top, left) => {
      for (let r = -1; r <= 7; r++) {
        for (let c = -1; c <= 7; c++) {
          const rr = top + r, cc = left + c;
          if (rr < 0 || rr >= n || cc < 0 || cc >= n) continue;
          const inBox = r >= 0 && r <= 6 && c >= 0 && c <= 6;
          const val = inBox && (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4));
          setModule(rr, cc, val, true);
        }
      }
    };

    drawFinder(0, 0);
    drawFinder(0, n - 7);
    drawFinder(n - 7, 0);

    // Alignment patterns
    if (spec.align.length >= 2) {
      const pos = spec.align[1];
      for (let r = -2; r <= 2; r++) {
        for (let c = -2; c <= 2; c++) {
          const val = Math.abs(r) === 2 || Math.abs(c) === 2 || (r === 0 && c === 0);
          setModule(pos + r, pos + c, val, true);
        }
      }
    }

    // Timing patterns
    for (let i = 8; i < n - 8; i++) {
      const val = i % 2 === 0;
      if (!reserved[6][i]) setModule(6, i, val, true);
      if (!reserved[i][6]) setModule(i, 6, val, true);
    }

    // Dark module & reserve format info areas
    setModule(n - 8, 8, true, true);
    for (let i = 0; i < 9; i++) {
      if (!reserved[8][i]) reserved[8][i] = true;
      if (!reserved[i][8]) reserved[i][8] = true;
    }
    for (let i = 0; i < 8; i++) {
      if (!reserved[8][n - 1 - i]) reserved[8][n - 1 - i] = true;
      if (!reserved[n - 1 - i][8]) reserved[n - 1 - i][8] = true;
    }

    return { n, m, reserved };
  }

  function placeData(matrixObj, allCodewords) {
    const { n, m, reserved } = matrixObj;
    const bits = [];
    for (const cw of allCodewords) {
      for (let i = 7; i >= 0; i--) bits.push((cw >> i) & 1);
    }

    let bitIdx = 0;
    let up = true;
    for (let col = n - 1; col > 0; col -= 2) {
      if (col === 6) col--;
      for (let step = 0; step < n; step++) {
        const row = up ? n - 1 - step : step;
        for (let dc = 0; dc < 2; dc++) {
          const c = col - dc;
          if (!reserved[row][c]) {
            const bit = bitIdx < bits.length ? bits[bitIdx++] : 0;
            // Mask 0: (row + col) % 2 === 0
            m[row][c] = (row + c) % 2 === 0 ? bit ^ 1 : bit;
          }
        }
      }
      up = !up;
    }
  }

  function writeFormatInfo(matrixObj, mask = 0) {
    const { n, m } = matrixObj;
    // EC Level L = 01
    const data = (0b01 << 3) | mask;
    let d = data << 10;
    const poly = 0b10100110111;
    for (let i = 14; i >= 10; i--) {
      if ((d >> i) & 1) d ^= poly << (i - 10);
    }
    const fmt = ((data << 10) | d) ^ 0b101010000010010;
    const coordsA = [
      [8,0],[8,1],[8,2],[8,3],[8,4],[8,5],[8,7],[8,8],
      [7,8],[5,8],[4,8],[3,8],[2,8],[1,8],[0,8]
    ];
    const coordsB = [
      [n-1,8],[n-2,8],[n-3,8],[n-4,8],[n-5,8],[n-6,8],[n-7,8],
      [8,n-8],[8,n-7],[8,n-6],[8,n-5],[8,n-4],[8,n-3],[8,n-2],[8,n-1]
    ];
    for (let i = 0; i < 15; i++) {
      const bit = (fmt >> (14 - i)) & 1;
      const [ra, ca] = coordsA[i];
      const [rb, cb] = coordsB[i];
      m[ra][ca] = bit;
      m[rb][cb] = bit;
    }
  }

  function renderQrSvg(text, sizePx = 128) {
    const { spec, allCodewords } = encodeData(String(text || 'SIDESA'));
    const mat = makeMatrix(spec);
    placeData(mat, allCodewords);
    writeFormatInfo(mat, 0);

    const n = mat.n;
    const quiet = 2;
    const total = n + quiet * 2;
    let paths = '';
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (mat.m[r][c] === 1) {
          paths += `<rect x="${c + quiet}" y="${r + quiet}" width="1" height="1"/>`;
        }
      }
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${sizePx}" height="${sizePx}" shape-rendering="crispEdges" role="img" aria-label="QR Code Verifikasi"><rect width="${total}" height="${total}" fill="#ffffff"/><g fill="#0f172a">${paths}</g></svg>`;
  }

  global.SIDESA_QR = { renderSvg: renderQrSvg };
})(window);
