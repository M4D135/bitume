(function(B){'use strict';
  B.poste=B.poste||{};
  const TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]);
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const polar=a=>[Math.cos(a),0,Math.sin(a)];
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 52;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // RGB lineaire, feuillage persistant : nouvelles feuilles au printemps,
  // quelques vieilles lames paille en automne/hiver, jamais de floraison annuelle.
  const palettes={
    printemps:[[.073,.205,.037],[.115,.268,.056],[.169,.307,.070],[.245,.264,.080]],
    ete:[[.039,.131,.026],[.073,.185,.035],[.112,.229,.043],[.206,.229,.053]],
    automne:[[.052,.125,.023],[.086,.164,.032],[.139,.201,.043],[.284,.239,.064]],
    hiver:[[.041,.097,.022],[.067,.130,.029],[.105,.157,.040],[.221,.177,.061]]
  };
  // Petits volumes fermes : orientation exterieure et normales lissees
  // ponderees par les angles. Pas de partage de normales entre les feuilles.
  function volume(piece,p,faces){
    const c=mul(p.reduce(add,[0,0,0]),1/p.length),n=p.map(()=>[0,0,0]);
    for(const f of faces){
      let v=cross(sub(p[f[1]],p[f[0]]),sub(p[f[2]],p[f[0]]));
      if(dot(v,sub(p[f[0]],c))<0){[f[1],f[2]]=[f[2],f[1]];v=mul(v,-1);}
      v=unit(v);
      for(let j=0;j<3;j++){
        const a=sub(p[f[(j+1)%3]],p[f[j]]),b=sub(p[f[(j+2)%3]],p[f[j]]);
        n[f[j]]=add(n[f[j]],mul(v,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));
      }
    }
    const ns=n.map(unit);
    for(const [a,b,c] of faces)piece.tri.push([p[a],p[b],p[c],ns[a],ns[b],ns[c]]);
  }
  // Tube continu a sections horizontales : renflements nodaux dans la peau,
  // normales analytiques de la pente radiale, bouchons independants (pli net).
  function chaume(piece,path,rings,n,phase){
    const pts=[],norm=[];
    for(let k=0;k<rings.length;k++){
      const [t,r]=rings[k],c=path(t),[ta,ra]=rings[Math.max(0,k-1)],[tb,rb]=rings[Math.min(rings.length-1,k+1)];
      const a=path(ta),b=path(tb),d=sub(b,a),dr=(rb-ra)/d[1];
      pts[k]=[];norm[k]=[];
      for(let j=0;j<n;j++){
        const u=polar(phase+TAU*j/n);
        pts[k][j]=add(c,mul(u,r));
        norm[k][j]=unit([u[0],-dr-(u[0]*d[0]+u[2]*d[2])/d[1],u[2]]);
      }
    }
    for(let k=0;k<rings.length-1;k++)for(let j=0;j<n;j++){
      const l=(j+1)%n,a=pts[k][j],b=pts[k+1][j],c=pts[k+1][l],d=pts[k][l];
      const na=norm[k][j],nb=norm[k+1][j],nc=norm[k+1][l],nd=norm[k][l];
      piece.tri.push([a,b,c,na,nb,nc],[a,c,d,na,nc,nd]);
    }
    const top=pts[pts.length-1],bot=pts[0];
    const up=[0,1,0],down=[0,-1,0];
    for(let j=1;j<n-1;j++)piece.tri.push([bot[0],bot[j],bot[j+1],down,down,down],[top[0],top[j+1],top[j],up,up,up]);
  }
  function axes(a,b,roll){
    const d=unit(sub(b,a)),u=unit(cross([0,1,0],d)),v=cross(d,u);
    return [add(mul(u,Math.cos(roll)),mul(v,Math.sin(roll))),add(mul(v,Math.cos(roll)),mul(u,-Math.sin(roll)))];
  }
  function rameau(piece,a,b,r,loin){
    const [u,v]=axes(a,b,0),p=[],f=[];
    if(loin){
      p.push(b);for(let j=0;j<3;j++)p.push(add(a,add(mul(u,r*Math.cos(TAU*j/3)),mul(v,r*Math.sin(TAU*j/3)))));
      volume(piece,p,[[1,2,3],[0,2,1],[0,3,2],[0,1,3]]);return;
    }
    for(let k=0;k<2;k++)for(let j=0;j<3;j++)p.push(add(k?b:a,add(mul(u,r*(k?.19:1)*Math.cos(TAU*j/3)),mul(v,r*(k?.19:1)*Math.sin(TAU*j/3)))));
    f.push([0,2,1],[3,4,5]);
    for(let j=0;j<3;j++){const l=(j+1)%3;f.push([j,l,l+3],[j,l+3,j+3]);}
    volume(piece,p,f);
  }
  function lame(piece,a,b,w,roll,loin){
    const [u,v]=axes(a,b,roll),m=mix(a,b,.38);
    const c=add(m,mul(v,w*.16));
    if(loin){
      // Tetraedre effile : deux aretes laterales et nervure oblique.
      volume(piece,[a,b,add(c,mul(u,w)),add(c,add(mul(u,-w),mul(v,w*.24)))],[[0,1,2],[0,3,1],[0,2,3],[1,3,2]]);return;
    }
    const p=[a,b,add(c,mul(u,w)),add(c,mul(v,w*.19)),add(c,mul(u,-w)),add(c,mul(v,-w*.12))],f=[];
    for(let j=0;j<4;j++){const k=2+j,l=2+(j+1)%4;f.push([0,k,l],[1,l,k]);}
    volume(piece,p,f);
  }
  B.poste['bambou']={
    placement:{recul:[3.8,7.0],pas:6.0,souplesse:.62,rayon:3.8,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},g=seed(o.graine),loin=o.niveau===1;
      const saison=typeof o.saison==='string'&&Object.prototype.hasOwnProperty.call(palettes,o.saison)?o.saison:'automne';
      const feuilleSaison={printemps:.91,ete:1,automne:.97,hiver:.92}[saison];
      const vent=typeof o.vent==='number'&&Number.isFinite(o.vent)?clamp(o.vent,-1,1):0;
      const pieces=[],table=Object.create(null);
      const piece=(nom,mat,couleur)=>table[nom]||(table[nom]={nom:'poste-bambou-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:'bambou'},pieces.push(table[nom]),table[nom]);
      const tirage=(i,j)=>rng(g^Math.imul(i+1,0x9e3779b1)^Math.imul(j+1,0x85ebca6b));
      const teintes=[[.082,.175,.038],[.375,.279,.067],[.140,.235,.047]];
      const phase=tirage(99,0)()*TAU;
      for(const i of (loin?[0,1,3,5,7]:[0,1,2,3,4,5,6,7])){
        const r=tirage(i,0),az=phase+i*2.39996323+.35*(r()-.5),u=polar(az),v=polar(az+Math.PI/2);
        const h=i===0?6.98:5.25+1.48*r();
        const base=mul(u,(i===0?.12:.28+.62*Math.sqrt((i+.5)/8))*(.8+.2*r()));
        const penche=.48+.92*r(),courbe=.37*(r()-.5),diam=.047+.024*r();
        const path=t=>add(add(base,mul(u,penche*Math.pow(t,2.1))),add(mul(v,courbe*Math.sin(Math.PI*t)),[vent*.28*t*t,h*t,0]));
        const rad=t=>diam*(1-.77*Math.pow(t,1.7));
        const nodes=Array.from({length:7},(_,j)=>.10+.84*Math.pow(j/6,.84)+.024*(r()-.5));
        const rings=[[0,rad(0)]];
        if(loin){for(const j of [1,3,5,6])rings.push([nodes[j],rad(nodes[j])*1.15]);rings.push([.97,rad(.97)],[1,rad(1)]);}
        else{
          for(const t of nodes){const d=.029/h;rings.push([t-d,rad(t-d)],[t,rad(t)*1.27],[t+d,rad(t+d)]);}
          rings.push([1,rad(1)]);
        }
        chaume(piece('chaume-'+i%3,17,teintes[i%3]),path,rings,loin?3:6,az+.22);
        // Etages alternes et irreguliers, aisselles sur les noeuds superieurs.
        for(const j of (loin?[1,3,5,6]:[1,2,3,4,5,6])){
          const q=tirage(i,j+1),t=nodes[j],a=path(t),angle=az+j*2.33+.70*(q()-.5),d=polar(angle),side=polar(angle+Math.PI/2);
          const length=(.66+.54*q())*(1-.44*Math.max(0,(t-.61)/.39));
          const b=add(a,add(mul(d,length),[vent*.08*t,.16+.28*q()-.16*t,0]));
          const branche=piece('ramilles',26,[.112,.124,.038]);
          rameau(branche,a,b,.012*(1-.45*t),loin);
          for(let k=0;k<(loin?4:9);k++){
            const l=loin?[0,3,6,8][k]:k,s=l%2?1:-1;
            const f=tirage(i,100+j*10+l),start=mix(a,b,.24+.088*l);
            const len=(.31+.24*f())*feuilleSaison*(loin?1.24:1)*(1-.20*(t>.82));
            const orientation=unit(add(mul(d,.54+.32*f()),mul(side,s*(.68+.46*f()))));
            const end=add(start,add(mul(orientation,len),[vent*.035,-.12-.22*f()+.12*(l%3),0]));
            end[1]=Math.min(6.97,end[1]);
            const width=len*(.074+.037*f())*(loin?1.65:1),roll=2.3*(f()-.5)+.35*s;
            const index=(l===8&&((i+j)%3===0))?3:(i+j+l)%3;
            lame(piece('lames-'+index,27,palettes[saison][index]),start,end,width,roll,loin||l%2===0);
          }
        }
        // Jeunes bouquets terminaux : ils adoucissent la pointe des cannes.
        if(!loin||i<2){
          const q=tirage(i,301),a=path(.968),d=polar(az+1.4+q()),b=add(a,add(mul(d,.23+.08*q()),[0,.01,0]));
          if(!loin)rameau(piece('ramilles',26,[.112,.124,.038]),a,b,.004,true);
          for(let k=0;k<(loin?1:3);k++){
            const start=loin?a:mix(a,b,.3+.30*k),angle=az+1.4+(k-1)*1.3;
            const length=(.24+.12*q())*feuilleSaison,end=add(start,add(mul(polar(angle),length),[0,-.12-.06*q(),0]));
            lame(piece('lames-2',27,palettes[saison][2]),start,end,length*.093,(q()-.5)*1.6,true);
          }
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
