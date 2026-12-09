/** Logistic regression by Newton–Raphson (IRLS) for a handful of features. */
export function fitLogistic(X: number[][], y: number[], iters = 25, ridge = 1e-6): number[] {
  const k = X[0]!.length;
  let beta = new Array(k).fill(0);
  for (let it = 0; it < iters; it++) {
    const grad = new Array(k).fill(0);
    const H: number[][] = Array.from({ length: k }, () => new Array(k).fill(0));
    for (let i = 0; i < X.length; i++) {
      const xi = X[i]!;
      let z = 0;
      for (let a = 0; a < k; a++) z += beta[a] * xi[a]!;
      const p = 1 / (1 + Math.exp(-z));
      const w = p * (1 - p);
      const r = y[i]! - p;
      for (let a = 0; a < k; a++) {
        grad[a] += r * xi[a]!;
        for (let b = 0; b < k; b++) H[a]![b]! += w * xi[a]! * xi[b]!;
      }
    }
    for (let a = 0; a < k; a++) H[a]![a]! += ridge;
    const step = solve(H, grad);
    beta = beta.map((b, a) => b + step[a]!);
    if (Math.max(...step.map(Math.abs)) < 1e-7) break;
  }
  return beta;
}

function solve(A: number[][], b: number[]): number[] {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]!]);
  for (let c = 0; c < n; c++) {
    let piv = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r]![c]!) > Math.abs(M[piv]![c]!)) piv = r;
    [M[c], M[piv]] = [M[piv]!, M[c]!];
    const d = M[c]![c]! || 1e-12;
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = M[r]![c]! / d;
      for (let k = c; k <= n; k++) M[r]![k]! -= f * M[c]![k]!;
    }
  }
  return M.map((row, i) => row[n]! / (row[i]! || 1e-12));
}

export function predict(beta: number[], x: number[]): number {
  let z = 0;
  for (let a = 0; a < beta.length; a++) z += beta[a]! * x[a]!;
  return 1 / (1 + Math.exp(-z));
}
