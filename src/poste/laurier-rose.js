(function(B){'use strict';B.poste=B.poste||{};
  // Nerium oleander : arbuste persistant, architecture en vase, verticilles de trois.
  // Mètres, y vertical. Volumes fermés, couleurs en espace linéaire.
  const TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const radial=a=>[Math.cos(a),0,Math.sin(a)];
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 48;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  function frame(d){const w=unit(d),u=unit(cross(Math.abs(w[1])>.94?[1,0,0]:[0,1,0],w));return [u,cross(w,u)];}
  // Normales moyennées par angle, jamais entre organes indépendants.
  function mesh(p,V,F,orient=true){
    const c=mul(V.reduce(add,[0,0,0]),1/V.length),N=V.map(()=>[0,0,0]);
    const faces=F.map(f=>{let [a,b,d]=f;let n=cross(sub(V[b],V[a]),sub(V[d],V[a]));
      if(orient&&dot(n,sub(V[a],c))<0){[b,d]=[d,b];n=mul(n,-1);}
      n=unit(n);const ids=[a,b,d];
      for(let j=0;j<3;j++){const i=ids[j],u=sub(V[ids[(j+1)%3]],V[i]),v=sub(V[ids[(j+2)%3]],V[i]);N[i]=add(N[i],mul(n,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));}
      return {ids,n};});
    const ns=N.map(n=>Math.hypot(...n)>1e-12?unit(n):[0,1,0]);
    for(const {ids,n} of faces)p.tri.push([...ids.map(i=>V[i]),...ids.map(i=>dot(ns[i],n)>1e-7?ns[i]:n)]);
  }
  function stem(p,points,radii,phase,sol=false){
    const V=[],F=[],ref=frame(sub(points[points.length-1],points[0]))[0];
    for(let k=0;k<points.length;k++){
      const d=sub(points[Math.min(k+1,points.length-1)],points[Math.max(0,k-1)]);
      const w=sol&&k===0?[0,1,0]:unit(d),u=unit(sub(ref,mul(w,dot(ref,w)))),v=cross(w,u);
      for(let j=0;j<3;j++){const a=phase+j*TAU/3;V.push(add(points[k],add(mul(u,radii[k]*Math.cos(a)),mul(v,radii[k]*Math.sin(a)))));}
    }
    F.push([0,2,1]);const last=V.length-3;F.push([last,last+1,last+2]);
    for(let k=0;k<points.length-1;k++)for(let j=0;j<3;j++){
      const a=k*3+j,b=k*3+(j+1)%3;F.push([a,b,b+3],[a,b+3,a+3]);
    }
    // Les anneaux ont la même orientation autour de l'axe du rameau.
    mesh(p,V,F,false);
  }
  // Limbe lancéolé à nervure saillante : section en losange, aucune carte alpha.
  function leaf(p,a,b,width,ridge,roll,low=false){
    const d=unit(sub(b,a));let [u,v]=frame(d);
    const side=add(mul(u,Math.cos(roll)),mul(v,Math.sin(roll))),up=cross(d,side);
    const m=add(mix(a,b,.44),mul(up,ridge*.6));
    if(low){mesh(p,[a,b,add(m,mul(side,width)),add(m,add(mul(side,-width),mul(up,ridge)))],[[0,1,2],[0,3,1],[0,2,3],[1,3,2]]);return;}
    const V=[a,b,add(m,mul(side,width)),add(m,mul(up,ridge)),add(m,mul(side,-width)),add(m,mul(up,-ridge*.45))];
    const F=[];for(let j=0;j<4;j++){const k=2+j,l=2+(j+1)%4;F.push([0,k,l],[1,l,k]);}mesh(p,V,F);
  }
  // Corolle à cinq lobes en hélice : 15 points périphériques, gorge creuse.
  function flower(p,heart,a,d,r,phase,low){
    const w=unit(d),[u,v]=frame(w);
    const rim=(angle,radius,h)=>add(a,add(mul(w,h),add(mul(u,Math.cos(angle)*radius),mul(v,Math.sin(angle)*radius))));
    if(low){const V=[rim(0,0,.019),rim(0,0,-.008)],F=[];for(let j=0;j<5;j++)V.push(rim(phase+j*TAU/5,r*1.65,.022));for(let j=0;j<5;j++){const k=j+2,l=2+(j+1)%5;F.push([0,k,l],[1,l,k]);}mesh(p,V,F,false);return;}
    const V=[rim(0,0,.002),rim(0,0,-.005)],F=[];
    for(let j=0;j<5;j++){
      const t=phase+j*TAU/5;
      V.push(rim(t-.50,r*.37,r*.20),rim(t-.15,r*.97,r*.32),rim(t+.43,r,r*.44));
    }
    for(let j=0;j<15;j++){const k=j+2,l=2+(j+1)%15;F.push([0,k,l],[1,l,k]);}
    mesh(p,V,F,false);
    leaf(heart,add(a,mul(w,-.004)),add(a,mul(w,.014)),r*.15,r*.07,phase,true);
  }
  const placement={recul:[.9,5],pas:3.4,souplesse:.52,rayon:1.9,raccord:0};
  B.poste['laurier-rose']={placement,creer(options){
    const o=options&&typeof options==='object'?options:{},g=seed(o.graine),low=o.niveau===1;
    const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
    const vent=Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
    const r=(f,i)=>rng(g^Math.imul(f,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
    const pieces=[],table=Object.create(null);
    const palette={bois:[26,[.125,.083,.045]],rameau:[27,[.105,.157,.057]],
      feuille0:[27,[.047,.098,.035]],feuille1:[27,[.072,.141,.047]],feuille2:[27,[.116,.196,.073]],
      rose0:[27,[.78,.18,.33]],rose1:[27,[.93,.36,.51]],rose2:[27,[.68,.105,.23]],
      gorge:[27,[.82,.48,.19]],gousse:[26,[.23,.139,.074]]};
    function piece(n){if(!table[n]){const [mat,col]=palette[n];let c=col.slice();
      if(n.startsWith('feuille')){const f=saison==='printemps'?1.11:saison==='hiver'?.78:saison==='automne'?.91:1;c=[c[0]*f,c[1]*f,c[2]*(saison==='hiver'?.86:f)];}
      table[n]={nom:'poste-laurier-rose-'+n,tri:[],mat,couleur:c,groupe:'laurier-rose'};pieces.push(table[n]);}return table[n];}
    const bend=p=>[p[0]+vent*.23*(p[1]/3)**2,p[1],p[2]+vent*.055*(p[1]/3)**2];
    const angle0=r(1,0)()*TAU;
    const heads=[];
    for(let i=0;i<12;i++){
      const a=r(2,i),az=angle0+i*2.39996323+.38*(a()-.5),d=radial(az);
      const radius=.24+.81*Math.sqrt((i+.5)/12),h=2.89-.44*(i/11)+.16*(a()-.5);
      const root=mul(d,.09+.23*a()),mid=add(mul(d,radius*.52),[.035,h*.45,0]);
      const top=[radius*d[0]*.85,h,radius*d[2]*1.12];
      const at=t=>low?mix(root,top,t):t<.45?mix(root,mid,t/.45):mix(mid,top,(t-.45)/.55);
      const main=[root,mid,top].map(bend);
      if(low){const V=[main[2]],F=[[1,3,2],[0,2,3],[0,3,1],[0,1,2]];for(let j=0;j<3;j++)V.push(add(main[0],mul(radial(az+j*TAU/3),.023)));mesh(piece('bois'),V,F);}else {stem(piece('bois'),main.slice(0,2),[.025,.011],az,true);stem(piece('rameau'),main.slice(1),[.011,.0035],az);}
      heads.push({p:top,az,i,primary:true});
      // Verticilles non alignés, limbes vers la lumière, pointes retombantes.
      function whorl(base,axis,k,id,coarse=false){
        const q=r(3,id),[u,v]=frame(axis),phase=q()*TAU;
        for(let j=0;j<3;j++){
          const ang=phase+j*TAU/3,dir=add(mul(u,Math.cos(ang)),mul(v,Math.sin(ang)));
          const length=(.23+.11*q()),delta=add(mul(dir,length),mul(unit(axis),length*(.26+.40*q())));
          delta[1]-=.035+.035*q();
          const end=add(base,delta),name='feuille'+((i+k+j)%3);
          leaf(piece(name),bend(base),bend(end),(.020+.013*q()),coarse?.005:.0038,1.9*(q()-.5),coarse);
        }
      }
      if(low){
        // Sept lames en éventail par tige ; la silhouette reste ajourée à distance.
        const q=r(4,i);for(let k=0;k<7;k++){
          const t=.27+.115*k,base=at(t),ang=az+(k%3-1)*(.85+q()*.95)+.55*(q()-.5);
          const end=add(base,add(mul(radial(ang),.32+.18*q()),[0,.10+.18*q(),0]));
          leaf(piece('feuille'+(i+k)%3),bend(base),bend(end),.075+.047*q(),.020,1.5*(q()-.5),true);
        }
      }else{
        for(let k=0;k<6;k++)whorl(at(.24+.145*k),sub(top,mid),k,i*24+k,k!==5);
      }
      for(let j=0;j<2;j++){
        const q=r(5,i*2+j),t=.34+j*.29+.05*q(),base=at(t),ang=az+(j?1:-1)*(.55+.55*q());
        const end=add(base,add(mul(radial(ang),.32+.21*q()),[0,.55+.18*q(),0]));
        if(!low){stem(piece('rameau'),[bend(base),bend(end)],[.007,.002],ang);
          for(let k=0;k<4;k++)whorl(mix(base,end,.18+.25*k),sub(end,base),k+2,i*24+7+j*5+k,k!==3);}
        if(j===1)heads.push({p:end,az:ang,i,primary:false});
      }
    }
    const blooms=saison==='ete'?30:saison==='printemps'?20:saison==='automne'?16:0;
    const count=low?Math.min(saison==='automne'?5:6,blooms):blooms;
    for(let i=0;i<count;i++){
      const h=low?heads[2*((i*5)%12)]:heads[(Math.floor(i/3)*5)%heads.length],q=r(6,i),a=h.az+q()*TAU;
      const offset=add(mul(radial(a),.052+.065*q()),[0,.017+.040*q(),0]);
      const pos=low?h.p:add(h.p,offset),dir=add(mul(radial(a),.55+.63*q()),[0,.75,0]);
      const size=.045+.013*q();
      if(!low)leaf(piece('rameau'),bend(h.p),bend(pos),.0025,.0018,a,true);
      flower(piece('rose'+i%3),low?null:piece('gorge'),bend(pos),dir,size,q()*TAU,low);
    }
    // Les follicules secs du laurier-rose vont par deux, jamais en baies.
    if(saison==='automne'||saison==='hiver'){
      const n=low?(saison==='hiver'?8:3):(saison==='hiver'?12:8);
      for(let i=0;i<n;i++){
        const h=low?heads[2*((i*5+3)%12)]:heads[(i*5+3)%heads.length],q=r(7,i);
        for(const sign of (low?[1]:[-1,1])){
          const end=add(h.p,add(mul(radial(h.az+sign*.32),.12+.05*q()),[0,-.045-.07*q(),0]));
          leaf(piece('gousse'),bend(h.p),bend(end),low?.018:.007,.004,0,low);
        }
      }
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
