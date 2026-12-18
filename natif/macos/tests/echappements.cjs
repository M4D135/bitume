'use strict';
// Vérifier les positions finales que lira Metal, après pose, changement
// de repère et conversion en flottants 32 bits.
const assert=require('node:assert/strict');

module.exports=function verifierPots(buffer,plages,jets,rentree) {
  const sommets=nom=>{
    const p=plages.find(p=>p.shape==='bitume-'+nom);
    assert(p,nom+' absent');
    const v=[];
    for(let i=p.debut;i<p.fin;i+=48)v.push([0,4,8].map(d=>buffer.readFloatLE(i+d)));
    return v;
  };
  const proche=(a,b)=>Math.abs(a-b)<1e-5;
  const capot=[...sommets('robe-capot-clair'),...sommets('robe-capot-vif')];
  const largeur=Math.max(...capot.map(p=>Math.abs(p[2])));
  const tube=sommets('echappements-hauts-metal');
  const levre=sommets('levres-hautes-metal');
  const dedans=sommets('chambres-hautes-metal');
  const bride=sommets('brides-turbos-metal');
  // Un triangle entier doit rester dans le demi-espace extérieur de
  // son banc. Tester |z| sommet par sommet laisserait passer un pont.
  function degagement(points,marge) {
    let jeu=Infinity;
    for(let i=0;i<points.length;i+=3){
      const signe=Math.sign(points[i][2]);
      for(let j=0;j<3;j++)jeu=Math.min(jeu,signe*points[i+j][2]-largeur);
    }
    assert(jeu>=marge-1e-6,'Collision entre échappement haut et capot');
    return jeu;
  }
  const jeu=degagement([...tube,...levre,...dedans],.009);
  degagement(bride,.002);
  const levresBas=sommets('echappements-levres-bas');
  for(let i=0;i<4;i++){
    const [depart,y,z,r]=[0,4,8,12].map(k=>jets.readFloatLE(i*16+k));
    const x=depart-rentree;
    const cote=p=>p[2]*z>0;
    const rayon=p=>Math.hypot(p[1]-y,p[2]-z);
    assert.equal(Math.sign(z),i%2?1:-1);
    const bord=(i<2?levre:levresBas).filter(p=>cote(p)&&proche(p[0],x)&&proche(rayon(p),r));
    const angles=new Set(bord.map(p=>Math.round(Math.atan2(p[2]-z,p[1]-y)*1000)));
    assert(angles.size>=(i<2?32:16),'Lèvre décentrée par rapport au jet '+i);
    if(i>=2)continue;
    assert(tube.filter(cote).every(p=>proche(rayon(p),r)),'Conduit désaxé');
    assert(dedans.some(p=>cote(p)&&rayon(p)<1e-5&&p[0]>x+.1),'Fond du pot absent');
    assert(dedans.filter(cote).every(p=>p[0]>depart||rayon(p)>r-.005),'Embouchure bouchée');
  }
  console.log('Quatre jets centrés, tubes et lèvres hauts à au moins',(jeu*1000).toFixed(2),'mm du capot');
};
