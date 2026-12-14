(function(B){'use strict';
  B.poste=B.poste||{};
  const TAU=2*Math.PI, add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]), mul=(a,s)=>a.map(v=>v*s);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const borne=v=>Number.isFinite(v)?Math.max(-1,Math.min(1,v)):0;
  function alea(g){
    let s=115;if(typeof g==='number'&&Number.isFinite(g))s=g>>>0;
    if(typeof g==='string'){s=2166136261;for(let i=0;i<g.length;i++)s=Math.imul(s^g.charCodeAt(i),16777619)>>>0;}
    return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};
  }
  // Normales par sommet et famille de panneaux : arêtes cousues franches,
  // mais continuité des plis à l'intérieur d'un même lé de toile.
  function maille(piece,p,f){
    const n=new Map(), cle=(i,g)=>i+':'+g;
    const faces=f.map(([a,b,c,g])=>{
      const u=unit(cross(sub(p[b],p[a]),sub(p[c],p[a]))), ids=[a,b,c];
      ids.forEach((i,j)=>{const v=sub(p[ids[(j+1)%3]],p[i]),w=sub(p[ids[(j+2)%3]],p[i]);const k=cle(i,g), angle=Math.atan2(Math.hypot(...cross(v,w)),dot(v,w));n.set(k,add(n.get(k)||[0,0,0],mul(u,angle)));});
      return {ids,g,u};
    });
    for(const {ids,g,u} of faces){const ns=ids.map(i=>{const v=unit(n.get(cle(i,g)));return dot(v,u)>1e-8?v:u;});piece.tri.push([...ids.map(i=>p[i]),...ns]);}
  }
  // Tube fermé, y compris les extrémités. Les cordes ont un profil caténaire
  // approché par leur flèche et ne flottent jamais au-dessus des ancrages.
  function tube(piece,path,r,cotes){
    const tangentes=path.map((_,i)=>unit(sub(path[Math.min(i+1,path.length-1)],path[Math.max(0,i-1)]))), axes=[[1,0,0],[0,1,0],[0,0,1]], score=a=>Math.max(...tangentes.map(t=>Math.abs(dot(a,t)))), ref=axes.sort((a,b)=>score(a)-score(b))[0], p=[],f=[];
    for(let i=0;i<path.length;i++){
      const t=tangentes[i];
      const u=unit(cross(ref,t)),v=cross(t,u);
      for(let j=0;j<cotes;j++){const a=j*TAU/cotes;p.push(add(path[i],add(mul(u,r*Math.cos(a)),mul(v,r*Math.sin(a)))));}
    }
    for(let i=0;i<path.length-1;i++)for(let j=0;j<cotes;j++){
      const a=i*cotes+j,b=i*cotes+(j+1)%cotes,c=b+cotes,d=a+cotes;f.push([a,b,c,0],[a,c,d,0]);
    }
    const k=(path.length-1)*cotes;for(let j=1;j<cotes-1;j++)f.push([0,j+1,j,1],[k,k+j,k+j+1,2]);
    maille(piece,p,f);
  }
  // Section CCW vue de +x, extrudée suivant x. Chaque côté est un lé
  // de toile séparé pour le lissage ; les deux pignons ferment le volume.
  function volume(piece,sections,groupes,transforme){
    const m=sections[0].length,p=sections.flat().map(transforme),f=[],k=(sections.length-1)*m;
    for(let i=0;i<sections.length-1;i++)for(let j=0;j<m;j++){
      const a=i*m+j,b=i*m+(j+1)%m,c=b+m,d=a+m;f.push([a,b,c,groupes[j]],[a,c,d,groupes[j]]);
    }
    // Les sections d'auvent minces peuvent être concaves : les bouts sont
    // triangulés en bandes entre les deux nappes, sans éventail traversant.
    if(groupes.auvent){const h=m/2;for(let j=0;j<h-1;j++){
      const a=j,b=j+1,c=m-2-j,d=m-1-j;
      f.push([a,c,b,90],[a,d,c,90],[k+a,k+b,k+c,91],[k+a,k+c,k+d,91]);
    }}else if(groupes.porte){
      for(let j=1;j<m-1;j++)f.push([0,j+1,j,90],[k,k+j,k+j+1,91]);
    }else{
      const c0=p.length,c1=c0+1;
      p.push(transforme(sections[0].reduce((a,b)=>add(a,mul(b,1/m)),[0,0,0])),transforme(sections[sections.length-1].reduce((a,b)=>add(a,mul(b,1/m)),[0,0,0])));
      for(let j=0;j<m;j++){const b=(j+1)%m;f.push([c0,b,j,90],[c1,k+j,k+b,91]);}
    }
    maille(piece,p,f);
  }
  function creer(options){
    const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1,r=alea(o.graine),pieces=[];
    const vent=o.vent, wx=borne(Array.isArray(vent)?vent[0]:vent&&typeof vent==='object'?vent.x:0), wz=borne(typeof vent==='number'?vent:Array.isArray(vent)?vent[vent.length===3?2:1]:vent&&typeof vent==='object'?vent.z:0);
    const piece=(nom,mat,couleur)=>{const p={nom:'poste-tentes-'+nom,tri:[],mat,couleur,groupe:'tentes'};pieces.push(p);return p;};
    const corde=piece('haubans',29.125,[.18,.145,.093]), acier=piece('piquets',1.125,[.21,.23,.22]), poles=piece('armature',26,[.19,.115,.061]);
    const portes=piece('rabats',29.125,[.079,.066,.048]), ourlets=piece('lisiere',29.125,[.25,.205,.135]);
    function hauban(T,a,b){
      const sol=[b[0],.07,b[2]],path=[T(a)];
      if(!loin)for(let j=1;j<4;j++){const t=j/4,p=mix(a,sol,t);p[1]-=.052*Math.sin(Math.PI*t);p[2]+=.025*wz*Math.sin(Math.PI*t);path.push(T(p));}
      path.push(T(sol));tube(corde,path,loin?.012:.007,loin?3:5);
      const pied=T([b[0],0,b[2]]),haut=T([b[0]-.025,.13,b[2]]);
      // Piquet vertical jusqu'au sol : la tête inclinée reste hors du sol.
      tube(acier,loin?[pied,T([b[0],.13,b[2]])]:[pied,T([b[0],.035,b[2]]),haut],.014,loin?3:5);
    }
    const plans=[[-3.4,-1.7,1.48,1.37,.91,1.68,.54,[.35,.245,.135]],[0,-1.95,1.54,1.25,.98,1.83,.64,[.115,.176,.105]],[3.25,-1.45,1.64,1.16,.85,1.52,.40,[.24,.105,.065]]];
    plans.forEach(([cx,cz,angle,L,W,H,E,couleur],id)=>{
      const a=angle+.13*(r()-.5),co=Math.cos(a),si=Math.sin(a),phase=r()*TAU;
      const T=([x,y,z])=>[cx+co*x-si*z,y,cz+si*x+co*z];
      const lat=-si*wx+co*wz, long=co*wx+si*wz;
      const toile=piece('toile-'+(id+1),29.125,couleur.map(v=>v*(.94+.12*r())));
      const joint=piece('coutures-'+(id+1),29.125,toile.couleur.map(v=>v*.72));
      const base=[[.025,-W],[E,-W],[H,0],[E,W],[.025,W]], n=loin?2:10, div=loin?[1,1,1,1,1]:[3,4,4,3,1];
      function point(u,j,t){
        const A=base[j],B=base[(j+1)%5],s=Math.sin(Math.PI*u),q=Math.sin(Math.PI*t);
        let y=A[0]+(B[0]-A[0])*t,z=A[1]+(B[1]-A[1])*t;
        if(j!==4){const haut=(y-.025)/(H-.025);z+=s*haut*(.07*lat+.024*Math.sin(phase+u*TAU));y-=.052*s*haut;}
        if(j===0||j===3){z+=(j===0?-1:1)*q*(.028+.045*s+.038*lat*s*(j===0?-1:1));}
        if(j===1||j===2){y-=q*(.065+.055*s)+.033*s*q*Math.sin(phase+u*TAU*3+t*4);y+=.035*q*s*lat*(j===1?-1:1);}
        return [-L+2*L*u+.025*s*q*long,y,z];
      }
      const sections=[],groupes=[];
      for(let i=0;i<=n;i++){const pts=[];for(let j=0;j<5;j++)for(let k=0;k<div[j];k++){pts.push(point(i/n,j,k/div[j]));if(i===0)groupes.push(j);}sections.push(pts);}
      volume(toile,sections,groupes,T);
      // Rabat fermé, pignon avant, forme en ogive adaptée à la pente.
      const z=W*[.43,.37,.48][id],h=H*[.72,.69,.70][id],contour=[[.047,-z],[h*.76,-z],[h,-z*.43],[h,z*.43],[h*.76,z],[.047,z]];
      const front=contour.map(([y,z])=>[-L-.012,y,z]),back=contour.map(([y,z])=>[-L-.003,y,z]);
      const gp=[0,0,0,0,0,0];gp.porte=true;volume(portes,[front,back],gp,T);
      if(!loin){
        tube(joint,front.slice(0,5).map(([x,y,z])=>T([x-.008,y,z])),.009,4);
        tube(ourlets,[T([-L-.021,.07,0]),T([-L-.021,h*.96,0])],.006,4);
        for(const u of [.3,.7]){
          for(const j of [1,2]){const chemin=[];for(let k=0;k<=4;k++){const p=point(u,j,k/4);p[1]+=.013;chemin.push(T(p));}tube(joint,chemin,.006,4);}
        }
        for(const j of [0,3]){const chemin=[];for(let k=0;k<=n;k++){const p=point(k/n,j,j===0?0:1);p[1]+=.008;p[2]+=(j===0?-1:1)*.008;chemin.push(T(p));}tube(joint,chemin,.012,4);}
        for(const j of [0,3]){const chemin=[];for(let k=0;k<=n;k+=2){const p=point(k/n,j,j===0?1:0);p[1]+=.008;p[2]+=(j===0?-1:1)*.008;chemin.push(T(p));}tube(joint,chemin,.011,4);}
      }
      if(!loin){const ridge=[];for(let k=0;k<=n;k++){const p=point(k/n,2,0);p[1]+=.008;ridge.push(T(p));}tube(joint,ridge,.012,5);}
      for(const x of [-L,L]){
        tube(poles,[T([x*.965,0,0]),T([x*.965,H-.022,0])],.025,loin?3:6);
        for(const s of [-1,1])hauban(T,[x,E,s*W],[x+s*.15,0,s*(W+.68)]);
      }
    });
    // Auvent ouvert à quatre montants et deux poteaux de faîtage. Double
    // nappe mince fermée, sans boîte pleine sous la toile.
    const cx=.5,cz=2.72,a=.04+.10*(r()-.5),co=Math.cos(a),si=Math.sin(a),L=2.12,W=1.42,E=1.92,H=2.38;
    const T=([x,y,z])=>[cx+co*x-si*z,y,cz+si*x+co*z];
    const toit=piece('auvent',29.125,[.48,.39,.245]), galon=piece('auvent-galon',29.125,[.23,.14,.075]);
    const n=loin?2:9,k=loin?1:5,sections=[],groupes=[];
    function haut(u,t){const z=(2*t-1)*W,s=Math.sin(Math.PI*u),q=Math.sin(Math.PI*(t<.5?t*2:(t-.5)*2));return [-L+2*L*u,E+(H-E)*(1-Math.abs(2*t-1))-.085*s-.045*q+.07*wz*s*q+.028*wx*s,z+.055*wz*s*(1-Math.abs(2*t-1))];}
    for(let i=0;i<=n;i++){
      const dessus=[];for(let j=0;j<=2*k;j++)dessus.push(haut(i/n,j/(2*k)));
      sections.push(dessus.concat(dessus.slice().reverse().map(([x,y,z])=>[x,y-.018,z])));
    }
    for(let j=0;j<sections[0].length;j++)groupes.push(j<k?0:j<2*k?1:j===2*k?2:j<3*k+2?3:j<4*k+1?4:5);groupes.auvent=true;
    volume(toit,sections,groupes,T);
    if(!loin)for(const s of [-1,1]){
      const pans=[];for(let i=0;i<=n;i++){
        const p=haut(i/n,s<0?0:1),u=i/n,z=p[2]+s*.007,y=p[1],bas=y-.14-.021*Math.cos(u*TAU*3)-.018*wz*Math.sin(u*Math.PI);
        pans.push([[p[0],bas,z-.007],[p[0],y,z-.007],[p[0],y,z+.007],[p[0],bas,z+.007]]);
      }
      volume(galon,pans,[0,1,2,3],T);
    }
    for(const t of [0,.5,1]){const chemin=[];for(let j=0;j<=n;j++){const p=haut(j/n,t);p[1]+=.008;chemin.push(T(p));}tube(galon,chemin,.017,loin?3:5);}
    if(!loin)for(const t of [.25,.75]){const chemin=[];for(let j=0;j<=n;j++){const p=haut(j/n,t);p[1]+=.009;chemin.push(T(p));}tube(galon,chemin,.007,4);}
    for(const x of [-L,L])for(const s of [-1,0,1]){
      tube(poles,[T([x,0,s*W]),T([x,s?E-.012:H-.012,s*W])],.035,loin?3:7);
      if(s)hauban(T,[x,E,s*W],[x+Math.sign(x)*.68,0,s*(W+.50)]);
    }
    return pieces.filter(p=>p.tri.length);
  }
  B.poste['tentes']={placement:{recul:[8,22],pas:15,souplesse:.32,rayon:7.2,raccord:0},creer};
})(globalThis.BITUME=globalThis.BITUME||{});
