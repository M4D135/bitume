(function(B){'use strict';B.poste=B.poste||{};
  // Marquage routier vieilli, en mètres. Teintes linéaires, sans texture.
  const NOM = 'ligne-blanche-d';
  const PALETTE = {
    peinture: [18.125,[.62,.59,.53]],
    enrobe: [23,[.075,.062,.055]],
    mineral: [23,[.145,.128,.108]],
    poussiere: [18.125,[.34,.30,.245]],
    abrasion: [18.125,[.45,.42,.365]]
  };
  const sub = (a,b) => a.map((v,i)=>v-b[i]);
  const add = (a,b) => a.map((v,i)=>v+b[i]);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
  const unit = a => {const l=Math.hypot(...a);return a.map(v=>v/l);};
  const face = (a,b,c) => unit(cross(sub(b,a),sub(c,a)));

  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){
      let h=2166136261;
      for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);
      return h>>>0;
    }
    return 571;
  }
  function rng(s){return ()=>{
    s=(s+0x6d2b79f5)>>>0;
    let t=Math.imul(s^(s>>>15),1|s);
    t^=t+Math.imul(t^(t>>>7),61|t);
    return ((t^(t>>>14))>>>0)/4294967296;
  };}
  // Lissage longitudinal indépendant pour chaque pan : le dessous et les
  // biseaux ne polluent pas les normales du film. Idem pour les granulats.
  function emettre(piece,points,faces){
    const n=points.map(()=>[0,0,0]);
    const nf=faces.map(f=>{
      const u=face(points[f[0]],points[f[1]],points[f[2]]);
      for(const i of f)n[i]=add(n[i],u);
      return u;
    });
    const ns=n.map(v=>Math.hypot(...v)>1e-12?unit(v):[0,1,0]);
    for(let k=0;k<faces.length;k++){
      const f=faces[k], u=nf[k];
      piece.tri.push([...f.map(i=>points[i]),...f.map(i=>dot(ns[i],u)>1e-8?ns[i]:u)]);
    }
  }
  // Un grain affleurant (pas de bille posée sur la peinture) : des arêtes
  // irrégulières à la hauteur du film, sommet très peu saillant, base enfouie.
  function grain(piece,x,z,rx,rz,r,haut,cotes,sali){
    const az=sali?.65*(r()-.5)+(r()<.5?0:Math.PI):r()*Math.PI*2, ring=[], f=[];
    for(let j=0;j<cotes;j++){
      const a=j*2*Math.PI/cotes+.34*(r()-.5), l=.74+.26*r();
      const u=rx*Math.cos(a)*l,v=rz*Math.sin(a)*l;
      ring.push([x+u*Math.cos(az)-v*Math.sin(az),.00249+.00034*r(),z+u*Math.sin(az)+v*Math.cos(az)]);
    }
    const top=[x+.21*rx*(r()-.5),haut,z+.21*rz*(r()-.5)];
    const bottom=[x,.00165,z];
    for(let j=0;j<cotes;j++)f.push([0,1+(j+1)%cotes,1+j]);
    emettre(piece,[top,...ring],f);
    emettre(piece,[bottom,...ring],f.map(a=>[a[0],a[2],a[1]]));
  }
  B.poste[NOM]={
    placement:{recul:[0,0],pas:4,souplesse:0,rayon:2.002,raccord:4},
    creer(options){
      const o=options&&typeof options==='object'?options:{};
      const g=seed(o.graine), loin=o.niveau===1, n=loin?14:54;
      const r=rng(g^0xa195571), rg=rng(g^0x9e3779b9);
      const pieces=[], parNom=Object.create(null);
      const piece=nom=>{
        if(!parNom[nom]){
          const [mat,couleur]=PALETTE[nom];
          parNom[nom]={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM};
          pieces.push(parNom[nom]);
        }
        return parNom[nom];
      };
      const anneaux=[], xs=[];
      let gl=0,gd=0;
      for(let i=0;i<=n;i++){
        const bord=i===0||i===n;
        const x=bord?(i===0?-2:2):-2+4*(i+(loin?0:[0,.32,-.32][i%3])+.25*(r()-.5))/n;
        // Le bord côté trafic est un peu plus attaqué. Usure irrégulière,
        // rarement une écaille profonde, jamais un motif périodique.
        gl=.43*gl+.57*r();gd=.39*gd+.61*r();
        const l=bord?-.075:-.075+.0003+.005*gl+(i%3===2&&r()<.50?.004+.007*r():0);
        const d=bord?.075:.075-.0003-.0045*gd-(i%3===1&&r()<.38?.003+.006*r():0);
        const h=bord?.00258:.00258+.00016*(r()-.5);
        const b=bord?.0012:.0008+.0012*r();
        xs.push(x);
        anneaux.push([[x,0,l],[x,0,d],[x,.00125,d],[x,h,d-b],[x,h,l+b],[x,.00125,l]]);
      }
      const film=piece('peinture');
      // Six pans, 12 triangles par intervalle, deux bouchons de 4 triangles.
      // Les profils de jonction sont strictement identiques à chaque graine/LOD.
      for(let j=0;j<6;j++){
        const k=(j+1)%6,p=[],f=[];
        for(const a of anneaux)p.push(a[j],a[k]);
        for(let i=0;i<n;i++){
          const a=i*2,b=a+2;
          f.push([a,b,b+1],[a,b+1,a+1]);
        }
        emettre(film,p,f);
      }
      const cap=[];for(let j=1;j<5;j++)cap.push([0,j,j+1]);
      emettre(film,anneaux[0],cap);
      emettre(film,anneaux[n],cap.map(f=>[f[0],f[2],f[1]]));
      // Implantation irrégulière : trois zones de frottement plus denses.
      // Aucun détail ne franchit la jointure ni le contour écaillé du film.
      const nombre=loin?8:136, poses=[];
      const zones=[-.95+.42*rg(),.15+.36*rg(),1.15+.38*rg()];
      for(let i=0;i<nombre;i++){
        const q=rg(), nom=q<.40?'enrobe':q<.63?'mineral':q<.83?'poussiere':'abrasion';
        const sali=nom==='poussiere'||nom==='abrasion';
        const rx=sali?.004+.009*rg():.0023+.0052*rg(), rz=rx*(sali?.23+.40*rg():.48+.45*rg());
        let x,z0,ok=false;
        for(let tentative=0;tentative<28;tentative++){
          x=rg()<.38?zones[Math.floor(3*rg())]+.22*(rg()+rg()-1):-1.98+3.96*rg();
          let j=0;while(j<n-1&&xs[j+1]<x)j++;
          const t=(x-xs[j])/(xs[j+1]-xs[j]);
          const lerp=(a,b)=>a+(b-a)*t;
          const l=lerp(anneaux[j][4][2],anneaux[j+1][4][2]);
          const d=lerp(anneaux[j][3][2],anneaux[j+1][3][2]);
          const usure=rg()<.44, marge=rx+.0015;
          z0=l+marge+(d-l-2*marge)*(usure?Math.pow(rg(),3.4):rg());
          if(poses.every(p=>Math.hypot(x-p[0],z0-p[1])>rx+p[2]+.001)){ok=true;break;}
        }
        if(!ok)continue;
        poses.push([x,z0,rx]);
        grain(piece(nom),x,z0,rx,rz,rg,i===0?.003:.00288+.00012*rg(),!loin&&i%6===0?5:4,sali);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
