(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='hetre-futaie-e', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const horiz=a=>[Math.cos(a),0,Math.sin(a)];
  const Y=[0,1,0];
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g!=='string')return 637;
    let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;
  }
  function rng(s,i){let x=(s^Math.imul(i+1,0x9e3779b1))>>>0;return ()=>{
    x=(x+0x6d2b79f5)>>>0;let t=Math.imul(x^x>>>15,1|x);t^=t+Math.imul(t^t>>>7,61|t);return ((t^t>>>14)>>>0)/4294967296;
  };}
  // Coques fermees, normales lissees; un pli tres aigu conserve sa normale de face.
  function mesh(p,V,F){
    const N=V.map(()=>[0,0,0]), normals=[];
    for(const f of F){
      const n=unit(cross(sub(V[f[1]],V[f[0]]),sub(V[f[2]],V[f[0]])));normals.push(n);
      for(let j=0;j<3;j++){const i=f[j],u=sub(V[f[(j+1)%3]],V[i]),v=sub(V[f[(j+2)%3]],V[i]);
        N[i]=add(N[i],mul(n,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));}
    }
    const sm=N.map(unit);
    for(let k=0;k<F.length;k++){const f=F[k],n=normals[k];p.tri.push([...f.map(i=>V[i]),...f.map(i=>dot(sm[i],n)>1e-5?sm[i]:n)]);}
  }
  function tube(p,C,R,n,phase,flute){
    const V=[],F=[],axis=unit(sub(C[C.length-1],C[0])), ref=Math.abs(axis[1])>.85?[0,0,1]:Y;
    for(let k=0;k<C.length;k++){
      const w=unit(sub(C[Math.min(k+1,C.length-1)],C[Math.max(0,k-1)]));
      const u=unit(cross(ref,w)),v=cross(w,u);
      for(let j=0;j<n;j++){const a=j*TAU/n+phase,rr=R[k]*(1+flute*Math.cos(3*a+.3*k));
        const q=add(C[k],add(mul(u,rr*Math.cos(a)),mul(v,rr*Math.sin(a))));if(k===0&&C[0][1]===0)q[1]=0;V.push(q);}
    }
    for(let k=0;k<C.length-1;k++)for(let j=0;j<n;j++){const a=k*n+j,b=k*n+(j+1)%n;F.push([a,b,b+n],[a,b+n,a+n]);}
    const last=(C.length-1)*n;
    for(let j=1;j<n-1;j++)F.push([0,j+1,j],[last,last+j,last+j+1]);
    mesh(p,V,F);
  }
  // Enveloppe d'un petit bouquet foliaire, deux faces galbees et non une carte.
  function bouquet(p,c,d,long,larg,h,n,roll){
    const u=unit(d), v0=unit(cross(Math.abs(u[1])>.94?[1,0,0]:Y,u)), w0=cross(u,v0);
    const v=add(mul(v0,Math.cos(roll)),mul(w0,Math.sin(roll))),w=cross(u,v);
    const V=[],F=[];
    for(let j=0;j<n;j++){const a=j*TAU/n;V.push(add(c,add(mul(u,Math.cos(a)*long),mul(v,Math.sin(a)*larg*(1-.12*Math.cos(a))))));}
    V.push(add(c,add(mul(w,h),mul(u,-.12*long))),add(c,add(mul(w,-h*.67),mul(u,.10*long))));
    for(let j=0;j<n;j++){const k=(j+1)%n;F.push([j,k,n],[k,j,n+1]);}mesh(p,V,F);
  }
  function pointe(p,c,d,l,w,h){
    const u=unit(d),v=unit(cross(Math.abs(u[1])>.94?[1,0,0]:Y,u)),z=cross(u,v);
    const V=[add(c,mul(u,l)),add(c,add(mul(u,-.55*l),mul(v,w))),add(c,add(mul(u,-.55*l),mul(v,-w))),add(c,add(mul(u,-.15*l),mul(z,h)))];
    mesh(p,V,[[0,2,1],[0,1,3],[1,2,3],[2,0,3]]);
  }
  const palettes={
    printemps:[[.047,.082,.014],[.092,.157,.028],[.161,.233,.044],[.259,.327,.072]],
    ete:[[.020,.035,.008],[.039,.061,.012],[.074,.108,.020],[.141,.175,.038]],
    automne:[[.072,.053,.011],[.150,.096,.016],[.300,.170,.026],[.510,.290,.046]],
    hiver:[[.076,.042,.016],[.111,.062,.021],[.167,.092,.027],[.218,.133,.040]]
  };
  B.poste[NOM]={placement:{recul:[3.8,14],pas:5.4,souplesse:.28,rayon:5.5,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), L=o.niveau===1?1:o.niveau===2?2:0;
      const saison=typeof o.saison==='string'&&Object.prototype.hasOwnProperty.call(palettes,o.saison)?o.saison:'automne';
      const vent=Number.isFinite(o.vent)?clamp(o.vent,-1,1):0, pieces=[], P=Object.create(null);
      function piece(n,mat,c){if(!P[n]){P[n]={nom:'poste-'+NOM+'-'+n,mat,couleur:c.slice(),groupe:NOM,tri:[]};pieces.push(P[n]);}return P[n];}
      const tronc=piece('tronc',26,[.083,.076,.064]), bois=piece('rameaux',26,[.063,.052,.041]);
      const r=rng(s,0), a0=r()*TAU, lean=[.24*(r()-.5),0,.24*(r()-.5)], rad=.30+.07*r();
      function axe(y){const t=y/20;return [lean[0]*t+.095*Math.sin(t*5+a0)*t,y,lean[2]*t+.09*Math.sin(t*6-a0)*t];}
      const heights=L===0?[0,.30,1.3,4,7,9,11,13,15,17,18.6,20]:L===1?[0,.4,4,9,13,17,20]:[0,.5,9,14,20];
      const radius=y=>y===0?rad*1.48:y<.6?rad*1.13:Math.max(.006,rad*Math.pow(1-y/20,.75));
      tube(tronc,heights.map(axe),heights.map(radius),[9,6,4][L],a0,.045);
      if(L<2){for(let j=0;j<(L===0?6:3);j++){
        const az=a0+j*TAU/(L===0?6:3)+.25*(r()-.5),d=horiz(az),a=add(axe(.58),mul(d,rad*.52)),b=add(axe(.09),mul(d,rad*1.05)),c=mul(d,rad*(2.1+.4*r()));c[1]=.055;
        tube(tronc,[a,b,c],[rad*.19,rad*.12,.016],L===0?5:3,az,.02);
      }}
      // Le hetre a une ecorce lisse: quelques cicatrices discretes, pas des crevasses.
      if(L===0){const marques=piece('tronc-cicatrices',26,[.054,.049,.043]);
        for(let j=0;j<12;j++){
          const q=rng(s,4000+j),y=.75+j*.68+.2*q(),az=a0+j*2.39996323,d=horiz(az),k=heights.findIndex(h=>h>y);
          const a=heights[k-1],b=heights[k],r1=radius(a)+(radius(b)-radius(a))*(y-a)/(b-a);
          const c=add(mix(axe(a),axe(b),(y-a)/(b-a)),mul(d,r1*.96));
          bouquet(marques,c,horiz(az+Math.PI/2),.027+.024*q(),.009+.009*q(),.027,4,Math.PI/2);
        }
      }
      const nBranches=15, feuilles=palettes[saison];
      const leafPiece=i=>piece('feuilles-'+i,27,feuilles[i]);
      for(let i=0;i<nBranches;i++){
        const q=rng(s,i+10),t=i/(nBranches-1),y=9.10+8.45*t+.20*q(),az=a0+i*2.39996323+.48*(q()-.5),d=horiz(az),side=horiz(az+Math.PI/2);
        const extent=(1.75+1.40*Math.sin(Math.PI*Math.pow(t,.72)))*(1-.24*Math.pow(t,3))*(.87+.22*q());
        const rise=Math.min(19.25-y,1.02+1.04*q()), A=axe(y), M=add(A,add(mul(d,extent*.46),add(mul(side,.18*(q()-.5)),mul(Y,rise*.55)))), E=add(A,add(mul(d,extent),add(mul(side,.29*(q()-.5)),mul(Y,rise))));
        const rr=rad*(.37-.20*t)*(.80+.35*q());
        if(L!==2||i%2===0)tube(bois,L===2?[A,E]:[A,M,E],L===2?[rr,.008]:[rr,rr*.52,.010],L===0?5:3,az,.035);
        // Chaque rameau porte un petit eventail; les positions sont communes aux LOD.
        for(let j=0;j<5;j++){
          const u=rng(s,100+i*5+j), f=.28+j*.15, sign=j%2===0?1:-1;
          const base=f<.46?mix(A,M,f/.46):mix(M,E,(f-.46)/.54);
          const fan=unit(add(mul(d,.54+.42*u()),add(mul(side,sign*(.43+.46*u())),mul(Y,-.16+.76*u()))));
          const tip=add(base,mul(fan,(.75+.64*u())*(1-.23*t)));tip[1]=Math.min(19.55,tip[1]);
          if(L===0)tube(bois,[base,tip],[rr*.25,.004],3,az+j,.0);
          if(L===2&&(j%2!==0||(j===4&&i%2===0)))continue;
          for(let k=0;k<7;k++){
            const z=rng(s,1000+i*35+j*7+k), a=az+(k*2.39996323)+.55*(z()-.5), out=horiz(a);
            const p=add(mix(base,tip,.45+.54*z()),add(mul(out,.22+.53*z()),mul(Y,.08+1.72*(z()-.5))));
            p[0]+=vent*.20*Math.pow(y/20,3);p[1]=clamp(p[1],9.45,19.65);
            const hue=Math.min(3,Math.floor(z()*4)),keep=z();
            if(saison==='hiver'&&(keep>.10||i>9))continue;
            if(L===1&&(k!==0&&k!==3||k===3&&j===0&&i%2===0))continue;if(L===2&&k!==0)continue;
            const dir=unit(add(mul(d,.48),add(mul(out,.7),mul(Y,.13+1.05*(z()-.5))))),roll=(z()-.5)*3.1;
            const size=(.34+.15*z())*(L===0?1:L===1?1.83:2.95)*(1-.19*t);
            p[1]=clamp(p[1],9+1.06*size,19.97-1.06*size);
            if(L>0){const compression=L===1?.93:.83;p[0]*=compression;p[2]*=compression;}
            if(L===2)pointe(leafPiece(hue),p,dir,size,size*.90,size*.57);
            else bouquet(leafPiece(hue),p,dir,size,size*(.62+.14*z()),size*(.24+.15*z()),L===0?(k%2?4:6):4,roll);
          }
          if(L===0&&j===3&&i%3===0&&(saison==='printemps'||saison==='automne')){
            const printemps=saison==='printemps', centre=add(tip,[0,-.045,0]);
            bouquet(piece(printemps?'chatons':'faines',27,printemps?[.31,.27,.078]:[.121,.059,.022]),centre,[.2,-1,.1],printemps?.055:.035,.027,.014,4,0);
          }
        }
      }
      // La fleche terminale reste feuillue, contrairement aux neuf metres de fut.
      if(L<2&&saison!=='hiver')for(let j=0;j<(L===0?8:3);j++){
        const q=rng(s,3000+j),d=horiz(a0+j*2.39996323),p=add(axe(19.30+.31*q()),mul(d,.22+.38*q()));
        bouquet(leafPiece(j%4),p,add(d,[0,.25,0]),.34,.23,.095,L===0?5:4,q()*2);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
