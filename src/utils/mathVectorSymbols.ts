export type VectorColorToken = 'ink' | 'accent' | 'paper' | 'none';

export interface VectorPathPrimitive {
  kind: 'path';
  d: string;
  fill?: VectorColorToken;
  fillOpacity?: number;
  stroke?: VectorColorToken;
  strokeOpacity?: number;
  strokeWidth?: number;
  dash?: number[];
  lineCap?: 'round' | 'butt' | 'square';
  lineJoin?: 'round' | 'miter' | 'bevel';
  fillRule?: 'nonzero' | 'evenodd';
}

export interface VectorCirclePrimitive {
  kind: 'circle';
  cx: number;
  cy: number;
  r: number;
  fill?: VectorColorToken;
  fillOpacity?: number;
  stroke?: VectorColorToken;
  strokeOpacity?: number;
  strokeWidth?: number;
  dash?: number[];
}

export interface VectorEllipsePrimitive {
  kind: 'ellipse';
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  rotateDeg?: number;
  fill?: VectorColorToken;
  fillOpacity?: number;
  stroke?: VectorColorToken;
  strokeOpacity?: number;
  strokeWidth?: number;
  dash?: number[];
}

export interface VectorLinePrimitive {
  kind: 'line';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  stroke?: VectorColorToken;
  strokeOpacity?: number;
  strokeWidth?: number;
  dash?: number[];
  lineCap?: 'round' | 'butt' | 'square';
}

export interface VectorRectPrimitive {
  kind: 'rect';
  x: number;
  y: number;
  width: number;
  height: number;
  rx?: number;
  rotateDeg?: number;
  fill?: VectorColorToken;
  fillOpacity?: number;
  stroke?: VectorColorToken;
  strokeOpacity?: number;
  strokeWidth?: number;
  dash?: number[];
}

export type VectorPrimitive =
  | VectorPathPrimitive
  | VectorCirclePrimitive
  | VectorEllipsePrimitive
  | VectorLinePrimitive
  | VectorRectPrimitive;

export const MATH_SYMBOL_MOTIFS = [
  // Álgebra, Lógica y Matemática Discreta
  'math-sym-forall',
  'math-sym-exists',
  'math-sym-aleph0',
  'math-sym-in',
  'math-sym-emptyset',
  'math-sym-oplus',
  'math-sym-otimes',
  'math-sym-cong',
  'math-sym-galois',
  'math-sym-det',
  // Cálculo, Integración y Variable Compleja
  'math-sym-epsilon',
  'math-sym-lim',
  'math-sym-integral',
  'math-sym-contour',
  'math-sym-sigma',
  'math-sym-prod',
  'math-sym-infinity',
  'math-sym-complex',
  'math-sym-zeta',
  'math-sym-dx',
  // Ecuaciones Diferenciales y Análisis Vectorial
  'math-sym-partial',
  'math-sym-nabla',
  'math-sym-laplacian',
  'math-sym-div',
  'math-sym-curl',
  'math-sym-laplace',
  'math-sym-fourier',
  'math-sym-ode',
  'math-sym-norm',
  // Geometría, Topología y Teoría de Números
  'math-sym-pi',
  'math-sym-phi',
  'math-sym-euler-char',
  'math-sym-pi1',
  'math-sym-homotopy',
  'math-sym-perp',
  'math-sym-angle',
  'math-sym-rn',
  'math-sym-congruence',
] as const;

export type MathSymbolMotif = (typeof MATH_SYMBOL_MOTIFS)[number];

export function isMathVectorMotif(motif?: string): motif is MathSymbolMotif {
  return Boolean(motif && motif.startsWith('math-sym-'));
}

function buildBlueprintBackdrop(branch: 'algebra' | 'calculus' | 'ode' | 'geometry', phaseShift: number): VectorPrimitive[] {
  const out: VectorPrimitive[] = [];
  // Subtle drafting sub-frame ticks at corners
  const corners: Array<[number, number, number, number]> = [
    [22, 50, 1, 1],
    [218, 50, -1, 1],
    [22, 250, 1, -1],
    [218, 250, -1, -1],
  ];
  for (const [cx, cy, dx, dy] of corners) {
    out.push(
      { kind: 'line', x1: cx, y1: cy, x2: cx + dx * 10, y2: cy, stroke: 'accent', strokeOpacity: 0.55, strokeWidth: 1.1 },
      { kind: 'line', x1: cx, y1: cy, x2: cx, y2: cy + dy * 10, stroke: 'accent', strokeOpacity: 0.55, strokeWidth: 1.1 }
    );
  }

  if (branch === 'algebra') {
    // Faint commutative lattice grid + set nodes
    for (let i = -2; i <= 2; i++) {
      const x = 120 + i * 28 + phaseShift * 0.6;
      out.push({ kind: 'line', x1: x, y1: 68, x2: x, y2: 232, stroke: 'ink', strokeOpacity: 0.08, strokeWidth: 0.8 });
    }
    for (let j = -2; j <= 2; j++) {
      const y = 150 + j * 28;
      out.push({ kind: 'line', x1: 42, y1: y, x2: 198, y2: y, stroke: 'ink', strokeOpacity: 0.08, strokeWidth: 0.8 });
    }
    out.push({
      kind: 'rect',
      x: 52 + phaseShift * 0.4,
      y: 82,
      width: 136,
      height: 136,
      stroke: 'accent',
      strokeOpacity: 0.16,
      strokeWidth: 1,
      dash: [3, 4],
    });
  } else if (branch === 'calculus') {
    // Subtle Cartesian axes with analytic tick marks
    out.push(
      { kind: 'line', x1: 36, y1: 150, x2: 204, y2: 150, stroke: 'ink', strokeOpacity: 0.14, strokeWidth: 0.9 },
      { kind: 'line', x1: 120 + phaseShift * 0.5, y1: 64, x2: 120 + phaseShift * 0.5, y2: 236, stroke: 'ink', strokeOpacity: 0.14, strokeWidth: 0.9 },
      { kind: 'circle', cx: 120 + phaseShift * 0.5, cy: 150, r: 66, stroke: 'accent', strokeOpacity: 0.14, strokeWidth: 1, dash: [2, 4] }
    );
    for (let t = -3; t <= 3; t++) {
      if (t === 0) continue;
      out.push({
        kind: 'line',
        x1: 120 + t * 22 + phaseShift * 0.5,
        y1: 147,
        x2: 120 + t * 22 + phaseShift * 0.5,
        y2: 153,
        stroke: 'ink',
        strokeOpacity: 0.22,
        strokeWidth: 0.9,
      });
    }
  } else if (branch === 'ode') {
    // Vector slope field ticks tilted smoothly across the field
    for (let gx = -2; gx <= 2; gx++) {
      for (let gy = -2; gy <= 2; gy++) {
        if (Math.abs(gx) <= 1 && Math.abs(gy) <= 1) continue;
        const px = 120 + gx * 32 + phaseShift * 0.4;
        const py = 150 + gy * 32;
        const ang = Math.atan2(gx, -gy + 0.35) * 0.65;
        const len = 6.5;
        out.push({
          kind: 'line',
          x1: px - Math.cos(ang) * len,
          y1: py - Math.sin(ang) * len,
          x2: px + Math.cos(ang) * len,
          y2: py + Math.sin(ang) * len,
          stroke: 'accent',
          strokeOpacity: 0.24,
          strokeWidth: 1,
        });
      }
    }
  } else {
    // Euclidean compass construction circles & golden chords
    out.push(
      { kind: 'circle', cx: 120 + phaseShift * 0.5, cy: 150, r: 72, stroke: 'ink', strokeOpacity: 0.12, strokeWidth: 0.9 },
      { kind: 'circle', cx: 120 + phaseShift * 0.5, cy: 150, r: 52, stroke: 'accent', strokeOpacity: 0.18, strokeWidth: 0.9, dash: [4, 4] },
      { kind: 'line', x1: 42, y1: 150, x2: 198, y2: 150, stroke: 'ink', strokeOpacity: 0.1, strokeWidth: 0.8 },
      { kind: 'line', x1: 120 + phaseShift * 0.5, y1: 68, x2: 120 + phaseShift * 0.5, y2: 232, stroke: 'ink', strokeOpacity: 0.1, strokeWidth: 0.8 }
    );
  }
  return out;
}

