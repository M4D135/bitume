(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const NOM = 'pneu-arriere-a', TAU = 2 * Math.PI, R = .34;
  // Coupe méridienne (z, rayon) : siège de jante de 360 mm, flanc à
  // 440 mm, épaule raccordée et bande sans sculpture de diamètre 680 mm.
  // La surface de retour décrit la cavité, pas un disque bouchant le pneu.
  const DEMI = [[-.170,.180],[-.196,.180],[-.207,.193],[-.199,.204],
    [-.211,.220],[-.220,.253],[-.218,.278],[-.211,.303],[-.198,.321],
    [-.177,.333],[-.143,.338],[-.075,.339],[0,.340]];
  const INTERIEUR = [[.150,.212],[.110,.275],[0,.306],[-.110,.275],[-.150,.212]];
  const add = (a,b) => a.map((v,i) => v+b[i]);
  const sub = (a,b) => a.map((v,i) => v-b[i]);
  const mul = (a,s) => a.map(v => v*s);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a,1/Math.hypot(...a));
  function graineEntiere(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g >>> 0;
    if (typeof g === 'string') {
      let h=2166136261;
      for (let i=0;i<g.length;i++) h=Math.imul(h^g.charCodeAt(i),16777619);
      return h>>>0;
    }
    return 46;
  }
  function tirage(g) {
    let s=g>>>0;
    return () => {
      s=(s+0x6d2b79f5)>>>0;
      let t=Math.imul(s^(s>>>15),1|s);
      t^=t+Math.imul(t^(t>>>7),61|t);
      return ((t^(t>>>14))>>>0)/4294967296;
    };
  }
  // Normales sommées sur les mêmes sommets, y compris au raccord à 2π.
  function maillage(piece,p,f,perturber) {
    const n=p.map(()=>[0,0,0]);
    for (const [a,b,c] of f) {
      const v=cross(sub(p[b],p[a]),sub(p[c],p[a]));
      for (const i of [a,b,c]) n[i]=add(n[i],v);
    }
    const l=n.map((v,i)=>perturber?perturber(unit(v),i):unit(v));
    for (const [a,b,c] of f) piece.tri.push([p[a],p[b],p[c],l[a],l[b],l[c]]);
  }
  // Grain irrégulier à six sommets, partiellement enfoui dans la gomme.
  function grain(piece,c,n,t,rx,ry,h,r) {
    const u=unit(cross(n,t)), v=cross(n,u), a=TAU*r();
    const e=add(mul(u,Math.cos(a)),mul(v,Math.sin(a)));
    const d=cross(n,e), p=[add(c,mul(n,h)),sub(c,mul(n,h*1.6))];
    for (let i=0;i<4;i++) {
      const angle=i*TAU/4, k=.78+.44*r();
      p.push(add(c,add(mul(e,rx*k*Math.cos(angle)),mul(d,ry*k*Math.sin(angle)))));
    }
    // Le dépôt reste dans le gabarit nominal même aux points cardinaux.
    const bornes=[[-R,R],[0,2*R],[-.220,.220]];
    for (let axe=0;axe<3;axe++) {
      const min=Math.min(...p.map(v=>v[axe])),max=Math.max(...p.map(v=>v[axe]));
      const d=Math.max(0,bornes[axe][0]-min)-Math.max(0,max-bornes[axe][1]);
      for (const v of p) v[axe]+=d;
    }
    const f=[];
    for (let i=0;i<4;i++) {const j=2+i,k=2+(i+1)%4;f.push([0,j,k],[1,k,j]);}
    maillage(piece,p,f);
  }
  B.poste[NOM] = {
    placement: {recul:[0,0],pas:.70,souplesse:0,rayon:.41,raccord:0},
    creer(options) {
      const o=options && typeof options==='object' ? options : {};
      const g=graineEntiere(o.graine), loin=o.niveau===1, n=loin?24:64;
      const demi=loin?[0,2,4,5,7,9,12].map(i=>DEMI[i]):DEMI;
      const profil=demi.concat(demi.slice(0,-1).reverse().map(([z,r])=>[-z,r]),
        loin?[INTERIEUR[0],INTERIEUR[2],INTERIEUR[4]]:INTERIEUR);
      const m=profil.length, dehors=2*demi.length-1;
      const pieces=[], piece=(nom,mat,couleur)=>{
        const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;
      };
      const gomme=piece('carcasse',7.25,[.056,.060,.068]);
      const p=[], f=[], r=tirage(g^0xc153d467);
      for (let i=0;i<n;i++) {
        const a=i*TAU/n, ca=Math.cos(a), sa=Math.sin(a);
        for (let j=0;j<m;j++) {
          const [z,rayon]=profil[j];
          // Irrégularité submillimétrique, sans changer l'alésage, la
          // largeur, le diamètre ni la circularité de la bande médiane.
          const bruit=j>2 && j<dehors-3 && z!==0 ? -(loin?.00014:.00095)*r():0;
          const q=rayon+bruit;
          p.push([q*ca,R+q*sa,z]);
        }
      }
      const id=(i,j)=>(i%n)*m+(j%m);
      for (let i=0;i<n;i++) for (let j=0;j<m;j++) {
        const a=id(i,j),b=id(i+1,j),c=id(i+1,j+1),d=id(i,j+1);
        f.push([a,b,c],[a,c,d]);
      }
      const grainNormal=tirage(g^0x726f7565);
      maillage(gomme,p,f,(normal,i)=>{
        const j=i%m;
        if (loin || j<6 || j>=dehors-6) return normal;
        const a=Math.floor(i/m)*TAU/n, t=[-Math.sin(a),Math.cos(a),0];
        const b=unit(cross(normal,t));
        return unit(add(normal,add(mul(t,.076*(grainNormal()-.5)),mul(b,.065*(grainNormal()-.5)))));
      });
      const poudre=piece('poussiere-creux',18.125,[.123,.092,.064]);
      const clair=piece('poussiere-seche',18.125,[.180,.139,.096]);
      const sombre=piece('gomme-grains',7.25,[.040,.038,.037]);
      const hasard=tirage(g^0x9e3779b9);
      const total=loin?16:204;
      for (let k=0;k<total;k++) {
        // Accumulation dans le creux annulaire près du talon ; le reste
        // est dispersé sur la bande lisse, pas dans des rainures fictives.
        const creux=k%5===0, cote=k%2, i=Math.floor(hasard()*n);
        let j=creux?(loin?1:2):Math.floor((loin?4:8)+hasard()*(loin?4:8));
        if (creux && cote) j=dehors-2-j;
        const face=f[2*(i*m+j)+(hasard()<.5?0:1)];
        const [a,b,c]=face.map(i=>p[i]);
        const u=.13+.63*hasard(), v=(1-u)*(.15+.65*hasard());
        const centre=add(add(mul(a,u),mul(b,v)),mul(c,1-u-v));
        const normal=unit(cross(sub(b,a),sub(c,a))), tangent=unit(sub(b,a));
        const taille=(loin?.0019:.0010)+(loin?.0016:.0030)*Math.pow(hasard(),1.35);
        const hauteur=taille*(creux?.18+.12*hasard():.17+.28*hasard());
        // La poussière est un dépôt mat et les petits amas de gomme sont
        // plus sombres ; aucun motif régulier ni marquage latéral.
        const mat=creux?poudre:k%4!==0?clair:sombre;
        grain(mat,centre,normal,tangent,taille,taille*(.42+.5*hasard()),hauteur,hasard);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
