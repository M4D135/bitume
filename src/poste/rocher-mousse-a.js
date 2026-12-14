(function (B) {
  'use strict';
  B.poste = B.poste || {};
  // Bloc forestier érodé, moitié sous le sol. x avant, y haut, z droite.
  const NOM = 'rocher-mousse-a', TAU = 2 * Math.PI;
  const add = (a,b) => a.map((v,i) => v+b[i]);
  const sub = (a,b) => a.map((v,i) => v-b[i]);
  const mul = (a,s) => a.map(v => v*s);
  const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a,1/Math.hypot(...a));
  const clamp = (x,a,b) => Math.max(a,Math.min(b,x));
  const distAng = (a,b) => Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
  function seed(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g >>> 0;
    if (typeof g !== 'string') return 46;
    let h = 2166136261;
    for (let i=0;i<g.length;i++) h=Math.imul(h^g.charCodeAt(i),16777619);
    return h>>>0;
  }
  function rng(s) {
    return () => {
      s=(s+0x6d2b79f5)>>>0;
      let t=Math.imul(s^(s>>>15),1|s);
      t^=t+Math.imul(t^(t>>>7),61|t);
      return ((t^(t>>>14))>>>0)/4294967296;
    };
  }
  // Coupe irrégulière : les épaules sont usées, pas une sphère de galets.
  const PROFIL=[[-.46,.46],[-.37,.78],[-.23,.94],[-.07,1],[.055,.99],
    [.17,.94],[.27,.86],[.36,.73],[.425,.61],[.465,.38],[.48,.16]];
  const PIERRE=[[.093,.086,.074],[.105,.097,.083],[.079,.073,.063],[.049,.046,.039]];
  const MOUSSES={
    printemps:[[.031,.049,.015],[.050,.074,.022],[.082,.107,.033]],
    ete:[[.028,.042,.012],[.048,.063,.017],[.077,.091,.028]],
    automne:[[.036,.046,.017],[.045,.057,.020],[.057,.068,.025]],
    hiver:[[.023,.031,.011],[.034,.043,.015],[.054,.061,.022]]
  };
  function creer(options) {
    const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), loin=o.niveau===1;
    const r=rng(s), detail=rng(s^0x9e3779b9), phase=r()*TAU, phase2=r()*TAU;
    const saison=Object.prototype.hasOwnProperty.call(MOUSSES,o.saison)?o.saison:'automne';
    const verts=MOUSSES[saison], pieces=[], index=Object.create(null);
    function piece(n,mat,c) {
      if (!index[n]) { index[n]={nom:'poste-'+NOM+'-'+n,tri:[],mat,couleur:c.slice(),groupe:NOM}; pieces.push(index[n]); }
      return index[n];
    }
    function mousse(p) {
      const [x,y,z]=p;
      return y-.242+.085*Math.sin(x*7.7+z*4.4+phase)+.065*Math.cos(z*11.3-x*3.1+phase2)
        +.033*Math.sin(x*19+z*14+phase2)+.018*Math.cos(x*31-z*25+phase)
        -.21*Math.exp(-((x+.22*Math.cos(phase))**2/.065+(z-.19*Math.sin(phase2))**2/.037));
    }
    // Trois joints obliques. Les colonnes serrées des lèvres et du fond
    // donnent un retrait réel dans la pierre, même sans texture ni ombrage.
    const seams=[.98,3.04,5.23].map((a,i)=>({a:a+.11*Math.sin(phase+i*2),i}));
    const fissures=loin?seams.slice(0,1):seams, n=loin?16:48;
    const angles=[];
    for(let i=0;i<n;i++) {
      const a=i*TAU/n;
      if(fissures.every(f=>distAng(f.a,a)>.058)) angles.push({a,k:0});
    }
    for(const f of fissures) for(const k of [-1,0,1]) angles.push({a:f.a+k*(loin?.025:.014),k:k||2,f:f.i});
    angles.sort((a,b)=>a.a-b.a);
    const cols=angles.length, points=[], meta=[], faces=[];
    const profil=loin?[0,2,3,5,7,9,10].map(i=>PROFIL[i]):PROFIL;
    const cx=.035*Math.cos(phase),cz=.026*Math.sin(phase2);
    function sommet(p,m) {points.push(p);meta.push(m);return points.length-1;}
    const bas=sommet([-cx,-.51,-cz],{f:0});
    for(let j=0;j<profil.length;j++) {
      const [h,ray]=profil[j];
      for(const col of angles) {
        const a=col.a, t=(h+.51)/1.02;
        const b=a+.085*Math.sin(t*12+a*2+phase)+.045*Math.sin(t*19+phase2);
        const irr=1+.105*Math.cos(3*b+phase)+.075*Math.sin(5*b+phase2)+.038*Math.sin(9*b+phase);
        const angleSec=.018*Math.sin(b*13+t*16+phase2);
        const profondeur=col.k===2?(.027+.017*Math.sin(t*12+col.f*1.6+phase)) * Math.sin(Math.PI*t)**.9*(.72+.28*Math.sin(t*21+col.f*3)):0;
        const rayon=ray*irr+angleSec*ray-profondeur;
        const pow=(x,e)=>Math.sign(x)*Math.abs(x)**e;
        const x=.71*rayon*pow(Math.cos(b),.86)+cx*t+.043*Math.sin(t*4+phase)*ray;
        const z=.51*rayon*pow(Math.sin(b),.91)+cz*t+.027*Math.sin(t*7+phase2)*ray;
        let y=h+ray*(.081*Math.sin(b+phase2)+.030*Math.sin(3*b+phase)-.014*Math.cos(7*b+phase2));
        y-=profondeur*.42*t;
        const champ=mousse([x,y,z]);
        if(champ>0 && col.k!==2) y+=.010*clamp(champ/.06,0,1)*(.5+.5*Math.sin(b*17+t*21+phase));
        sommet([x,y,z],{f:profondeur,couture:col.k===2});
      }
    }
    const haut=sommet([cx,.496,cz],{f:0});
    // Cote longitudinale de 1,40 m sur la roche, même au LOD distant.
    const min=Math.min(...points.map(p=>p[0])),max=Math.max(...points.map(p=>p[0]));
    for(const p of points) p[0]=(p[0]-(min+max)/2)*1.4/(max-min);
    const id=(j,i)=>1+j*cols+(i+cols)%cols;
    for(let i=0;i<cols;i++) {
      faces.push([bas,id(0,i),id(0,i+1)]);
      for(let j=0;j<profil.length-1;j++) {
        const a=id(j,i),b=id(j+1,i),c=id(j+1,i+1),d=id(j,i+1);
        if((i+j)%2) faces.push([a,b,d],[b,c,d]); else faces.push([a,b,c],[a,c,d]);
      }
      faces.push([id(profil.length-1,i),haut,id(profil.length-1,i+1)]);
    }
    const normales=points.map(()=>[0,0,0]), fn=[];
    for(const face of faces) {
      const [a,b,c]=face.map(i=>points[i]), n=unit(cross(sub(b,a),sub(c,a))); fn.push(n);
      face.forEach((v,j)=>{
        const u=sub(points[face[(j+1)%3]],points[v]),w=sub(points[face[(j+2)%3]],points[v]);
        const angle=Math.atan2(Math.hypot(...cross(u,w)),dot(u,w));
        normales[v]=add(normales[v],mul(n,angle));
      });
    }
    const lisses=normales.map(unit), tapis=[];
    const champs=points.map(p=>{const m=Math.min(p[1]-.11,mousse(p));return (m<0?-1:1)*Math.max(Math.abs(m),.0005);});
    faces.forEach((f,i)=>{
      const n=fn[i], gorge=f.some(v=>meta[v].couture&&meta[v].f>.016);
      // Intersections calculées dans un ordre canonique : les deux faces
      // voisines partagent exactement le même point sur la frontière.
      const vs=f.map(v=>{
        const l=lisses[v], q=dot(l,n);
        const nn=q>.35?unit(add(mul(l,.86),mul(n,.14))):unit(add(mul(l,.28),mul(n,.72)));
        return {p:points[v],n:nn,m:champs[v],id:v};
      });
      function couper(a,b){
        if(a.id>b.id)[a,b]=[b,a];
        const t=a.m/(a.m-b.m);
        return {p:add(mul(a.p,1-t),mul(b.p,t)),n:unit(add(mul(a.n,1-t),mul(b.n,t)))};
      }
      function cote(vert){
        const poly=[];
        for(let j=0;j<3;j++){
          const a=vs[j],b=vs[(j+1)%3], ac=vert?a.m>=0:a.m<0,bc=vert?b.m>=0:b.m<0;
          if(ac)poly.push(a);
          if(ac!==bc)poly.push(couper(a,b));
        }
        return poly;
      }
      function emettre(poly,vert){
        for(let j=1;j<poly.length-1;j++){
          const vv=[poly[0],poly[j],poly[j+1]],p=vv.map(v=>v.p);
          const aire=Math.hypot(...cross(sub(p[1],p[0]),sub(p[2],p[0])))/2;
          if(aire<1e-14)continue;
          const c=mul(add(add(p[0],p[1]),p[2]),1/3), champ=mousse(c);
          const marbre=Math.sin(c[1]*20+c[0]*6+c[2]*4+phase)+.44*Math.sin(c[0]*12-c[2]*9+phase2);
          let k=gorge?3:marbre>.88?1:marbre<-.96?2:0;
          let cible;
          if(vert&&!gorge){
            k=champ>.080?1:0;
            if(champ>.09&&Math.sin(c[0]*8+c[2]*9+phase)>.35)k=2;
            cible=piece('tapis-'+k,27,verts[k]);
            tapis.push({p,n,aire});
          }else if(!gorge&&champ>-.032&&c[1]>.10){
            cible=piece('lisiere',23,[.067,.073,.043]);
          }else cible=piece('pierre-'+k,23,PIERRE[k]);
          cible.tri.push([...p,...vv.map(v=>v.n)]);
        }
      }
      if(loin){emettre(vs,champs[f[0]]+champs[f[1]]+champs[f[2]]>0);}
      else {emettre(cote(false),false);emettre(cote(true),true);}
    });
    // Coussinets bas et denses, accrochés à la surface (pas des billes).
    // Les points d'ancrage sont échantillonnés selon l'aire des triangles.
    const cumul=[]; let total=0;
    for(const t of tapis){total+=t.aire;cumul.push(total);}
    const cotes=4, budget=loin?400:2600;
    const utilise=pieces.reduce((s,p)=>s+p.tri.length,0);
    const compte=Math.min(loin?10:150,Math.floor((budget-utilise)/(2*cotes)));
    for(let j=0;j<compte&&total>0;j++) {
      const tir=detail()*total;
      let k=0;while(cumul[k]<tir&&k<cumul.length-1)k++;
      const {p,n}=tapis[k], a=Math.sqrt(detail()),b=detail();
      const c=add(mul(p[0],1-a),add(mul(p[1],a*(1-b)),mul(p[2],a*b)));
      const u=unit(cross(n,Math.abs(n[1])>.9?[1,0,0]:[0,1,0])),v=cross(n,u);
      const rad=(loin?.035:.012)+detail()*(loin?.024:.024), h=rad*(.15+.18*detail());
      const az=detail()*TAU, teinte=detail(), ps=[add(c,mul(n,-rad*.20)),add(c,add(mul(n,h),mul(u,rad*.16)))];
      for(let i=0;i<cotes;i++) {
        const ang=az+i*TAU/cotes, rayon=rad*(.70+.30*detail());
        ps.push(add(c,add(mul(n,h*.19),add(mul(u,rayon*Math.cos(ang)),mul(v,rayon*.74*Math.sin(ang))))));
      }
      const cpt=piece('brins-'+(teinte<.2?0:teinte<.74?1:2),27,verts[teinte<.2?0:teinte<.74?1:2]);
      // u,v,n forment un repère direct. Faces fermées, normales locales.
      const nn=ps.map(()=>[0,0,0]), ff=[];
      for(let i=0;i<cotes;i++) {const a=2+i,b=2+(i+1)%cotes;ff.push([0,b,a],[1,a,b]);}
      for(const f of ff){const [a,b,c]=f.map(i=>ps[i]),n=cross(sub(b,a),sub(c,a));for(const i of f)nn[i]=add(nn[i],n);}
      const nl=nn.map(unit);
      for(const f of ff){const [a,b,c]=f.map(i=>ps[i]),nf=unit(cross(sub(b,a),sub(c,a)));cpt.tri.push([...f.map(i=>ps[i]),...f.map(i=>dot(nl[i],nf)>.20?nl[i]:unit(add(mul(nl[i],.3),mul(nf,.7))))]);}
    }
    return pieces;
  }
  B.poste[NOM]={placement:{recul:[1.2,8],pas:18,souplesse:0,rayon:.84,raccord:0},creer};
})(globalThis.BITUME=globalThis.BITUME||{});
