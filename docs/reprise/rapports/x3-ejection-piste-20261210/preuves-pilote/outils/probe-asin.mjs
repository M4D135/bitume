// Sonde : Math.asin (et voisins) diffèrent-ils entre builds d'architecture ? Entrées déterministes.
const out = [];
let s = 12345;
const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
for (let i = 0; i < 2000; i++) { const x = rnd() * 1.999 - 0.9995; out.push(Math.asin(x).toPrecision(17)); }
console.log(out.join('\n'));