function buildGoldenSpiralPath(cx: number, cy: number, scale: number): string {
  // Smooth logarithmic spiral approximated by linked quarter-circle SVG arcs (100% pure vector arcs)
  const pts: string[] = [];
  let x = cx;
  let y = cy;
  let r = 4 * scale;
  const phi = 1.6180339;
  pts.push(`M ${x.toFixed(2)} ${y.toFixed(2)}`);
  const dirs = [
    [1, -1],
    [1, 1],
    [-1, 1],
    [-1, -1],
  ];
  for (let i = 0; i < 6; i++) {
    const [dx, dy] = dirs[i % 4];
    x += dx * r;
    y += dy * r;
    pts.push(`A ${r.toFixed(2)} ${r.toFixed(2)} 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)}`);
    r *= phi * 0.86;
  }
  return pts.join(' ');
}

function getBranch(motif: string): 'algebra' | 'calculus' | 'ode' | 'geometry' {
  if (
    motif === 'math-sym-forall' ||
    motif === 'math-sym-exists' ||
    motif === 'math-sym-aleph0' ||
    motif === 'math-sym-in' ||
    motif === 'math-sym-emptyset' ||
    motif === 'math-sym-oplus' ||
    motif === 'math-sym-otimes' ||
    motif === 'math-sym-cong' ||
    motif === 'math-sym-galois' ||
    motif === 'math-sym-det'
  ) {
    return 'algebra';
  }
  if (
    motif === 'math-sym-epsilon' ||
    motif === 'math-sym-lim' ||
    motif === 'math-sym-integral' ||
    motif === 'math-sym-contour' ||
    motif === 'math-sym-sigma' ||
    motif === 'math-sym-prod' ||
    motif === 'math-sym-infinity' ||
    motif === 'math-sym-complex' ||
    motif === 'math-sym-zeta' ||
    motif === 'math-sym-dx'
  ) {
    return 'calculus';
  }
  if (
    motif === 'math-sym-partial' ||
    motif === 'math-sym-nabla' ||
    motif === 'math-sym-laplacian' ||
    motif === 'math-sym-div' ||
    motif === 'math-sym-curl' ||
    motif === 'math-sym-laplace' ||
    motif === 'math-sym-fourier' ||
    motif === 'math-sym-ode' ||
    motif === 'math-sym-norm'
  ) {
    return 'ode';
  }
  return 'geometry';
}

