(function(B){'use strict';B.poste=B.poste||{};
  const N='bouleau-or-d', T=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const dir=a=>[Math.cos(a),0,Math.sin(a)];
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 547;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Surfaces fermées, normales pondérées par angle, pli dur seulement si nécessaire.
  function mesh(p,vs,fs){const ns=vs.map(()=>[0,0,0]);const fn=[];
    for(const f of fs){const [a,b,c]=f.map(i=>vs[i]), n=unit(cross(sub(b,a),sub(c,a)));fn.push(n);
      for(let j=0;j<3;j++){const k=f[j],u=sub(vs[f[(j+1)%3]],vs[k]),v=sub(vs[f[(j+2)%3]],vs[k]);ns[k]=add(ns[k],mul(n,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));}}
    const smooth=ns.map(unit);fs.forEach((f,i)=>p.tri.push([...f.map(j=>vs[j]),...f.map(j=>dot(smooth[j],fn[i])>1e-6?smooth[j]:fn[i])]));}
  function tube(p,cs,rs,n,vertical=false,phase=0){const vs=[],fs=[];
    for(let k=0;k<cs.length;k++){const w=vertical?[0,1,0]:unit(sub(cs[Math.min(k+1,cs.length-1)],cs[Math.max(0,k-1)]));
      const u=unit(cross(w,Math.abs(w[0])<.9?[1,0,0]:[0,0,1])),v=cross(w,u);
      for(let j=0;j<n;j++){const a=j*T/n+phase,rr=rs[k];vs.push(add(cs[k],add(mul(u,rr*Math.cos(a)),mul(v,rr*Math.sin(a)))));}}
    for(let k=0;k<cs.length-1;k++)for(let j=0;j<n;j++){const a=k*n+j,b=k*n+(j+1)%n;fs.push([a,b,b+n],[a,b+n,a+n]);}
    for(let j=1;j<n-1;j++){const k=(cs.length-1)*n;fs.push([0,j+1,j],[k,k+j,k+j+1]);}mesh(p,vs,fs);return vs;}
  function tetra(p,vs){const c=mul(vs.reduce(add,[0,0,0]),.25),fs=[[0,1,2],[0,3,1],[0,2,3],[1,3,2]];
    for(const f of fs){const [a,b,d]=f.map(i=>vs[i]);if(dot(cross(sub(b,a),sub(d,a)),sub(a,c))<0)[f[1],f[2]]=[f[2],f[1]];}mesh(p,vs,fs);}
  function leaf(p,a,u,v,n,l,w){const mid=add(a,mul(u,l*.43));tetra(p,[a,add(mid,add(mul(v,-w*.49),mul(n,l*.038))),add(a,mul(u,l)),add(mid,add(mul(v,w*.46),mul(n,l*.055)))]);}
  function shoot(p,a,b){const w=unit(sub(b,a)),u=unit(cross(w,Math.abs(w[1])<.9?[0,1,0]:[1,0,0])),v=cross(w,u);
    tetra(p,[b,...[0,1,2].map(j=>add(a,add(mul(u,.002*Math.cos(j*T/3)),mul(v,.002*Math.sin(j*T/3))))) ]);}
  const palettes={automne:[[.15,.096,.016],[.36,.22,.025],[.62,.36,.06],[.022,.031,.007]],
    printemps:[[.085,.14,.026],[.15,.24,.045],[.26,.36,.075],[.044,.074,.014]],
    ete:[[.036,.075,.014],[.064,.115,.022],[.11,.18,.035],[.022,.043,.009]]};
  B.poste[N]={placement:{recul:[2.8,12],pas:5.7,souplesse:.52,rayon:4.8,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{}, lod=o.niveau===2?2:o.niveau===1?1:0, s=seed(o.graine);
    const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
    const vent=typeof o.vent==='number'&&Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
    const r=rng(s), rand=(f,i)=>rng(s^Math.imul(f,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
    const pieces=[], map=new Map();function part(n,c,m=26){if(!map.has(n)){const p={nom:'poste-'+N+'-'+n,tri:[],mat:m,couleur:c.slice(),groupe:N};map.set(n,p);pieces.push(p);}return map.get(n);}
    const white=part('tronc-blanc',[.61,.57,.49]), dark=part('tronc-lenticelles',[.025,.022,.018]),
      wood=part('charpente',[.105,.078,.052]), twig=part('rameaux',[.050,.036,.026]);
    const grey=lod===0?part('tronc-patine',[.27,.25,.20]):dark;
    const a0=r()*T,lean=dir(a0), bend=dir(a0+1.7), phase=r()*T;
    const center=y=>add([0,y,0],add(mul(lean,.72*(y/13)**1.7),mul(bend,.17*Math.sin(y*.57)*(y/13))));
    const radius=y=>.205*(1-y/13)**.72+.012+.065*Math.exp(-y*2.7);
    const ys=lod===0?[0,.16,.42,.8,1.3,2,3,4,5,6.1,7.2,8.4,9.5,10.6,11.7,12.5,13]:lod===1?[0,.5,2,4,6,8,10,12,13]:[0,3,6,9,13];
    const sides=[14,8,5][lod], rings=tube(white,ys.map(center),ys.map(radius),sides,true,phase);
    function surf(y,a){let k=0;while(k<ys.length-2&&ys[k+1]<y)k++;const f=(y-ys[k])/(ys[k+1]-ys[k]);
      const t=((a-phase)%T+T)%T/T*sides,j=Math.floor(t),q=t-j;
      const ring=i=>mix(rings[i*sides+j],rings[i*sides+(j+1)%sides],q);return mix(ring(k),ring(k+1),f);}
    // Lentilles subhorizontales, fissures basses et lambeaux de papier irréguliers.
    const markCount=[65,22,6][lod];
    for(let i=0;i<markCount;i++){const rr=rand(1,i), y=.12+11.8*Math.pow(rr(),1.7), a=rr()*T, c=center(y);
      const A=surf(y,a), n=unit(sub(A,c));
      const ang=.45+1.1*rr(), h=(.025+.055*rr())*(i%7===0?2.3:1), relief=.011+.013*rr();
      const rim=[[-.5,0],[-.32,-.5],[.30,-.31],[.5,.03],[.22,.5],[-.25,.36]];
      const vs=rim.map(([u,v])=>{const yy=Math.max(.012,y+v*h),aa=a+u*ang,p=surf(yy,aa);return add(p,mul(unit(sub(p,center(yy))),.007));});
      vs.push(add(A,mul(n,relief)),add(A,mul(n,-.008)));const fs=[];
      for(let j=0;j<6;j++){const k=(j+1)%6;fs.push([6,j,k],[7,k,j]);}mesh(i%5===0?grey:dark,vs,fs);}
    // Empattement discret, écorce plus sombre et racines à fleur de sol.
    if(lod<2)for(let i=0;i<(lod===0?5:3);i++){const d=dir(a0+i*T/5),a=add(center(.26),mul(d,.13)),b=add(mul(d,.36),[0,.045,0]);tube(grey,[a,b],[.052,.018],4);}
    const leaves=saison==='hiver'?[]:palettes[saison].map((c,i)=>part('feuilles-'+i,c,27));
    for(let i=0;i<15;i++){
      if(lod===2&&i%5>=3)continue;
      const rr=rand(2,i), y=4.65+i*.49+.43*(rr()-.5), a=a0+i*2.39996323+.48*(rr()-.5), d=dir(a), side=dir(a+Math.PI/2);
      const span=(.65+2.0*Math.sin(Math.PI*(i+2)/17))*(.78+.42*rr());
      const root=center(y), b=add(root,add(mul(d,span*.35),[0,.50+.34*rr(),0])), c=add(root,add(mul(d,span*.73),add(mul(side,.18*(rr()-.5)),[0,.90+.33*rr(),0])));
      const tip=add(root,add(mul(d,span),[0,1.15+.16*rr(),0]));
      const br=.055*(1-i/22)*(.86+.25*rr());
      tube(wood,lod===0?[root,b,c,tip]:lod===1?[root,c,tip]:[root,tip],lod===0?[br,br*.7,br*.35,.004]:lod===1?[br,br*.35,.004]:[br,.009],[6,4,3][lod]);
      const count=[5,3,1][lod];
      for(let j=0;j<count;j++){
        const q=rand(3,i*5+j), f=lod===2?.75:.16+.17*j+.07*q(), anchor=lod===0?(f<.35?mix(root,b,f/.35):f<.73?mix(b,c,(f-.35)/.38):mix(c,tip,(f-.73)/.27)):lod===1?(f<.73?mix(root,c,f/.73):mix(c,tip,(f-.73)/.27)):mix(root,tip,f);
        const sign=j%2?1:-1, angle=a+sign*(.54+.8*q()), e=dir(angle), length=(.42+.85*q())*(1-.027*i), drop=(.60+1.15*q())*(1-.022*i);
        const end=add(anchor,add(mul(e,length),[vent*.23,-drop,0]));
        const p1=add(anchor,add(mul(e,length*.53),[vent*.06,.05+.25*q(),0])), p2=add(mix(p1,end,.53),mul(dir(angle+1.5),.19*(q()-.5)));
        const path=[anchor,p1,p2,end];
        tube(twig,lod===0?path:lod===1?[anchor,p1,end]:[anchor,end],lod===0?[.008,.005,.0027,.001]:lod===1?[.009,.005,.0013]:[.008,.0018],3);
        if(!leaves.length)continue;
        const nleaf=[30,8,6][lod], point=t=>lod===2?mix(anchor,end,t):t<.28?mix(anchor,p1,t/.28):lod===1?mix(p1,end,(t-.28)/.72):t<.62?mix(p1,p2,(t-.28)/.34):mix(p2,end,(t-.62)/.38);
        const sprays=[];
        if(lod===0)for(let k=0;k<5;k++){const a=point((k+.48+.22*q())/5), az=angle+(k%2?1:-1)*(.78+1.25*q()), d=dir(az), b=add(a,add(mul(d,.16+.28*q()),[0,-.14+.27*q(),0]));shoot(twig,a,b);sprays.push([a,b,az]);}
        for(let k=0;k<nleaf;k++){
          const z=rand(4,(i*5+j)*40+k), t=(k+.35+.3*z())/nleaf, sp=lod===0?sprays[Math.floor(k/6)]:null;
          const pos=sp?mix(sp[0],sp[1],(.8+k%6+.35*z())/6):point(t);
          const az=sp?sp[2]+(k%2?1:-1)*(.55+1.20*z()):angle+(k%3-1)*1.8+.65*(z()-.5), outward=dir(az);
          const u=unit(add(outward,[0,-.35+.85*z(),0])), v0=unit(cross(u,[0,1,0])), v=unit(add(mul(v0,.35+.65*z()),[0,.2+1.25*z(),0])), n=unit(cross(u,v)), vv=cross(n,u);
          const l=lod===0?.105+.065*z():lod===1?.18+.14*z():.38+.25*z(), w=l*(.85+.22*z());
          const color=z(), index=color<.18?0:color<.55?1:color<.95?2:3;
          leaf(leaves[index],pos,u,vv,n,l,w);
        }
      }
    }
    return pieces.filter(p=>p.tri.length);
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
