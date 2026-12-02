// Service filmé au pas de 1/120 s, avec départ volontairement retardé.
import assert from 'node:assert/strict';
import '../src/circuit.js';
import '../src/pneus.js';
import '../src/physique.js';
import '../src/equipe-stands.js';
const B=globalThis.BITUME;
for(const vehicule of ['f1','205'])for(const attente of [0,12]){
  const circuit=B.circuit.creer(11,{theme:'foret',longueur:4200});
  const eq=B.equipeStands.creer(circuit,{}),f=eq.fBox,s=eq.box.s,d=eq.box.d;
  const st={phase:'service',t:0,duree:18,sService:s,dService:d,pneus:'pluie',pneusAvant:'slicks'};
  const v={id:0,livree:{vehicule},etat:{vehicule,s,d,v:0,stands:st},degats:{roues:[]}};
  const ctx={course:{voitures:[v]},cameraPos:[f.x,3,f.z]},out=[];
  const image=t=>{out.length=0;B.equipeStands.animer(eq,t,ctx,out);};
  const cote=p=>-(p[0]-f.x)*f.tz+(p[2]-f.z)*f.tx;
  const axe=p=>(p[0]-f.x)*f.tx+(p[2]-f.z)*f.tz;
  function verifierDegagement(piece,rayon,roue){
    const lateral=Math.abs(cote(piece.p)-cote(roue.p))-roue.s[1]/2;
    const radial=Math.hypot(axe(piece.p)-axe(roue.p),piece.p[1]-roue.p[1])-roue.s[0]/2;
    assert(Math.max(lateral,radial)>rayon,vehicule+' : contact corps ou outil avec une roue à '+st.t);
  }
  let echanges=0;
  for(let k=0;k<=18*120;k++){
    st.t=k/120;image(st.t);
    for(const m of eq.mecs.filter(m=>m.role==='pneu')){
      const neuf=m.neuf.liste[0],use=m.use.liste[0];
      if(!out.includes(neuf)||!out.includes(use))continue;
      const axe=Math.abs(cote(neuf.p)-cote(use.p)),rayon=Math.hypot(
        (neuf.p[0]-use.p[0])*f.tx+(neuf.p[2]-use.p[2])*f.tz,neuf.p[1]-use.p[1]);
      assert(axe+.012>=(neuf.s[1]+use.s[1])/2||rayon+.012>=(neuf.s[0]+use.s[0])/2,
        vehicule+' : les deux pneus se traversent au coin '+m.coin+' à '+st.t);
      const collegue=eq.mecs.find(q=>q.role==='pistolet'&&q.coin===m.coin);
      for(const roue of [neuf,use]){
        verifierDegagement(collegue.pistolet,.075,roue);
        verifierDegagement(collegue.douille,.034,roue);
        for(const meca of [m,collegue]){
          verifierDegagement(meca.torse,.23,roue);
          for(const jambe of meca.membres){
            verifierDegagement(jambe.botte,.108,roue);
            verifierDegagement(jambe.tibia,.09,roue);
            verifierDegagement(jambe.cuisse,.09,roue);
          }
        }
      }
      echanges++;
    }
    if(st.t===7)for(const m of eq.mecs)
      assert(Math.abs(cote([m.x,m.y,m.z]))>1.45,'le couloir doit être libre avant le vert');
  }
  assert(echanges>35);
  const position=()=>eq.mecs.map(m=>[m.x,m.z]);
  const abris=position();
  if(attente) v.etat.stands={...st,phase:'sortie',repare:true}; // nouvel instantané du pair
  else {st.phase='sortie';st.repare=true;}
  image(18+attente);
  assert.deepEqual(position(),abris,'le vert ou le temps écoulé ne déclenchent pas la traversée');
  for(const distance of [-5,-10]){
    v.etat.s=s+distance;v.etat.v=-2;image(18.2+attente);
    assert.deepEqual(position(),abris,'reculer ne donne pas le passage devant le capot');
  }
  v.etat.v=0;v.etat.s=s+4;image(18.5+attente);
  assert.deepEqual(position(),abris,'la queue de la voiture est encore dans le passage');
  v.etat.s=s+10;image(19+attente);
  image(20+attente);assert.notDeepEqual(position(),abris);
  v.etat.s=s+7;v.etat.v=-1;image(20.6+attente);
  assert.deepEqual(position(),abris,'le retour vers le box dégage de nouveau le couloir');
  v.etat.s=s+10;v.etat.v=2;image(21+attente);
  v.etat.stands=null;image(23.3+attente);
  for(const m of eq.mecs)assert(Math.hypot(m.x-m.parc.x,m.z-m.parc.z)<.001,'retour à son poste');
  console.log(vehicule,'attente',attente,'s ; contrôles de séparation des pneus',echanges);
}
