(function(B){'use strict';B.poste=B.poste||{};
  // Slick arrière nu : axe de roue z, centre à y=.34, alésage pour jante de .36 m.
  const NOM='pneu-arriere-e', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,k)=>a.map(v=>v*k), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 678;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Méridienne du talon gauche, gorge de moulage, flanc, épaule et couronne.
  function profil(loin){
    const gauche=loin?[[.177,-.174],[.198,-.202],[.249,-.22],[.335,-.174]]:
      [[.177,-.174],[.184,-.194],[.192,-.205],[.200,-.199],[.249,-.22],
       [.286,-.213],[.318,-.198],[.335,-.174],[.3396,-.108]];
    return [...gauche,[.34,0],...gauche.slice().reverse().map(([r,z])=>[r,-z]),[.170,0]];
  }
  function morceau(nom,couleur){return {nom:'poste-'+NOM+'-'+nom,tri:[],mat:7.25,couleur:couleur.slice(),groupe:NOM};}
  // Micro-inclusion fermée, rasante : 4 faces, base traversant la peau.
  // Arêtes franches sur le grain arraché, normales lisses sur la carcasse.
  function grain(piece,tri,r,taille,haut,allonge=.66){
    const [a,b,c]=tri, w=.25+.23*r(), v=.25+.23*r();
    const centre=add(a,add(mul(sub(b,a),w),mul(sub(c,a),v)));
    const n=unit(cross(sub(b,a),sub(c,a)));
    const tangent=unit([.34-centre[1],centre[0],0]);
    const u=unit(sub(tangent,mul(n,dot(tangent,n)))), t=cross(n,u);
    const phase=allonge<.2?(r()-.5)*.24:r()*TAU, base=add(centre,mul(n,-haut*.20));
    const pts=[add(centre,mul(n,haut))];
    for(let i=0;i<3;i++){
      const a=phase+i*TAU/3, k=.70+.30*r();
      pts.push(add(base,add(mul(u,Math.cos(a)*taille*k),mul(t,Math.sin(a)*taille*k*allonge))));
    }
    for(const f of [[0,1,2],[0,2,3],[0,3,1],[1,3,2]]){
      let [a,b,c]=f.map(i=>pts[i]);
      let normale=cross(sub(b,a),sub(c,a));
      if(dot(normale,sub(a,add(base,mul(n,haut*.2))))<0){[b,c]=[c,b];normale=mul(normale,-1);}
      normale=unit(normale);piece.tri.push([a,b,c,normale,normale,normale]);
    }
  }
  B.poste[NOM]={
    placement:{recul:[0,0],pas:.78,souplesse:0,rayon:.39,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1;
      const r=rng(seed(o.graine)), p=profil(loin), m=p.length, n=loin?20:48;
      const gomme=morceau('carcasse',[.056,.060,.068]);
      const gris=morceau('gomme-usee',[.086,.078,.067]);
      const brun=morceau('poussiere',[.139,.103,.069]);
      const sombre=morceau('gomme-arrachee',[.040,.038,.035]);
      const positions=[], normales=[], couronne=[], gorges=[];
      for(let i=0;i<n;i++){
        const a=i*TAU/n, ca=Math.cos(a), sa=Math.sin(a);
        for(let j=0;j<m;j++){
          const [rad,z]=p[j], a=p[(j+m-1)%m], b=p[(j+1)%m];
          const t=unit(add(unit(sub(p[j],a)),unit(sub(b,p[j]))));
          positions.push([rad*ca,.34+rad*sa,z]);
          // Un bruit de normale faible suffit à casser le reflet parfaitement poli.
          const rug=loin?0:(j>=6&&j<=m-7?.092:.026);
          const dr=(r()-.5)*rug,dz=(r()-.5)*rug;
          normales.push(unit([t[1]*ca-dr*sa,t[1]*sa+dr*ca,-t[0]+dz]));
        }
      }
      const id=(i,j)=>(i%n)*m+j%m;
      const emit=(a,b,c)=>{const tri=[positions[a],positions[b],positions[c],normales[a],normales[b],normales[c]];gomme.tri.push(tri);return tri;};
      for(let i=0;i<n;i++)for(let j=0;j<m;j++){
        const a=id(i,j),b=id(i+1,j),c=id(i+1,j+1),d=id(i,j+1);
        const t1=emit(a,b,c),t2=emit(a,c,d);
        if(loin)continue;
        // Le bord de l'alésage concentre la poussière. Éviter les extrêmes des cotes.
        if(j===2||j===m-5)gorges.push(t1,t2);
        const ang=(i+.5)*TAU/n;
        if(j>=6&&j<=m-9&&Math.abs(Math.sin(2*ang))>.26)couronne.push(t1,t2);
      }
      if(!loin){
        for(let i=0;i<150;i++){
          const tri=couronne[Math.floor(r()*couronne.length)], choix=r();
          if(i<16)grain(sombre,tri,r,.006+.006*r(),.00022+.00022*r(),.13);
          else grain(choix<.32?brun:choix<.83?gris:sombre,tri,r,.0015+.0038*r(),.00040+.0010*r());
        }
        for(let i=0;i<56;i++)grain(i%3?brun:gris,gorges[Math.floor(r()*gorges.length)],r,.0014+.0032*r(),.00035+.0007*r());
      }
      return [gomme,gris,brun,sombre].filter(p=>p.tri.length);
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
