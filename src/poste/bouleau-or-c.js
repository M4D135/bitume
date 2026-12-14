(function(B){'use strict';B.poste=B.poste||{};
  // Bouleau verruqueux : fût de papier, lenticelles saillantes, cascades de rameaux.
  const NOM='bouleau-or-c', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 454;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  const saisons={
    automne:[[.150,.096,.016],[.43,.245,.023],[.62,.36,.06],[.24,.24,.035],[.34,.145,.025]],
    printemps:[[.073,.18,.032],[.19,.33,.06],[.34,.48,.10],[.10,.23,.04],[.23,.38,.085]],
    ete:[[.028,.085,.013],[.057,.145,.022],[.13,.24,.045],[.040,.11,.015],[.085,.18,.025]]
  };
  // Les peaux fermées gardent leurs normales aux plis et lissent les flancs.
  function mesh(p,V,F){
    const ns=V.map(()=>[0,0,0]), faces=[];
    for(let ids of F){let [a,b,d]=ids;let n=cross(sub(V[b],V[a]),sub(V[d],V[a]));
      n=unit(n);faces.push([ids,n]);
      for(let j=0;j<3;j++){const i=ids[j],u=sub(V[ids[(j+1)%3]],V[i]),v=sub(V[ids[(j+2)%3]],V[i]);
        ns[i]=add(ns[i],mul(n,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));}
    }
    const N=ns.map(n=>Math.hypot(...n)>1e-14?unit(n):[0,1,0]);
    for(const [ids,n] of faces)p.tri.push([...ids.map(i=>V[i]),...ids.map(i=>dot(N[i],n)>1e-7?N[i]:n)]);
  }
  function tube(p,centres,rs,n,ref,phase=0,bruit=0,horiz=false){
    const V=[],F=[], m=centres.length;
    for(let j=0;j<m;j++){
      const w=horiz?[0,1,0]:unit(sub(centres[Math.min(j+1,m-1)],centres[Math.max(0,j-1)]));
      const u=unit(cross(ref,w)),v=cross(w,u);
      for(let i=0;i<n;i++){
        const a=phase+i*TAU/n, r=rs[j]*(1+bruit*(.62*Math.sin(5*a+.28*j)+.38*Math.cos(3*a-.45*j)));
        V.push(add(centres[j],add(mul(u,r*Math.cos(a)),mul(v,r*Math.sin(a)))));
      }
    }
    for(let j=0;j<m-1;j++)for(let i=0;i<n;i++){
      const a=j*n+i,b=j*n+(i+1)%n;F.push([a,b,b+n],[a,b+n,a+n]);}
    V.push(centres[0],centres[m-1]);
    for(let i=0;i<n;i++){const k=(i+1)%n;F.push([m*n,k,i],[m*n+1,(m-1)*n+i,(m-1)*n+k]);}
    mesh(p,V,F);return V;
  }
  // Limbe en petite coque : pointe, épaules dissymétriques, nervure bombée,
  // bord recourbé; deux dents supplémentaires sur les feuilles proches.
  function feuille(p,base,d,long,larg,angle,bombe,dents,r){
    const u=unit(cross(d,Math.abs(d[1])>.94?[1,0,0]:[0,1,0])),v=cross(d,u);
    const a=add(mul(u,Math.cos(angle)),mul(v,Math.sin(angle))), n=cross(d,a);
    const pt=(t,s,h)=>add(base,add(mul(d,t*long),add(mul(a,s*larg),mul(n,h*long))));
    const V=[pt(0,0,0),pt(.33,-.51,0)];
    if(dents)V.push(pt(.64,-.31,-.025));
    V.push(pt(1,0,-.12-r()*.06));
    if(dents)V.push(pt(.59,.34,-.03));
    V.push(pt(.38,.47,-.018));
    const k=V.length;V.push(pt(.40,.012,bombe),pt(.40,.012,bombe*.27-.016));
    const F=[];for(let i=0;i<k;i++){let j=(i+1)%k;F.push([k,i,j],[k+1,j,i]);}mesh(p,V,F);
  }
  B.poste[NOM]={placement:{recul:[3.8,12],pas:6.6,souplesse:.72,rayon:4.6,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), L=o.niveau===2?2:o.niveau===1?1:0;
      const saison=Object.prototype.hasOwnProperty.call(saisons,o.saison)?o.saison:o.saison==='hiver'?'hiver':'automne';
      const vent=Number.isFinite(o.vent)?clamp(o.vent,-1,1):0, pieces=[], map=Object.create(null);
      const r=(f,i)=>rng(s^Math.imul(f,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
      const piece=(nom,mat,couleur)=>map[nom]||(pieces.push(map[nom]={nom:'poste-'+NOM+'-'+nom,mat,couleur:couleur.slice(),groupe:NOM,tri:[]}),map[nom]);
      const tronc=piece('tronc',26,[.70,.65,.56]), bois=piece('rameaux',26,[.073,.045,.027]);
      const charpente=piece('branches',26,[.20,.17,.13]);
      const rr=r(1,0), phi=rr()*TAU, bx=(rr()-.5)*.8,bz=(rr()-.5)*.8;
      const axe=y=>{let t=y/13;return [bx*t+.19*Math.sin(t*5+phi)*t+.19*vent*t*t,y,bz*t+.15*Math.sin(t*7+phi)*t];};
      const rayon=y=>.195*Math.pow(Math.max(0,1-y/13),.79)+.009+.09*Math.exp(-y/.32);
      const m=[23,12,5][L], n=[16,10,6][L], C=[],R=[];
      for(let j=0;j<m;j++){const y=13*j/(m-1);C.push(axe(y));R.push(rayon(y));}
      const V=tube(tronc,C,R,n,[0,0,1],phi,.085,true);
      // Coordonnées sur la surface polygonale elle-même, pas sur un cylindre flottant.
      function peau(y,a,relief){const t=clamp(y/13*(m-1),0,m-1),j=Math.min(m-2,Math.floor(t));
        const f=t-j,ang=((a-phi)%TAU+TAU)%TAU*n/TAU,k=Math.floor(ang),g=ang-k;
        const q=mix(mix(V[j*n+k],V[j*n+(k+1)%n],g),mix(V[(j+1)*n+k],V[(j+1)*n+(k+1)%n],g),f);
        const out=unit(sub(q,axe(y)));return add(q,mul(out,relief));}
      const noir=piece('lenticelles-noires',26,[.026,.022,.018]);
      const gris=piece('ecorce-decollee',26,[.33,.30,.24]);
      const marques=[85,15,4][L];
      for(let i=0;i<marques;i++){
        const a=r(2,i), y=i<18&&L===0?.12+1.50*a():.12+11.4*Math.pow(a(),1.34), ang=a()*TAU;
        const largeur=(.25+a()*.79)*(L===2?1.5:1), h=(y<1.6?.075+.17*a():.025+.075*a())*(L===2?1.6:1);
        const q=[peau(y,ang-largeur,-.002),peau(y+h*(.6+a()*.4),ang-largeur*.28,-.001),
          peau(y+h*.35,ang+largeur,-.002),peau(Math.max(.02,y-h*.51),ang+largeur*.22,-.002),
          peau(y+h*.12,ang,.006+.012*a()),peau(y+h*.12,ang,-.012)];
        const F=[];for(let k=0;k<4;k++)F.push([4,(k+1)%4,k],[5,k,(k+1)%4]);
        mesh(i%5===1?gris:noir,q,F);
      }
      // Les mêmes attaches et angles existent aux trois niveaux. Les étages
      // ne sont pas circulaires : chaque branche a sa propre longueur et torsion.
      const feuilles=saison==='hiver'?null:saisons[saison];
      const fp=k=>piece('feuille-'+k,27,feuilles[k]);
      const chaton=(p,a,b,w,rr)=>feuille(p,a,unit(sub(b,a)),Math.hypot(...sub(b,a)),w,rr()*TAU,.14,false,rr);
      for(let i=0;i<20;i++){
        const a=r(3,i), t=i/19, y=3.75+8.50*t+.50*(a()-.5), az=phi+i*2.39996323+.66*(a()-.5);
        const dir=[Math.cos(az),0,Math.sin(az)], side=[-dir[2],0,dir[0]], base=axe(y);
        const env=Math.pow(Math.sin(Math.PI*(.17+.80*t)),.87), len=(1.34+1.12*a())*env+.26;
        const rise=.52+.90*a(), mid=add(base,add(mul(dir,len*.49),add(mul(side,len*.18*(a()-.5)),[0,Math.min(rise*.82,12.76-y),0])));
        const tip=add(base,add(mul(dir,len),add(mul(side,len*.40*(a()-.5)),[0,Math.min(rise,12.83-y),0])));
        const rad=.055*(1-.65*t)*(.75+.48*a());
        if(L===0)tube(charpente,[base,mid,tip],[rad,rad*.53,.008],5,side,.3,.06);
        if(L===1)tube(charpente,[base,tip],[rad,.007],3,side,.3);
        if(L===2&&i%3===0)tube(charpente,[base,tip],[rad,.008],3,side,.3);
        // Quelques petites pousses latérales près du bois, entre les rideaux.
        if(feuilles&&L<2){const f=r(6,i), nb=L===0?4:1;
          for(let k=0;k<nb;k++){const t=.35+.55*(k+f())/nb, p=L===1?mix(base,tip,t):t<.5?mix(base,mid,t*2):mix(mid,tip,(t-.5)*2);
            const d=unit(add(mul(side,(k%2?1:-1)*(.6+.4*f())),add(mul(dir,.45),[0,-.3-.45*f(),0])));
            const l=(.16+.11*f())*(L===1?2.3:1);
            feuille(fp((i+k)%5),p,d,l,l*.67,f()*TAU,.085,false,f);
          }
        }
        // Trois rideaux par charpentière : montée brève puis chute libre.
        for(let j=0;j<3;j++){
          const b=r(4,i*3+j), u=.34+j*.30, att=L===1?mix(base,tip,u):u<.5?mix(base,mid,u*2):mix(mid,tip,(u-.5)*2);
          const sign=j%2===0?1:-1, ext=.31+.44*b(), chute=.65+.95*b();
          const q=add(att,add(mul(dir,ext*.65),add(mul(side,sign*(.20+.40*b())),[0,Math.min(.13+.18*b(),12.87-att[1]),0])));
          const fin=add(q,add(mul(dir,.25+.28*b()),add(mul(side,sign*.15),[.11*vent,-chute,0])));
          const coude=add(mix(q,fin,.47),add(mul(dir,.10+.13*b()),mul(side,sign*.08)));
          if(L===0)tube(bois,[att,q,coude,fin],[.009,.0058,.0038,.0018],3,side,.1);
          else if(L===1)tube(bois,[att,fin],[.012,.003],3,side,.1);
          if(!feuilles)continue;
          if(L===2&&j===1)continue;
          const nb=L===0?18:L===1?3:1;
          for(let k=0;k<nb;k++){
            const f=r(5,((i*3+j)*18+k)), v=L===0?(Math.floor(k/3)+.21+.53*f())/6:(k+.4+.3*f())/nb;
            const attache=L===1?mix(att,fin,v):v<.20?mix(att,q,v/.20):v<.56?mix(q,coude,(v-.20)/.36):mix(coude,fin,(v-.56)/.44);
            const sig=(k+j)%2===0?1:-1;
            const leafAz=az+sig*(.35+1.75*f())+.75*(f()-.5);
            const d=unit([Math.cos(leafAz),-.18-.85*f(),Math.sin(leafAz)]);
            const splay=L===0?.005+.040*f():L===1?.005+.04*f():.08+.20*f();
            const pied=add(attache,add(mul(side,sig*splay),mul(dir,.035*(f()-.5))));
            const taille=(.155+.125*f())*[1,2.25,4.1][L], largeur=taille*(.64+.17*f());
            // Les teintes d'ombre dominent les rameaux intérieurs.
            const chance=f(), color=chance<.20?0:chance<.50?1:chance<.79?2:chance<.91?3:4;
            feuille(fp(color),pied,d,taille,largeur,f()*TAU,L===2?.18:.058+.065*f(),L===0&&k%5===0,f);
          }
          if(L<2&&(L===0||i%4===0)&&j===0&&(saison==='printemps'||saison==='ete'||(saison==='automne'&&i%5===0))){
            const c=piece('chatons',27,saison==='printemps'?[.29,.21,.045]:saison==='ete'?[.13,.17,.035]:[.16,.085,.03]);
            const p=L===1?mix(att,fin,.25):q;
            chaton(c,p,add(p,[.02,-.10-.045*b(),.01]),.027,b);
          }
        }
      }
      return pieces.filter(p=>p.tri.length);
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
