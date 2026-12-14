// ============================================================================
// HATKE E-BOOKS — PURE-JS ISO/IEC 18004 QR CODE SVG & UPI LINK BUILDER
// Supports Byte Mode, ECC Level M, Versions 1..10 (up to 213 UTF-8 bytes).
// ============================================================================

const VERSION_SPECS_M = [
  null,
  { size: 21, ecPerBlock: 10, g1Blocks: 1, g1Data: 16, g2Blocks: 0, g2Data: 0, align: [] },
  { size: 25, ecPerBlock: 16, g1Blocks: 1, g1Data: 28, g2Blocks: 0, g2Data: 0, align: [6, 18] },
  { size: 29, ecPerBlock: 26, g1Blocks: 1, g1Data: 44, g2Blocks: 0, g2Data: 0, align: [6, 22] },
  { size: 33, ecPerBlock: 18, g1Blocks: 2, g1Data: 32, g2Blocks: 0, g2Data: 0, align: [6, 26] },
  { size: 37, ecPerBlock: 24, g1Blocks: 2, g1Data: 43, g2Blocks: 0, g2Data: 0, align: [6, 30] },
  { size: 41, ecPerBlock: 16, g1Blocks: 4, g1Data: 27, g2Blocks: 0, g2Data: 0, align: [6, 34] },
  { size: 45, ecPerBlock: 18, g1Blocks: 4, g1Data: 31, g2Blocks: 0, g2Data: 0, align: [6, 22, 38] },
  { size: 49, ecPerBlock: 22, g1Blocks: 2, g1Data: 38, g2Blocks: 2, g2Data: 39, align: [6, 24, 42] },
  { size: 53, ecPerBlock: 22, g1Blocks: 3, g1Data: 36, g2Blocks: 2, g2Data: 37, align: [6, 26, 46] },
  { size: 57, ecPerBlock: 26, g1Blocks: 4, g1Data: 43, g2Blocks: 1, g2Data: 44, align: [6, 28, 50] }
];

// GF(256) tables with primitive polynomial 0x11d
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
})();

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree) {
  let poly = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array(poly.length + 1).fill(0);
    const root = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], root);
    }
    poly = next;
  }
  return poly;
}

function rsComputeEcc(data, ecCount) {
  const gen = rsGeneratorPoly(ecCount);
  const work = new Uint8Array(data.length + ecCount);
  work.set(data, 0);
  for (let i = 0; i < data.length; i++) {
    const factor = work[i];
    if (factor === 0) continue;
    for (let j = 0; j < gen.length; j++) {
      work[i + j] ^= gfMul(gen[j], factor);
    }
  }
  return work.slice(data.length);
}

function pushBits(bits, value, length) {
  for (let i = length - 1; i >= 0; i--) {
    bits.push((value >>> i) & 1);
  }
}

function selectVersionForBytes(byteLength) {
  for (let v = 1; v < VERSION_SPECS_M.length; v++) {
    const spec = VERSION_SPECS_M[v];
    const totalDataBytes = spec.g1Blocks * spec.g1Data + spec.g2Blocks * spec.g2Data;
    const countBits = v >= 10 ? 16 : 8;
    const neededBits = 4 + countBits + byteLength * 8;
    if (neededBits <= totalDataBytes * 8) return v;
  }
  throw new Error(`Payload too long for QR v1..10 (${byteLength} bytes).`);
}

function encodeCodewords(bytes, version) {
  const spec = VERSION_SPECS_M[version];
  const totalDataBytes = spec.g1Blocks * spec.g1Data + spec.g2Blocks * spec.g2Data;
  const bits = [];

  pushBits(bits, 0b0100, 4); // Byte mode
  pushBits(bits, bytes.length, version >= 10 ? 16 : 8);
  for (const b of bytes) pushBits(bits, b, 8);

  const maxBits = totalDataBytes * 8;
  const terminatorLen = Math.min(4, maxBits - bits.length);
  pushBits(bits, 0, terminatorLen);
  while (bits.length % 8 !== 0) bits.push(0);

  const dataBytes = [];
  for (let i = 0; i < bits.length; i += 8) {
    let val = 0;
    for (let j = 0; j < 8; j++) val = (val << 1) | bits[i + j];
    dataBytes.push(val);
  }

  let padToggle = 0;
  while (dataBytes.length < totalDataBytes) {
    dataBytes.push(padToggle === 0 ? 0xec : 0x11);
    padToggle ^= 1;
  }

  const dataBlocks = [];
  const ecBlocks = [];
  let offset = 0;
  for (let i = 0; i < spec.g1Blocks; i++) {
    const block = dataBytes.slice(offset, offset + spec.g1Data);
    offset += spec.g1Data;
    dataBlocks.push(block);
    ecBlocks.push(rsComputeEcc(block, spec.ecPerBlock));
  }
  for (let i = 0; i < spec.g2Blocks; i++) {
    const block = dataBytes.slice(offset, offset + spec.g2Data);
    offset += spec.g2Data;
    dataBlocks.push(block);
    ecBlocks.push(rsComputeEcc(block, spec.ecPerBlock));
  }

  const finalCodewords = [];
  const maxDataLen = Math.max(spec.g1Data, spec.g2Data);
  for (let i = 0; i < maxDataLen; i++) {
    for (const blk of dataBlocks) {
      if (i < blk.length) finalCodewords.push(blk[i]);
    }
  }
  for (let i = 0; i < spec.ecPerBlock; i++) {
    for (const ec of ecBlocks) {
      finalCodewords.push(ec[i]);
    }
  }
  return finalCodewords;
}

