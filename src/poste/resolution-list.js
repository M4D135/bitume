(function(B){'use strict';
  B.poste=B.poste||{};
  const W=.08,H=.015,P=.017,V=4*P+H,PI=Math.PI;
  const RATIOS=[4/3,16/10,16/9,21/9,32/9];
  const PALETTE={corps:[7.375,[.048,.037,.029]],face:[17,[.083,.062,.046]],
    faceActive:[17,[.115,.067,.028]],bord:[1.125,[.19,.13,.083]],liseret:[16,[1,.38,.037]],
    trace:[1.125,[.77,.61,.41]],traceActif:[16,[1,.57,.13]],
    repere:[1.125,[.38,.26,.15]]};
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const finite=(n,d)=>typeof n==='number'&&Number.isFinite(n)?n:d;
  const ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
  const mod=(n,d)=>((n%d)+d)%d;
  const unit=(x,y,z)=>{const k=1/Math.hypot(x,y,z);return [x*k,y*k,z*k];};
  const front=[1,0,0],back=[-1,0,0];
  function contour(y,z,h,w,r,n){
    if(n===1)return [[y+h/2,z+w/2,Math.SQRT1_2,Math.SQRT1_2],
      [y-h/2,z+w/2,-Math.SQRT1_2,Math.SQRT1_2],
      [y-h/2,z-w/2,-Math.SQRT1_2,-Math.SQRT1_2],
      [y+h/2,z-w/2,Math.SQRT1_2,-Math.SQRT1_2]];
    r=Math.min(r,h*.42,w*.42);
    const p=[];
    for(let k=0;k<4;k++){
      const a=k*PI/2,b=a+PI/4;
      const cy=y+Math.sign(Math.cos(b))*(h/2-r),cz=z+Math.sign(Math.sin(b))*(w/2-r);
      for(let j=0;j<n;j++){
        const t=a+j*PI/2/(n-1),u=Math.cos(t),v=Math.sin(t);
        p.push([cy+r*u,cz+r*v,u,v]);
      }
    }
    return p;
  }
  function triangle(p,a,b,c,na,nb,nc){
    p.tri.push([a.slice(),b.slice(),c.slice(),na.slice(),nb.slice(),nc.slice()]);
  }
  function quad(p,a,b,c,d,na,nb,nc,nd){
    triangle(p,a,b,c,na,nb,nc);triangle(p,a,c,d,na,nc,nd);
  }
  function slab(p,y,z,h,w,r,x0,x1,n,bevel){
    const e=n===1?0:Math.min(bevel,h*.18,w*.18),rings=n===1?
      [[x0,0,0],[x1,0,0]]:[[x0,e*.45,-.40],[x1-(x1-x0)*.35,0,0],[x1,e,.85]];
    const data=rings.map(([x,i,s])=>contour(y,z,h-2*i,w-2*i,Math.max(r-i,r*.20),n)
      .map(([a,b,u,v])=>({p:[x,a,b],n:unit(s,u,v)})));
    const a=data[0],b=data[data.length-1],len=a.length;
    for(let j=1;j<len-1;j++){
      triangle(p,a[0].p,a[j+1].p,a[j].p,back,back,back);
      triangle(p,b[0].p,b[j].p,b[j+1].p,front,front,front);
    }
    for(let k=1;k<data.length;k++)for(let i=0;i<len;i++){
      const j=(i+1)%len,A=data[k][i],B=data[k-1][i],C=data[k-1][j],D=data[k][j];
      quad(p,A.p,B.p,C.p,D.p,A.n,B.n,C.n,D.n);
    }
  }
  // Cadre réellement creux, ouvert au centre, avec quatre parois fermées.
  function cadre(p,y,z,h,w,n){
    const t=h*.085,r=h*.12,outer=contour(y,z,h,w,r,n),inner=contour(y,z,h-2*t,w-2*t,r-t,n);
    const pt=(a,x)=>[x,a[0],a[1]],norm=(a,s)=>[0,s*a[2],s*a[3]];
    for(let i=0;i<outer.length;i++){
      const j=(i+1)%outer.length,a=outer[i],b=outer[j],c=inner[j],d=inner[i];
      const A=pt(a,.00545),B=pt(b,.00545),C=pt(c,.00545),D=pt(d,.00545);
      const E=pt(a,.00475),F=pt(b,.00475),G=pt(c,.00475),I=pt(d,.00475);
      quad(p,A,B,C,D,front,front,front,front);quad(p,E,I,G,F,back,back,back,back);
      quad(p,A,E,F,B,norm(a,1),norm(a,1),norm(b,1),norm(b,1));
      quad(p,D,C,G,I,norm(d,-1),norm(c,-1),norm(c,-1),norm(d,-1));
    }
  }
  // Masque géométrique aux deux extrémités : les traits sortants sont
  // réellement tronqués, et non redimensionnés ou brusquement effacés.
  function barreCoupee(p,y,z,h,w,bas,haut,x0,x1){
    const a=Math.max(bas,y-h/2),b=Math.min(haut,y+h/2);
    if(b-a>.00002)slab(p,(a+b)/2,z,b-a,w,.0001,x0,x1,1,0);
  }
  function cadreCoupe(p,y,z,h,w,bas,haut,n){
    if(y-h/2>=bas-1e-12&&y+h/2<=haut+1e-12){cadre(p,y,z,h,w,n);return;}
    const t=h*.085,jeu=.000001;
    for(const s of [-1,1]){
      barreCoupee(p,y+s*(h-t)/2,z,t,w,bas,haut,.00475,.00545);
      barreCoupee(p,y,z+s*(w-t)/2,h-2*t-2*jeu,t,bas,haut,.00475,.00545);
    }
  }
  B.poste['resolution-list']={
    placement:{recul:[0,0],pas:.15,souplesse:0,rayon:.095,raccord:0},
    // defilement en pas de ligne, cyclique ; progressionDefilement et
    // defilementDepuis interpolent une cible continue. Le moteur fournit le temps.
    // survol est l'indice de l'entrée ; 2 px = 0,5 mm à l'échelle par défaut.
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,n=loin?1:4;
      const selection=clamp(Math.trunc(finite(o.selection,2)),0,4);
      const survol=Math.trunc(finite(o.survol,-1));
      const decalage=2*clamp(finite(o.metresParPixel,.00025),.00005,.001)*ease(finite(o.progressionSurvol,1));
      const cible=mod(finite(o.defilement,0),5),dep=mod(finite(o.defilementDepuis,cible),5);
      const delta=mod(cible-dep+2.5,5)-2.5;
      const scroll=mod(dep+delta*ease(finite(o.progressionDefilement,1)),5);
      const pieces=[],parNom=Object.create(null);
      const piece=nom=>{
        if(!parNom[nom]){const [mat,couleur]=PALETTE[nom];
          parNom[nom]={nom:'poste-resolution-list-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:'resolution-list'};
          pieces.push(parNom[nom]);}return parNom[nom];
      };
      for(let i=0;i<5;i++){
        const phase=mod(i-scroll,5),z=i===survol?decalage:0,actif=i===selection;
        for(const pos of [phase,phase-5]){
          const centre=V-H/2-P*pos,bas=Math.max(0,centre-H/2),haut=Math.min(V,centre+H/2);
          const h=haut-bas;if(h<.00002)continue;
          const y=(bas+haut)/2;
          slab(piece(loin&&actif?'liseret':'corps'),y,z,h,W,.0025,0,loin?.0048:.004,n,.00105);
          if(h>.0024){
            if(!loin)slab(piece(actif?'liseret':'bord'),y,z,h-.00065,W-.00065,.0021,.00355,.00442,n,.00025);
            if(!loin||actif)slab(piece(actif?'faceActive':'face'),y,z,h-.002,W-.002,.0017,
              loin?.0041:.00385,loin?.0049:.0048,n,.00025);
          }
          const hh=.0076,trace=actif?'traceActif':'trace';
          if(centre+hh/2>bas+.00002&&centre-hh/2<haut-.00002){
            cadreCoupe(piece(trace),centre,z-.015,hh,hh*RATIOS[i],bas,haut,n);
            if(!loin)barreCoupee(piece(actif?'traceActif':'repere'),centre,z+.025,.0009,
              .005+.003*RATIOS[i],bas,haut,.00476,.0052);
          }
        }
      }
      return pieces.filter(p=>p.tri.length);
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
