'use strict';
const assert = require('node:assert/strict');

// Sur la robe longue, le capot atteint 232 mm de chaque côté de l'axe.
// Les buses de la robe ancienne à 215 mm traversaient cette peau. L'axe
// à 295 mm laisse passer le tube de 52 mm et sa bride de 60 mm.
const cotes=Object.freeze({sortieHauteZ:.295});

// Tourner le profil depuis le collecteur vers la lèvre, puis revenir
// par l'intérieur. Les chants sont francs et le tour est lisse.
function revolution(axe,profil) {
  const n=32, faces=[];
  for(let i=1;i<profil.length;i++){
    const [xa,ra]=profil[i-1],[xb,rb]=profil[i];
    const d=Math.hypot(xb-xa,rb-ra);
    const anneau=(x,r,j)=>{
      const a=2*Math.PI*(j%n)/n,c=Math.cos(a),s=Math.sin(a);
      return [[x,axe.y+r*c,axe.z+r*s],[(rb-ra)/d,(xa-xb)*c/d,(xa-xb)*s/d]];
    };
    const face=(a,b,c)=>faces.push([a[0],b[0],c[0],a[1],b[1],c[1]]);
    for(let j=0;j<n;j++){
      const a=anneau(xa,ra,j),b=anneau(xb,rb,j);
      const c=anneau(xb,rb,j+1),e=anneau(xa,ra,j+1);
      if(rb)face(a,b,c);
      if(ra)face(a,c,e);
    }
  }
  return faces;
}
function monter(B,R,pieces,axes) {
  const C=B.carene;
  const haut=axes.find(p=>p.haut&&p.z>0);
  const {x,y,z,r}=haut;
  const piece=nom=>{
    const p=pieces.find(p=>p.shape==='bitume-'+nom);
    assert(p,'Échappement absent '+nom);
    return p;
  };
  // Lèvres et faces internes du bas sont communes aux deux robes. Conserver
  // exactement leurs sommets et leur transformation, sans les décaler.
  for(const nom of ['echappements-interieurs','echappements-levres']){
    const p=piece(nom), f=B.voiture.FORMES[nom];
    const bas=f.tri.filter(t=>t[0][1]*f.taille[1]+f.centre[1]<.40);
    assert(bas.length&&bas.length<f.tri.length);
    p.shape+='-bas';
    R.forme(p.shape,bas);
  }
  function paire(nom,faces,source,couleur,ajout=false){
    const s=C.normaliser(faces.concat(C.miroir(faces)));
    const shape='bitume-'+nom+'-metal';
    R.forme(shape,s.triangles);
    const p={...source,shape,s:s.taille,p:s.centre,r:[0,0,0],color:couleur||source.color};
    if(ajout)pieces.push(p);
    else {
      const i=pieces.indexOf(source);
      assert(i>=0,nom+' à remplacer');
      pieces[i]=p;
    }
  }
  // Les coudes sortent du flanc du bloc, sous le bord du capot. Le dernier
  // tronçon est coaxial avec la bride et les deux parois du pot.
  paire('collecteurs',C.tube([[-.545,.383,.18],[-.55,.431,z-.044],[-.58,.454,z],
    [-.635,.539,z],[-.682,y,z],[-.708,y,z],[-.738,y,z]],[.028,.029,.031,.035,.041,.043,.046],
    {cotes:16,pas:3,bouts:false}),piece('collecteurs'));
  paire('brides-turbos',revolution(haut,[[-.734,.040],[-.734,.057],[-.737,.060],
    [-.749,.060],[-.752,.057],[-.752,r]]),piece('brides-turbos'));
  const tube=piece('echappements-hauts');
  paire('echappements-hauts',revolution(haut,[[-.752,r],[x+.003,r]]),tube,[.39,.33,.28]);
  paire('levres-hautes',revolution(haut,[[x+.003,r],[x+.001,r+.001],
    [x,r],[x,r-.003],[x+.002,r-.004]]),tube,tube.color,true);
  // Le conduit convergent s'assombrit en profondeur. Le fond en retrait
  // occulte le collecteur, même exactement dans l'axe depuis le cockpit.
  paire('chambres-hautes',revolution(haut,[[x+.002,r-.004],[x+.084,r-.006],
    [x+.118,.027],[x+.136,0]]),{...tube,mat:7},[.008,.006,.005],true);
}
module.exports={cotes,monter};
