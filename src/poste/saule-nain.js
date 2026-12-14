(function(B){'use strict';B.poste=B.poste||{};
  // Saules rampants et bouleaux nains mêlés, lande subarctique. Unités SI.
  const TAU=2*Math.PI;
  const add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]);
  const mul=(a,s)=>a.map(x=>x*s), dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 51;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^s>>>15,1|s);t^=t+Math.imul(t^t>>>7,61|t);return ((t^t>>>14)>>>0)/4294967296;};}
  // Chaque composante convexe est fermée ; normales pondérées par angle.
  function mesh(piece,p,faces){const c=mul(p.reduce(add,[0,0,0]),1/p.length), ns=p.map(()=>[0,0,0]);
    const fs=faces.map(f=>{let [a,b,d]=f;let n=cross(sub(p[b],p[a]),sub(p[d],p[a]));
      if(dot(n,sub(p[a],c))<0){[b,d]=[d,b];n=mul(n,-1);}const t=[a,b,d],v=unit(n);
      for(let j=0;j<3;j++){const k=t[j],u=sub(p[t[(j+1)%3]],p[k]),w=sub(p[t[(j+2)%3]],p[k]);ns[k]=add(ns[k],mul(v,Math.atan2(Math.hypot(...cross(u,w)),dot(u,w))));}return t;});
    const normals=ns.map(unit);for(const [a,b,c] of fs)piece.tri.push([p[a],p[b],p[c],normals[a],normals[b],normals[c]]);
  }
  function twig(piece,a,b,r0,r1,phase,ground=false){const w=ground?[0,1,0]:unit(sub(b,a)),u=unit(cross(w,Math.abs(w[1])>.9?[1,0,0]:[0,1,0])),v=cross(w,u),p=[],f=[[0,1,2],[3,4,5]];
    for(let k=0;k<2;k++)for(let j=0;j<3;j++){const ang=phase+j*TAU/3,r=k?r1:r0;p.push(add(k?b:a,add(mul(u,r*Math.cos(ang)),mul(v,r*Math.sin(ang)))));}
    for(let j=0;j<3;j++){const k=(j+1)%3;f.push([j,k,k+3],[j,k+3,j+3]);}mesh(piece,p,f);
  }
  // Limbe lenticulaire fermé : saule elliptique, bouleau plus rond et crénelé
  // dans sa silhouette à six sommets. Nervure centrale bombée, face inférieure.
  function leaf(piece,a,d,len,w,round,roll,thick,small=false){const u=unit(d),v0=unit(cross(u,Math.abs(u[1])>.96?[1,0,0]:[0,1,0])),n0=cross(v0,u);
    const v=add(mul(v0,Math.cos(roll)),mul(n0,Math.sin(roll))),n=cross(v,u),p=[a];
    const point=(t,s)=>add(a,add(mul(u,t*len),mul(v,s*w)));
    if(round){p.push(point(.24,.74),point(.57,1),point(1,0),point(.57,-1),point(.24,-.74));}
    else{p.push(point(.43,1),point(1,0),point(.43,-1));}
    if(small){const q=[a,point(.68,1),add(point(1,0),mul(n,thick)),point(.58,-1)];p.splice(0,p.length,...q);mesh(piece,p,[[0,1,2],[0,2,3],[0,3,1],[1,3,2]]);return;}
    const m=p.length,center=point(.45,0);p.push(add(center,mul(n,thick)),add(center,mul(n,-thick*.65)));
    const f=[];for(let j=0;j<m;j++){const k=(j+1)%m;f.push([m,j,k],[m+1,k,j]);}mesh(piece,p,f);
  }
  // Masses ombrées de petits bouquets, ellipsoïdes irréguliers et lissés.
  function crown(piece,c,rx,ry,rz,phase,n,r){const p=[add(c,[.025*Math.cos(phase),ry,0]),add(c,[0,-ry*.82,.018*Math.sin(phase)])],f=[];
    for(let i=0;i<n;i++){const a=phase+i*TAU/n,k=.85+.22*r();p.push(add(c,[rx*Math.cos(a)*k,ry*.12*(r()-.5),rz*Math.sin(a)*k]));}
    for(let i=0;i<n;i++){const a=2+i,b=2+(i+1)%n;f.push([0,a,b],[1,b,a]);}mesh(piece,p,f);
  }
  const colors={
    printemps:[[[.16,.24,.055],[.25,.34,.075],[.35,.43,.105]],[[.14,.24,.047],[.22,.33,.06],[.32,.42,.09]]],
    ete:[[[.075,.145,.041],[.12,.21,.062],[.19,.28,.09]],[[.045,.105,.024],[.085,.17,.036],[.14,.225,.052]]],
    automne:[[[.45,.30,.045],[.69,.46,.075],[.82,.64,.15]],[[.30,.041,.018],[.56,.075,.026],[.72,.16,.042]]],
    hiver:[[[.14,.07,.042],[.21,.11,.053],[.30,.16,.07]],[[.11,.048,.032],[.19,.073,.042],[.26,.105,.055]]]
  };
  B.poste['saule-nain']={placement:{recul:[1.5,6],pas:2.6,souplesse:.52,rayon:1.22,raccord:0},
    creer(options){const o=options&&typeof options==='object'?options:{},g=seed(o.graine),loin=o.niveau===1;
      const saison=typeof o.saison==='string'&&Object.prototype.hasOwnProperty.call(colors,o.saison)?o.saison:'automne',hiver=saison==='hiver';
      const vent=typeof o.vent==='number'&&Number.isFinite(o.vent)?clamp(o.vent,-1,1):0;
      const pieces=[],by=Object.create(null);
      const piece=(nom,mat,couleur)=>by[nom]||(pieces.push(by[nom]={nom:'poste-saule-nain-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:'saule-nain'}),by[nom]);
      const palette=(sp,k)=>piece((sp?'bouleau':'saule')+(hiver?'-bourgeon-':'-limbe-')+k,hiver?26:27,colors[saison][sp][k]);
      const wood=sp=>piece(sp?'bouleau-bois':'saule-bois',26,sp?[.084,.044,.026]:[.12,.065,.037]);
      for(let i=0;i<30;i++){
        const r=rng(g^Math.imul(i+1,0x9e3779b1)),sp=i%2,phi=i*2.39996323+(r()-.5)*.37,rad=Math.sqrt((i+.35)/30);
        const x=Math.cos(phi),z=Math.sin(phi),h=.23+.46*(1-rad*rad)+.035*r(),rr=.98*rad*(.94+.08*r());
        const root=[x*rr*.68,0,z*rr*.68],end=[x*rr+vent*h*.055,h,z*rr],mid=mix(root,end,.43);
        const phase=r()*TAU,bois=wood(sp),az=phi+(i%4<2?1:-1)*(.95+.40*r()),len=.14+.06*r(),
          lateral=add(mid,[Math.cos(az)*len,.11+.045*r(),Math.sin(az)*len]);
        const core=()=>piece(sp?'bouleau-interieur':'saule-interieur',27,mul(colors[saison][sp][0],.74));
        if(loin){
          if(hiver){twig(bois,root,end,.009,.0025,phase,true);if(i%4===0)twig(bois,mid,lateral,.003,.0013,phase);if(i%6===Math.floor(i/6)%2)leaf(palette(sp,i%3),end,[x,.4,z],.036,.009,false,0,.005);}
          else{if(i%3===0)twig(bois,root,end,.009,.0025,phase,true);
            const c=add(end,[-x*.045,-h*.30,-z*.045]);crown(palette(sp,i%3),c,.22+.025*r(),h*.24+.034,.21+.03*r(),phase,4,r);
            if(saison==='printemps'&&i<3)leaf(piece('chatons',27,[.48,.39,.17]),end,[x,.7,z],.052,.014,false,0,.009);}
          continue;
        }
        twig(bois,root,end,.010-.003*rad,.0019,phase,true);twig(bois,mid,lateral,.0035,.0011,phase);
        const branches=[[root,end],[mid,lateral]];
        if(hiver){for(let j=0;j<2;j++){const [a,b]=branches[j];for(let k=0;k<4;k++){const p=mix(a,b,.30+.21*k),az=phi+j*2+k*2.4;leaf(palette(sp,k%3),p,[Math.cos(az),.5,Math.sin(az)],.025+.012*r(),.0045,false,.3,.003);}}continue;}
        // Les petits volumes intérieurs ombrés relient les bouquets, les limbes
        // individuels cassent leur silhouette ; pas de sphère globale de feuillage.
        const c1=add(end,[-x*.04,-h*.23,-z*.04]),c2=add(lateral,[0,-.045,0]);
        crown(core(),c1,.139+.026*r(),h*.19+.028,.13+.035*r(),phase,4,r);
        crown(core(),c2,.102+.035*r(),.067+.022*r(),.10+.025*r(),phase+.54,4,r);
        // Feuilles alternes du sommet aux rameaux bas, deux dimensions de limbes.
        for(let j=0;j<10;j++){const k=j<6?0:1,local=k?j-6:j,count=k?4:6,centre=k?c2:c1;
          const az=phase+local*TAU/count+(r()-.5)*.48,dx=Math.cos(az),dz=Math.sin(az);
          const p=add(centre,[dx*(k?.040:.053),(.018+.035*r())*(local%2?1:-.4),dz*(k?.040:.053)]);
          const small=j%2===0, len=(sp?.148:.176)*(.81+.43*r())*(small?.88:1),width=len*(sp?.47:.28),rise=(r()-.35)*.80;
          leaf(palette(sp,(j+Math.floor(r()*3))%3),p,[dx,rise,dz],len,width,!!sp,(r()-.5)*1.15,sp?.0045:.0035,small);
        }
        if(saison==='printemps'&&i<12)leaf(piece('chatons',27,[.48,.39,.17]),mix(mid,lateral,.84),[x,.8,z],.044,.009,false,.5,.006);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
