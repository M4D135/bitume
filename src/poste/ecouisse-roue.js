(function(B){'use strict';
  B.poste=B.poste||{};
  // Six ecrous, axe de roue +z. 25 mm entre meplats, entraxe choisi 120 mm.
  // Les couleurs sont lineaires; le bleu figure le frein-filet dans l'alesage.
  // LOD0: cavite borgne simplifiee, 6 x 50 triangles. LOD1: 6 x 6.
  const NOM='ecouisse-roue', TAU=2*Math.PI, R=.025/Math.sqrt(3), P=.060;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>a.map(v=>v/Math.hypot(...a));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  function creer(options){
    const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1;
    let s=seed(o.graine);
    function hasard(){s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;}
    const pieces=[];
    const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
    const metal=piece('acier',1.125,[.45,.46,.47]);
    const chanfrein=piece('levres',1.25,[.55,.56,.58]);
    const bleu=piece('frein-bleu',7.375,loin?[.26,.30,.37]:[.025,.105,.36]);
    const usure=loin?null:piece('empreintes-cle',1.125,[.32,.33,.35]);
    const gorge=loin?null:piece('filets',7,[.027,.030,.035]);
    const bleuSombre=loin?null:piece('frein-stries',7.375,[.014,.062,.26]);
    // Les six centres forment un cercle dans xy. Translation verticale commune
    // pour que le point inferieur de l'assemblage soit exactement a y=0.
    const centres=[], profils=[];let bas=Infinity;
    for(let i=0;i<6;i++){
      const a=i*TAU/6, c=[P*Math.cos(a),P*Math.sin(a),0];
      const phase=hasard()*TAU, marque=Math.floor(hasard()*6), t=.04+.07*hasard();
      const n=loin?4:6;
      const profil=Array.from({length:n},(_,j)=>{const b=phase+j*TAU/n;return [Math.cos(b),Math.sin(b),0];});
      for(const d of profil)bas=Math.min(bas,c[1]+R*d[1]);
      centres.push(c);profils.push({profil,marque,t});
    }
    function tri(p,a,b,c,na,nb,nc){
      const f=unit(cross(sub(b,a),sub(c,a)));
      p.tri.push([a,b,c,na||f,nb||f,nc||f]);
    }
    function quad(p,a,b,c,d,na,nb,nc,nd){tri(p,a,b,c,na,nb,nc);tri(p,a,c,d,na,nc,nd);}
    for(let i=0;i<6;i++){
      const [x,y0]=centres[i], y=y0-bas, {profil:d,marque,t}=profils[i];
      const anneau=(r,z)=>d.map(v=>[x+r*v[0],y+r*v[1],z]);
      const A=anneau(R,0), B=anneau(R,loin?.018:.0148);
      if(loin){
        // 6 faces par ecrou : dessus carre et pyramide masquee dans la jante.
        const pied=[x,y,0];
        for(let j=0;j<4;j++)tri(j===marque%4?bleu:metal,pied,B[(j+1)%4],B[j]);
        tri(chanfrein,B[0],B[1],B[2]);tri(chanfrein,B[0],B[2],B[3]);
        continue;
      }
      const C=anneau(.0091,.018), D=anneau(.0072,.014);
      const fond=[x,y,.003];
      // Normales radiales lissees sur le chanfrein et le forage; meplats durs.
      const haut=d.map(v=>unit([.0032*v[0],.0032*v[1],R-.0091]));
      const interieur=d.map(v=>unit([-v[0],-v[1],(.0091-.0072)/.004]));
      const creux=d.map(v=>unit([-v[0],-v[1],.0072/.011]));
      for(let j=0;j<6;j++){
        const k=(j+1)%6;
        if(j===marque||j===(marque+3)%6){
          // Une empreinte oblique et fine, coplanaire, sans decal ni z-fighting.
          const q=A[j].map((v,h)=>.46*v+(.54-t)*B[k][h]+t*A[k][h]);
          tri(usure,A[j],q,B[k]);
          tri(metal,A[j],A[k],q);tri(metal,A[k],B[k],q);tri(metal,A[j],B[k],B[j]);
        }else quad(metal,A[j],A[k],B[k],B[j]);
        quad(chanfrein,B[j],B[k],C[k],C[j],haut[j],haut[k],haut[k],haut[j]);
        // Anneau bleu de blocage en relief, devant le fond sombre de la cavite.
        tri(bleu,C[j],C[k],D[k],interieur[j],interieur[k],interieur[k]);
        tri(bleuSombre,C[j],D[k],D[j],interieur[j],interieur[k],interieur[j]);
        tri(gorge,D[j],D[k],fond,creux[j],creux[k],[0,0,1]);
        if(j>0&&j<5)tri(metal,A[0],A[k],A[j]);
      }
    }
    return pieces;
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:.16,souplesse:0,rayon:.08,raccord:0},creer};
})(globalThis.BITUME=globalThis.BITUME||{});
