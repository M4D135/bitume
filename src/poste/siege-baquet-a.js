(function(B){'use strict';B.poste=B.poste||{};
  // Baquet de monoplace : axe x vers les pédales, z transversal.
  const NOM='siege-baquet-a', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  // x, y, demi-largeur, hauteur des ailes, bombé de l'assise.
  const stations=[
    [0,.325,.075,.168,.027,.009],[.14,.186,.047,.19,.075,.012],
    [.32,-.012,.052,.202,.125,.014],[.44,-.157,.102,.193,.137,.012],
    [.57,-.241,.259,.167,.112,.011],[.70,-.291,.431,.184,.088,.012],
    [.81,-.326,.570,.213,.086,.013],[.90,-.357,.670,.145,.047,.010],
    [1,-.377,.748,.112,.018,.008]
  ];
  function profil(t){
    let i=0;while(i<stations.length-2&&t>stations[i+1][0])i++;
    const a=stations[i],b=stations[i+1],p=stations[Math.max(0,i-1)],q=stations[Math.min(stations.length-1,i+2)];
    const h=b[0]-a[0],s=(t-a[0])/h,s2=s*s,s3=s2*s;
    return a.slice(1).map((_,j)=>{j++;const m=(b[j]-p[j])/(b[0]-p[0]),n=(q[j]-a[j])/(q[0]-a[0]);
      return (2*s3-3*s2+1)*a[j]+(s3-2*s2+s)*h*m+(-2*s3+3*s2)*b[j]+(s3-s2)*h*n;});
  }
  function normale(t){const a=profil(Math.max(0,t-.0001)),b=profil(Math.min(1,t+.0001));return unit([b[1]-a[1],a[0]-b[0],0]);}
  function surface(t,u,h=0){const v=Math.abs(u);t-=.025*Math.pow(Math.max(0,(t-.90)/.10),2)*v*v;const [x,y,w,b,c]=profil(t),n=normale(t);
    const relief=b*Math.pow(v,3.8)-c*(1-v*v)+h;
    return add([x,y,w*u],mul(n,relief));
  }
  function graine(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  // Normales par nappe : pas de mélange entre faces intérieure/extérieure au chant.
  function emettre(piece,p,f){
    const ns=new Map(), cle=(i,g)=>i+'|'+g;
    for(const [a,b,c,g] of f){const ids=[a,b,c],face=unit(cross(sub(p[b],p[a]),sub(p[c],p[a])));
      for(let j=0;j<3;j++){const i=ids[j],u=sub(p[ids[(j+1)%3]],p[i]),v=sub(p[ids[(j+2)%3]],p[i]);
        const angle=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v)),k=cle(i,g);
        ns.set(k,add(ns.get(k)||[0,0,0],mul(face,angle)));}}
    for(const [a,b,c,g] of f){const face=unit(cross(sub(p[b],p[a]),sub(p[c],p[a])));
      const n=[a,b,c].map(i=>{const v=ns.get(cle(i,g)),l=Math.hypot(...v);if(l<1e-10)return face;const w=mul(v,1/l);return dot(w,face)>1e-6?w:face;});
      piece.tri.push([p[a],p[b],p[c],...n]);}
  }
  // Nappe double et fermée, même aux quatre évidements de harnais.
  // Retourne les contours orientés pour le jonc et les oeillets.
  function nappe(piece,ts,us,haut,bas,ignore){
    const p=[],f=[],edges=new Map(),m=us.length,n=ts.length*m;
    for(const t of ts)for(const u of us)p.push(haut(t,u));
    for(const t of ts)for(const u of us)p.push(bas(t,u));
    function face(a,b,c){f.push([a,b,c,0],[a+n,c+n,b+n,1]);
      for(const [i,j] of [[a,b],[b,c],[c,a]]){const k=Math.min(i,j)+','+Math.max(i,j);if(edges.has(k))edges.delete(k);else edges.set(k,[i,j]);}}
    for(let i=0;i<ts.length-1;i++)for(let j=0;j<m-1;j++){
      if(ignore&&ignore((ts[i]+ts[i+1])/2,(us[j]+us[j+1])/2))continue;
      const a=i*m+j,b=a+m,c=b+1,d=a+1;face(a,b,c);face(a,c,d);}
    for(const [a,b] of edges.values())f.push([b,a,a+n,2],[b,a+n,b+n,2]);
    emettre(piece,p,f);
    const suivant=new Map(edges.values()),boucles=[];
    while(suivant.size){const debut=suivant.keys().next().value,ligne=[];let i=debut;
      do{ligne.push({p:mul(add(p[i],p[i+n]),.5),t:ts[Math.floor(i/m)]});const j=suivant.get(i);suivant.delete(i);i=j;}while(i!==debut);
      boucles.push(ligne);}
    return boucles;
  }
  // Tube elliptique fermé sur un contour, sans facette terminale.
  function jonc(piece,ligne,rayon,cotes){const p=[],f=[],l=ligne.length;
    for(let i=0;i<l;i++){const a=ligne[(i+l-1)%l].p,b=ligne[(i+1)%l].p,w=unit(sub(b,a));
      const u=unit(cross(w,normale(ligne[i].t))),v=cross(w,u);
      for(let j=0;j<cotes;j++){const k=j*TAU/cotes;p.push(add(ligne[i].p,add(mul(u,rayon*Math.cos(k)),mul(v,rayon*Math.sin(k)))));}}
    for(let i=0;i<l;i++)for(let j=0;j<cotes;j++){const a=i*cotes+j,b=i*cotes+(j+1)%cotes,c=((i+1)%l)*cotes+(j+1)%cotes,d=((i+1)%l)*cotes+j;f.push([a,b,c,0],[a,c,d,0]);}
    emettre(piece,p,f);
  }
  const trous=(t,u)=>{u=Math.abs(u);return (t>.74&&t<.80&&u>.46&&u<.74)||(t>.26&&t<.38&&u>.74&&u<.94);};
  const echant=(a,b,n)=>Array.from({length:n+1},(_,i)=>a+(b-a)*i/n);
  B.poste[NOM]={placement:{recul:[0,0],pas:1.0,souplesse:0,rayon:.48,raccord:0},
    creer(options){const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,pieces=[];
      const patine=((graine(o.graine)^0x85ebca6b)>>>0)%997/997;
      const piece=(nom,mat,couleur)=>{const a={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(a);return a;};
      const carbone=piece('coque',7.125,[.022,.024,.027]),cuir=piece('capitons',28,[.018+.003*patine,.017+.002*patine,.016+.002*patine]);
      const ailes=piece('bourrelets',28,[.021,.020,.019]);
      const ts=loin?[0,.14,.26,.38,.49,.60,.74,.80,.90,1]:[0,.04,.09,.14,.20,.26,.32,.38,.44,.49,.54,.60,.65,.70,.74,.77,.80,.86,.90,.94,.97,1];
      const us=loin?[-1,-.94,-.74,-.46,0,.46,.74,.94,1]:[-1,-.94,-.84,-.74,-.62,-.46,-.40,-.26,-.13,0,.13,.26,.40,.46,.62,.74,.84,.94,1];
      function coque(t,u,h){
        if(!loin)for(const [a,b,c,d] of [[.74,.80,.46,.74],[.26,.38,.74,.94]]){
          const v=Math.abs(u);if((t===a||t===b)&&(v===c||v===d)){t+=(t===a?1:-1)*.008;u+=Math.sign(u)*(v===c?1:-1)*.025;break;}}
        return surface(t,u,h);
      }
      const boucles=nappe(carbone,ts,us,(t,u)=>coque(t,u,0),(t,u)=>coque(t,u,-.011),trous);
      if(!loin){const bord=piece('jonc-roule',7.125,[.039,.042,.044]),oeillet=piece('oeillets',7.375,[.009,.010,.011]);
        const max=Math.max(...boucles.map(b=>b.length));for(const b of boucles)jonc(b.length===max?bord:oeillet,b,b.length===max?.007:.005,5);}
      // Les coussins ferment chacun leur volume ; séparation de quelques mm.
      function coussin(p,a,b,u0,u1,h,nt,nu){
        const tt=echant(a,b,nt),uu=echant(u0,u1,nu);
        const point=(t,u,dessus)=>{const s=(t-a)/(b-a),v=(u-u0)/(u1-u0),gonfle=Math.pow(Math.max(0,Math.sin(Math.PI*s)*Math.sin(Math.PI*v)),.48);
          const coins=.047*Math.pow(Math.abs(2*v-1),4);t=a+(b-a)*(coins+(1-2*coins)*s);
          const c=.055*Math.pow(Math.abs(2*s-1),4);u=u0+(u1-u0)*(c+(1-2*c)*v);
          return surface(t,u,dessus?.010+.79*h*gonfle:.003);};
        nappe(p,tt,uu,(t,u)=>point(t,u,true),(t,u)=>point(t,u,false));
      }
      // Capitonnage solidaire : creux de couture transversaux et longitudinaux,
      // sans panneaux flottants ni intersections avec une doublure rapportée.
      const coupes=[.025,.167,.317,.457,.593,.733];
      const tt=coupes.flatMap((t,i)=>i===0?[t]:echant(coupes[i-1],t,loin?2:4).slice(1));
      const uu=echant(-1,1,loin?2:8);
      function pointGarniture(t,u,dessus){
        let i=0;while(i<coupes.length-2&&t>coupes[i+1])i++;
        const s=(t-coupes[i])/(coupes[i+1]-coupes[i]),v=Math.abs(u);
        const transversal=Math.sin(Math.PI*s),longitudinal=i<4?Math.sin(Math.PI*v):Math.cos(Math.PI*u*.5);
        const gonfle=Math.pow(Math.max(0,transversal*longitudinal),.65);
        const largeur=.70-.055*Math.pow(Math.max(0,1-(t-.025)/.07),2)-.026*Math.pow(Math.max(0,1-(.733-t)/.06),2);
        return surface(t,u*largeur,dessus?.013+.033*gonfle:.003);
      }
      nappe(cuir,tt,uu,(t,u)=>pointGarniture(t,u,true),(t,u)=>pointGarniture(t,u,false));
      coussin(cuir,.737,.864,-.45,.45,.030,loin?2:4,loin?2:4);
      coussin(cuir,.868,.993,-.86,.86,.036,loin?2:4,loin?2:4);
      if(!loin){
        const fil=piece('points-de-couture',29.125,[.043,.040,.035]);
        for(let i=0;i<24;i++){
          const t=.044+i*.022,centre=pointGarniture(t,0,true),n=normale(t),w=[-n[1],n[0],0];
          const c=add(centre,mul(n,.0017));
          const p=[add(c,mul(w,-.0027)),add(c,mul(w,.0027)),add(c,[0,0,.00065]),add(c,[0,0,-.00065]),add(c,mul(n,.0008)),add(c,mul(n,-.0008))];
          const f=[[0,2,4,0],[0,4,3,0],[0,3,5,0],[0,5,2,0],[1,4,2,0],[1,3,4,0],[1,5,3,0],[1,2,5,0]];
          // Oriente les huit faces autour du centre du fil.
          for(const q of f)if(dot(cross(sub(p[q[1]],p[q[0]]),sub(p[q[2]],p[q[0]])),sub(p[q[0]],c))<0)[q[1],q[2]]=[q[2],q[1]];
          emettre(fil,p,f);
        }
      }
      if(!loin)for(const s of [-1,1]){
        const C=(a,b,u0,u1,h)=>coussin(ailes,a,b,Math.min(s*u0,s*u1),Math.max(s*u0,s*u1),h,4,3);
        C(.060,.255,.67,.96,.035);C(.385,.735,.68,.96,.038);C(.815,.918,.49,.93,.025);
      }
      if(loin)for(const s of [-1,1])coussin(ailes,.39,.735,Math.min(s*.68,s*.95),Math.max(s*.68,s*.95),.038,2,2);
      // Ancrage au sol exact ; le bas de la coque joue le rôle de référence.
      let min=Infinity;const vus=new Set();for(const p of pieces)for(const tri of p.tri)for(let i=0;i<3;i++){vus.add(tri[i]);min=Math.min(min,tri[i][1]);}
      for(const v of vus)v[1]-=min;
      return pieces.filter(p=>p.tri.length);
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
