(function(B){'use strict';B.poste=B.poste||{};
  // Bloc de grès affleurant : axe long X, environ moitié de la hauteur sous y=0.
  const NOM='rocher-mousse-e', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const centre=(a,b,c)=>mul(add(add(a,b),c),1/3);
  function entier(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function alea(g){let s=g>>>0;return()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return((t^(t>>>14))>>>0)/4294967296;};}
  const angle=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
  function normales(p,f){const n=p.map(()=>[0,0,0]);for(const [a,b,c] of f){const v=cross(sub(p[b],p[a]),sub(p[c],p[a]));for(const i of [a,b,c])n[i]=add(n[i],v);}return n.map(unit);}
  function emet(piece,p,f,n){n=n||normales(p,f);for(const [a,b,c] of f){const v=unit(cross(sub(p[b],p[a]),sub(p[c],p[a])));const l=i=>dot(n[i],v)>.08?n[i]:v;piece.tri.push([p[a],p[b],p[c],l(a),l(b),l(c)]);}}
  // Une peau fermée suit les triangles de la roche, sans plan flottant.
  function peau(piece,p,n,faces,haut,bas){if(!faces.length)return;
    const ids=[...new Set(faces.flat())], map=new Map(ids.map((id,i)=>[id,i])), q=[], f=[], bord=new Map(), k=ids.length;
    for(const i of ids)q.push(add(p[i],mul(n[i],haut(p[i],i))));
    for(const i of ids)q.push(add(p[i],mul(n[i],bas)));
    for(const tri of faces){const [a,b,c]=tri.map(i=>map.get(i));f.push([a,b,c],[a+k,c+k,b+k]);for(const [u,v] of [[a,b],[b,c],[c,a]]){const cle=Math.min(u,v)+':'+Math.max(u,v);if(bord.has(cle))bord.delete(cle);else bord.set(cle,[u,v]);}}
    for(const [a,b] of bord.values())f.push([a+k,b+k,b],[a+k,b,a]);
    emet(piece,q,f);
  }
  // Petit éclat / tache à contour triangulaire, entièrement ancré à sa face.
  function tache(piece,p,tri,taille,haut,bas,proche){const [a,b,c]=tri.map(i=>p[i]), v=unit(cross(sub(b,a),sub(c,a)));
    const m=proche?mix(mix(a,b,.5),c,.09):centre(a,b,c);
    const q=[a,b,c].map(x=>mix(m,x,taille));peau(piece,q,[v,v,v],[[0,1,2]],()=>haut,bas);
  }
  // Fissure étroite continue, prise dans le flanc d'un triangle du grès.
  function fente(piece,a,b,c,w){const v=unit(cross(sub(b,a),sub(c,a)));
    const u=mix(a,b,.025), z=mix(a,b,.975), q=[u,z,mix(z,c,w*.65),mix(u,c,w)];
    peau(piece,q,[v,v,v,v],[[0,1,2],[0,2,3]],()=>.002,-.001);
  }
  // Petits coussinets bas : cinq côtés irréguliers, un sommet arrondi.
  function touffe(piece,p,tri,r){const [a,b,c]=tri.map(i=>p[i]), v=unit(cross(sub(b,a),sub(c,a)));
    const m=centre(a,b,c), u=unit(sub(b,a)), w=cross(v,u), rayon=Math.min(Math.hypot(...sub(b,a)),Math.hypot(...sub(c,a)),Math.hypot(...sub(c,b)))*(.23+.14*r());
    const q=[add(m,mul(v,.002)),add(m,mul(v,.019+.006*r()))], f=[];
    for(let i=0;i<5;i++){const t=i*TAU/5, d=rayon*(.75+.25*r());q.push(add(add(m,mul(v,.008)),add(mul(u,d*Math.cos(t)),mul(w,d*Math.sin(t)))));}
    for(let i=0;i<5;i++){const j=2+i,k=2+(i+1)%5;f.push([0,k,j],[1,j,k]);}emet(piece,q,f);
  }
  B.poste[NOM]={placement:{recul:[1.1,5.5],pas:7.5,souplesse:0,rayon:.85,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1, r=alea(entier(o.graine)), phase=r()*TAU, faille=r()*TAU;
    const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
    const teintes={printemps:[[.043,.081,.017],[.075,.114,.028]],ete:[[.038,.063,.012],[.074,.095,.023]],automne:[[.034,.052,.013],[.069,.082,.021]],hiver:[[.030,.040,.016],[.055,.061,.027]]}[saison];
    const pieces=[], piece=(nom,mat,couleur)=>{const a={nom:'poste-'+NOM+'-'+nom,mat,couleur:couleur.slice(),groupe:NOM,tri:[]};pieces.push(a);return a;};
    const pierre=piece('gres',23,[.104,.097,.083]), fissure=piece('fissures',23,[.044,.039,.033]), mousse=piece('mousse',27,teintes[0]), brins=piece('mousse-claire',27,teintes[1]), patine=piece('patine',23,[.115,.106,.091]);
    const N=loin?9:28;
    // Les deux lèvres de la strate sont réellement en relief. Le LOD garde le profil.
    const profil=[[-.48,.43],[-.32,.82],[-.035,1],[.12,.96],[.20,.83],[.27,.90],[.36,.74],[.43,.57],[.49,.32]];
    const niveaux=loin?[0,2,4,6,8]:[0,1,2,3,4,5,6,7,8];
    const p=[], f=[], meta=[];
    for(const k of niveaux)for(let j=0;j<N;j++){
      const a=j*TAU/N, [y,rad]=profil[k], c=Math.cos(a), s=Math.sin(a);
      const rug=.86+.13*Math.cos(3*a+phase)+.055*Math.cos(5*a-phase)+.023*Math.sin(11*a+phase+k*.28);
      const gorge=(k>=2&&k<=6)?.13*Math.exp(-Math.pow(angle(a,faille)/.17,2)):0;
      const rr=rad*(rug-gorge), devers=.049*Math.sin(a+phase)+.038*c+.016*Math.sin(3*a+phase+k*.31);
      p.push([.70*rr*c+.075*(k/8-.5),y+rad*devers+.014*Math.sin(5*a+phase+k*.4),.48*rr*s+.043*Math.sin(k*.38+phase)]);
    }
    const fond=p.length;p.push([-.025,-.485,0]);const sommet=p.length;p.push([.055,.515,.018]);
    const xmin=Math.min(...p.map(v=>v[0])),xmax=Math.max(...p.map(v=>v[0]));for(const v of p)v[0]=(v[0]-(xmin+xmax)/2)*1.4/(xmax-xmin);
    const triangle=(a,b,c,k,j)=>{f.push([a,b,c]);meta.push([k,j]);};
    for(let j=0;j<N;j++){const h=(j+1)%N;triangle(fond,j,h,-1,j);for(let l=0;l<niveaux.length-1;l++){const a=l*N+j,b=l*N+h,c=a+N,d=b+N;triangle(a,c,d,niveaux[l],j);triangle(a,d,b,niveaux[l],j);}const a=(niveaux.length-1)*N+j,b=(niveaux.length-1)*N+h;triangle(sommet,b,a,8,j);}
    const n=normales(p,f);emet(pierre,p,f,n);
    // Mousse couvrant la face haute, frontière discontinue suivant les creux.
    const tapis=[], candidats=[], fentes=[], patines=[];
    for(let i=0;i<f.length;i++){
      const [k,j]=meta[i], tri=f[i], a=(j+.5)*TAU/N, m=centre(...tri.map(v=>p[v]));
      const limite=.405+.043*Math.sin(3*a+phase)+.031*Math.cos(5*a-phase);
      if(k===8|| (k>=6&&m[1]>limite)){tapis.push(tri);candidats.push(tri);}
      if(k===4&&Math.floor(tri[0]/N)===Math.floor(tri[2]/N)&&Math.cos(a-faille)>(loin?.65:.0))fentes.push([tri[2],tri[0],tri[1],loin?.16:.20]);
      if(!loin&&k>=2&&k<=5&&Math.abs(angle(a,faille))<.15&&tri[1]===tri[0]+N)fentes.push([tri[0],tri[1],tri[2],.10]);
      if(!loin&&k>=2&&k<=6&&m[1]>.075&&m[1]<.35&&Math.sin(a*4+phase+k*.71)>.46&&i%3===0)patines.push(tri);
    }
    peau(mousse,p,p.map(()=>[0,1,0]),tapis,(v,i)=>.009+.003*Math.sin(i*2.399963+phase),-.004);
    const compte=()=>pieces.reduce((s,a)=>s+a.tri.length,0), budget=loin?200:1300;
    for(const [a,b,c,w] of fentes.slice(0,loin?1:13))if(compte()+12<=budget-(loin?8:100))fente(fissure,p[a],p[b],p[c],w);
    if(!loin){for(let i=0;i<candidats.length;i+=6)if(compte()+10<=budget-64)touffe(brins,p,candidats[i],r);
      for(const tri of patines.slice(0,12))if(compte()+8<=budget)tache(patine,p,tri,.49,.001,-.001,false);}
    else if(candidats.length&&compte()+8<=budget)tache(brins,p,candidats[Math.floor(candidats.length/2)],.55,.016,.004,false);
    return pieces.filter(a=>a.tri.length);
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
