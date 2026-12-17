'use strict';
// La référence peut comporter des hausses. Les critères de continuité et de portée
// s'appliquent au candidat, même si les deux séries présentent le même défaut.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const [origine,candidat]=process.argv.slice(2);
if(!origine||!candidat)throw Error('node comparer.cjs dossier-avant dossier-après');
const noms=['324a7','13m','11m','reprise','virages'];
function ouvrir(dir){
  const lire=nom=>JSON.parse(fs.readFileSync(path.resolve(dir,nom+'.json'),'utf8'));
  const {hash,info,errors}=lire('qualification'),route=lire('route'),m=lire('mesure');
  assert.match(hash,/^[0-9a-f]{64}$/);
  assert.deepEqual(errors,[]);
  assert.deepEqual(m.erreurs,[]);
  assert.equal(info.lectures,route.suite.length);
  assert.equal(m.images.length,route.suite.length);
  for(const etat of [info.debut,info.fin]){
    assert.equal(etat.backend,'webgpu');
    assert.equal(etat.largeur,3420);assert.equal(etat.hauteur,2146);assert.equal(etat.msaa,4);
    assert.equal(etat.grille,12);assert.equal(etat.herbe,'ultra');
    assert.equal(etat.sansReduction,'oui');assert.notEqual(etat.allegement,'oui');
    assert.ok(!etat.erreurs&&etat.mouillage>0);
  }
  const pas={ '324a7':90/7,'13m':13,'11m':11 };
  for(const nom of noms){
    const serie=route.suite.filter(p=>p.id===nom);
    assert.ok(serie.length>=25&&serie[0].d===0,nom);
    if(pas[nom])assert.ok(serie.slice(1).every(p=>Math.abs(p.d-pas[nom])<1e-6),nom);
    const s=m.resume[nom],l=m.largeurs[nom];
    assert.equal(s.images,serie.length);assert.equal(l.images,serie.length);
    assert.ok(s.pieds24>0&&s.comparaisons22>0&&l.suivis>0,nom);
    assert.equal(s.brins24,s.pieds24*16);
    assert.equal(s.trous24+s.horsCarte24+s.manques24+s.retard22,0,nom);
    assert.ok(l.tuilesMax>0&&l.occupationMax<1&&l.occupationMax>0,nom);
    assert.equal(l.saturation+l.coupees,0,nom);
    if(nom==='reprise'){
      const arret=serie.findLastIndex(p=>p.d===0);
      assert.ok(arret>5&&serie.slice(arret-5,arret+1).every(p=>p.d===0));
      assert.ok(serie.slice(arret+1).some(p=>p.d>=12));
    }
    if(nom==='virages')assert.ok(s.capMax>.02);
  }
  return {hash,seuil:info.seuil,route,...m};
}
function bilan(m){
  const somme=(section,k)=>noms.reduce((a,id)=>a+m[section][id][k],0);
  const max=(section,k)=>Math.max(...noms.map(id=>m[section][id][k]));
  return {
    hash:m.hash,seuil:m.seuil,images:m.images.length,
    comparaisons:somme('largeurs','suivis'),hausses20:somme('largeurs','hausse20'),
    apparitions:somme('largeurs','apparitions'),maximum:max('largeurs','maxHausse'),
    hausses20Normalisees:somme('largeurs','relatives20'),maximumNormalise:max('largeurs','maxRelative'),
    brins24:somme('resume','brins24'),trous24:somme('resume','trous24'),
    maximumNormalise22:max('resume','maxHausse22'),arret:max('resume','maxArret'),
    tuilesMax:max('largeurs','tuilesMax'),occupationMax:max('largeurs','occupationMax'),
    brinsAuDela132_5:somme('largeurs','extremite133'),derniereDistance:max('largeurs','actifMax'),
    controlesLointains:somme('largeurs','controle133'),defautsLointains:somme('largeurs','defaut133'),
    ecartMaxLointain:max('largeurs','ecartMax')
  };
}
const a=ouvrir(origine),b=ouvrir(candidat);
assert.deepEqual(a.route,b.route,'Trajectoires distinctes');
for(let i=0;i<a.images.length;i++){
  const x=a.images[i],y=b.images[i];
  for(const k of ['i','id','signature','pieds','pieds24','comparaisons','comparaisons22'])
    assert.equal(x[k],y[k],k+' image '+i);
  assert.equal(x.g.suivis,y.g.suivis,'Nombre de lames à l’image '+i);
}
const rapport={avant:bilan(a),apres:bilan(b)};
console.log(JSON.stringify(rapport,null,2));
for(const id of noms){
  const s=b.resume[id],l=b.largeurs[id];
  assert.equal(l.hausse20+l.apparitions+l.relatives20,0,id+' — variation de largeur');
  assert.ok(l.maxRelative<=.2&&l.maxHausse<=.2&&s.maxHausse22<=.2,id);
  assert.ok(s.maxArret<1e-6,id+' — variation à l’arrêt');
  assert.ok(l.controle133>0&&l.valides130>0,id+' — portée non mesurée');
  assert.equal(l.defaut133+l.horsCarte133+l.bord133+l.sansTuile133+l.hauteursNulles,0,id+' — perte de couverture');
  assert.ok(l.ecartMax<.0001,id+' — sonde lointaine');
}
assert.ok(rapport.apres.brinsAuDela132_5>0,'Aucun brin entre 132,5 m et 133,05 m');
