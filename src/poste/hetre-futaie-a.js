(function(B){'use strict';B.poste=B.poste||{};
  // Hêtre de futaie : axes FERRO (x avant, y haut, z droite), couleurs linéaires.
  const NOM='hetre-futaie-a', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  const polar=(a,r,y)=>[Math.cos(a)*r,y,Math.sin(a)*r];
  function basis(w){const u=unit(cross(Math.abs(w[1])>.93?[1,0,0]:[0,1,0],w));return [u,cross(w,u)];}
  const normal=(a,b,c)=>unit(cross(sub(b,a),sub(c,a)));
  // Tubes à anneaux continus, bouchons plans, normales latérales lissées par angle.
  function tube(p,centres,rayons,n,phase,relief){
    const w=unit(sub(centres[centres.length-1],centres[0])),[u,v]=basis(w),pts=[],faces=[];
    for(let k=0;k<centres.length;k++)for(let j=0;j<n;j++){
      const a=phase+TAU*j/n,r=rayons[k]*(1+relief*(.56*Math.sin(3*a+.32*k)+.44*Math.cos(5*a-.2*k)));
      pts.push(add(centres[k],add(mul(u,r*Math.cos(a)),mul(v,r*Math.sin(a)))));
    }
    for(let k=0;k<centres.length-1;k++)for(let j=0;j<n;j++){
      const a=k*n+j,b=k*n+(j+1)%n;faces.push([a,b,b+n],[a,b+n,a+n]);
    }
    const acc=pts.map(()=>[0,0,0]);
    for(const f of faces){const nn=normal(...f.map(i=>pts[i]));for(let k=0;k<3;k++){
      const i=f[k],a=sub(pts[f[(k+1)%3]],pts[i]),b=sub(pts[f[(k+2)%3]],pts[i]);
      acc[i]=add(acc[i],mul(nn,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));}}
    const ns=acc.map(unit);
    for(const f of faces){const fn=normal(...f.map(i=>pts[i]));p.tri.push([...f.map(i=>pts[i]),...f.map(i=>dot(fn,ns[i])>1e-6?ns[i]:fn)]);}
    for(let j=0;j<n;j++){
      const k=(j+1)%n,m=pts.length-n;
      p.tri.push([centres[0],pts[k],pts[j],mul(w,-1),mul(w,-1),mul(w,-1)]);
      p.tri.push([centres[centres.length-1],pts[m+j],pts[m+k],w,w,w]);
    }
  }
  // Limbe fuselé, pli longitudinal et léger creux : deux faces réellement en volume.
  // A cette distance chaque limbe est un proxy de plusieurs petites feuilles.
  function limbe(p,c,d,roll,long,larg,loin){
    const [u,v]=basis(d),s=add(mul(u,Math.cos(roll)),mul(v,Math.sin(roll))),n=cross(d,s);
    const point=(x,y,z)=>add(c,add(mul(d,x*long),add(mul(s,y*larg),mul(n,z*long))));
    // Six points sur le contour ovale aigu du hêtre ; convexité calculée
    // directement pour éviter les faces inversées sur les limbes vrillés.
    const pts=loin?[point(-.48,0,0),point(.09,.5,.035),point(.52,0,-.10),point(-.06,-.5,-.025)]:[
      point(-.48,0,-.045),point(-.23,.43,.045),point(.19,.50,-.035),
      point(.52,0,-.12),point(.21,-.45,.025),point(-.24,-.38,-.035)];
    const centre=mul(pts.reduce(add,[0,0,0]),1/pts.length),fs=[];
    for(let i=0;i<pts.length;i++)for(let j=i+1;j<pts.length;j++)for(let k=j+1;k<pts.length;k++){
      const a=pts[i],b=pts[j],c=pts[k],nn=normal(a,b,c);let pos=false,neg=false;
      for(let m=0;m<pts.length;m++)if(m!==i&&m!==j&&m!==k){const h=dot(nn,sub(pts[m],a));if(h>1e-10)pos=true;else if(h< -1e-10)neg=true;}
      if(!(pos&&neg))fs.push([i,j,k]);
    }
    const acc=[pts.map(()=>[0,0,0]),pts.map(()=>[0,0,0])];
    const faces=fs.map(f=>{let [a,b,c]=f.map(i=>pts[i]),nn=normal(a,b,c);if(dot(nn,sub(a,centre))<0){f=[f[0],f[2],f[1]];nn=mul(nn,-1);}
      const cote=dot(nn,n)>0?0:1;for(const i of f)acc[cote][i]=add(acc[cote][i],nn);return [f,nn,cote];});
    for(const [f,nn,cote] of faces){const ns=f.map(i=>{const v=unit(acc[cote][i]);return dot(v,nn)>1e-6?v:nn;});p.tri.push([...f.map(i=>pts[i]),...ns]);}
  }
  const palettes={
    printemps:[[.043,.079,.014],[.086,.145,.024],[.16,.22,.037],[.22,.31,.053]],
    ete:[[.022,.031,.007],[.044,.073,.012],[.074,.12,.021],[.115,.17,.029]],
    automne:[[.022,.031,.007],[.075,.048,.012],[.150,.096,.016],[.36,.19,.031],[.62,.36,.06]],
    hiver:[[.061,.027,.009],[.115,.055,.018],[.19,.084,.026]]
  };
  B.poste[NOM]={placement:{recul:[4.5,16],pas:6.4,souplesse:.20,rayon:5.5,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},g=seed(o.graine),lod=o.niveau===1?1:o.niveau===2?2:0;
      const saison=typeof o.saison==='string'&&Object.prototype.hasOwnProperty.call(palettes,o.saison)?o.saison:'automne';
      const vent=Number.isFinite(o.vent)?clamp(o.vent,-1,1):0, pieces=[],par={};
      const piece=(nom,mat,couleur)=>par[nom]||(pieces.push(par[nom]={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM}),par[nom]);
      const tir=(i,j=0)=>rng(g^Math.imul(i+1,0x9e3779b1)^Math.imul(j+1,0x85ebca6b));
      const r=tir(0),phase=r()*TAU,dx=.12*(r()-.5),dz=.12*(r()-.5),ond=.16+.10*r();
      function axe(y){const t=y/20;return [dx*t+ond*Math.sin(t*5.2)*t+.12*t*t,y,dz*t-.14*Math.sin(t*4.4)*t+vent*.12*t*t];}
      const tronc=piece('tronc',26,[.083,.070,.057]);
      // Base évasée et fût sans départ de branche sur les neuf premiers mètres.
      const hs=lod===0?[0,.14,.42,1.05,2.1,3.8,5.7,7.3,9,10.8,12.8,14.7,16.3,17.8,19,20]:lod===1?[0,.35,2.3,5.7,9,12.8,16.3,19,20]:[0,9,15,20];
      const rad=y=>y===0?.45:y<.5?.30+.15*(1-y/.5):.282*Math.pow(Math.max(.004,1-y/20),.77)+.007;
      // Anneau inférieur exactement horizontal ; aucune pénétration du sol.
      const pts=hs.map(axe);const stem=pts.map(p=>[p[0],p[1],p[2]]);
      // Le tube vertical utilise un axe géométrique strictement vertical : cap inférieur y=0.
      stem[stem.length-1][0]=stem[0][0];stem[stem.length-1][2]=stem[0][2];
      tube(tronc,stem,hs.map(rad),[14,8,5][lod],phase,lod===0?.045:.025);
      if(lod===0){
        const cic=piece('cicatrices',26,[.050,.043,.037]);
        for(let i=0;i<18;i++){
          const q=tir(85,i),k=1+Math.floor(q()*7),t=.18+.65*q(),j=Math.floor(q()*14),a=phase+j*TAU/14;
          const y=hs[k]+(hs[k+1]-hs[k])*t,centre=mix(stem[k],stem[k+1],t);
          const r0=rad(hs[k])*(1+.045*(.56*Math.sin(3*a+.32*k)+.44*Math.cos(5*a-.2*k)));
          const r1=rad(hs[k+1])*(1+.045*(.56*Math.sin(3*a+.32*(k+1))+.44*Math.cos(5*a-.2*(k+1))));
          const z=[Math.sin(a),0,Math.cos(a)],d=[-z[2],0,z[0]],p=add(centre,mul(z,r0+(r1-r0)*t-.003));p[1]=y;
          limbe(cic,p,d,-Math.PI/2,.055+.09*q(),.012+.019*q(),false);
        }
      }
      if(lod<2){const rac=piece('racines',26,[.052,.042,.032]);for(let i=0;i<(lod===0?6:3);i++){
        const t=phase+i*TAU/(lod===0?6:3),q=tir(70,i),a=polar(t,.19,.17),b=polar(t+.08,.43,.115),c=polar(t+.16,.65+.16*q(),.035);
        tube(rac,[a,b,c],[.13,.088,.019],lod===0?6:4,t,.035);}}
      const bois=piece('charpente',26,[.061,.049,.036]);
      const rameau=lod===0?piece('rameaux',26,[.050,.036,.026]):bois;
      const pal=palettes[saison];
      function feuillage(centre,az,i,j,k){
        const rr=tir(500+i*11+j,k),nombre=lod===0?7:1;
        if(saison==='hiver'&&((i*17+j*7+k*3)%11!==0))return;
        for(let l=0;l<nombre;l++){
          const q=rr(),a=az+(rr()-.5)*4.7,delta=polar(a,.08+.74*rr(),(rr()-.5)*1.25);
          const cc=add(centre,delta);cc[1]=clamp(cc[1],9.65,19.5);
          const d=unit(polar(a,.68+.35*rr(),(rr()-.48)*1.25));
          const ix=saison==='automne'?(q<.17?0:q<.39?1:q<.69?2:q<.94?3:4):Math.min(pal.length-1,Math.floor(q*pal.length));
          const p=piece('feuilles-'+ix,27,pal[ix]);
          const longueur=(.43+.45*rr())*[1,1.85,2.45][lod],largeur=longueur*(.58+.22*rr());
          cc[1]=Math.min(cc[1],19.98-.61*longueur);
          limbe(p,cc,d,rr()*TAU,longueur,largeur,lod===2);
        }
      }
      // Charpente spirale irrégulière, branches en éventail puis trois rameaux ascendants.
      // La même graine détermine l'ossature aux trois distances.
      for(let i=0;i<20;i++){
        const q=tir(10,i),h=9.12+i*.45+.10*q(),az=phase+i*2.39996323+(q()-.5)*.48;
        const profil=Math.sin(Math.PI*(h-7.65)/13.9),portee=(1.02+2.25*profil)*(.78+.27*q())*(1-.46*clamp((h-14.8)/3.2,0,1));
        const a=axe(h),b=add(a,polar(az,.42*portee,.54+q()*.27));
        const c=add(a,polar(az+.10*(q()-.5),portee,Math.min(19.05-h,1.12+.78*q())));
        const rayon=.084*(1-.57*i/20)*(.82+.30*q());
        if(lod<2||i%2===0)tube(bois,lod===2?[a,c]:[a,b,c],lod===2?[rayon,.012]:[rayon,rayon*.63,.012],[7,4,3][lod],az,.025);
        for(let j=0;j<3;j++){
          const t=tir(100+i,j),a2=mix(b,c,.25+j*.28),angle=az+(j-1)*.84+(t()-.5)*.46;
          const bout=add(a2,polar(angle,(.66+.54*t())*(1-.40*clamp((h-15)/3,0,1)),.55+.83*t()));bout[1]=Math.min(bout[1],19.25);
          const milieu=mix(a2,bout,.54);milieu[1]+=.14;
          if(lod===0)tube(rameau,[a2,milieu,bout],[rayon*.36,rayon*.18,.005],4,angle,.015);
          if(lod===1&&j!==1)tube(bois,[a2,bout],[rayon*.28,.007],3,angle,0);
          for(let k=0;k<(lod===2?1:3);k++){
            const f=lod===2?.67:.12+.40*k,point=mix(a2,bout,f);
            const dir=angle+(k-1)*.92;
            const centre=add(point,polar(dir,.13+(k%2)*.19,.13+(k-1)*.20));
            centre[0]+=vent*.20*Math.pow(centre[1]/20,2);
            feuillage(centre,dir,i,j,k);
          }
        }
      }
      // Pointe de la cime : petites ramifications verticales, sans boule sommitale.
      for(let j=0;j<6;j++){
        const q=tir(900,j),a=phase+j*2.39996323,h=17.85+j*.24,base=axe(h),fin=add(base,polar(a,(.52+.6*q())*(1-j*.10),Math.min(19.65-h,.92+q()*.45)));
        if(lod<2)tube(bois,[base,fin],[.025,.006],lod===0?5:3,a,0);
        feuillage(mix(base,fin,.88),a,21,j,1);
        if(lod===0&&j>=3)feuillage(add(mix(base,fin,.8),[0,.13,0]),a+.8,22,j,0);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
