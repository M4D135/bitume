(function (B) {
  'use strict';
  B.poste = B.poste || {};
  // Servofrein à dépression, axe de poussée x ; diamètre nominal 250 mm.
  // Deux demi-coquilles creuses autour d'une membrane pleine, sans texture.
  const TAU = 2 * Math.PI, Y = .125;
  const add = (a,b) => a.map((v,i) => v+b[i]);
  const sub = (a,b) => a.map((v,i) => v-b[i]);
  const mul = (a,s) => a.map(v => v*s);
  const dot = (a,b) => a.reduce((s,v,i) => s+v*b[i],0);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a,1/Math.hypot(...a));
  const point = (x,r,a) => [x,Y+r*Math.cos(a),r*Math.sin(a)];
  function seed(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g >>> 0;
    if (typeof g !== 'string') return 46;
    let h = 2166136261;
    for (let i=0;i<g.length;i++) h = Math.imul(h ^ g.charCodeAt(i),16777619);
    return h >>> 0;
  }
  function hasard(g) {
    let s = seed(g);
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15),1 | s);
      t ^= t + Math.imul(t ^ (t >>> 7),61 | t);
      return ((t ^ (t >>> 14)) >>> 0)/4294967296;
    };
  }
  function triangle(p,a,b,c,na,nb,nc) { p.tri.push([a,b,c,na,nb,nc]); }
  // Révolution d'un polygone fermé dans le plan (x, rayon). L'ordre du
  // profil est celui du front extérieur vers la lèvre, puis de l'intérieur.
  // Les plis très fermés conservent une normale de profil par face, les
  // transitions arrondies sont lissées et l'azimut est toujours interpolé.
  function coquille(p,profil,n) {
    const m=profil.length;
    const normales=profil.map(([x,r],i) => {
      const [u,v]=profil[(i+1)%m];
      return unit([v-r,x-u]);
    });
    const lisse=(a,b) => dot(a,b)>.25 ? unit(add(a,b)) : b;
    const normal=(d,a) => [d[0],d[1]*Math.cos(a),d[1]*Math.sin(a)];
    const angles=Array.from({length:n},(_,i)=>TAU*i/n);
    const bagues=profil.map(([x,r])=>angles.map(a=>point(x,r,a)));
    for(let i=0;i<m;i++) {
      const k=(i+1)%m,d=normales[i];
      const debut=lisse(normales[(i+m-1)%m],d), fin=lisse(normales[k],d);
      for(let j=0;j<n;j++) {
        const l=(j+1)%n,a=bagues[i][j],b=bagues[k][j],c=bagues[k][l],e=bagues[i][l];
        const na=normal(debut,angles[j]),nb=normal(fin,angles[j]),nc=normal(fin,angles[l]),ne=normal(debut,angles[l]);
        triangle(p,a,b,c,na,nb,nc); triangle(p,a,c,e,na,nc,ne);
      }
    }
  }
  // Tube polygonal fermé. Trajectoires dans un plan, les tangentes moyennes
  // donnent un repère continu ; les bouchons restent plats, sans pincement.
  function tube(p,centres,rayons,n,ref=[0,0,1]) {
    const m=centres.length;
    const axes=centres.map((c,i)=>unit(sub(centres[Math.min(m-1,i+1)],centres[Math.max(0,i-1)])));
    const angles=Array.from({length:n},(_,i)=>TAU*i/n);
    const normals=axes.map(w=>{
      const u=unit(cross(ref,w)),v=cross(w,u);
      return angles.map(a=>add(mul(u,Math.cos(a)),mul(v,Math.sin(a))));
    });
    const rings=centres.map((c,i)=>normals[i].map(v=>add(c,mul(v,rayons[i]))));
    const lisses=normals.map((ns,i)=>{
      const a=Math.max(0,i-1),b=Math.min(m-1,i+1);
      const pente=(rayons[b]-rayons[a])/Math.hypot(...sub(centres[b],centres[a]));
      return ns.map(v=>unit(sub(v,mul(axes[i],pente))));
    });
    for(let i=0;i<m-1;i++) for(let j=0;j<n;j++) {
      const k=(j+1)%n,a=rings[i][j],b=rings[i][k],c=rings[i+1][k],d=rings[i+1][j];
      const na=lisses[i][j],nb=lisses[i][k],nc=lisses[i+1][k],nd=lisses[i+1][j];
      triangle(p,a,b,c,na,nb,nc); triangle(p,a,c,d,na,nc,nd);
    }
    const bas=mul(axes[0],-1),haut=axes[m-1];
    for(let j=0;j<n;j++) {
      const k=(j+1)%n;
      triangle(p,centres[0],rings[0][k],rings[0][j],bas,bas,bas);
      triangle(p,centres[m-1],rings[m-1][j],rings[m-1][k],haut,haut,haut);
    }
  }
  // Le disque de membrane est continu, sa tranche dépasse la
  // bride de 1 mm. Ses deux faces se rejoignent sous les coquilles.
  function disque(p,n,x0,x1,r,centre=[0,Y,0]) {
    tube(p,[[x0,centre[1],centre[2]],[x1,centre[1],centre[2]]],[r,r],n);
  }
  // Trace d'huile séchée : petite lentille fermée suivant la face inclinée.
  function suintement(p,a,largeur,longueur) {
    const radial=[0,Math.cos(a),Math.sin(a)],tangent=[0,-Math.sin(a),Math.cos(a)];
    const milieu=(Math.floor(a/(TAU/20))+.5)*TAU/20;
    const normal=unit([.046,.024*Math.cos(milieu),.024*Math.sin(milieu)]);
    // Projection exacte sur le pan de tôle polygonal, pas de décalcomanie.
    function surface(p,ecart) {
      const dy=p[1]-Y,z=p[2],r=(dy*Math.cos(milieu)+z*Math.sin(milieu))/Math.cos(Math.PI/20);
      return [.059-(r-.071)*.024/.046+ecart,p[1],z];
    }
    const base=point(0,.091,a),ring=[];
    for(let i=0;i<6;i++) {
      const t=TAU*i/6;
      ring.push(surface(add(base,add(mul(radial,longueur*Math.cos(t)),mul(tangent,largeur*Math.sin(t)*(1-.38*Math.cos(t))))),.00007));
    }
    const dessus=surface(base,.00018),dessous=surface(base,-.00015);
    const inv=mul(normal,-1);
    for(let i=0;i<6;i++) {
      const j=(i+1)%6;
      triangle(p,dessus,ring[i],ring[j],normal,normal,normal);
      triangle(p,dessous,ring[j],ring[i],inv,inv,inv);
    }
  }

  B.poste['booster-frein'] = {
    placement:{recul:[0,.15],pas:.45,souplesse:0,rayon:.17,raccord:0},
    creer(options) {
      const o=options && typeof options==='object' ? options : {};
      const loin=o.niveau===1,r=hasard(o.graine),pieces=[];
      const piece=(nom,mat,couleur)=>{
        const p={nom:'poste-booster-frein-'+nom,tri:[],mat,couleur,groupe:'booster-frein'};
        pieces.push(p);return p;
      };
      const alu=piece('coquilles',1.125,[.47,.49,.50]);
      const membrane=piece('membrane',7.25,[.026,.028,.027]);
      const commande=piece('commande',1.25,[.47,.48,.49]);
      if(loin) {
        // Huit côtés : deux flancs biseautés, joint et tige conservés.
        tube(alu,[[-.059,Y,0],[-.021,Y,0],[.021,Y,0],[.059,Y,0]],
          [.072,.1235,.1235,.072],8);
        disque(membrane,8,-.002,.002,.125);
        tube(commande,[[-.103,Y,0],[-.045,Y,0]],[.012,.012],6);
        return pieces;
      }
      const profil=[[.061,.018],[.059,.071],[.035,.117],[.002,.124],
        [.002,.119],[.031,.112],[.055,.067],[.057,.018]];
      coquille(alu,[[.070,.018],[.070,.024],...profil.slice(1)],20);
      coquille(alu,profil.map(([x,r])=>[-x,r]).reverse(),20);
      disque(membrane,20,-.002,.002,.125);
      tube(commande,[[-.108,Y,0],[-.049,Y,0]],[.009,.009],8);
      // Came excentrée sur un axe transversal, côté pédalier.
      const came=piece('came',1.125,[.25,.27,.28]);
      tube(came,[[-.097,Y+.008,-.012],[-.097,Y+.008,.012]],[.016,.016],8,[0,1,0]);
      // Came ovale : transformation inverse-transposée des normales.
      came.tri=came.tri.map(t=>t.map((v,i)=>i<3
        ? [-.097+1.35*(v[0]+.097),Y+.008+.82*(v[1]-Y-.008),v[2]]
        : unit([v[0]/1.35,v[1]/.82,v[2]])));
      const durite=piece('durite',7.25,[.019,.022,.023]);
      tube(durite,[[.064,.185,.049],[.080,.185,.049],[.093,.199,.049],[.094,.224,.049]],[.006,.006,.006,.006],6);
      const raccord=piece('raccord',7.375,[.048,.053,.055]);
      tube(raccord,[[.046,.185,.049],[.069,.185,.049]],[.010,.010],4);
      const fuite=piece('suintement',18.125,[.23+.022*r(),.16+.014*r(),.085]);
      suintement(fuite,Math.PI*.85+(r()-.5)*.04,.0034,.017);
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
