require('../src/carene.js');require('../src/circuit.js');require('../src/decor.js');
const B=globalThis.BITUME, circuit=B.circuit.creer(11,{theme:'foret',longueur:4200,nom:'Val-Brûlé'});
const debut=performance.now(), progressif=process.argv[3]==='progressif';let decor, pic=0;const phases={};
if(progressif){
  const g=B.decor.construireEtapes(circuit,{}, {budget:6});
  for(;;){const t=performance.now(),p=g.next(),delta=performance.now()-t,phase=p.done?'fin':p.value;
    pic=Math.max(pic,delta);phases[phase]=Math.max(delta,phases[phase]||0);if(p.done){decor=p.value;break;}}
}else decor=B.decor.construire(circuit);
console.log(JSON.stringify({variante:process.argv[2],ms:performance.now()-debut,nappes:decor.nappes.length,...(progressif?{pic,phases}:{})}));