function createMatrix(version) {
  const spec = VERSION_SPECS_M[version];
  const n = spec.size;
  const grid = Array.from({ length: n }, () => new Int8Array(n).fill(-1));
  const reserved = Array.from({ length: n }, () => new Uint8Array(n));

  const setModule = (r, c, val, lock = true) => {
    if (r < 0 || c < 0 || r >= n || c >= n) return;
    grid[r][c] = val ? 1 : 0;
    if (lock) reserved[r][c] = 1;
  };

  const placeFinder = (top, left) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const rr = top + r;
        const cc = left + c;
        if (rr < 0 || cc < 0 || rr >= n || cc >= n) continue;
        const isSep = r === -1 || r === 7 || c === -1 || c === 7;
        const isRing = r === 0 || r === 6 || c === 0 || c === 6;
        const isCore = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        setModule(rr, cc, !isSep && (isRing || isCore));
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, n - 7);
  placeFinder(n - 7, 0);

  // Timing patterns
  for (let i = 8; i < n - 8; i++) {
    const bit = i % 2 === 0 ? 1 : 0;
    setModule(6, i, bit);
    setModule(i, 6, bit);
  }

  // Alignment patterns
  const coords = spec.align;
  for (const ar of coords) {
    for (const ac of coords) {
      if (reserved[ar][ac]) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
          setModule(ar + dr, ac + dc, dark);
        }
      }
    }
  }

  // Dark module
  setModule(n - 8, 8, 1);

  // Reserve format info zones
  for (let i = 0; i < 9; i++) {
    if (i !== 6) {
      reserved[8][i] = 1;
      reserved[i][8] = 1;
    }
  }
  for (let i = n - 8; i < n; i++) reserved[8][i] = 1;
  for (let i = n - 7; i < n; i++) reserved[i][8] = 1;

  // Reserve and place version info for v >= 7
  if (version >= 7) {
    let rem = version << 12;
    for (let bit = 17; bit >= 12; bit--) {
      if ((rem >>> bit) & 1) rem ^= 0x1f25 << (bit - 12);
    }
    const verBits = (version << 12) | rem;
    for (let i = 0; i < 18; i++) {
      const bit = (verBits >>> i) & 1;
      const r = Math.floor(i / 3);
      const c = (n - 11) + (i % 3);
      setModule(r, c, bit);
      setModule(c, r, bit);
    }
  }

  return { n, grid, reserved };
}

