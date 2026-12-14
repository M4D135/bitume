(function(B){'use strict';B.poste=B.poste||{};
  const NOM='fougere-rousse-e', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Lamelles minces sans texture : les deux faces ont des normales opposées.
  // Les crans du contour et le pli de la nervure sont de vrais sommets.
  function mesh(piece,p,faces,double){
    const accum=p.map(()=>[0,0,0]);
    const ns=faces.map(f=>{const n=cross(sub(p[f[1]],p[f[0]]),sub(p[f[2]],p[f[0]]));
      const u=unit(n);for(const j of f)accum[j]=add(accum[j],u);return u;});
    const smooth=accum.map(unit);
    faces.forEach((f,i)=>{const a=f.map(j=>p[j]), n=f.map(j=>dot(smooth[j],ns[i])>1e-5?smooth[j]:ns[i]);
      piece.tri.push([...a,...n]);if(double)piece.tri.push([a[0],a[2],a[1],mul(n[0],-1),mul(n[2],-1),mul(n[1],-1)]);});
  }
  function pinna(piece,base,u,v,len,w,curl,detail,flip){
    let normal=unit(cross(u,v));if(normal[1]<0)normal=mul(normal,-1);
    const point=(s,k)=>add(base,add(mul(u,len*s),add(mul(v,w*k*flip),mul(normal,curl*s*s-.18*w*Math.abs(k)))));
    if(detail===0){mesh(piece,[point(0,0),point(.38,-1),point(1,0)],[[0,1,2]],true);return;}
    if(detail===-2){mesh(piece,[point(0,0),point(.55,-1),point(1,.63)],[[0,1,2]],true);return;}
    if(detail===-1){mesh(piece,[point(0,0),point(.32,-1),point(1,.08),point(.48,.84)],[[0,1,3],[1,2,3]],true);return;}
    // Une encoche en V sépare deux lobes, y compris au niveau économique.
    const p=[point(0,0),point(.20,-1),point(.40,-.16),point(1,.08),point(.52,.88)];
    if(detail===2){p.splice(3,0,point(.64,-.83));mesh(piece,p,[[5,0,1],[5,1,2],[5,2,3],[5,3,4]],true);}
    else mesh(piece,p,[[4,0,1],[4,1,2],[4,2,3]],true);
  }
  function rachis(piece,path,side,loin){
    if(loin){const a=path(0),b=path(.56),c=path(1);mesh(piece,[a,add(b,mul(side,.0032)),c,add(b,mul(side,-.0032))],[[0,1,3],[1,2,3]],true);return;}
    const p=[],f=[], ts=[0,.24,.53,.80];
    ts.forEach((t,j)=>{const c=path(t),axis=j===0?[0,1,0]:unit(sub(path(t+.01),path(t-.01)));
      const s=unit(cross(cross(axis,side),axis)), n=cross(axis,s),r=.0042*(1-.83*t);
      for(let k=0;k<3;k++){const a=k*TAU/3;p.push(add(c,add(mul(s,r*Math.cos(a)),mul(n,r*Math.sin(a)))));}});
    f.push([0,2,1]);for(let j=0;j<3;j++)for(let k=0;k<3;k++){const a=j*3+k,b=j*3+(k+1)%3;f.push([a,b,b+3],[a,b+3,a+3]);}
    p.push(path(1));for(let k=0;k<3;k++)f.push([9+k,9+(k+1)%3,12]);mesh(piece,p,f,false);
  }
  // Vert au cœur, olive puis cuivre, sans albédo saturé (RGB linéaire).
  const PALETTES={
    automne:[[.058,.075,.017],[.040,.066,.013],[.087,.105,.021],[.154,.114,.028],[.263,.117,.028],[.385,.200,.041]],
    printemps:[[.073,.110,.026],[.061,.132,.025],[.095,.177,.034],[.141,.223,.048],[.176,.249,.056],[.225,.285,.073]],
    ete:[[.046,.080,.016],[.029,.077,.012],[.051,.109,.020],[.077,.140,.028],[.105,.157,.034],[.131,.181,.039]],
    hiver:[[.055,.035,.017],[.072,.048,.018],[.101,.061,.024],[.148,.079,.031],[.205,.108,.042],[.267,.154,.064]]
  };
  B.poste[NOM]={placement:{recul:[.55,3.8],pas:1.55,souplesse:.62,rayon:1.02,raccord:0},
    creer(options){const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,g=seed(o.graine);
      const saison=Object.hasOwn(PALETTES,o.saison)?o.saison:'automne',palette=PALETTES[saison];
      const vent=Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
      const pieces=[],cache={};const piece=(i)=>{if(!cache[i]){cache[i]={nom:'poste-'+NOM+'-'+['rachis','coeur','olive','transition','cuivre','pointe'][i],tri:[],mat:i===0?18.125:27,couleur:palette[i].slice(),groupe:NOM};pieces.push(cache[i]);}return cache[i];};
      const rotation=rng(g)()*TAU;
      for(let i=0;i<10;i++){
        if(loin&&i===9)continue;
        const r=rng(g^Math.imul(i+1,0x9e3779b1)),inner=i>=6;
        const a=rotation+i*2.39996323+(r()-.5)*.51,d=[Math.cos(a),0,Math.sin(a)],side=[-d[2],0,d[0]];
        const R=inner?.47+.12*r():.66+.16*r(),H=(i===6?.8:inner?.66+.09*r():.47+.16*r())*(saison==='hiver'?.82:1);
        const root=mul(d,.014+.027*r()), sway=(r()-.5)*.16,phase=(inner?.75:.81)+.06*r();
        const courbe=t=>{const y=H*Math.sin(Math.PI*phase*t);return add(root,add(mul(d,R*Math.pow(t,1.52)),add(mul(side,sway*t*t),[vent*.07*t*t,y,0])));};
        const noeuds=loin?[0,.56,1]:[0,.24,.53,.80,1],pts=noeuds.map(courbe);
        const path=t=>{let k=0;while(k<noeuds.length-2&&t>noeuds[k+1])k++;return mix(pts[k],pts[k+1],(t-noeuds[k])/(noeuds[k+1]-noeuds[k]));};
        rachis(piece(0),path,side,loin);
        const ts=loin?[.24,.49,.73]:[.14,.23,.33,.43,.53,.63,.73,.81,.88];
        ts.forEach((t,k)=>{for(const sign of [-1,1]){
          const q=t+(sign===1?.018:0)+(r()-.5)*.018,base=path(q),tan=unit(sub(path(q+.01),path(q-.01)));
          const lateral=unit(cross(cross(tan,side),tan));
          const u=unit(add(mul(lateral,sign),add(mul(tan,.12+.42*q),[0,-.10-.13*q,0])));
          const support=add(mul(tan,.70),mul(d,.30)),v0=unit(sub(support,mul(u,dot(support,u))));
          const twist=(r()-.5)*.65,v=add(mul(v0,Math.cos(twist)),mul(cross(u,v0),Math.sin(twist)));
          const envelope=Math.pow(Math.sin(Math.PI*(q-.07)/.98),.88)*(1-.25*q);
          const len=(inner?.205:.228)*envelope*(.84+.28*r())*(saison==='hiver'?.8:1),w=len*(.215+.048*r())*(loin?1.95:1);
          let couleur=q<.39?1:q<.55?2:q<.70?3:q<.84?4:5;
          if(inner&&q<.77)couleur=Math.max(1,couleur-1);
          if(!inner&&i%3===0&&q>.48)couleur=Math.min(5,couleur+1);
          pinna(piece(couleur),base,u,v,len,w,(-.045-.09*r())*len,loin?-2:k===2?2:k>=1&&k<=5?1:-1,sign);
        }});
        const t=.89,base=path(t),u=unit(sub(path(1),base)),v=unit(sub(side,mul(u,dot(side,u))));
        pinna(piece(inner?4:5),base,u,v,Math.hypot(...sub(path(1),base))*.99,.014,-.002,0,1);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
