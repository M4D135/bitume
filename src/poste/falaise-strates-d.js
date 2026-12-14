(function(B){'use strict';B.poste=B.poste||{};
  // Bancs calcaires fracturés, patine ferrugineuse et éboulis, en mètres.
  const NOM='falaise-strates-d', TAU=2*Math.PI;
  const palette={
    gris:[.145,.147,.142], ardoise:[.092,.099,.103], calcaire:[.191,.191,.179],
    ocre:[.154,.121,.089], joint:[.119,.107,.094], poussiere:[.140,.116,.085],
    eclat:[.240,.226,.199], patine:[.119,.109,.076]
  };
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const l=Math.hypot(...a);return a.map(v=>v/l);};
  const mix=(a,b,t)=>a+(b-a)*t;
  function seed(v){if(typeof v==='number'&&Number.isFinite(v))return v>>>0;
    if(typeof v==='string'){let h=2166136261;for(let i=0;i<v.length;i++)h=Math.imul(h^v.charCodeAt(i),16777619);return h>>>0;}return 608;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^s>>>15,1|s);t^=t+Math.imul(t^t>>>7,61|t);return ((t^t>>>14)>>>0)/4294967296;};}
  // Lissage angulaire à l'intérieur d'une facette, pli préservé aux cassures.
  // Les indices décrivent toujours une enveloppe fermée, orientée à la main.
  function mesh(piece,p,f){
    const ns=f.map(([a,b,c])=>unit(cross(sub(p[b],p[a]),sub(p[c],p[a]))));
    const voisins=p.map(()=>[]);
    f.forEach((face,i)=>face.forEach((v,j)=>{
      const a=sub(p[face[(j+1)%3]],p[v]),b=sub(p[face[(j+2)%3]],p[v]);
      voisins[v].push([i,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))]);
    }));
    f.forEach((face,i)=>{
      const n=ns[i], normals=face.map(v=>{
        const s=[0,0,0];for(const [k,w] of voisins[v])if(dot(n,ns[k])>.67)for(let j=0;j<3;j++)s[j]+=ns[k][j]*w;
        return unit(s);
      });
      piece.tri.push([...face.map(v=>p[v]),...normals]);
    });
  }
  function anneaux(piece,rings,centres){
    const n=rings[0].length,k=rings.length,p=rings.flat(),f=[];
    const bas=p.push(centres[0])-1,haut=p.push(centres[1])-1;
    for(let i=0;i<n;i++){
      const j=(i+1)%n;f.push([bas,i,j],[haut,(k-1)*n+j,(k-1)*n+i]);
      for(let r=0;r<k-1;r++){
        const a=r*n+i,b=r*n+j,c=a+n,d=b+n;
        if((i+r)%2)f.push([a,c,b],[b,c,d]);else f.push([a,c,d],[a,d,b]);
      }
    }
    mesh(piece,p,f);
  }
  B.poste[NOM]={placement:{recul:[1.2,5.5],pas:5.2,souplesse:0,rayon:2.25,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,g=seed(o.graine);
      const pieces=[],table=Object.create(null),piece=k=>{
        if(!table[k]){table[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat:23,couleur:palette[k].slice(),groupe:NOM};pieces.push(table[k]);}return table[k];
      };
      const r=rng(g),phase=TAU*r(),phase2=TAU*r();
      const n=loin?12:28, paroi=[];
      // 7 bancs d'épaisseur différente ; la pente croît vers l'extrémité droite.
      const niveaux=[0,.13,.28,.40,.58,.67,.85,1];
      const teintes=['ardoise','gris','ocre','calcaire','joint','gris','calcaire'];
      // Crête irrégulière, paroi exposée vers +z et arrière plus doux.
      function point(t,a,saillie){
        const u=Math.cos(a),v=Math.sin(a),s=Math.sign(v),q=Math.abs(v);
        const fal=1-.17*t, x=2*u*fal+.095*t*Math.sin(5*a+phase)*q;
        const front=.64-.10*t, back=.50-.25*t;
        const bord=(v>=0?front:back)*Math.pow(q,v>=0?.36:.74);
        const fissure=.098*Math.sin(5*a+phase)+.067*Math.sin(11*a+phase2)+.035*Math.cos(17*a+phase);
        const relief=(fissure+.105*Math.sin(4*a+5*t+phase2)+.051*Math.sin(12*a-7*t+phase))*q;
        const z=s*(bord+relief+saillie*q)+.07*t*Math.sin(2*a+phase);
        const hauteur=1.82+.24*u-.47*Math.pow(Math.abs(u),3)+.16*Math.sin(3*a+phase)+.11*Math.sin(7*a+phase2);
        const dip=.28*u+.070*Math.sin(6*a+phase)+.036*Math.sin(13*a+phase2);
        const y=t*hauteur+Math.sin(Math.PI*t)*(Math.max(-.24*hauteur,Math.min(.24*hauteur,dip))+.018*q*Math.sin(17*t+4*a+phase));
        return [x,y,z];
      }
      for(let b=0;b<7;b++){
        const l=niveaux[b],h=niveaux[b+1],d=h-l;
        // Bords usés en retrait, cœur plus saillant ; joints sans grandes cavités.
        const rr=rng(g^Math.imul(b+1,0x9e3779b1)),off=.015+.03*rr();
        const ts=loin?[l,h]:[l,l+d*.13,h-d*.16,h];
        const rings=ts.map((t,k)=>Array.from({length:n},(_,i)=>{
          const a=TAU*i/n, bord=k===0||k===ts.length-1;
          const p=point(t,a,(bord?-.012:off)+.055*Math.sin(3*a+b*1.7+phase)*Math.sin(Math.PI*t));
          // Petits décalages de lits, sans changement de la cote au sol.
          p[2]+=.018*Math.sin(b*2.7+a)*Math.sin(Math.PI*t)*Math.sin(a)**2;
          if(b>0&&k===0)p[1]+=.004;if(b<6&&k===ts.length-1)p[1]-=.002;
          return p;
        }));
        paroi.push(rings);
        const centre=ring=>[0,ring.reduce((s,p)=>s+p[1],0)/n,-.025];
        if(b===6&&!loin){
          const haut=rings.at(-1),c=centre(haut);
          // Plateau disloqué : éperons, creux et cassures jusqu'au cœur.
          rings.push(haut.map((p,i)=>{const a=TAU*i/n,k=.40+.13*Math.sin(5*a+phase);return [p[0]*k,mix(c[1],p[1],.66)+.054*Math.sin(9*a+phase2),mix(c[2],p[2],k)];}));
        }
        anneaux(piece(teintes[b]),rings,[centre(rings[0]),centre(rings.at(-1))]);
      }
      // Blocs brisés à deux couronnes, sans répétition des silhouettes.
      function bloc(k,cx,cz,rx,rz,h,base,sides,i){
        const rr=rng(g^Math.imul(i+31,0x85ebca6b)),a0=TAU*rr();
        const dx=(rr()-.5)*rx*.6,dz=(rr()-.5)*rz*.6;
        const p=[],f=[],rings=loin?1:2;
        for(let l=0;l<rings;l++)for(let j=0;j<sides;j++){
          const a=a0+TAU*j/sides,rad=.79+.21*rr(),s=l?.66:1;
          p.push([cx+s*rx*rad*Math.cos(a)+(l?dx*.5:0),base+h*(l?(.69+.15*rr()):(.12+.18*rr())),cz+s*rz*rad*Math.sin(a)+(l?dz*.5:0)]);
        }
        const bot=p.push([cx,base,cz])-1,top=p.push([cx+dx,base+h,cz+dz])-1;
        for(let j=0;j<sides;j++){
          const q=(j+1)%sides;f.push([bot,j,q],[top,(rings-1)*sides+q,(rings-1)*sides+j]);
          if(rings===2)f.push([j,j+sides,q+sides],[j,q+sides,q]);
        }
        mesh(piece(k),p,f);
      }
      // Talus : amas préférentiels aux deux fractures et au pied de la paroi.
      const count=loin?12:44;
      for(let i=0;i<count;i++){
        const rr=rng(g^Math.imul(i+1,0x27d4eb2d));
        const cx=(i%3===0?-.95:i%3===1?.83:0)+(rr()-.5)*(i%3===2?2.65:1.10);
        const arriere=i%7===0,a=Math.acos(cx/2)*(arriere?-1:1);
        const cz=point(0,a,0)[2]+(arriere?-1:1)*(.045+.20*rr());
        const taille=(i<9?.15:.045)+rr()*(i<9?.09:.09),rx=taille*(.8+.35*rr()),rz=taille*(.48+.38*rr());
        bloc(['ardoise','poussiere','gris','ocre','eclat'][i%5],cx,cz,rx,rz,taille*(.45+.7*rr()),0,loin?4:6,i);
      }
      // Écailles allongées et éclats adhérents sur les ruptures, pas de décor plaqué.
      if(!loin)for(let i=0;i<16;i++){
        const rr=rng(g^Math.imul(i+91,0x165667b1)),b=1+Math.floor(rr()*5),j=2+Math.floor(rr()*11);
        const p=paroi[b][1+Math.floor(rr()*2)][j],gros=i<7,rx=(gros?.14:.04)+.11*rr(),rz=(gros?.095:.035)+.05*rr();
        bloc(i%5===0?'ocre':i%3===0?'eclat':'patine',p[0],p[2]-(gros?.065:.027),rx,rz,(gros?.21:.06)+.12*rr(),Math.max(0,p[1]-(gros?.14:.05)),5,i+100);
      }
      // Même repère pour les deux LOD : cote nominale 4 × 2 m (crête à 2 m).
      let ymax=0;for(const p of pieces)for(const tr of p.tri)for(let i=0;i<3;i++)ymax=Math.max(ymax,tr[i][1]);
      // Normaliser y et recalculer la direction des normales par transformation inverse.
      const sy=2/ymax, vus=new Set(),normales=new Set();
      for(const p of pieces)for(const tr of p.tri){for(let i=0;i<3;i++)if(!vus.has(tr[i])){vus.add(tr[i]);tr[i][1]*=sy;}
        for(let i=3;i<6;i++)if(!normales.has(tr[i])){normales.add(tr[i]);const v=tr[i];v[1]/=sy;const l=Math.hypot(...v);for(let j=0;j<3;j++)v[j]/=l;}}
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