export function getMathSymbolVectorScene(motif: string, phase = 0): VectorPrimitive[] {
  const branch = getBranch(motif);
  const phaseShift = phase * 4.5;
  const backdrop = buildBlueprintBackdrop(branch, phaseShift);
  const fg: VectorPrimitive[] = [];

  switch (motif) {
    // =========================================================
    // 1. ÁLGEBRA, LÓGICA Y MATEMÁTICA DISCRETA
    // =========================================================
    case 'math-sym-forall': {
      // ∀ Inverted A with crisp serif feet and crossbar
      fg.push(
        { kind: 'circle', cx: 120, cy: 150, r: 54, fill: 'accent', fillOpacity: 0.08, stroke: 'accent', strokeOpacity: 0.35, strokeWidth: 1.2 },
        {
          kind: 'path',
          d: 'M 72 96 L 114 206 L 126 206 L 168 96 L 154 96 L 120 186 L 86 96 Z M 87 134 L 153 134 L 149 144 L 91 144 Z',
          fill: 'ink',
          fillRule: 'evenodd',
          stroke: 'accent',
          strokeOpacity: 0.65,
          strokeWidth: 1.1,
        },
        // Serif caps top left & top right
        { kind: 'line', x1: 65, y1: 96, x2: 93, y2: 96, stroke: 'ink', strokeWidth: 3 },
        { kind: 'line', x1: 147, y1: 96, x2: 175, y2: 96, stroke: 'ink', strokeWidth: 3 }
      );
      break;
    }

    case 'math-sym-exists': {
      // ∃ Mirrored E with clean geometric proportions + witness node
      fg.push(
        { kind: 'circle', cx: 120, cy: 150, r: 54, fill: 'accent', fillOpacity: 0.08, stroke: 'accent', strokeOpacity: 0.35, strokeWidth: 1.2 },
        {
          kind: 'path',
          d: 'M 80 98 L 158 98 L 158 202 L 80 202 L 80 190 L 145 190 L 145 156 L 94 156 L 94 144 L 145 144 L 145 110 L 80 110 Z',
          fill: 'ink',
          stroke: 'accent',
          strokeOpacity: 0.6,
          strokeWidth: 1,
        },
        { kind: 'circle', cx: 78, cy: 150, r: 5.5, fill: 'accent', stroke: 'ink', strokeWidth: 1.4 }
      );
      break;
    }

    case 'math-sym-aleph0': {
      // ℵ₀ Calligraphic Hebrew Aleph + subscript zero over bijection lines
      fg.push(
        // Cantor diagonal bijection dotted frame
        { kind: 'line', x1: 58, y1: 196, x2: 182, y2: 102, stroke: 'accent', strokeOpacity: 0.28, strokeWidth: 1.3, dash: [3, 4] },
        { kind: 'line', x1: 58, y1: 164, x2: 144, y2: 98, stroke: 'accent', strokeOpacity: 0.2, strokeWidth: 1, dash: [2, 3] },
        // Diagonal main spine of Aleph (א)
        {
          kind: 'path',
          d: 'M 72 96 C 84 96, 94 114, 114 142 C 132 168, 146 188, 156 196 C 158 198, 152 203, 144 200 C 132 195, 118 174, 102 150 C 86 126, 72 108, 66 102 C 64 98, 67 96, 72 96 Z',
          fill: 'ink',
          stroke: 'accent',
          strokeOpacity: 0.45,
          strokeWidth: 0.9,
        },
        // Upper right arm of Aleph
        {
          kind: 'path',
          d: 'M 146 94 C 154 94, 158 104, 155 118 C 151 135, 134 148, 120 156 L 114 147 C 127 139, 138 128, 140 114 C 141 104, 138 98, 134 95 Z',
          fill: 'ink',
        },
        // Lower left arm of Aleph
        {
          kind: 'path',
          d: 'M 98 144 C 82 152, 68 166, 65 182 C 63 194, 68 202, 76 202 C 80 202, 82 199, 80 194 C 77 187, 79 175, 86 167 C 92 159, 98 155, 104 152 Z',
          fill: 'ink',
        },
        // Subscript 0 (oval ring)
        { kind: 'ellipse', cx: 175, cy: 194, rx: 10.5, ry: 15, fill: 'none', stroke: 'accent', strokeWidth: 4.5 },
        { kind: 'ellipse', cx: 175, cy: 194, rx: 10.5, ry: 15, fill: 'none', stroke: 'ink', strokeWidth: 1.4 }
      );
      break;
    }

    case 'math-sym-in': {
      // ∈ Membership inside nested Euler-Venn regions
      fg.push(
        { kind: 'ellipse', cx: 132, cy: 150, rx: 58, ry: 48, fill: 'accent', fillOpacity: 0.08, stroke: 'accent', strokeOpacity: 0.4, strokeWidth: 1.4, dash: [4, 3] },
        {
          kind: 'path',
          d: 'M 156 106 L 116 106 A 44 44 0 0 0 116 194 L 156 194',
          fill: 'none',
          stroke: 'ink',
          strokeWidth: 9.5,
          lineCap: 'round',
        },
        { kind: 'line', x1: 74, y1: 150, x2: 154, y2: 150, stroke: 'ink', strokeWidth: 8.5, lineCap: 'round' },
        { kind: 'circle', cx: 74, cy: 150, r: 4.5, fill: 'accent' }
      );
      break;
    }

    case 'math-sym-emptyset': {
      // ∅ Empty Set: Circle + bold diagonal stroke extending cleanly outside
      fg.push(
        { kind: 'circle', cx: 120, cy: 150, r: 46, fill: 'accent', fillOpacity: 0.08, stroke: 'ink', strokeWidth: 9 },
        { kind: 'circle', cx: 120, cy: 150, r: 58, fill: 'none', stroke: 'accent', strokeOpacity: 0.3, strokeWidth: 1.2, dash: [3, 4] },
        { kind: 'line', x1: 74, y1: 206, x2: 166, y2: 94, stroke: 'ink', strokeWidth: 8.5, lineCap: 'round' },
        { kind: 'line', x1: 74, y1: 206, x2: 166, y2: 94, stroke: 'accent', strokeOpacity: 0.65, strokeWidth: 2, lineCap: 'round' }
      );
      break;
    }

    case 'math-sym-oplus': {
      // ⊕ Direct Sum / XOR with orbital node ticks
      fg.push(
        { kind: 'circle', cx: 120, cy: 150, r: 52, fill: 'accent', fillOpacity: 0.14, stroke: 'ink', strokeWidth: 8.5 },
        { kind: 'line', x1: 68, y1: 150, x2: 172, y2: 150, stroke: 'ink', strokeWidth: 8 },
        { kind: 'line', x1: 120, y1: 98, x2: 120, y2: 202, stroke: 'ink', strokeWidth: 8 },
        { kind: 'circle', cx: 120, cy: 150, r: 6, fill: 'accent', stroke: 'paper', strokeWidth: 1.5 }
      );
      break;
    }

    case 'math-sym-otimes': {
      // ⊗ Tensor Product with multilinear basis projections
      fg.push(
        { kind: 'rect', x: 64, y: 94, width: 112, height: 112, stroke: 'accent', strokeOpacity: 0.32, strokeWidth: 1.2, dash: [4, 4] },
        { kind: 'circle', cx: 120, cy: 150, r: 52, fill: 'accent', fillOpacity: 0.14, stroke: 'ink', strokeWidth: 8.5 },
        { kind: 'line', x1: 83, y1: 113, x2: 157, y2: 187, stroke: 'ink', strokeWidth: 8 },
        { kind: 'line', x1: 157, y1: 113, x2: 83, y2: 187, stroke: 'ink', strokeWidth: 8 },
        { kind: 'circle', cx: 120, cy: 150, r: 5.5, fill: 'accent', stroke: 'paper', strokeWidth: 1.5 }
      );
      break;
    }

    case 'math-sym-cong': {
      // ≅ Congruence / Isomorphism between twin symmetric triangles
      fg.push(
        {
          kind: 'path',
          d: 'M 46 150 L 70 118 L 70 182 Z M 194 150 L 170 118 L 170 182 Z',
          fill: 'accent',
          fillOpacity: 0.16,
          stroke: 'accent',
          strokeOpacity: 0.45,
          strokeWidth: 1.3,
        },
        // Smooth wave (~)
        {
          kind: 'path',
          d: 'M 78 130 C 90 108, 108 108, 120 128 C 132 148, 150 148, 162 126',
          fill: 'none',
          stroke: 'ink',
          strokeWidth: 8.5,
          lineCap: 'round',
        },
        // Twin equality bars
        { kind: 'line', x1: 78, y1: 156, x2: 162, y2: 156, stroke: 'ink', strokeWidth: 8, lineCap: 'round' },
        { kind: 'line', x1: 78, y1: 176, x2: 162, y2: 176, stroke: 'ink', strokeWidth: 8, lineCap: 'round' }
      );
      break;
    }

    case 'math-sym-galois': {
      // Field extension tower K ⊂ E ⊂ L + automorphism loop + precision vector 'Gal'
      fg.push(
        // Tower vertices & edges
        { kind: 'line', x1: 120, y1: 80, x2: 84, y2: 150, stroke: 'accent', strokeOpacity: 0.45, strokeWidth: 1.4 },
        { kind: 'line', x1: 120, y1: 80, x2: 156, y2: 150, stroke: 'accent', strokeOpacity: 0.45, strokeWidth: 1.4 },
        { kind: 'line', x1: 84, y1: 150, x2: 120, y2: 220, stroke: 'accent', strokeOpacity: 0.45, strokeWidth: 1.4 },
        { kind: 'line', x1: 156, y1: 150, x2: 120, y2: 220, stroke: 'accent', strokeOpacity: 0.45, strokeWidth: 1.4 },
        { kind: 'circle', cx: 120, cy: 80, r: 5, fill: 'accent' },
        { kind: 'circle', cx: 120, cy: 220, r: 5, fill: 'accent' },
        // Vector 'G'
        {
          kind: 'path',
          d: 'M 94 134 C 86 122, 64 122, 58 142 C 52 162, 62 178, 82 178 C 94 178, 98 168, 98 156 L 80 156',
          fill: 'none',
          stroke: 'ink',
          strokeWidth: 7.5,
          lineCap: 'round',
          lineJoin: 'round',
        },
        // Vector 'a'
        {
          kind: 'path',
          d: 'M 112 146 C 118 139, 134 139, 136 152 L 136 177 M 136 158 C 116 155, 108 166, 114 175 C 120 182, 132 178, 136 171',
          fill: 'none',
          stroke: 'ink',
          strokeWidth: 7,
          lineCap: 'round',
          lineJoin: 'round',
        },
        // Vector 'l' + automorphism slash
        { kind: 'path', d: 'M 156 122 L 156 176 L 165 176', fill: 'none', stroke: 'ink', strokeWidth: 7.5, lineCap: 'round', lineJoin: 'round' },
        // Group bracket loop
        { kind: 'path', d: 'M 174 124 C 186 136, 186 164, 174 176', fill: 'none', stroke: 'accent', strokeWidth: 2.5, lineCap: 'round' }
      );
      break;
    }

    case 'math-sym-det': {
      // det(A): Determinant bars flanking geometric sheared area parallelogram & matrix entries
      fg.push(
        // Left & right determinant bars | ... |
        { kind: 'line', x1: 60, y1: 92, x2: 60, y2: 208, stroke: 'ink', strokeWidth: 6.5, lineCap: 'round' },
        { kind: 'line', x1: 180, y1: 92, x2: 180, y2: 208, stroke: 'ink', strokeWidth: 6.5, lineCap: 'round' },
        // Sheared area parallelogram inside determinant bars
        {
          kind: 'path',
          d: 'M 78 182 L 106 112 L 162 112 L 134 182 Z',
          fill: 'accent',
          fillOpacity: 0.24,
          stroke: 'accent',
          strokeWidth: 2.2,
          lineJoin: 'round',
        },
        // Basis vectors v1, v2
        { kind: 'line', x1: 78, y1: 182, x2: 134, y2: 182, stroke: 'ink', strokeWidth: 3.5, lineCap: 'round' },
        { kind: 'line', x1: 78, y1: 182, x2: 106, y2: 112, stroke: 'ink', strokeWidth: 3.5, lineCap: 'round' },
        // Matrix diagonal product indicator
        { kind: 'circle', cx: 106, cy: 112, r: 4.5, fill: 'ink' },
        { kind: 'circle', cx: 134, cy: 182, r: 4.5, fill: 'ink' },
        { kind: 'circle', cx: 162, cy: 112, r: 4, fill: 'accent' }
      );
      break;
    }

    // =========================================================
    // 2. CÁLCULO, INTEGRACIÓN Y VARIABLE COMPLEJA
    // =========================================================
    case 'math-sym-epsilon': {
      // ε Pure vectorized lowercase Lunate/Calligraphic Epsilon over (L-ε, L+ε) neighborhood band!
      fg.push(
        // Neighborhood tolerance band (L - ε, L + ε)
        { kind: 'rect', x: 52, y: 104, width: 136, height: 92, fill: 'accent', fillOpacity: 0.09, stroke: 'none' },
        { kind: 'line', x1: 48, y1: 104, x2: 192, y2: 104, stroke: 'accent', strokeOpacity: 0.5, strokeWidth: 1.3, dash: [4, 4] },
        { kind: 'line', x1: 48, y1: 196, x2: 192, y2: 196, stroke: 'accent', strokeOpacity: 0.5, strokeWidth: 1.3, dash: [4, 4] },
        // Graceful calligraphic/serif vector ε path (zero font dependency!)
        {
          kind: 'path',
          d: 'M 152 108 C 142 96, 114 95, 96 108 C 80 119, 84 139, 102 146 C 82 153, 76 178, 96 192 C 115 206, 146 202, 158 186',
          fill: 'none',
          stroke: 'ink',
          strokeWidth: 11,
          lineCap: 'round',
          lineJoin: 'round',
        },
        // Central horizontal tongue / crossbar of ε
        {
          kind: 'path',
          d: 'M 98 147 C 112 145, 130 145, 142 147',
          fill: 'none',
          stroke: 'ink',
          strokeWidth: 9.5,
          lineCap: 'round',
        },
        // Serif terminal accent knobs on upper & lower ends
        { kind: 'circle', cx: 152, cy: 108, r: 5.5, fill: 'accent', stroke: 'ink', strokeWidth: 1.5 },
        { kind: 'circle', cx: 158, cy: 186, r: 4, fill: 'accent' }
      );
      break;
    }

    case 'math-sym-lim': {
      // lim + convergence arrow x -> a + asymptotic curve
      fg.push(
        // Hyperbolic asymptotic branch approaching target height
        { kind: 'line', x1: 48, y1: 120, x2: 192, y2: 120, stroke: 'accent', strokeOpacity: 0.45, strokeWidth: 1.2, dash: [4, 4] },
        { kind: 'path', d: 'M 48 182 Q 108 178, 128 128 Q 140 121, 192 120', fill: 'none', stroke: 'accent', strokeOpacity: 0.4, strokeWidth: 2 },
        // Vector 'l'
        { kind: 'path', d: 'M 68 96 L 68 164 L 78 164', fill: 'none', stroke: 'ink', strokeWidth: 8, lineCap: 'round', lineJoin: 'round' },
        // Vector 'i' (stem + geometric dot)
        { kind: 'line', x1: 100, y1: 122, x2: 100, y2: 164, stroke: 'ink', strokeWidth: 8, lineCap: 'round' },
        { kind: 'circle', cx: 100, cy: 102, r: 5.5, fill: 'accent', stroke: 'ink', strokeWidth: 1.6 },
        // Vector 'm' (twin arches)
        {
          kind: 'path',
          d: 'M 124 164 L 124 126 C 124 118, 146 118, 148 130 L 148 164 M 148 130 C 150 118, 174 118, 174 130 L 174 164',
          fill: 'none',
          stroke: 'ink',
          strokeWidth: 7.5,
          lineCap: 'round',
          lineJoin: 'round',
        },
        // Subscript convergence arrow ->
        { kind: 'line', x1: 86, y1: 192, x2: 152, y2: 192, stroke: 'accent', strokeWidth: 3.5, lineCap: 'round' },
        { kind: 'path', d: 'M 142 184 L 154 192 L 142 200', fill: 'none', stroke: 'accent', strokeWidth: 3.5, lineCap: 'round', lineJoin: 'round' }
      );
      break;
    }

    case 'math-sym-integral': {
      // ∫ Classical tall S-scroll integral over Riemann rectangles & smooth curve
      fg.push(
        { kind: 'rect', x: 74, y: 156, width: 16, height: 34, fill: 'accent', fillOpacity: 0.16, stroke: 'accent', strokeOpacity: 0.45, strokeWidth: 1 },
        { kind: 'rect', x: 92, y: 138, width: 16, height: 52, fill: 'accent', fillOpacity: 0.2, stroke: 'accent', strokeOpacity: 0.45, strokeWidth: 1 },
        { kind: 'rect', x: 132, y: 128, width: 16, height: 62, fill: 'accent', fillOpacity: 0.2, stroke: 'accent', strokeOpacity: 0.45, strokeWidth: 1 },
        { kind: 'rect', x: 150, y: 146, width: 16, height: 44, fill: 'accent', fillOpacity: 0.16, stroke: 'accent', strokeOpacity: 0.45, strokeWidth: 1 },
        // Integral S-scroll spine
        {
          kind: 'path',
          d: 'M 148 86 C 138 74, 124 80, 122 104 L 118 196 C 116 220, 102 226, 92 214',
          fill: 'none',
          stroke: 'ink',
          strokeWidth: 10.5,
          lineCap: 'round',
        },
        { kind: 'circle', cx: 150, cy: 89, r: 6.5, fill: 'ink' },
        { kind: 'circle', cx: 90, cy: 211, r: 6.5, fill: 'ink' }
      );
      break;
    }

    case 'math-sym-contour': {
      // ∮ Closed Contour Integral (Cauchy residue theorem diagram)
      fg.push(
        { kind: 'circle', cx: 120, cy: 150, r: 34, fill: 'accent', fillOpacity: 0.16, stroke: 'ink', strokeWidth: 6.5 },
        // Orientation arrowheads on contour ring
        { kind: 'path', d: 'M 148 134 L 154 146 L 160 134 Z', fill: 'accent', stroke: 'ink', strokeWidth: 1 },
        // Central pole singularity inside contour
        { kind: 'line', x1: 136, y1: 145, x2: 144, y2: 153, stroke: 'accent', strokeWidth: 2 },
        { kind: 'line', x1: 144, y1: 145, x2: 136, y2: 153, stroke: 'accent', strokeWidth: 2 },
        // Piercing S-scroll integral spine
        {
          kind: 'path',
          d: 'M 148 84 C 138 72, 124 78, 122 104 L 118 196 C 116 222, 102 228, 92 216',
          fill: 'none',
          stroke: 'ink',
          strokeWidth: 10,
          lineCap: 'round',
        },
        { kind: 'circle', cx: 150, cy: 87, r: 6, fill: 'ink' },
        { kind: 'circle', cx: 90, cy: 213, r: 6, fill: 'ink' }
      );
      break;
    }

    case 'math-sym-sigma': {
      // ∑ Monumental Greek Capital Sigma with serif finials & harmonic bars
      fg.push(
        { kind: 'rect', x: 64, y: 186, width: 14, height: 14, fill: 'accent', fillOpacity: 0.25 },
        { kind: 'rect', x: 82, y: 174, width: 14, height: 26, fill: 'accent', fillOpacity: 0.25 },
        { kind: 'rect', x: 100, y: 162, width: 14, height: 38, fill: 'accent', fillOpacity: 0.25 },
        {
          kind: 'path',
          d: 'M 164 114 L 164 96 L 76 96 L 122 150 L 76 204 L 164 204 L 164 186',
          fill: 'none',
          stroke: 'ink',
          strokeWidth: 9.5,
          lineCap: 'round',
          lineJoin: 'round',
        },
        { kind: 'line', x1: 154, y1: 116, x2: 164, y2: 96, stroke: 'accent', strokeWidth: 3 },
        { kind: 'line', x1: 154, y1: 184, x2: 164, y2: 204, stroke: 'accent', strokeWidth: 3 }
      );
      break;
    }

    case 'math-sym-prod': {
      // ∏ Greek Capital Pi Productorio with twin architectural columns
      fg.push(
        { kind: 'circle', cx: 120, cy: 150, r: 58, fill: 'accent', fillOpacity: 0.06, stroke: 'accent', strokeOpacity: 0.3, strokeWidth: 1.2 },
        { kind: 'line', x1: 72, y1: 100, x2: 168, y2: 100, stroke: 'ink', strokeWidth: 10.5, lineCap: 'square' },
        { kind: 'line', x1: 92, y1: 100, x2: 92, y2: 202, stroke: 'ink', strokeWidth: 9.5, lineCap: 'round' },
        { kind: 'line', x1: 148, y1: 100, x2: 148, y2: 202, stroke: 'ink', strokeWidth: 9.5, lineCap: 'round' },
        // Foot serifs
        { kind: 'line', x1: 78, y1: 202, x2: 106, y2: 202, stroke: 'ink', strokeWidth: 5, lineCap: 'round' },
        { kind: 'line', x1: 134, y1: 202, x2: 162, y2: 202, stroke: 'ink', strokeWidth: 5, lineCap: 'round' },
        { kind: 'circle', cx: 120, cy: 150, r: 5, fill: 'accent' }
      );
      break;
    }

    case 'math-sym-infinity': {
      // ∞ Bernoulli Lemniscate over polar focal rings
      fg.push(
        { kind: 'circle', cx: 88, cy: 150, r: 28, fill: 'accent', fillOpacity: 0.1, stroke: 'accent', strokeOpacity: 0.32, strokeWidth: 1.2, dash: [3, 4] },
        { kind: 'circle', cx: 152, cy: 150, r: 28, fill: 'accent', fillOpacity: 0.1, stroke: 'accent', strokeOpacity: 0.32, strokeWidth: 1.2, dash: [3, 4] },
        {
          kind: 'path',
          d: 'M 120 150 C 102 114, 58 114, 58 150 C 58 186, 102 186, 120 150 C 138 114, 182 114, 182 150 C 182 186, 138 186, 120 150 Z',
          fill: 'none',
          stroke: 'ink',
          strokeWidth: 9.5,
          lineJoin: 'round',
        },
        { kind: 'circle', cx: 86, cy: 150, r: 4, fill: 'accent' },
        { kind: 'circle', cx: 154, cy: 150, r: 4, fill: 'accent' }
      );
      break;
    }

    case 'math-sym-complex': {
      // ℂ Double-struck blackboard-bold C inside Argand unit disk
      fg.push(
        { kind: 'circle', cx: 120, cy: 150, r: 60, fill: 'accent', fillOpacity: 0.08, stroke: 'accent', strokeOpacity: 0.45, strokeWidth: 1.4 },
        {
          kind: 'path',
          d: 'M 158 116 C 146 98, 106 94, 84 114 C 66 130, 66 170, 84 186 C 106 206, 146 202, 158 184',
          fill: 'none',
          stroke: 'ink',
          strokeWidth: 8.5,
          lineCap: 'round',
        },
        // Inner vertical double-struck chord
        { kind: 'path', d: 'M 95 108 L 95 192', fill: 'none', stroke: 'accent', strokeWidth: 5.5, lineCap: 'round' }
      );
      break;
    }

    case 'math-sym-zeta': {
      // ζ(s): Calligraphic Zeta over Riemann critical strip Re(s) = 1/2
      fg.push(
        { kind: 'rect', x: 94, y: 74, width: 52, height: 152, fill: 'accent', fillOpacity: 0.11, stroke: 'none' },
        { kind: 'line', x1: 120, y1: 74, x2: 120, y2: 226, stroke: 'accent', strokeOpacity: 0.65, strokeWidth: 1.5, dash: [4, 3] },
        // Critical zero marks along Re(s) = 1/2
        { kind: 'circle', cx: 120, cy: 96, r: 3.2, fill: 'accent' },
        { kind: 'circle', cx: 120, cy: 184, r: 3.2, fill: 'accent' },
        // Calligraphic ζ curve
        {
          kind: 'path',
          d: 'M 100 94 C 110 88, 134 90, 148 96 C 122 116, 92 146, 94 176 C 95 194, 114 198, 132 198 C 146 198, 150 214, 132 222 C 124 225, 116 222, 112 216',
          fill: 'none',
          stroke: 'ink',
          strokeWidth: 9,
          lineCap: 'round',
          lineJoin: 'round',
        }
      );
      break;
    }

    case 'math-sym-dx': {
      // dx Infinitesimal differential wedge & tangent osculating curve
      fg.push(
        { kind: 'path', d: 'M 48 196 Q 112 186, 184 98', fill: 'none', stroke: 'accent', strokeOpacity: 0.45, strokeWidth: 2 },
        // Right triangle (dx, dy)
        { kind: 'path', d: 'M 72 184 L 166 184 L 166 112', fill: 'none', stroke: 'accent', strokeOpacity: 0.55, strokeWidth: 1.6, dash: [3, 3] },
        // Vector 'd'
        {
          kind: 'path',
          d: 'M 108 134 C 90 128, 72 138, 72 158 C 72 178, 92 184, 108 172 M 114 96 L 106 182',
          fill: 'none',
          stroke: 'ink',
          strokeWidth: 8,
          lineCap: 'round',
          lineJoin: 'round',
        },
        // Vector 'x'
        { kind: 'line', x1: 132, y1: 132, x2: 168, y2: 180, stroke: 'ink', strokeWidth: 8, lineCap: 'round' },
        { kind: 'line', x1: 168, y1: 132, x2: 130, y2: 180, stroke: 'ink', strokeWidth: 8, lineCap: 'round' }
      );
      break;
    }

    // =========================================================
    // 3. ECUACIONES DIFERENCIALES Y ANÁLISIS VECTORIAL
    // =========================================================
    case 'math-sym-partial': {
      // ∂ Jacobi's rounded partial differential operator (NOT a Greek letter!) over tangent plane & level curves
      fg.push(
        // Level-set contour ellipses of multivariable f(x, y)
        { kind: 'ellipse', cx: 120, cy: 158, rx: 64, ry: 40, rotateDeg: -14, fill: 'accent', fillOpacity: 0.08, stroke: 'accent', strokeOpacity: 0.35, strokeWidth: 1.2 },
        { kind: 'ellipse', cx: 120, cy: 158, rx: 46, ry: 28, rotateDeg: -14, fill: 'none', stroke: 'accent', strokeOpacity: 0.25, strokeWidth: 1 },
        // Signature Jacobi ∂: sweeping upper arc curving left + heavy closed lower belly
        {
          kind: 'path',
          d: 'M 94 106 C 102 90, 128 84, 146 98 C 162 110, 162 138, 152 168 C 145 190, 128 204, 108 204 C 88 204, 78 188, 82 168 C 86 148, 104 138, 122 140 C 138 142, 149 152, 151 168',
          fill: 'none',
          stroke: 'ink',
          strokeWidth: 10.5,
          lineCap: 'round',
          lineJoin: 'round',
        },
        { kind: 'circle', cx: 94, cy: 106, r: 5.5, fill: 'accent', stroke: 'ink', strokeWidth: 1.4 }
      );
      break;
    }

    case 'math-sym-nabla': {
      // ∇ Inverted delta gradient operator with equipotential gradient lines
      fg.push(
        { kind: 'circle', cx: 120, cy: 150, r: 54, fill: 'accent', fillOpacity: 0.08, stroke: 'accent', strokeOpacity: 0.3, strokeWidth: 1.2 },
        {
          kind: 'path',
          d: 'M 68 102 L 172 102 L 120 202 Z',
          fill: 'accent',
          fillOpacity: 0.16,
          stroke: 'ink',
          strokeWidth: 9,
          lineJoin: 'round',
        },
        // Gradient direction arrow at apex
        { kind: 'circle', cx: 120, cy: 138, r: 5.5, fill: 'ink' }
      );
      break;
    }

    case 'math-sym-laplacian': {
      // Δ Upright Laplacian triangle + harmonic circular standing waves
      fg.push(
        { kind: 'circle', cx: 120, cy: 156, r: 58, fill: 'none', stroke: 'accent', strokeOpacity: 0.35, strokeWidth: 1.2, dash: [3, 4] },
        { kind: 'circle', cx: 120, cy: 156, r: 40, fill: 'none', stroke: 'accent', strokeOpacity: 0.35, strokeWidth: 1.2 },
        {
          kind: 'path',
          d: 'M 120 94 L 172 196 L 68 196 Z',
          fill: 'accent',
          fillOpacity: 0.14,
          stroke: 'ink',
          strokeWidth: 9,
          lineJoin: 'round',
        }
      );
      break;
    }

    case 'math-sym-div': {
      // ∇· Divergence operator + outward radial flux vectors
      fg.push(
        { kind: 'line', x1: 66, y1: 102, x2: 52, y2: 88, stroke: 'accent', strokeWidth: 1.8, lineCap: 'round' },
        { kind: 'line', x1: 174, y1: 102, x2: 188, y2: 88, stroke: 'accent', strokeWidth: 1.8, lineCap: 'round' },
        { kind: 'line', x1: 120, y1: 204, x2: 120, y2: 224, stroke: 'accent', strokeWidth: 1.8, lineCap: 'round' },
        // ∇ triangle shifted slightly left
        {
          kind: 'path',
          d: 'M 58 106 L 146 106 L 102 194 Z',
          fill: 'accent',
          fillOpacity: 0.16,
          stroke: 'ink',
          strokeWidth: 8.5,
          lineJoin: 'round',
        },
        // Bold dot (·)
        { kind: 'circle', cx: 172, cy: 150, r: 10, fill: 'accent', stroke: 'ink', strokeWidth: 2.5 }
      );
      break;
    }

    case 'math-sym-curl': {
      // ∇× Curl operator + circular vortex streamlines
      fg.push(
        { kind: 'circle', cx: 120, cy: 150, r: 58, fill: 'none', stroke: 'accent', strokeOpacity: 0.35, strokeWidth: 1.4, dash: [8, 6] },
        {
          kind: 'path',
          d: 'M 54 108 L 136 108 L 95 190 Z',
          fill: 'accent',
          fillOpacity: 0.14,
          stroke: 'ink',
          strokeWidth: 8,
          lineJoin: 'round',
        },
        // Cross (×)
        { kind: 'line', x1: 150, y1: 130, x2: 186, y2: 168, stroke: 'ink', strokeWidth: 8, lineCap: 'round' },
        { kind: 'line', x1: 186, y1: 130, x2: 150, y2: 168, stroke: 'ink', strokeWidth: 8, lineCap: 'round' }
      );
      break;
    }

    case 'math-sym-laplace': {
      // ℒ Calligraphic Laplace Transform script L + s-plane pole markers
      fg.push(
        // Pole crosses in left half-plane
        { kind: 'line', x1: 68, y1: 120, x2: 76, y2: 128, stroke: 'accent', strokeWidth: 1.8 },
        { kind: 'line', x1: 76, y1: 120, x2: 68, y2: 128, stroke: 'accent', strokeWidth: 1.8 },
        { kind: 'line', x1: 68, y1: 172, x2: 76, y2: 180, stroke: 'accent', strokeWidth: 1.8 },
        { kind: 'line', x1: 76, y1: 172, x2: 68, y2: 180, stroke: 'accent', strokeWidth: 1.8 },
        // Ornate calligraphic ℒ
        {
          kind: 'path',
          d: 'M 142 94 C 154 88, 162 96, 152 108 C 138 122, 120 112, 114 96 C 106 116, 98 164, 92 192 C 88 208, 72 206, 70 194 C 68 182, 82 178, 96 186 C 118 200, 146 206, 168 186',
          fill: 'none',
          stroke: 'ink',
          strokeWidth: 9.5,
          lineCap: 'round',
          lineJoin: 'round',
        }
      );
      break;
    }

    case 'math-sym-fourier': {
      // ℱ Calligraphic Fourier Transform script F + harmonic wave spectrum
      fg.push(
        // Harmonic sine wave & discrete frequency spikes below
        { kind: 'path', d: 'M 52 212 Q 72 192, 92 212 T 132 212 T 172 212', fill: 'none', stroke: 'accent', strokeOpacity: 0.55, strokeWidth: 1.8 },
        // Calligraphic ℱ
        {
          kind: 'path',
          d: 'M 72 114 C 84 96, 120 94, 168 96 C 152 110, 134 114, 116 114 L 100 186 C 96 200, 82 202, 72 194',
          fill: 'none',
          stroke: 'ink',
          strokeWidth: 9.5,
          lineCap: 'round',
          lineJoin: 'round',
        },
        { kind: 'line', x1: 86, y1: 148, x2: 146, y2: 144, stroke: 'ink', strokeWidth: 8.5, lineCap: 'round' }
      );
      break;
    }

    case 'math-sym-ode': {
      // Phase portrait orbit + vectorized dx/dt equilibrium
      fg.push(
        // Concentric center limit-cycle phase orbits
        { kind: 'ellipse', cx: 120, cy: 150, rx: 62, ry: 44, rotateDeg: -22, fill: 'accent', fillOpacity: 0.1, stroke: 'accent', strokeWidth: 2 },
        { kind: 'ellipse', cx: 120, cy: 150, rx: 42, ry: 28, rotateDeg: -22, fill: 'none', stroke: 'ink', strokeOpacity: 0.4, strokeWidth: 1.4, dash: [4, 4] },
        // Horizontal fraction bar & vector 'dx / dt'
        { kind: 'line', x1: 78, y1: 150, x2: 162, y2: 150, stroke: 'ink', strokeWidth: 5, lineCap: 'round' },
        // Top 'dx'
        { kind: 'path', d: 'M 110 112 L 106 138 M 107 122 C 94 118, 86 125, 88 134 C 90 140, 102 140, 106 134', fill: 'none', stroke: 'ink', strokeWidth: 5.5, lineCap: 'round' },
        { kind: 'line', x1: 124, y1: 118, x2: 144, y2: 138, stroke: 'ink', strokeWidth: 5.5, lineCap: 'round' },
        { kind: 'line', x1: 144, y1: 118, x2: 124, y2: 138, stroke: 'ink', strokeWidth: 5.5, lineCap: 'round' },
        // Bottom 'dt'
        { kind: 'path', d: 'M 114 162 L 110 188 M 111 172 C 98 168, 90 175, 92 184 C 94 190, 106 190, 110 184', fill: 'none', stroke: 'ink', strokeWidth: 5.5, lineCap: 'round' },
        { kind: 'path', d: 'M 134 162 L 130 184 C 130 189, 138 190, 144 186 M 124 170 L 142 170', fill: 'none', stroke: 'ink', strokeWidth: 5.5, lineCap: 'round' }
      );
      break;
    }

    case 'math-sym-norm': {
      // ‖v‖ Double norm bars flanking bold vector arrow
      fg.push(
        { kind: 'circle', cx: 120, cy: 150, r: 50, fill: 'accent', fillOpacity: 0.1, stroke: 'accent', strokeOpacity: 0.35, strokeWidth: 1.2, dash: [3, 4] },
        // Left double bars ||
        { kind: 'line', x1: 64, y1: 96, x2: 64, y2: 204, stroke: 'ink', strokeWidth: 6, lineCap: 'round' },
        { kind: 'line', x1: 78, y1: 96, x2: 78, y2: 204, stroke: 'ink', strokeWidth: 6, lineCap: 'round' },
        // Right double bars ||
        { kind: 'line', x1: 162, y1: 96, x2: 162, y2: 204, stroke: 'ink', strokeWidth: 6, lineCap: 'round' },
        { kind: 'line', x1: 176, y1: 96, x2: 176, y2: 204, stroke: 'ink', strokeWidth: 6, lineCap: 'round' },
        // Vector 'v' + overhead arrow
        { kind: 'path', d: 'M 98 134 L 120 184 L 142 134', fill: 'none', stroke: 'ink', strokeWidth: 8.5, lineCap: 'round', lineJoin: 'round' },
        { kind: 'line', x1: 96, y1: 114, x2: 142, y2: 114, stroke: 'accent', strokeWidth: 4, lineCap: 'round' },
        { kind: 'path', d: 'M 134 107 L 144 114 L 134 121', fill: 'none', stroke: 'accent', strokeWidth: 4, lineCap: 'round', lineJoin: 'round' }
      );
      break;
    }

    // =========================================================
    // 4. GEOMETRÍA, TOPOLOGÍA Y TEORÍA DE NÚMEROS
    // =========================================================
    case 'math-sym-pi': {
      // π Classical calligraphic lowercase pi inside Archimedean polygon
      fg.push(
        { kind: 'path', d: 'M 120 82 L 178 116 L 178 184 L 120 218 L 62 184 L 62 116 Z', fill: 'accent', fillOpacity: 0.08, stroke: 'accent', strokeOpacity: 0.35, strokeWidth: 1.3 },
        // Sweeping top bar of π
        { kind: 'path', d: 'M 68 124 C 78 112, 92 114, 114 114 L 172 114', fill: 'none', stroke: 'ink', strokeWidth: 9.5, lineCap: 'round' },
        // Left vertical/slightly curved leg
        { kind: 'path', d: 'M 98 115 L 92 194', fill: 'none', stroke: 'ink', strokeWidth: 9.5, lineCap: 'round' },
        // Right leg with outward bottom hook
        { kind: 'path', d: 'M 142 115 L 142 180 C 142 194, 156 196, 166 186', fill: 'none', stroke: 'ink', strokeWidth: 9.5, lineCap: 'round' }
      );
      break;
    }

    case 'math-sym-phi': {
      // φ Golden Ratio Phi + logarithmic Fibonacci spiral
      fg.push(
        { kind: 'path', d: buildGoldenSpiralPath(122, 152, 1.35), fill: 'none', stroke: 'accent', strokeOpacity: 0.45, strokeWidth: 1.6 },
        { kind: 'ellipse', cx: 120, cy: 150, rx: 46, ry: 34, rotateDeg: -16, fill: 'accent', fillOpacity: 0.14, stroke: 'ink', strokeWidth: 9 },
        { kind: 'line', x1: 128, y1: 84, x2: 112, y2: 218, stroke: 'ink', strokeWidth: 9.5, lineCap: 'round' },
        { kind: 'circle', cx: 128, cy: 84, r: 4.5, fill: 'accent' }
      );
      break;
    }

    case 'math-sym-euler-char': {
      // χ(M) Euler characteristic Chi over triangulated polyhedron V - E + F = 2
      fg.push(
        { kind: 'path', d: 'M 120 76 L 180 120 L 156 196 L 84 196 L 60 120 Z', fill: 'accent', fillOpacity: 0.08, stroke: 'accent', strokeOpacity: 0.35, strokeWidth: 1.2 },
        { kind: 'line', x1: 120, y1: 76, x2: 84, y2: 196, stroke: 'accent', strokeOpacity: 0.22, strokeWidth: 1 },
        { kind: 'line', x1: 120, y1: 76, x2: 156, y2: 196, stroke: 'accent', strokeOpacity: 0.22, strokeWidth: 1 },
        { kind: 'line', x1: 60, y1: 120, x2: 180, y2: 120, stroke: 'accent', strokeOpacity: 0.22, strokeWidth: 1 },
        // Calligraphic χ
        { kind: 'path', d: 'M 72 110 C 86 102, 102 118, 120 152 C 138 186, 152 198, 168 190', fill: 'none', stroke: 'ink', strokeWidth: 9.5, lineCap: 'round' },
        { kind: 'line', x1: 162, y1: 108, x2: 78, y2: 194, stroke: 'ink', strokeWidth: 9.5, lineCap: 'round' }
      );
      break;
    }

    case 'math-sym-pi1': {
      // π₁ Fundamental Group over torus basepoint loops
      fg.push(
        { kind: 'ellipse', cx: 120, cy: 130, rx: 56, ry: 32, fill: 'accent', fillOpacity: 0.08, stroke: 'accent', strokeOpacity: 0.4, strokeWidth: 1.3 },
        { kind: 'circle', cx: 74, cy: 150, r: 5, fill: 'accent' },
        // π shifted slightly left
        { kind: 'path', d: 'M 58 118 C 68 108, 82 110, 98 110 L 146 110', fill: 'none', stroke: 'ink', strokeWidth: 8.5, lineCap: 'round' },
        { kind: 'path', d: 'M 86 112 L 80 182', fill: 'none', stroke: 'ink', strokeWidth: 8.5, lineCap: 'round' },
        { kind: 'path', d: 'M 122 112 L 122 172 C 122 184, 134 184, 142 176', fill: 'none', stroke: 'ink', strokeWidth: 8.5, lineCap: 'round' },
        // Subscript 1
        { kind: 'path', d: 'M 158 164 L 168 156 L 168 198 M 156 198 L 180 198', fill: 'none', stroke: 'accent', strokeWidth: 6.5, lineCap: 'round', lineJoin: 'round' }
      );
      break;
    }

    case 'math-sym-homotopy': {
      // ≃ Homotopy equivalence (~ over single equality bar) between deformed contours
      fg.push(
        { kind: 'path', d: 'M 54 106 Q 120 72, 186 106', fill: 'none', stroke: 'accent', strokeOpacity: 0.35, strokeWidth: 1.4, dash: [4, 4] },
        { kind: 'path', d: 'M 54 194 Q 120 228, 186 194', fill: 'none', stroke: 'accent', strokeOpacity: 0.35, strokeWidth: 1.4, dash: [4, 4] },
        {
          kind: 'path',
          d: 'M 74 134 C 88 110, 108 110, 120 132 C 132 154, 152 154, 166 130',
          fill: 'none',
          stroke: 'ink',
          strokeWidth: 9.5,
          lineCap: 'round',
        },
        { kind: 'line', x1: 74, y1: 170, x2: 166, y2: 170, stroke: 'ink', strokeWidth: 9, lineCap: 'round' }
      );
      break;
    }

    case 'math-sym-perp': {
      // ⊥ Orthogonality / Perpendicularity + right-angle square corner
      fg.push(
        { kind: 'rect', x: 120, y: 162, width: 22, height: 22, fill: 'accent', fillOpacity: 0.25, stroke: 'accent', strokeWidth: 2 },
        { kind: 'line', x1: 120, y1: 88, x2: 120, y2: 184, stroke: 'ink', strokeWidth: 10, lineCap: 'round' },
        { kind: 'line', x1: 66, y1: 184, x2: 174, y2: 184, stroke: 'ink', strokeWidth: 10, lineCap: 'round' },
        { kind: 'circle', cx: 120, cy: 88, r: 4.5, fill: 'accent' }
      );
      break;
    }

    case 'math-sym-angle': {
      // ∠ Euclidean Angle with concentric degree sector & ticks
      fg.push(
        { kind: 'path', d: 'M 118 190 A 56 56 0 0 0 100 144', fill: 'none', stroke: 'accent', strokeWidth: 2.5, dash: [3, 3] },
        { kind: 'path', d: 'M 102 190 A 40 40 0 0 0 88 158', fill: 'none', stroke: 'accent', strokeWidth: 3 },
        { kind: 'path', d: 'M 164 104 L 64 190 L 176 190', fill: 'none', stroke: 'ink', strokeWidth: 9.5, lineCap: 'round', lineJoin: 'round' },
        { kind: 'circle', cx: 64, cy: 190, r: 5, fill: 'accent' }
      );
      break;
    }

    case 'math-sym-rn': {
      // ℝⁿ Double-struck R + superscript n over 3-axis basis
      fg.push(
        // 3D basis axes
        { kind: 'line', x1: 120, y1: 214, x2: 64, y2: 232, stroke: 'accent', strokeOpacity: 0.35, strokeWidth: 1.4 },
        { kind: 'line', x1: 120, y1: 214, x2: 176, y2: 232, stroke: 'accent', strokeOpacity: 0.35, strokeWidth: 1.4 },
        // Outer double-struck R
        { kind: 'line', x1: 72, y1: 98, x2: 72, y2: 198, stroke: 'ink', strokeWidth: 7.5, lineCap: 'round' },
        { kind: 'line', x1: 88, y1: 98, x2: 88, y2: 198, stroke: 'accent', strokeWidth: 6.5, lineCap: 'round' },
        {
          kind: 'path',
          d: 'M 72 98 L 122 98 C 146 98, 150 148, 120 148 L 88 148 M 114 148 L 146 198',
          fill: 'none',
          stroke: 'ink',
          strokeWidth: 8.5,
          lineCap: 'round',
          lineJoin: 'round',
        },
        // Superscript n
        {
          kind: 'path',
          d: 'M 154 128 L 154 102 C 154 96, 174 96, 174 106 L 174 128',
          fill: 'none',
          stroke: 'accent',
          strokeWidth: 6,
          lineCap: 'round',
          lineJoin: 'round',
        }
      );
      break;
    }

    case 'math-sym-congruence':
    default: {
      // ≡ Modular Congruence inside Gauss clock arithmetic ring
      fg.push(
        { kind: 'circle', cx: 120, cy: 150, r: 58, fill: 'accent', fillOpacity: 0.08, stroke: 'accent', strokeOpacity: 0.4, strokeWidth: 1.4 },
        { kind: 'line', x1: 74, y1: 120, x2: 166, y2: 120, stroke: 'ink', strokeWidth: 9, lineCap: 'round' },
        { kind: 'line', x1: 74, y1: 150, x2: 166, y2: 150, stroke: 'ink', strokeWidth: 9, lineCap: 'round' },
        { kind: 'line', x1: 74, y1: 180, x2: 166, y2: 180, stroke: 'ink', strokeWidth: 9, lineCap: 'round' }
      );
      // 12 clock modulo ticks
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6;
        fg.push({
          kind: 'circle',
          cx: 120 + Math.cos(a) * 58,
          cy: 150 + Math.sin(a) * 58,
          r: i % 3 === 0 ? 2.8 : 1.6,
          fill: 'accent',
        });
      }
      break;
    }
  }

  return [...backdrop, ...fg];
}
