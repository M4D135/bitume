(function(B){'use strict';B.poste=B.poste||{};
  const NOM='bord-effrite-e', TAU=2*Math.PI;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const unit=a=>{const l=Math.hypot(...a);return a.map(v=>v/l);};
  const normal=(a,b,c)=>unit(cross(sub(b,a),sub(c,a)));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 665;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Pli franc aux surfaces de rupture, normales moyennées sur chaque nappe.
  function mesh(p,V,F){const N=new Map(),faces=[];
    for(const [a,b,c,g] of F){const n=normal(V[a],V[b],V[c]);faces.push([a,b,c,g,n]);
      for(const i of [a,b,c]){const k=g+':'+i,q=N.get(k)||[0,0,0];N.set(k,q.map((v,j)=>v+n[j]));}}
    for(const [a,b,c,g,n] of faces){const ns=[a,b,c].map(i=>{const q=N.get(g+':'+i);if(Math.hypot(...q)<1e-10)return n;const u=unit(q);return dot(u,n)>1e-6?u:n;});p.tri.push([V[a],V[b],V[c],...ns]);}}
  // Profil fermé extrudé le long de x ; caps à ±2, identiques pour toutes les graines.
  function ruban(p,S,groupes){const k=S[0].length,V=S.flat(),F=[];
    for(let i=0;i<S.length-1;i++)for(let j=0;j<k;j++){const a=i*k+j,b=i*k+(j+1)%k,c=b+k,d=a+k,g=groupes[j];F.push([a,b,c,g],[a,c,d,g]);}
    for(let j=1;j<k-1;j++){const a=(S.length-1)*k;F.push([0,j+1,j,'debut'],[a,a+j,a+j+1,'fin']);}mesh(p,V,F);}
  // Eclat en bipyramide aplatie, quatre arêtes non symétriques, socle enterré.
  function eclat(p,x,z,y,rx,rz,h,r,cotes){const V=[[x,Math.max(0,y-.006),z],[x+rx*.21*(r()-.5),y+h,z+rz*.32*(r()-.5)]],F=[];const a=r()*TAU;
    for(let j=0;j<cotes;j++){const t=a+j*TAU/cotes+.20*(r()-.5),s=.72+.28*r();V.push([x+rx*s*Math.cos(t),y+h*(.12+.18*r()),z+rz*s*Math.sin(t)]);}
    for(let j=0;j<cotes;j++){const a=2+j,b=2+(j+1)%cotes;F.push([0,a,b,'bas'],[1,b,a,'haut'+j]);}mesh(p,V,F);}
  // Chaque brin est un tétraèdre très mince, incliné, avec un pied enterré.
  function brin(p,x,z,y,h,w,a,penche){const u=Math.cos(a),v=Math.sin(a),q=w*.22;
    const V=[[x-u*w,y,z-v*w],[x+u*w,y,z+v*w],[x-v*q,y,z+u*q],[x-v*h*penche,y+h,z+u*h*penche]];
    mesh(p,V,[[0,1,2,'bas'],[0,3,1,'dos'],[1,3,2,'droite'],[2,3,0,'gauche']]);}
  const saisons={printemps:[[.045,.075,.019],[.077,.106,.026],1],ete:[[.048,.060,.014],[.115,.103,.029],.92],automne:[[.035,.051,.011],[.104,.082,.022],.84],hiver:[[.052,.044,.019],[.087,.067,.028],.60]};
  B.poste[NOM]={placement:{recul:[0,0],pas:4,souplesse:0,rayon:2.13,raccord:4},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,g=seed(o.graine),r=rng(g),n=loin?5:22;
    const saison=typeof o.saison==='string'&&Object.prototype.hasOwnProperty.call(saisons,o.saison)?saisons[o.saison]:saisons.automne;
    const P=[],piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM};P.push(p);return p;};
    const route=piece('enrobe',7,[.075,.062,.055]),terre=piece('terre',7,[.067,.046,.028]);
    const pierres=[piece('eclats-sombres',7,[.058,.047,.039]),piece('granulats',23,[.126,.108,.087]),piece('graviers',23,[.085,.071,.054])];
    const gazon=piece('terre-herbeuse',7,saison[0].map((v,i)=>.70*v+.30*terre.couleur[i]));
    const herbe=[piece('herbe-ombre',27,saison[0]),piece('herbe-seche',27,saison[1])];
    const A=[],T=[],G=[],profil=[];
    for(let i=0;i<=n;i++){const x=-2+4*i/n,fixe=i<2||i>n-2;
      const z=fixe?0:.096*(r()-.5)+.018*Math.sin(i*.79);
      const h=fixe?.038:.038+.012*(r()-.5),m=fixe?.019:.019+.010*(r()-.5),e=fixe?.006:.006+.004*(r()-.5),j=fixe?.30:.30+.16*(r()-.5);
      A.push([[x,0,-.24],[x,.038,-.24],[x,h,z],[x,0,z]]);
      T.push([[x,0,z],[x,.009,z],[x,m,j],[x,0,j]]);
      G.push([[x,0,j],[x,m,j],[x,e,.72],[x,0,.72]]);profil.push([z,h,m,e,j]);}
    ruban(route,A,['interieur','surface','cassure','dessous']);ruban(terre,T,['interieur','terre','exterieur','dessous']);ruban(gazon,G,['interieur','terre','exterieur','dessous']);
    // Intersection exacte avec la triangulation de surface, pas une approximation bilinéaire.
    function hauteur(x,z){const t=(x+2)*n/4,i=Math.min(n-1,Math.floor(t)),f=t-i;
      const mix=(a,b)=>a+(b-a)*f, b=mix(profil[i][0],profil[i+1][0]),j=mix(profil[i][4],profil[i+1][4]);
      const S=z<b?A:z<j?T:G, a=S[i][1],c=S[i+1][2],d=S[i+1][1],q=S[i][2];
      const zd=mix(a[2],c[2]),yd=mix(a[1],c[1]);
      const zf=z<zd?mix(a[2],d[2]):mix(q[2],c[2]),yf=z<zd?mix(a[1],d[1]):mix(q[1],c[1]);
      return Math.abs(zf-zd)<1e-10?yd:yd+(yf-yd)*(z-zd)/(zf-zd);}
    function bord(x){const t=(x+2)*n/4,i=Math.min(n-1,Math.floor(t));return profil[i][0]+(profil[i+1][0]-profil[i][0])*(t-i);}
    // Concentration décroissante des éclats : proches de la cassure, rares à 25 cm.
    for(let i=0;i<(loin?3:44);i++){const x=-1.87+3.74*(i+.22+.56*r())/(loin?3:44),b=bord(x);
      const surRoute=!loin&&i%4===0,z=b+(surRoute?-.035-.055*r():.010+.25*Math.pow(r(),2.4));
      const taille=(surRoute?.006:.012)+(surRoute?.012:.035)*r(),h=hauteur(x,z);
      eclat(pierres[i%3],x,z,h-.003,taille,taille*(.53+.42*r()),(surRoute?.004:.006)+.016*r(),r,loin?3:4);}
    // Petites touffes espacées, asymétriques, jamais sur la chaussée.
    const vent=Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
    const touffes=loin?3:18,brins=loin?2:4;
    for(let i=0;i<touffes;i++){const x=-1.88+3.76*(i+.15+.7*r())/touffes,z=.27+.33*r(),a=r()*TAU;
      for(let j=0;j<brins;j++){const px=x+.055*(r()-.5),pz=z+.055*(r()-.5),h=(.040+.045*r())*saison[2];
        brin(herbe[(i+j)%2],px,pz,hauteur(px,pz)-.001,h,.004+.004*r(),a+j*2.39,.33+.36*r()+vent*.12);}}
    return P.filter(p=>p.tri.length);
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
