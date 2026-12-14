(function(B){'use strict';B.poste=B.poste||{};
  // Souche de feuillu vieillie : cernes en bandes volumétriques, écorce disjointe.
  const NOM='souche-moussue-c', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let n=2166136261;for(let i=0;i<g.length;i++)n=Math.imul(n^g.charCodeAt(i),16777619);return n>>>0;}return 467;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Faces orientées explicitement; moyennes angulaires, pli préservé aux crevasses.
  function mesh(p,V,F,nTop=0){const N=V.map(()=>[0,0,0]);const FN=[];
    for(const f of F){const n=unit(cross(sub(V[f[1]],V[f[0]]),sub(V[f[2]],V[f[0]])));FN.push(n);
      for(let j=0;j<3;j++){const i=f[j],a=sub(V[f[(j+1)%3]],V[i]),b=sub(V[f[(j+2)%3]],V[i]);N[i]=add(N[i],mul(n,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));}}
    const S=N.map(unit);F.forEach((f,i)=>{const n=FN[i];p.tri.push([...f.map(k=>V[k]),...f.map(k=>i<nTop&&n[1]>.2?unit(add(mul(n,.52),[0,.48,0])):dot(S[k],n)>.08?S[k]:n)]);});}
  function quad(F,a,b,c,d){F.push([a,b,c],[a,c,d]);}
  // Coque fermée d'une grille. La surface externe parcourt u puis v.
  function plaque(p,ext,inter,nu,nv,haut=false){const V=ext.concat(inter),F=[],m=ext.length;
    for(let j=0;j<nv-1;j++)for(let i=0;i<nu-1;i++){const a=j*nu+i,b=a+1,c=b+nu,d=a+nu;
      quad(F,a,b,c,d);quad(F,a+m,d+m,c+m,b+m);}
    const contour=[];for(let i=0;i<nu;i++)contour.push(i);
    for(let j=1;j<nv;j++)contour.push(j*nu+nu-1);
    for(let i=nu-2;i>=0;i--)contour.push((nv-1)*nu+i);
    for(let j=nv-2;j>0;j--)contour.push(j*nu);
    for(let i=0;i<contour.length;i++){const a=contour[i],b=contour[(i+1)%contour.length];quad(F,b,a,a+m,b+m);}
    mesh(p,V,F,haut?4*(nu-1)*(nv-1):0);}
  // Petits coussinets irréguliers fermés, pas de billboards.
  function galet(p,c,u,v,w,r,n=4){const V=[add(c,w),sub(c,mul(w,.7))];const F=[];
    for(let i=0;i<n;i++){const a=i*TAU/n+.13*(r()-.5);V.push(add(c,add(mul(u,Math.cos(a)*(.8+.3*r())),mul(v,Math.sin(a)*(.8+.3*r())))));}
    for(let i=0;i<n;i++){const a=2+i,b=2+(i+1)%n;F.push([0,a,b],[1,b,a]);}mesh(p,V,F);}
  B.poste[NOM]={placement:{recul:[.8,4.5],pas:7,souplesse:0,rayon:.54,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,g=seed(o.graine),r=rng(g),phase=r()*TAU;
    const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
    const palettes={coeur:[26,[.050,.032,.019]],aubier:[26,[.242,.158,.087]],bois:[26,[.208,.133,.071]],cerne:[26,[.123,.074,.036]],
      ecorce:[26,[.050,.036,.026]],gris:[26,[.076,.061,.045]],ombre:[26,[.030,.022,.016]],fibre:[26,[.125,.083,.045]],
      mousse:[27,[.037,.067,.017]],mousseClaire:[27,[.075,.112,.028]],mousseSombre:[27,[.022,.039,.010]]};
    const facteur={printemps:[.94,1.18,.96],ete:[1.05,.86,.92],automne:[1,1,1],hiver:[.87,.78,.88]}[saison];
    const pieces=[],P={};function p(k){if(!P[k]){const [mat,col]=palettes[k];P[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:col.map((v,i)=>v*(k.startsWith('mousse')?facteur[i]:1)),groupe:NOM};pieces.push(P[k]);}return P[k];}
    const radial=a=>.252+.014*Math.sin(3*a+phase)+.008*Math.cos(5*a-phase)+.005*Math.sin(9*a+phase);
    const flare=a=>.055+.065*Math.pow(.5+.5*Math.cos(5*a+phase+.3*Math.sin(2*a)),3);
    const centre=[.016*Math.cos(phase),0,.014*Math.sin(phase)];
    function pos(a,y,rad){return [centre[0]*y/.6+rad*Math.cos(a),y,centre[2]*y/.6+rad*Math.sin(a)];}
    function profil(a,y){return radial(a)*(.94+.06*y/.6)+flare(a)*Math.pow(Math.max(0,1-y/.24),2);}
    const top=a=>.574+.008*Math.sin(a+phase)+.005*Math.sin(3*a-phase);
    // Noyau sombre continu sous les fentes, avec pied évasé à cinq départs de racine.
    {const n=loin?9:24,ys=loin?[0,.16,.548]:[0,.045,.18,.548],V=[],F=[];
      for(const y of ys)for(let i=0;i<n;i++){const a=phase+i*TAU/n;V.push(pos(a,y,profil(a,y)));}
      for(let j=0;j<ys.length-1;j++)for(let i=0;i<n;i++){const a=j*n+i,b=j*n+(i+1)%n;quad(F,a,a+n,b+n,b);}
      const bot=V.push([0,0,0])-1,haut=V.push([centre[0]*.548/.6,.548,centre[2]*.548/.6])-1;
      for(let i=0;i<n;i++){const j=(i+1)%n,k=(ys.length-1)*n;F.push([bot,i,j],[haut,k+j,k+i]);}mesh(p('coeur'),V,F);}
    // Trois fissures rayonnantes : largeur variable, parois réelles jusqu'au noyau.
    // Deux cernes sombres et un troisième en crête sur la bande externe.
    const angles=[phase,phase+1.86+.25*r(),phase+4.12+.25*r(),phase+TAU];
    const fractions=loin?[.055,.49,.535,1]:[.055,.26,.293,.54,.572,1];
    const teintes=loin?['bois','cerne','aubier']:['bois','cerne','aubier','cerne','aubier'];
    const n=loin?2:6;
    function coupe(a,t,k){const bend=.085*Math.sin(5*t+phase+2*a)*(1-t)+.025*Math.sin(9*t+2*a+phase)*t;a+=bend;
      const rad=radial(a)*t*(1+.035*Math.sin(4*a+phase)*Math.sin(Math.PI*t));
      const v=pos(a,top(a)+.0016*Math.sin(t*TAU*3+phase)+.0035*Math.sin(2*a+phase)*(1-t),rad);
      v[0]+=.021*Math.cos(phase)*(1-t);v[2]+=.017*Math.sin(phase)*(1-t);return v;}
    for(let k=0;k<3;k++)for(let band=0;band<teintes.length;band++){
      const E=[],I=[],rs=!loin&&band===4?[fractions[band],.79,1]:[fractions[band],fractions[band+1]];for(let row=0;row<rs.length;row++){const t=rs[row];
        const gap=.021+.023*(1-t)+.014*Math.sin(t*7+phase)*Math.sin(t*Math.PI),a0=angles[k]+gap,a1=angles[k+1]-gap;
        for(let i=0;i<=n;i++){const a=a0+(a1-a0)*i/n;const v=coupe(a,t,k);if(!loin&&band===4&&row===1)v[1]+=.006;E.push(v);I.push([v[0],.541,v[2]]);}}
      // u = angle, v = rayon : normale +y.
      plaque(p(teintes[band]),E,I,n+1,rs.length,true);
    }
    // Plaques d'écorce : deux lèvres minces et une crête arrondie, hauteurs inégales.
    const nb=loin?6:14;
    for(let j=0;j<nb;j++){if(j===(g%nb))continue;const q=rng(g^Math.imul(j+1,0x9e3779b1)),a=phase+(j+.5)*TAU/nb;
      const w=TAU/nb*(.43+.035*q()),h=.526+.036*q(),curl=q()<.32?.025:0;
      const nu=loin?2:3,nv=loin?2:4,E=[],I=[];
      for(let row=0;row<nv;row++){const t=loin?row:([0,.27,.68,1][row]);for(let col=0;col<nu;col++){const u=col/(nu-1)*2-1;
        const az=a-u*w+.027*Math.sin(t*5+j)+.012*u*Math.sin(t*9+j),y=.008+t*h+.017*t*u*Math.sin(j+phase)+.008*t*Math.sin(9*t+j+u);
        const rad=profil(az,y)+.005+.014*(1-u*u)+.017*q()+curl*t*t+.004*Math.sin(13*t+j);
        E.push(pos(az,y,rad));I.push(pos(az,y,rad-.018));}}
      plaque(p(j%4===0?'gris':j%3===0?'ombre':'ecorce'),E,I,nu,nv);
    }
    // Racines basses, laissées apparentes à la base (niveau proche).
    if(!loin)for(let i=0;i<4;i++){const a=phase+i*TAU/4+.25*r(),d=[Math.cos(a),0,Math.sin(a)],v=[d[2],0,-d[0]],
      c=mul(d,.32),u=mul(d,.105+.025*r()),w=[0,.052+.025*r(),0];c[1]=w[1]*.7;galet(p(i%2?'ecorce':'ombre'),c,u,v.map(x=>x*.063),w,r,6);}
    if(!loin)for(let i=0;i<5;i++){const q=rng(g^Math.imul(i+133,0x27d4eb2d)),a=phase+(i+.3)*TAU/5, y=.12+.30*q();
      const E=[],I=[];for(let j=0;j<2;j++)for(let k=0;k<2;k++){const h=y+j*(.075+.03*q()),az=a+(k?-.028:.028)+.013*j;
        const rad=profil(az,h)+.033+.006*j;E.push(pos(az,h,rad));I.push(pos(az,h,rad-.012));}
      plaque(p(i%3===0?'fibre':'gris'),E,I,2,2);}
    // Mousse en nappes, concentrée au pied humide et sur les lèvres du bois.
    const count=loin?5:38;
    for(let i=0;i<count;i++){const q=rng(g^Math.imul(i+71,0x85ebca6b)),cluster=i%3,az=phase+[.35,2.52,4.66][cluster]+(q()-.5)*.54;
      const haut=!loin&&i%7===0,y=haut?.531+.017*q():.04+.17*q()*q();
      const d=[Math.cos(az),0,Math.sin(az)],t=[-d[2],0,d[0]],rad=profil(az,y)+.024;
      const c=pos(az,y,rad),u=mul(t,loin?.064:.026+.024*q()),v=[0,Math.min(y*.8,.018+.022*q()),0],w=mul(d,.010+.007*q());
      // u × v = -d, inversion de v pour orienter le sommet vers l'extérieur.
      galet(p(i%5===0?'mousseClaire':i%3===0?'mousseSombre':'mousse'),c,u,mul(v,-1),w,q,loin?4:6);
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