function placeDataBits(matrix, codewords) {
  const { n, grid, reserved } = matrix;
  const totalBits = codewords.length * 8;
  let bitIdx = 0;
  let goingUp = true;

  for (let col = n - 1; col >= 1; col -= 2) {
    if (col === 6) col--; // Skip vertical timing column
    for (let step = 0; step < n; step++) {
      const row = goingUp ? n - 1 - step : step;
      for (let dx = 0; dx < 2; dx++) {
        const c = col - dx;
        if (reserved[row][c]) continue;
        let bit = 0;
        if (bitIdx < totalBits) {
          bit = (codewords[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1;
          bitIdx++;
        }
        grid[row][c] = bit;
      }
    }
    goingUp = !goingUp;
  }
}

function computeFormatBitsM(maskId) {
  // ECC M = 0b00
  const data = (0b00 << 3) | maskId;
  let rem = data << 10;
  for (let bit = 14; bit >= 10; bit--) {
    if ((rem >>> bit) & 1) rem ^= 0x537 << (bit - 10);
  }
  return ((data << 10) | rem) ^ 0x5412;
}

function applyMaskAndFormat(baseMatrix, maskId) {
  const { n, grid, reserved } = baseMatrix;
  const masked = grid.map((row) => Int8Array.from(row));

  const maskFn = [
    (r, c) => (r + c) % 2 === 0,
    (r) => r % 2 === 0,
    (_, c) => c % 3 === 0,
    (r, c) => (r + c) % 3 === 0,
    (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
    (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
    (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
    (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0
  ][maskId];

  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (!reserved[r][c] && maskFn(r, c)) masked[r][c] ^= 1;
    }
  }

  const fmt = computeFormatBitsM(maskId);
  const topLeftCoords = [
    [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
    [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]
  ];
  for (let i = 0; i < 15; i++) {
    const bit = (fmt >>> (14 - i)) & 1;
    const [r1, c1] = topLeftCoords[i];
    masked[r1][c1] = bit;
    if (i < 7) masked[n - 1 - i][8] = bit;
    else masked[8][n - 15 + i] = bit;
  }

  return masked;
}

function evaluatePenalty(grid) {
  const n = grid.length;
  let penalty = 0;

  // Rule 1: consecutive runs >= 5
  for (let r = 0; r < n; r++) {
    let runRow = 1;
    let runCol = 1;
    for (let c = 1; c < n; c++) {
      if (grid[r][c] === grid[r][c - 1]) runRow++;
      else {
        if (runRow >= 5) penalty += 3 + (runRow - 5);
        runRow = 1;
      }
      if (grid[c][r] === grid[c - 1][r]) runCol++;
      else {
        if (runCol >= 5) penalty += 3 + (runCol - 5);
        runCol = 1;
      }
    }
    if (runRow >= 5) penalty += 3 + (runRow - 5);
    if (runCol >= 5) penalty += 3 + (runCol - 5);
  }

  // Rule 2: 2x2 blocks
  for (let r = 0; r < n - 1; r++) {
    for (let c = 0; c < n - 1; c++) {
      const v = grid[r][c];
      if (v === grid[r][c + 1] && v === grid[r + 1][c] && v === grid[r + 1][c + 1]) penalty += 3;
    }
  }

  // Rule 3: finder-like 1:1:3:1:1 patterns
  const patA = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0];
  const patB = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1];
  for (let r = 0; r < n; r++) {
    for (let c = 0; c <= n - 11; c++) {
      let matchHR = true;
      let matchHB = true;
      let matchVR = true;
      let matchVB = true;
      for (let k = 0; k < 11; k++) {
        if (grid[r][c + k] !== patA[k]) matchHR = false;
        if (grid[r][c + k] !== patB[k]) matchHB = false;
        if (grid[c + k][r] !== patA[k]) matchVR = false;
        if (grid[c + k][r] !== patB[k]) matchVB = false;
      }
      if (matchHR || matchHB) penalty += 40;
      if (matchVR || matchVB) penalty += 40;
    }
  }

  // Rule 4: dark module balance
  let dark = 0;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) if (grid[r][c] === 1) dark++;
  }
  const pct = (dark * 100) / (n * n);
  penalty += Math.floor(Math.abs(pct - 50) / 5) * 10;

  return penalty;
}

export function generateQrMatrix(text) {
  const bytes = new TextEncoder().encode(String(text));
  const version = selectVersionForBytes(bytes.length);
  const codewords = encodeCodewords(bytes, version);
  const baseMatrix = createMatrix(version);
  placeDataBits(baseMatrix, codewords);

  let bestMask = 0;
  let bestScore = Infinity;
  let bestGrid = null;

  for (let m = 0; m < 8; m++) {
    const candidate = applyMaskAndFormat(baseMatrix, m);
    const score = evaluatePenalty(candidate);
    if (score < bestScore) {
      bestScore = score;
      bestMask = m;
      bestGrid = candidate;
    }
  }

  return { version, maskId: bestMask, size: bestGrid.length, matrix: bestGrid };
}

export function renderQrSvg(text, label = 'UPI Payment QR Code') {
  const { size, matrix } = generateQrMatrix(text);
  const quiet = 3;
  const total = size + quiet * 2;
  let pathD = '';
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (matrix[r][c] === 1) {
        pathD += `M${c + quiet},${r + quiet}h1v1h-1z`;
      }
    }
  }
  return `<svg viewBox="0 0 ${total} ${total}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${label}" shape-rendering="crispEdges"><rect width="${total}" height="${total}" fill="#FFFFFF"/><path d="${pathD}" fill="#181412"/></svg>`;
}

export function buildUpiUri({ upiId, payeeName, amountInr, orderCode, note }) {
  const params = new URLSearchParams({
    pa: upiId,
    pn: payeeName,
    am: String(Math.max(1, Math.round(amountInr))),
    cu: 'INR',
    tn: note || `Hatke Order ${orderCode}`
  });
  return `upi://pay?${params.toString()}`;
}
