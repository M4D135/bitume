(function(B){'use strict';B.poste=B.poste||{};
  const NOM='calandre-prise', TAU=2*Math.PI;
  const sub=(a,b)=>a.map((x,i)=>x-b[i]), add=(a,b)=>a.map((x,i)=>x+b[i]);
  const mul=(a,k)=>a.map(x=>x*k), dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const normal=(a,b,c)=>unit(cross(sub(b,a),sub(c,a)));
  const hex=[[0,2],[-1,1],[-1,-1],[0,-2],[1,-1],[1,1]];
  const config=[
    // x avant ; bouche centrale basse, écopes latérales en retrait et ouvertes vers l'extérieur.
    {id:'centre',x:.18,y:.088,z:0,a:0,w:.195,h:.088,gw:.171,gh:.071,iw:.146,ih:.041,cols:7,rows:3},
    {id:'gauche',x:-.21,y:.137,z:-.385,a:.22,w:.186,h:.108,gw:.161,gh:.092,iw:.132,ih:.062,cols:6,rows:4},
    {id:'droite',x:-.21,y:.137,z:.385,a:-.22,w:.186,h:.108,gw:.161,gh:.092,iw:.132,ih:.062,cols:6,rows:4}
  ];
  function piece(id,nom,mat,couleur){return {nom:'poste-'+NOM+'-'+id+'-'+nom,tri:[],mat,couleur,groupe:NOM+'-'+id};}
  function repere(c){const co=Math.cos(c.a),si=Math.sin(c.a);return (d,u,v)=>[c.x+d*co+u*si,c.y+v,c.z+u*co-d*si];}
  function quad(p,a,b,c,d,ns){
    const n0=normal(a,b,c),n1=normal(a,c,d);
    p.tri.push([a,b,c,...(ns?[ns[0],ns[1],ns[2]]:[n0,n0,n0])], [a,c,d,...(ns?[ns[0],ns[2],ns[3]]:[n1,n1,n1])]);
  }
  // Profil fermé autour d'une ouverture ; plis francs entre les bandes, lissage tangentiel.
  function coque(p,rings,lisse){
    const m=rings.length,n=rings[0].length;
    const faces=rings.map((a,i)=>{const b=rings[(i+1)%m];return a.map((v,j)=>{
      const k=(j+1)%n;return unit(add(normal(v,b[j],b[k]),normal(v,b[k],a[k])));
    });});
    const lissage=(i,j,autre)=>{
      const n0=faces[i][j],n1=faces[i][(j+n-1)%n],m0=faces[autre][j],m1=faces[autre][(j+n-1)%n];
      let v=add(n0,n1);if(dot(n0,m0)>.72&&dot(n1,m1)>.72)v=add(v,add(m0,m1));return unit(v);
    };
    for(let i=0;i<m;i++){
      const a=rings[i],b=rings[(i+1)%m],prec=(i+m-1)%m,suiv=(i+1)%m;
      for(let j=0;j<n;j++){
        const k=(j+1)%n,ns=lisse?[lissage(i,j,prec),lissage(i,j,suiv),lissage(i,k,suiv),lissage(i,k,prec)]:null;
        quad(p,a[j],b[j],b[k],a[k],ns);
      }
    }
  }
  function cadre(p,c,tr,loin){
    const n=loin?8:24;
    // Retours en carbone, lèvre usinée et col divergent derrière le grillage.
    const profil=loin?[[-.048,c.w*.94,c.h*.88],[.019,c.w,c.h],[.019,c.iw,c.ih],[-.048,c.iw*.93,c.ih*.93]]:
      [[-.048,c.w*.94,c.h*.88],[-.001,c.w,c.h],[.014,c.w*.985,c.h*.965],[.021,c.w*.951,c.h*.90],[.021,c.iw,c.ih],[.009,c.iw*.96,c.ih*.94],[-.048,c.iw*.90,c.ih*.86]];
    const anneaux=profil.map(([d,w,h])=>Array.from({length:n},(_,i)=>{
      const a=TAU*i/n, u=Math.cos(a),v=Math.sin(a);
      return tr(d,w*Math.sign(u)*Math.pow(Math.abs(u),.52),h*Math.sign(v)*Math.pow(Math.abs(v),.52));
    }));
    coque(p,anneaux,true);
  }
  function grille(p,c,tr,loin){
    // Pavage hexagonal à sommets entiers : une arête commune n'a qu'une seule peau.
    // Aucune plaque derrière les trous : l'air et la lumière traversent le réseau.
    const cols=loin?3:c.cols,rows=loin?1:c.rows, cellules=[],bord=new Map();
    let minU=Infinity,maxU=-Infinity,minV=Infinity,maxV=-Infinity;
    for(let r=0;r<rows;r++)for(let j=0;j<cols;j++){
      const u=2*j+(r%2),v=3*r;cellules.push([u,v]);
      for(const [a,b] of hex){minU=Math.min(minU,u+a);maxU=Math.max(maxU,u+a);minV=Math.min(minV,v+b);maxV=Math.max(maxV,v+b);}
    }
    const u0=(minU+maxU)/2,v0=(minV+maxV)/2, su=2*c.gw*(loin?.95:1)/(maxU-minU),sv=2*c.gh*(loin?.94:1)/(maxV-minV);
    const point=(d,u,v)=>tr(d,(u-u0)*su,(v-v0)*sv);
    const cache=new Map(),cle=(u,v)=>u+','+v;
    function sommet(d,u,v){const k=d+':'+cle(u,v);if(!cache.has(k))cache.set(k,point(d,u,loin?Math.sign(v)*2:v));return cache.get(k);}
    const front=.016,arriere=.007;
    for(const [u,v] of cellules){
      const ext=hex.map(([a,b])=>[u+a,v+b]);
      const anneau=(d,s)=>hex.map(([a,b])=>point(d,u+a*s,v+b*s));
      const avant=ext.map(([a,b])=>sommet(front,a,b)),apres=ext.map(([a,b])=>sommet(arriere,a,b));
      // Chanfrein de 1,3 mm en profondeur sur le bord de l'alvéole ; paroi réelle en profondeur.
      const rings=loin?[avant,anneau(front,.77),anneau(arriere,.77),apres]:
        [avant,anneau(front,.91),anneau(front-.0013,.84),anneau(arriere,.84),apres];
      for(let i=0;i<rings.length-1;i++)for(let j=0;j<6;j++){
        const k=(j+1)%6;quad(p,rings[i][j],rings[i+1][j],rings[i+1][k],rings[i][k]);
      }
      for(let j=0;j<6;j++){
        const k=(j+1)%6,ka=cle(...ext[j]),kb=cle(...ext[k]),id=ka<kb?ka+'|'+kb:kb+'|'+ka;
        if(bord.has(id))bord.delete(id);else bord.set(id,[apres[j],avant[j],avant[k],apres[k]]);
      }
    }
    for(const q of bord.values())quad(p,...q);
  }
  function fixation(p,c,tr,s,phase){
    const u=s*(c.w*.951+c.iw)*.5,v=0,n=6;
    // Tête inox à empreinte hexagonale borgne, affleurant le jonc carbone.
    const profil=[[.019,.0055],[.023,.0055],[.0245,.0044],[.0245,.00245],[.022,.00245]];
    const rings=profil.map(([d,r],i)=>Array.from({length:n},(_,j)=>{
      const a=TAU*j/n+phase;return tr(d,u+r*Math.cos(a),v+r*Math.sin(a));
    }));
    // Pas de fermeture entre le bord de l'empreinte et le fond de la tête : deux fonds distincts.
    for(let i=0;i<rings.length-1;i++)for(let j=0;j<n;j++){
      const k=(j+1)%n;quad(p,rings[i][j],rings[i+1][j],rings[i+1][k],rings[i][k]);
    }
    const bas=tr(profil[0][0],u,v),fond=tr(profil[4][0],u,v);
    for(let j=0;j<n;j++){
      const k=(j+1)%n,a=rings[0][j],b=rings[0][k],e=rings[4][j],f=rings[4][k];
      const nb=normal(bas,a,b),nf=normal(fond,f,e);
      p.tri.push([bas,a,b,nb,nb,nb],[fond,f,e,nf,nf,nf]);
    }
  }
  function graineEntiere(x){if(typeof x==='number'&&Number.isFinite(x))return x>>>0;
    if(typeof x==='string'){let h=2166136261;for(let i=0;i<x.length;i++)h=Math.imul(h^x.charCodeAt(i),16777619);return h>>>0;}return 46;}
  B.poste[NOM]={placement:{recul:[0,0],pas:1.6,souplesse:0,rayon:.75,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,g=graineEntiere(o.graine),pieces=[];
    for(let i=0;i<config.length;i++){
      const c=config[i],tr=repere(c),carbone=piece(c.id,'carbone',7.125,[.035,.039,.043]),inox=piece(c.id,'inox',1.125,[.19,.205,.22]);
      cadre(carbone,c,tr,loin);grille(inox,c,tr,loin);pieces.push(carbone,inox);
      if(!loin){const vis=piece(c.id,'fixations',1.25,[.44,.45,.46]);
        for(const s of [-1,1]){const h=Math.imul(g^Math.imul(i+1,0x9e3779b1)^s,0x85ebca6b)>>>0;fixation(vis,c,tr,s,h/4294967296*TAU);}pieces.push(vis);}
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
