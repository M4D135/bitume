(function(B){'use strict';B.poste=B.poste||{};
  // Capot monocoque : x avant, y haut, z droite. Les limites de laque
  // partagent les mêmes sommets et normales ; aucune bande superposée.
  const PI=Math.PI, TAU=2*PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,k)=>a.map(v=>v*k), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const axes=[0,.05,.16,.4,.6,.8,.94,.985,1];
  const largeurs=[.308,.333,.328,.277,.207,.142,.104,.089,.068];
  const hauteurs=[.344,.375,.385,.335,.251,.166,.103,.080,.045];
  // Hermite à pentes monotones : raccords C1, sans bosses parasites.
  function profil(t,v){
    let i=0;while(i<axes.length-2&&t>axes[i+1])i++;
    const pente=j=>(v[j+1]-v[j])/(axes[j+1]-axes[j]);
    const tang=j=>{if(!j)return pente(0);if(j===v.length-1)return pente(j-1);
      const a=pente(j-1),b=pente(j);return a*b>0?2*a*b/(a+b):0;};
    const h=axes[i+1]-axes[i],u=(t-axes[i])/h;
    return (2*u*u*u-3*u*u+1)*v[i]+(u*u*u-2*u*u+u)*h*tang(i)
      +(-2*u*u*u+3*u*u)*v[i+1]+(u*u*u-u*u)*h*tang(i+1);
  }
  function peau(t,a,creux=0){
    const h=profil(t,hauteurs),w=profil(t,largeurs),c=Math.cos(a),s=Math.sin(a);
    return [1.1*t-.55,h*(.5+.5*c)*(1+.18*(1-c))-creux*c,(w-creux)*s*(1+.15*c)];
  }
  function normale(t,a){
    const t0=Math.max(0,t-.00001),t1=Math.min(1,t+.00001);
    return unit(cross(sub(peau(t,a+.00001),peau(t,a-.00001)),sub(peau(t1,a),peau(t0,a))));
  }
  function triangle(p,a,b,c,na,nb,nc){p.tri.push([a,b,c,na,nb,nc]);}
  function quad(p,a,b,c,d,na,nb,nc,nd){triangle(p,a,b,c,na,nb,nc);triangle(p,a,c,d,na,nc,nd);}
  function graineEntiere(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  // Petit volume elliptique chanfreiné, axe local dans le plan tangent.
  // Les deux fonds sont plans, les normales des flancs interpolées.
  function pastille(p,centre,u,v,n,rx,rz,anneaux,cotes){
    const pts=[],ns=[];
    for(let j=0;j<anneaux.length;j++){
      const [r,h]=anneaux[j],avant=anneaux[Math.max(0,j-1)],apres=anneaux[Math.min(anneaux.length-1,j+1)];
      const dr=apres[0]-avant[0],dh=apres[1]-avant[1];
      const ligne=[],norm=[];
      for(let k=0;k<cotes;k++){
        const a=TAU*k/cotes,c=Math.cos(a),s=Math.sin(a);
        ligne.push(add(centre,add(mul(n,h),add(mul(u,rx*r*c),mul(v,rz*r*s)))));
        norm.push(unit(add(add(mul(u,dh*c/rx),mul(v,dh*s/rz)),mul(n,-dr))));
      }pts.push(ligne);ns.push(norm);
    }
    const dernier=pts.length-1,bas=add(centre,mul(n,anneaux[0][1])),haut=add(centre,mul(n,anneaux[dernier][1])),nb=mul(n,-1);
    for(let k=0;k<cotes;k++){
      const l=(k+1)%cotes;
      triangle(p,bas,pts[0][l],pts[0][k],nb,nb,nb);
      triangle(p,haut,pts[dernier][k],pts[dernier][l],n,n,n);
      for(let j=0;j<dernier;j++)quad(p,pts[j][k],pts[j][l],pts[j+1][l],pts[j+1][k],ns[j][k],ns[j][l],ns[j+1][l],ns[j+1][k]);
    }
  }
  B.poste['capot-avant-e']={
    placement:{recul:[0,0],pas:1.1,souplesse:0,rayon:.65,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,g=graineEntiere(o.graine);
      const pieces=[];
      const piece=(nom,mat,couleur)=>{const p={nom:'poste-capot-avant-e-'+nom,tri:[],mat,couleur,groupe:'capot-avant-e'};pieces.push(p);return p;};
      const rouge=piece('laque-rouge',16,[.42,.022,.016]),creme=piece('laque-creme',16,[.72,.62,.50]);
      const joint=piece('jonction',7,[.027,.021,.017]),tranche=piece('chants',17,[.115,.034,.024]);
      const attaches=piece('attaches-rapides',1.25,[.54,.49,.43]),fentes=piece('fentes-attaches',7,[.024,.020,.017]);
      const ts=loin?[0,.06,.24,.58,.582,.78,.96,1]:[0,.012,.035,.075,.115,.16,.22,.28,.35,.42,.49,.55,.574,.58,.582,.588,.65,.72,.79,.86,.92,.96,.985,.995,1];
      const bornes=[0,.76,1.12,PI,TAU-1.12,TAU-.76,TAU],pas=loin?[3,1,4,4,1,3]:[5,3,8,8,3,5],angles=[];
      for(let j=0;j<pas.length;j++)for(let k=0;k<pas[j];k++)angles.push(bornes[j]+(bornes[j+1]-bornes[j])*k/pas[j]);
      const n=angles.length;
      const points=ts.map(t=>angles.map(a=>peau(t,a,t===.58||t===.582?.0012:0)));
      const normales=ts.map(t=>angles.map(a=>normale(t,a)));
      for(let i=0;i<ts.length-1;i++)for(let j=0;j<n;j++){
        const k=(j+1)%n,a=(angles[j]+(k?angles[k]:TAU))*.5;
        const angle=Math.min(a,TAU-a);
        const p=ts[i]===.58?joint:ts[i]>=.582||(angle>.76&&angle<1.12)?creme:rouge;
        const A=points[i],D=points[i+1],NA=normales[i],ND=normales[i+1];
        quad(p,A[j],A[k],D[k],D[j],NA[j],NA[k],ND[k],ND[j]);
      }
      // Fermeture de la coque : chants plats cachés par la lèvre et le nez.
      for(let j=0;j<n;j++){
        const k=(j+1)%n,m=ts.length-1;
        triangle(tranche,[-.55,hauteurs[0]*.5,0],points[0][k],points[0][j],[-1,0,0],[-1,0,0],[-1,0,0]);
        triangle(creme,[.55,hauteurs[hauteurs.length-1]*.5,0],points[m][j],points[m][k],[1,0,0],[1,0,0],[1,0,0]);
      }
      // Interpolation sur le triangle réellement dessiné, pas sur la surface
      // idéale : les attaches restent ancrées même au niveau distant.
      function appui(t,a){
        a=(a+TAU)%TAU;
        let i=0,j=0;while(i<ts.length-2&&t>ts[i+1])i++;
        while(j<n-1&&a>angles[j+1])j++;
        const k=(j+1)%n,u=(t-ts[i])/(ts[i+1]-ts[i]),v=(a-angles[j])/((k?angles[k]:TAU)-angles[j]);
        const A=points[i][j],B=points[i][k],C=points[i+1][k],D=points[i+1][j];
        return u<=v?[add(add(mul(A,1-v),mul(B,v-u)),mul(C,u)),unit(cross(sub(B,A),sub(C,A)))]:
          [add(add(mul(A,1-u),mul(C,v)),mul(D,u-v)),unit(cross(sub(C,A),sub(D,A)))];
      }
      // Quatre attaches affleurantes, deux de chaque côté ; leur fente
      // est orientée selon le montage, non selon la tessellation du capot.
      for(let i=0;i<4;i++){
        const t=i<2?.13:.46,a=(i%2?1:-1)*(i<2?.92:.65);
        const [p,n]=appui(t,a),u=unit(sub([1,0,0],mul(n,n[0]))),v=cross(n,u);
        const c=add(p,mul(n,.0006));
        pastille(attaches,c,u,v,n,.013,.009,loin?[[1,-.002],[.82,.0018]]:[[.9,-.002],[1,.0003],[.82,.0018]],loin?5:14);
        const angle=(((g>>>((i*7)%28))&127)/127-.5)*.24;
        const U=add(mul(u,Math.cos(angle)),mul(v,Math.sin(angle))),V=cross(n,U);
        pastille(fentes,add(c,mul(n,.0018)),U,V,n,.0075,.0013,[[1,-.00015],[.92,.00022]],loin?4:8);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
