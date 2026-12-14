(function(B){'use strict';B.poste=B.poste||{};
  // Feuillu de diorama : trois houppiers dissymétriques, bois apparent.
  const nom='feuillu-miniature-b', T=Math.PI*2;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 421;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)|0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  const palettes={
    automne:[[.150,.096,.016],[.39,.225,.035],[.62,.36,.06],[.24,.121,.023],[.022,.031,.007],[.066,.084,.013],[.126,.139,.025]],
    printemps:[[.043,.089,.015],[.12,.21,.036],[.27,.36,.075],[.075,.13,.021],[.025,.052,.009],[.065,.13,.021],[.15,.24,.048],[.64,.52,.33]],
    ete:[[.031,.057,.011],[.073,.115,.019],[.135,.19,.038],[.043,.08,.013],[.017,.035,.006],[.038,.075,.011],[.084,.13,.026],[.22,.25,.041]]
  };
  // Normales angle-pondérées, limitées au volume courant (pas de soudure
  // entre masses distinctes). Les plis exceptionnellement aigus gardent leur face.
  function mesh(piece,p,f){
    const n=p.map(()=>[0,0,0]), directions=[];
    for(const t of f){const q=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));directions.push(q);
      for(let j=0;j<3;j++){const i=t[j],a=sub(p[t[(j+1)%3]],p[i]),b=sub(p[t[(j+2)%3]],p[i]);n[i]=add(n[i],mul(q,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));}}
    const smooth=n.map(unit);
    f.forEach((t,i)=>piece.tri.push([...t.map(j=>p[j]),...t.map(j=>dot(smooth[j],directions[i])>.015?smooth[j]:directions[i])]));
  }
  // Tube fermé, chaque section est perpendiculaire à la tangente locale.
  function bois(piece,path,radii,sides,r){const p=[],f=[],phase=r()*T;
    const axis=unit(sub(path[path.length-1],path[0]));
    const ref=Math.abs(axis[1])>.9?[1,0,0]:[0,1,0];
    const ridges=Array.from({length:sides},()=>.84+.28*r());
    for(let k=0;k<path.length;k++){const w=unit(sub(path[Math.min(k+1,path.length-1)],path[Math.max(0,k-1)]));
      const u=unit(cross(ref,w)),v=cross(w,u);
      for(let j=0;j<sides;j++){const a=phase+j*T/sides,rad=radii[k]*ridges[j]*(.94+.12*r());
        const q=add(path[k],mul(add(mul(u,Math.cos(a)),mul(v,Math.sin(a))),rad));if(k===0&&path[0][1]===0)q[1]=0;else q[1]=Math.max(0,q[1]);p.push(q);}}
    for(let k=0;k<path.length-1;k++)for(let j=0;j<sides;j++){const a=k*sides+j,b=k*sides+(j+1)%sides,c=b+sides,d=a+sides;f.push([a,b,c],[a,c,d]);}
    const bottom=p.length,top=bottom+1,last=(path.length-1)*sides;p.push(path[0].slice(),path[path.length-1].slice());
    for(let j=0;j<sides;j++){const k=(j+1)%sides;f.push([bottom,k,j],[top,last+j,last+k]);}
    mesh(piece,p,f);
  }
  const phi=(1+Math.sqrt(5))/2;
  const ico=[[-1,phi,0],[1,phi,0],[-1,-phi,0],[1,-phi,0],[0,-1,phi],[0,1,phi],[0,-1,-phi],[0,1,-phi],[phi,0,-1],[phi,0,1],[-phi,0,-1],[-phi,0,1]].map(unit);
  const faces=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];
  // Lobe étoilé : axes dissymétriques, rotation et relief propres.
  function houppier(piece,c,scale,r,extra){const az=r()*T,tilt=(r()-.5)*.8,ca=Math.cos(az),sa=Math.sin(az),ct=Math.cos(tilt),st=Math.sin(tilt),phase=r()*T;
    const base=ico.slice(),f=faces.slice();
    if(extra){const i=Math.floor(r()*f.length),[a,b,d]=f[i],j=base.length; base.push(unit(add(add(base[a],base[b]),base[d]))); f.splice(i,1,[a,b,j],[b,d,j],[d,a,j]);}
    const pts=base.map(q=>{const x=q[0]*ct-q[1]*st,y=q[0]*st+q[1]*ct,z=q[2],u=x*ca-z*sa,v=x*sa+z*ca;
      const k=1+(r()-.5)*.23+.055*Math.sin(u*5+v*3+phase);
      return add(c,[u*scale[0]*k,y*scale[1]*k,v*scale[2]*k]);});
    mesh(piece,pts,f);
  }
  // Petite feuille en volume, orientée sur la surface du houppier ; arêtes
  // courtes plutôt que longs triangles minces. Six faces fermées.
  function feuille(piece,c,w,r){w=unit(w);const u=unit(cross(Math.abs(w[1])>.9?[1,0,0]:[0,1,0],w)),v=cross(w,u);
    const l=.026+.014*r(),b=.012+.006*r(),h=.005+.004*r();
    const p=[add(c,mul(w,-l*.5)),add(c,mul(w,l)),add(c,mul(u,b)),add(c,mul(v,h)),add(c,mul(u,-b))];
    mesh(piece,p,[[0,3,2],[0,4,3],[0,2,4],[1,2,3],[1,3,4],[1,4,2]]);
  }
  const crowns=[
    {c:[-.193,.614,.046],s:[.186,.129,.148],c2:[-.064,.035,.051],s2:[.105,.097,.100],tone:1},
    {c:[.173,.693,-.105],s:[.155,.109,.155],c2:[.068,-.026,-.036],s2:[.111,.090,.098],tone:5},
    {c:[.014,.836,.035],s:[.151,.145,.131],c2:[-.059,.024,-.062],s2:[.108,.113,.099],tone:1}
  ];
  B.poste[nom]={placement:{recul:[.9,5],pas:1.55,souplesse:.20,rayon:.49,raccord:0},
    creer(options){const o=options&&typeof options==='object'?options:{},g=seed(o.graine),low=o.niveau===1;
      const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
      const rand=(n)=>rng(g^Math.imul(n+1,0x9e3779b1));
      const pieces=[],by=Object.create(null),palette=palettes[saison]||palettes.automne;
      function piece(k,mat,col){if(!by[k]){by[k]={nom:'poste-'+nom+'-'+k,tri:[],mat,couleur:col.slice(),groupe:nom};pieces.push(by[k]);}return by[k];}
      const tronc=piece('tronc',26,[.050,.036,.026]),branche=piece('rameaux',26,[.064,.044,.027]);
      const leaf=i=>piece('feuille-'+i,27,palette[i]);
      const r=rand(0),jitter=(.04*r()-.02),twist=(r()-.5)*.10;
      const move=p=>[p[0]+jitter*p[1],p[1],p[2]+twist*p[1]];
      const path=[[0,0,0],[.027,.20,-.026],[-.028,.48,.019],[.035,.73,.021],[.004,.90,.023]].map(move);
      const radius=[.034,.022,.016,.009,.0025];
      const axe=low?[path[0],path[2],path[4]]:path;
      bois(tronc,axe,low?[radius[0],radius[2],radius[4]]:radius,low?4:5,rand(1));
      const ancrer=y=>{let i=1;while(i<axe.length-1&&axe[i][1]<y)i++;return mix(axe[i-1],axe[i],(y-axe[i-1][1])/(axe[i][1]-axe[i-1][1]));};
      const branches=[[[.002,.32,-.010],[-.11,.47,.057],[-.225,.64,.053]], [[-.01,.45,.012],[.094,.57,-.055],[.195,.73,-.123]], [[.025,.65,.023],[-.025,.775,.015],[-.046,.887,-.021]]];
      const ramures=branches.map((p,i)=>{const q=p.map(move);q[0]=ancrer(q[0][1]);const chemin=low?[q[0],q[2]]:q;bois(branche,chemin,low?[.012,.002]:[.013,.007,.002],low?3:4,rand(2+i));return chemin;});
      if(!low){for(let i=0;i<3;i++){const rr=rand(10+i),a=i*2.35+rr()*.8;bois(tronc,[[.012*Math.cos(a),.045,.012*Math.sin(a)],[.072*Math.cos(a),.006,.072*Math.sin(a)]],[.014,.003],3,rr);}}
      if(saison==='hiver'){
        // Silhouette nue : rameaux terminaux divergents à la place du feuillage.
        for(let i=0;i<3;i++){const rr=rand(40+i),chemin=ramures[i],c=chemin[chemin.length-1];for(let k=0;k<(low?2:5);k++){const a=rr()*T,fin=add(c,[.11*Math.cos(a),.045+.08*rr(),.11*Math.sin(a)]);bois(branche,[mix(chemin[chemin.length-2],c,.65+.3*rr()),fin],[.0035,.0009],3,rr);}}
      }else crowns.forEach((h,i)=>{const rr=rand(20+i),c=move(add(h.c,[(rr()-.5)*.024,(rr()-.5)*.018,(rr()-.5)*.022]));
        const size=.96+.08*rr();
        if(low){houppier(leaf(h.tone),c,mul(h.s,size),rr,true);if(i===2)houppier(leaf(2),add(c,[.07,.037,.045]),[.085,.08,.08],rr);return;}
        // Coeur compact, entouré de bouquets de tailles et de directions différentes.
        houppier(leaf(h.tone),c,mul(h.s,.76*size),rr);
        houppier(leaf(i===1?4:0),add(c,h.c2),mul(h.s2,.91*size),rr);
        for(let k=0;k<9;k++){const q=rand(70+i*11+k),y=1-2*(k+.5)/9+(q()-.5)*.12;
          const a=k*2.39996323+q()*.8+i*1.7,rad=Math.sqrt(1-y*y),x=rad*Math.cos(a),z=rad*Math.sin(a);
          const reach=.68+.24*q(),d=add(c,[x*h.s[0]*reach,y*h.s[1]*reach,z*h.s[2]*reach]);
          const s=.043+.043*q(),tone=i===1?(y>.3?6:q()<.48?4:5):(y>.4?2:q()<.38?0:q()<.5?3:1);
          houppier(leaf(tone),d,[s*(.95+.30*q()),s*(.67+.40*q()),s*(.80+.35*q())],q);
          if(k%2===0 && (k!==8 || i===2)){const w=unit([x,y*.75,z]);const teinte=k===2&&saison!=='automne'?7:y>.2?(i===1?6:2):tone;feuille(leaf(teinte),add(d,mul(w,s*.56)),w,q);}
        }
      });
      // Hauteur de catalogue : 1 m en feuilles ; ancrage conservé en hiver.
      let ymax=0;for(const p of pieces)for(const t of p.tri)for(let i=0;i<3;i++)ymax=Math.max(ymax,t[i][1]);
      const sy=saison==='hiver'?Math.min(1,1/ymax):1/ymax,seen=new Set(),norms=new Set();
      for(const p of pieces)for(const t of p.tri){for(let i=0;i<3;i++)if(!seen.has(t[i])){seen.add(t[i]);t[i][1]*=sy;}
        for(let i=3;i<6;i++)if(!norms.has(t[i])){norms.add(t[i]);const n=unit([t[i][0],t[i][1]/sy,t[i][2]]);t[i][0]=n[0];t[i][1]=n[1];t[i][2]=n[2];}}
      return pieces;
    }};
})(globalThis.BITUME=globalThis.BITUME||{});
