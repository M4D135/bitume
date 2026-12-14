(function(B){'use strict';
  B.poste=B.poste||{};
  // Prunus spinosa : cépée noire, rameaux divergents à dards terminaux.
  // Toutes les primitives sont des volumes fermés, en mètres, RGB linéaire.
  const TAU=2*Math.PI;
  const add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]);
  const mul=(a,s)=>a.map(x=>x*s), dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const radial=(a,r,y)=>[r*Math.cos(a),y,r*Math.sin(a)];
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g!=='string')return 40;
    let h=2166136261; for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);
    return h>>>0;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  function frame(w,a=0){
    const u=unit(cross(w,Math.abs(w[1])<.9?[0,1,0]:[1,0,0])),v=cross(w,u);
    return [add(mul(u,Math.cos(a)),mul(v,Math.sin(a))),add(mul(v,Math.cos(a)),mul(u,-Math.sin(a)))];
  }
  const palette={
    tronc:[26,[.031,.021,.017]], rameau:[26,[.048,.030,.023]], epine:[26,[.024,.018,.016]],
    feuille0:[27,[.052,.112,.027]], feuille1:[27,[.075,.154,.038]], feuille2:[27,[.032,.074,.019]],
    automne0:[27,[.145,.123,.032]], automne1:[27,[.214,.126,.041]], automne2:[27,[.067,.096,.027]],
    fleur0:[27,[.80,.76,.68]], fleur1:[27,[.91,.88,.84]], coeur:[18.125,[.47,.31,.06]],
    fruit0:[18.125,[.075,.108,.19]], fruit1:[18.125,[.034,.046,.085]], vert:[27,[.12,.17,.047]]
  };
  B.poste.prunellier={
    placement:{recul:[1.35,6.5],pas:1.75,souplesse:.32,rayon:1.35,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), loin=o.niveau===1;
      const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
      const vent=Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
      const pieces=[], index=Object.create(null);
      const part=k=>{if(!index[k]){const [mat,couleur]=palette[k];pieces.push(index[k]={nom:'poste-prunellier-'+k,tri:[],mat,couleur:couleur.slice(),groupe:'prunellier'});}return index[k];};
      const tirage=(i,j)=>rng(s^Math.imul(i+1,0x9e3779b1)^Math.imul(j+1,0x85ebca6b));
      // Normales par angle de sommet ; une pointe très aiguë peut imposer un pli.
      // Le tube a une orientation topologique explicite, les petits volumes sont étoilés.
      function mesh(p,p0,faces,etoile=true){
        const pts=p0.map(v=>[v[0]+vent*.026*v[1]*v[1],v[1],v[2]+vent*.009*v[1]*v[1]]);
        const c=mul(pts.reduce(add,[0,0,0]),1/pts.length), ns=pts.map(()=>[0,0,0]);
        const ff=faces.map(f=>{let [a,b,d]=f;let n=cross(sub(pts[b],pts[a]),sub(pts[d],pts[a]));
          if(etoile&&dot(n,sub(pts[a],c))<0){[b,d]=[d,b];n=mul(n,-1);}
          const ids=[a,b,d], fn=unit(n);
          ids.forEach((v,i)=>{const u=sub(pts[ids[(i+1)%3]],pts[v]),w=sub(pts[ids[(i+2)%3]],pts[v]);ns[v]=add(ns[v],mul(fn,Math.atan2(Math.hypot(...cross(u,w)),dot(u,w))));});
          return [ids,fn];});
        const smooth=ns.map(unit);
        for(const [ids,n] of ff)p.tri.push([...ids.map(i=>pts[i]),...ids.map(i=>dot(smooth[i],n)>1e-8?smooth[i]:n)]);
      }
      function tube(p,centres,rayons,n,a,sol=false){
        const pts=[], f=[], m=centres.length;
        for(let k=0;k<m;k++){
          const w=sol&&k===0?[0,1,0]:unit(sub(centres[Math.min(k+1,m-1)],centres[Math.max(0,k-1)]));
          const [u,v]=frame(w,a);
          for(let j=0;j<n;j++){const t=TAU*j/n;pts.push(add(centres[k],mul(add(mul(u,Math.cos(t)),mul(v,Math.sin(t))),rayons[k])));}
          if(k)for(let j=0;j<n;j++){const i=(k-1)*n+j,l=(k-1)*n+(j+1)%n;f.push([i,l,l+n],[i,l+n,i+n]);}
        }
        for(let j=1;j<n-1;j++){f.push([0,j+1,j],[(m-1)*n,(m-1)*n+j,(m-1)*n+j+1]);}
        mesh(p,pts,f,false);
      }
      function pointe(p,a,b,r,e,roll){
        const [u,v]=frame(unit(sub(b,a)),roll), pts=[b];
        for(let i=0;i<3;i++){const t=i*TAU/3;pts.push(add(a,add(mul(u,r*Math.cos(t)),mul(v,e*Math.sin(t)))));}
        mesh(p,pts,[[0,1,2],[0,2,3],[0,3,1],[1,3,2]]);
      }
      function bicone(p,ring,haut,bas){
        const n=ring.length,f=[];for(let i=0;i<n;i++)f.push([n,i,(i+1)%n],[n+1,(i+1)%n,i]);
        mesh(p,[...ring,haut,bas],f);
      }
      function feuille(p,a,d,l,w,roll,simple){
        const [u,v]=frame(d,roll), b=add(a,mul(d,l)), c=mix(a,b,.55);
        if(loin||simple){mesh(p,[a,b,add(c,mul(u,w)),add(c,add(mul(u,-w*.86),mul(v,l*.034)))],[[0,1,2],[0,3,1],[0,2,3],[1,3,2]]);return;}
        // Ellipse pointue légèrement bombée, nervure médiane géométrique.
        bicone(p,[a,add(c,mul(u,w)),b,add(c,mul(u,-w*.86))],add(c,mul(v,l*.045)),add(c,mul(v,-l*.018)));
      }
      function baie(p,c,r,n,angle){
        const ring=[];for(let k=0;k<n;k++)ring.push(add(c,radial(angle+TAU*k/n,r,0)));
        bicone(p,ring,add(c,[0,r*.91,0]),add(c,[0,-r*1.04,0]));
      }
      function fleur(c,d,r,angle,teinte,detail,coeur){
        const [u,v]=frame(d,angle), ring=[], n=detail?10:5;
        for(let j=0;j<n;j++){const a=j*TAU/n,k=!detail||j%2===0?1:.57;ring.push(add(c,mul(add(mul(u,Math.cos(a)),mul(v,Math.sin(a))),r*k)));}
        bicone(part(teinte),ring,add(c,mul(d,r*.22)),add(c,mul(d,-r*.10)));
        if(coeur)pointe(part('coeur'),add(c,mul(d,r*.12)),add(c,mul(d,r*.39)),r*.19,r*.19,angle);
      }
      for(let i=0;i<7;i++){
        const r=tirage(i,0), a=i*2.39996323+.48*(r()-.5), h=i===0?1.95:1.48+.38*r();
        const incl=i<2?.37:1, pied=radial(a,.035+.17*r(),0), m1=add(pied,radial(a+.18,(.16+.10*r())*incl,h*.29));
        const m2=add(pied,radial(a-.22,(.28+.22*r())*incl,h*.63)), bout=add(pied,radial(a+.16,(.32+.18*r())*incl,h));
        const centres=[pied,m1,m2,bout], rr=.013+.008*r();
        tube(part('tronc'),loin?[pied,bout]:centres,loin?[rr,.0025]:[rr,rr*.67,rr*.36,.0025],loin?3:5,a,true);
        for(let j=0;j<4;j++){
          if(loin&&j%2===0)continue;
          const q=tirage(i,j+1), t=.12+j*.23+.065*(q()-.5), u=t*3,k=Math.min(2,Math.floor(u));
          const base=loin?mix(pied,bout,t):mix(centres[k],centres[k+1],u-k), az=a+(j===1?2.45:j%2?1:-1)*(.62+.52*q())+.75*(q()-.5);
          const reach=(.71-.32*t)*(.72+.38*q())*(j===1?.75:1);
          const mid=add(base,radial(az+.25*(q()-.5),reach*.57,.13+.14*q()));
          const fin=add(base,radial(az,reach,.28+.16*q()));
          fin[1]=Math.min(fin[1],1.90);mid[1]=Math.min(mid[1],fin[1]-.05);
          const rad=.0065*(1-.45*t);
          tube(part('rameau'),loin?[base,fin]:[base,mid,fin],loin?[rad,.0015]:[rad,rad*.53,.0015],loin?3:4,az);
          for(let l=0;l<(loin?1:2);l++){
            const z=tirage(i,10+j*2+l), ang=az+(l?1:-1)*(.70+.65*z());
            const b=mix(l?mid:base,l?fin:mid,l?.72:.69);
            const end=add(b,radial(ang,.17+.14*z(),.07+.10*z()));end[1]=Math.min(end[1],1.97);
            if(!loin)pointe(part('rameau'),b,end,.0036,.0036,ang);
            const thornBase=loin?fin:mix(b,end,.66), thorn=add(thornBase,radial(ang+.25,.055+.045*z(),.035+.035*z()));thorn[1]=Math.min(thorn[1],2);
            pointe(part('epine'),thornBase,thorn,.0028,.0028,ang);
            if(saison==='printemps'){
              for(let n=0;n<(loin?1:3+(l===0&&j!==1?1:0));n++){
                const pos=loin?fin:n===0?(j>=2?mix(m2,bout,.68+.23*l):mix(mid,fin,.78)):mix(b,end,.18+(n-1)*.36), dir=unit(radial(ang+n*2.4,.75,.22+.38*z()));
                fleur(add(pos,mul(dir,.006)),dir,loin?.035:.016+.005*z(),z()*TAU,(i+j+n)%2?'fleur0':'fleur1',!loin&&n===0,!loin&&n===0&&j===2);
              }
            }else if(saison!=='hiver'){
              const autumn=saison==='automne';
              for(let n=0;n<(loin?2:7+(j!==1?1:0));n++){
                const pos=loin?mix(base,fin,.58+n*.39):n===0&&j>=2?mix(m2,bout,.45+.25*l):n<2?mix(base,fin,.35+n*.37):mix(b,end,.08+(n-2)*.17), ang2=ang+n*2.39996+.5*(z()-.5);
                const dir=unit(radial(ang2,.75,.2+.55*z())), size=loin?.21+.09*z():.060+.038*z();
                feuille(part((autumn?'automne':'feuille')+(i+j+l+n)%3),pos,dir,size,size*(loin?.46:.34),1.8*(z()-.5),n!==0);
              }
            }
            // Les prunelles mûrissent après les feuilles ; rares persistances hivernales.
            const fruit=saison==='automne'||saison==='ete'&&j%2===1||saison==='hiver'&&j===3;
            if(fruit&&(l===0||!loin&&saison==='automne'&&j%2===1)&&(!loin||j===3)){
              const pos=loin?fin:mix(b,end,l?.86:.55), c=add(pos,radial(ang+.7,.009,-.014));
              baie(part(saison==='ete'?'vert':(i+j)%2?'fruit0':'fruit1'),c,loin?.021:.009+.0025*z(),loin?4:6,ang);
            }
          }
        }
      }
      // Hauteur de référence 2 m, mise à l'échelle uniforme (normales inchangées).
      const points=new Set();let h=0;
      for(const p of pieces)for(const t of p.tri)for(let i=0;i<3;i++){points.add(t[i]);h=Math.max(h,t[i][1]);}
      const e=2/h;for(const p of points)for(let i=0;i<3;i++)p[i]*=e;
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
