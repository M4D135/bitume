(function(B){'use strict';
  B.poste=B.poste||{};
  // Petite colonie saprophyte : neuf sporophores, litière sans socle.
  const TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 562;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Normales partagées sur le chapeau malgré les changements de pigment.
  function mesh(p,f){
    const n=p.map(()=>[0,0,0]);
    const faces=f.map(([a,b,c,k])=>{
      const v=unit(cross(sub(p[b],p[a]),sub(p[c],p[a]))), ids=[a,b,c];
      for(let j=0;j<3;j++){
        const i=ids[j],u=sub(p[ids[(j+1)%3]],p[i]),w=sub(p[ids[(j+2)%3]],p[i]);
        n[i]=add(n[i],mul(v,Math.atan2(Math.hypot(...cross(u,w)),dot(u,w))));
      }
      return {ids,v,k};
    });
    const nn=n.map(unit);
    for(const {ids,v,k} of faces)k.tri.push([...ids.map(i=>p[i]),...ids.map(i=>dot(nn[i],v)>.08?nn[i]:v)]);
  }
  // Anneaux du bas au haut. x avant, y vertical, z droite.
  function bandes(f,n,nr,part){
    for(let k=0;k<nr-1;k++)for(let j=0;j<n;j++){
      const a=k*n+j,b=k*n+(j+1)%n,c=a+n,d=b+n;
      f.push([a,c,d,part(k,j,0)],[a,d,b,part(k,j,1)]);
    }
  }
  function polaire(x,y,z,r,a){return [x+r*Math.cos(a),y,z+r*Math.sin(a)];}
  const palette={
    chapeau0:[18.125,[.176,.083,.032]],chapeau1:[18.125,[.110,.049,.020]],chapeau2:[18.125,[.236,.126,.055]],
    usure:[18.125,[.212,.113,.048]],brunissure:[18.125,[.145,.067,.028]],
    dessous:[7,[.265,.158,.080]],lamelles:[7,[.149,.079,.036]],
    pied0:[7,[.48,.337,.207]],pied1:[7,[.36,.239,.133]],terre:[7,[.225,.143,.078]]
  };
  const saisons={
    printemps:[[.100,.067,.027],[.145,.100,.042],[.045,.060,.017]],
    ete:[[.133,.080,.027],[.215,.125,.043],[.063,.073,.018]],
    automne:[[.150,.096,.016],[.36,.205,.037],[.077,.039,.017]],
    hiver:[[.085,.054,.030],[.135,.083,.037],[.052,.032,.019]]
  };
  // Dimensions : centre x,z, hauteur, rayon du chapeau, maturité.
  const sites=[[-.113,-.047,.064,.029,.55],[-.057,-.083,.043,.021,.12],[.025,-.103,.089,.041,.86],
    [.104,-.055,.054,.025,.34],[-.105,.035,.081,.039,.82],[-.011,.010,.097,.046,.94],
    [.075,.027,.071,.034,.64],[-.061,.099,.047,.022,.18],[.028,.116,.057,.027,.41]];
  B.poste['champignons-d']={
    placement:{recul:[1.2,6],pas:.9,souplesse:.04,rayon:.27,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,g=seed(o.graine);
      const saison=Object.prototype.hasOwnProperty.call(saisons,o.saison)?o.saison:'automne';
      const pieces=[],mats=Object.create(null);
      const piece=k=>{
        if(!mats[k]){const [mat,couleur]=palette[k]||[27,saisons[saison][Number(k.slice(-1))]];
          mats[k]={nom:'poste-champignons-d-'+k,tri:[],mat,couleur:couleur.slice(),groupe:'champignons-d'};pieces.push(mats[k]);}
        return mats[k];
      };
      const tirage=(f,i)=>rng(g^Math.imul(f,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
      sites.forEach(([xx,zz,hh,rr,m],i)=>{
        const r=tirage(1,i),x=xx+(r()-.5)*.006,z=zz+(r()-.5)*.006;
        const h=hh*(.98+.02*r()),ray=rr*(.96+.06*r()),a=TAU*r();
        const dx=(r()-.5)*.022,dz=(r()-.5)*.022,cx=x+dx,cz=z+dz;
        const depth=h*(.44-.23*m),base=h-depth,tiltX=(r()-.5)*.17,tiltZ=(r()-.5)*.17;
        const top=piece('chapeau'+i%3),under=piece('dessous'),pied=piece('pied'+i%2);
        const n=loin?(m>=.8?6:5):(m>=.64?14:12),rad=[],wave=[],notch=(i*5+Math.floor(r()*12))%12;
        for(let j=0;j<12;j++){rad.push(.94+.12*r());wave.push((r()-.5)*.003);}
        function forme(fr,y,j,edge){
          const t=a+j*TAU/n,k=Math.floor(j*12/n),w=rad[k]*(edge&&m>.65&&k===notch?.89:1);
          const q=polaire(cx,base+y,cz,ray*fr*w,t);
          q[1]+=(q[0]-cx)*tiltX+(q[2]-cz)*tiltZ+wave[k]*fr+(edge?.0008*Math.sin(t*5+i):0);
          return q;
        }
        const profil=loin?[[.90,.002],[.82,depth*.62]]:
          [[.34,.0035],[.82,.0008],[1,.0032],[.77+.13*m,depth*(.72-.11*m)],[.34+.12*m,depth*.94]];
        const p=[],f=[];
        profil.forEach(([fr,y],k)=>{for(let j=0;j<n;j++)p.push(forme(fr,y,j,k===(loin?0:2)));});
        const bas=p.push([cx,base+.004,cz])-1,haut=p.push([cx-.002*m,h,cz+.001*m])-1;
        const trace=(k,j,l)=>{
          if(k<(loin?0:2))return under;
          if(!loin&&k===2&&m>.45&&Math.floor(j*12/n)===notch&&l===0)return piece('usure');
          if(!loin&&k===3&&Math.floor(j*12/n)===(notch+4)%12&&i%3===0)return piece('brunissure');
          return top;
        };
        bandes(f,n,profil.length,trace);
        const last=(profil.length-1)*n;
        for(let j=0;j<n;j++){const b=(j+1)%n;f.push([bas,j,b,under],[haut,last+b,last+j,top]);}
        mesh(p,f);
        // Pied fibreux, renflé au sol et légèrement coudé ; aucune pointe en LOD.
        const np=loin?3:7,rs=ray*(.19-.045*m),rings=loin?[[0,1.12],[1,.79]]:[[0,1.12],[.32,1.08],[1,.72]];
        const pp=[],ff=[];
        for(const [t,s] of rings)for(let j=0;j<np;j++){
          const aa=a+.3+j*TAU/np;
          pp.push(polaire(x+dx*t*t, (base+.0045)*t,z+dz*t*t,rs*s*(1+.07*Math.sin(3*aa+i)),aa));
        }
        bandes(ff,np,rings.length,(k,j,l)=>!loin&&k===0&&((j+i)%7<3)&&l===0?piece('terre'):pied);
        for(let j=1;j<np-1;j++){
          const off=(rings.length-1)*np;
          ff.push([0,j,j+1,loin?pied:piece('terre')],[off,off+j+1,off+j,pied]);
        }
        mesh(pp,ff);
        if(!loin){
          // Lamelles radiales discrètes en relief, sous la cuticule retournée.
          const lam=piece('lamelles');
          const nl=m>=.55?6:5;
          for(let j=0;j<nl;j++){
            const t=a+(j+.35)*TAU/nl, pt=(f,y,dt)=>polaire(cx,base+y,cz,ray*f,t+dt);
            const pts=[pt(.25,.0037,0),pt(.88,.0021,-.027),pt(.88,.0021,.027),pt(.62,-.0017,0)];
            for(const q of pts)q[1]+=(q[0]-cx)*tiltX+(q[2]-cz)*tiltZ;
            const fs=[[0,1,2],[0,3,1],[0,2,3],[1,3,2]].map(ids=>{
              const [u,v,w]=ids.map(k=>pts[k]),other=pts[6-ids[0]-ids[1]-ids[2]];
              if(dot(cross(sub(v,u),sub(w,u)),sub(other,u))>0)[ids[1],ids[2]]=[ids[2],ids[1]];
              return [...ids,lam];
            });mesh(pts,fs);
          }
        }
      });
      // Feuilles mortes en forme de limbe plissé, aux bords secs et retroussés.
      // Pas de disque de terre : la litière se fond dans le décor existant.
      const nb=loin?6:24;
      for(let kf=0;kf<nb;kf++){
        const i=loin?kf*4:kf;
        const r=tirage(2,i),angle=i*2.39996323+(r()-.5)*.5,dist=.018+.155*Math.sqrt((i+.5)/24);
        const x=dist*Math.cos(angle),z=dist*.82*Math.sin(angle),a=TAU*r();
        const len=.033+.052*r(),wid=len*(.28+.22*r()),y=.001+.002*r();
        const pos=(u,v,h)=>[x+len*u*Math.cos(a)-wid*v*Math.sin(a),y+h,z+len*u*Math.sin(a)+wid*v*Math.cos(a)];
        const bord=loin?[pos(-.52,0,.001),pos(.16,-.75,.004),pos(.54,.42,.001)]:
          [pos(-.52,0,0),pos(-.26,.62,.001+r()*.004),pos(.14,.85,.001+r()*.005),pos(.52,0,.006*r()),pos(.13,-.76,.001+r()*.005),pos(-.24,-.58,.001+r()*.004)];
        // Contour dans le sens x/z croissant ; le double éventail ferme le volume.
        if(cross(sub(bord[1],bord[0]),sub(bord[2],bord[0]))[1]>0)bord.reverse();
        const n=bord.length,p=[...bord,pos(0,0,.0025+.0025*r()),pos(0,0,-.0006)],f=[],k=piece('feuille'+i%3);
        for(let j=0;j<n;j++){const b=(j+1)%n;f.push([n,b,j,k],[n+1,j,b,k]);}mesh(p,f);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
