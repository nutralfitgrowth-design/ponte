// Comparação linha a linha. Devolve [{ t: ' ' | '+' | '-' | '…', l, a, b }]
export function diff(antes, depois, contexto = 3) {
  const A = antes ? antes.replace(/\r\n/g, '\n').split('\n') : [];
  const B = depois ? depois.replace(/\r\n/g, '\n').split('\n') : [];
  let i = 0, fa = A.length, fb = B.length;
  while (i < fa && i < fb && A[i] === B[i]) i++;
  while (fa > i && fb > i && A[fa - 1] === B[fb - 1]) { fa--; fb--; }
  const a = A.slice(i, fa), b = B.slice(i, fb);
  const ops = [];
  for (let k = 0; k < i; k++) ops.push({ t: ' ', l: A[k] });
  if (a.length * b.length > 4e6) {
    a.forEach((l) => ops.push({ t: '-', l })); b.forEach((l) => ops.push({ t: '+', l }));
  } else {
    const w = b.length + 1, m = new Uint32Array((a.length + 1) * w);
    for (let x = a.length - 1; x >= 0; x--) for (let y = b.length - 1; y >= 0; y--) {
      m[x * w + y] = a[x] === b[y] ? m[(x + 1) * w + y + 1] + 1 : Math.max(m[(x + 1) * w + y], m[x * w + y + 1]);
    }
    let x = 0, y = 0;
    while (x < a.length || y < b.length) {
      if (x < a.length && y < b.length && a[x] === b[y]) { ops.push({ t: ' ', l: a[x] }); x++; y++; }
      else if (x < a.length && (y >= b.length || m[(x + 1) * w + y] >= m[x * w + y + 1])) ops.push({ t: '-', l: a[x++] });
      else ops.push({ t: '+', l: b[y++] });
    }
  }
  for (let k = fa; k < A.length; k++) ops.push({ t: ' ', l: A[k] });

  let na = 1, nb = 1;
  for (const o of ops) { o.a = o.t !== '+' ? na++ : null; o.b = o.t !== '-' ? nb++ : null; }
  const perto = new Uint8Array(ops.length);
  ops.forEach((o, k) => { if (o.t !== ' ') for (let z = Math.max(0, k - contexto); z <= Math.min(ops.length - 1, k + contexto); z++) perto[z] = 1; });
  const linhas = []; let pulou = false;
  ops.forEach((o, k) => {
    if (perto[k]) { if (pulou) linhas.push({ t: '…' }); pulou = false; linhas.push(o); } else pulou = true;
  });
  return { linhas, mais: ops.filter((o) => o.t === '+').length, menos: ops.filter((o) => o.t === '-').length };
}
