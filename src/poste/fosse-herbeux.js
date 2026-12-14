(function(B){'use strict';B.poste=B.poste||{};
  // Fossé longitudinal : le fond repose sur y=0, les deux talus remontent
  // vers les accotements. Profil identique aux deux raccords x=±3 m.
  const NOM='fosse-herbeux', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 96;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  const Z=[-1.65,-1.47,-1.26,-1.06,-.83,-.63,-.44,0,.44,.63,.83,1.06,1.26,1.47,1.65];
  const H=[.018,.22,.46,.54,.39,.22,.045,.02,.045,.22,.39,.54,.46,.22,.018];
  const palettes={
    printemps:[[.070,.097,.031],[.082,.159,.033],[.133,.211,.047],[.073,.123,.032],[.23,.20,.069],[.12,.072,.028]],
    ete:[[.081,.088,.034],[.093,.132,.029],[.167,.183,.043],[.080,.113,.025],[.30,.22,.070],[.17,.096,.033]],
    automne:[[.055,.065,.022],[.070,.125,.027],[.155,.171,.044],[.063,.087,.025],[.27,.184,.050],[.26,.105,.022]],
    hiver:[[.055,.052,.029],[.062,.070,.031],[.101,.092,.043],[.089,.075,.033],[.21,.137,.049],[.116,.061,.025]]};
  function tri(p,a,b,c,na,nb,nc){const n=unit(cross(sub(b,a),sub(c,a)));p.tri.push([a,b,c,na&&dot(n,na)>0?na:n,nb&&dot(n,nb)>0?nb:n,nc&&dot(n,nc)>0?nc:n]);}
  // Petits volumes convexes : normales moyennées, orientation vers l'extérieur.
  function volume(p,v,faces){const centre=mul(v.reduce(add,[0,0,0]),1/v.length), ns=v.map(()=>[0,0,0]);
    const signe=faces.reduce((s,[a,b,c])=>s+dot(sub(v[a],centre),cross(sub(v[b],centre),sub(v[c],centre))),0)<0?-1:1;
    const fs=faces.map(f=>{let [a,b,c]=f;if(signe<0)[b,c]=[c,b];const n=unit(cross(sub(v[b],v[a]),sub(v[c],v[a])));for(const i of [a,b,c])ns[i]=add(ns[i],n);return [a,b,c];});
    const normals=ns.map(n=>Math.hypot(...n)>1e-12?unit(n):null);for(const [a,b,c] of fs)tri(p,v[a],v[b],v[c],normals[a],normals[b],normals[c]);}
  // Feuille ou brin à nervure relevée ; volume mince à quatre sommets médians.
  function lame(p,a,b,w,e,az,cambrure=.0,simple=false){const axe=unit(sub(b,a));let u=[Math.cos(az),0,Math.sin(az)];u=sub(u,mul(axe,dot(u,axe)));if(Math.hypot(...u)<1e-5)u=cross(axe,[0,1,0]);u=unit(u);const v=unit(cross(axe,u));
    const m=add(mix(a,b,.46),mul(v,cambrure)), pts=[a,b,add(m,mul(u,w)),add(m,mul(v,e)),add(m,mul(u,-w)),add(m,mul(v,-e))];
    if(simple){volume(p,[a,b,add(pts[2],mul(v,e)),pts[4]],[[0,1,2],[0,2,3],[0,3,1],[1,3,2]]);return;}
    const f=[];for(let i=0;i<4;i++){const j=2+i,k=2+(i+1)%4;f.push([0,j,k],[1,k,j]);}volume(p,pts,f);}
  function creer(options){const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), loin=o.niveau===1;
    const saison=typeof o.saison==='string'&&Object.hasOwn(palettes,o.saison)?o.saison:'automne', pal=palettes[saison];
    const vent=Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
    const pieces=[], P=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(p);return p;};
    const sol=P('talus',27,pal[0]), eau=P('eau-noire',17,[.009,.013,.012]), herbe=P('herbe-ombre',27,pal[1]), claire=P('herbe-lumiere',27,pal[2]), jonc=P('joncs',27,pal[3]), sec=P('chaumes',27,pal[4]), feuilles=P('litiere',27,pal[5]), rides=P('rides',17,[.042,.048,.036]), gazon=P('gazon-nuance',27,mul(pal[0],1.22)), vase=P('terre-humide',7,[.047,.032,.018]);
    const r=rng(s^0x3f1a2c6d), phase=r()*TAU, phase2=r()*TAU, nx=loin?3:20, nz=Z.length;
    const xs=Array.from({length:nx+1},(_,i)=>-3+6*i/nx);
    function profil(x,j){const h=H[j], env=Math.sin(Math.PI*(x+3)/6)**2;
      if(j===0||j===nz-1||x===-3||x===3)return h;
      return h+env*Math.min(h,.40)*((j===5||j===9?.32:.17)*Math.sin(2.2*x+phase+j*.9)+.13*Math.sin(5.1*x+phase2-j*.6));}
    const haut=xs.map(x=>Z.map((z,j)=>[x,profil(x,j),z]));
    // Hauteur exacte du triangle porteur : aucun brin ne flotte entre deux facettes.
    function hauteur(x,z){const i=Math.min(nx-1,Math.max(0,Math.floor((x+3)*nx/6)));let j=0;while(j<nz-2&&z>Z[j+1])j++;
      const a=haut[i][j][1],b=haut[i][j+1][1],c=haut[i+1][j][1],d=haut[i+1][j+1][1],u=(x-xs[i])/(xs[i+1]-xs[i]),v=(z-Z[j])/(Z[j+1]-Z[j]);
      return u+v<=1?a+(c-a)*u+(b-a)*v:d+(b-d)*(1-u)+(c-d)*(1-v);}
    const normal=(i,j)=>{const l=haut[Math.max(0,i-1)][j],r=haut[Math.min(nx,i+1)][j],a=haut[i][Math.max(0,j-1)],b=haut[i][Math.min(nz-1,j+1)];return unit(cross(sub(b,a),i===0||i===nx?[1,0,0]:sub(r,l)));};
    const ns=haut.map((ligne,i)=>ligne.map((_,j)=>normal(i,j)));
    for(let i=0;i<nx;i++){for(let j=0;j<nz-1;j++){const a=haut[i][j],b=haut[i][j+1],c=haut[i+1][j],d=haut[i+1][j+1],na=ns[i][j],nb=ns[i][j+1],nc=ns[i+1][j],nd=ns[i+1][j+1];const z=(Z[j]+Z[j+1])*.5, x=(xs[i]+xs[i+1])*.5;
      const bruit=Math.sin(4*x+phase+j*1.73)+.65*Math.sin(8*x+phase2-j*.88);
      const p=Math.abs(z)<.64&&Math.abs(z)>.2&&bruit>-.48?vase:bruit>.50?gazon:sol;
      tri(p,a,b,c,na,nb,nc);tri(p,b,d,c,nb,nd,nc);}
      const a=[xs[i],0,Z[0]],b=[xs[i],0,Z[nz-1]],c=[xs[i+1],0,Z[0]],d=[xs[i+1],0,Z[nz-1]];
      tri(sol,a,haut[i][0],c);tri(sol,c,haut[i][0],haut[i+1][0]);
      tri(sol,b,d,haut[i][nz-1]);tri(sol,d,haut[i+1][nz-1],haut[i][nz-1]);}
    const fond=[0,0,0], bord=[];
    for(let i=0;i<nx;i++)bord.push([xs[i],0,Z[0]]);
    for(let j=0;j<nz-1;j++)bord.push([3,0,Z[j]]);
    for(let i=nx;i>0;i--)bord.push([xs[i],0,Z[nz-1]]);
    for(let j=nz-1;j>0;j--)bord.push([-3,0,Z[j]]);
    for(let k=0;k<bord.length;k++)tri(sol,fond,bord[k],bord[(k+1)%bord.length]);
    for(const i of [0,nx])for(let j=0;j<nz-1;j++){
      const a=[xs[i],0,Z[j]],b=[xs[i],0,Z[j+1]],c=haut[i][j],d=haut[i][j+1];
      if(i===0){tri(sol,a,b,c);tri(sol,b,d,c);}else{tri(sol,a,c,b);tri(sol,b,c,d);}}
    const w=.59, y=.105;
    const v=[[-3,.014,-w],[-3,.014,w],[3,.014,-w],[3,.014,w],[-3,y,-w],[-3,y,w],[3,y,-w],[3,y,w]];
    volume(eau,v,[[0,1,2],[1,3,2],[4,6,5],[5,6,7],[0,4,1],[1,4,5],[2,3,6],[3,7,6],[0,2,4],[2,6,4],[1,5,3],[3,5,7]]);
    for(const t of eau.tri){const n=unit(cross(sub(t[1],t[0]),sub(t[2],t[0])));t[3]=t[4]=t[5]=n;}
    // Touffes irrégulières, mêlées de brins plus pâles et de chaumes couchés.
    const rg=rng(s^0x7d31ac), n=loin?22:500;
    for(let i=0;i<n;i++){const k=Math.floor(i/5), gr=rng(s^Math.imul(k+1,0x9e3779b1)), signe=k%2?1:-1;
      const x=-2.63+5.26*gr()+.22*(rg()-.5),z=signe*(.57+.89*gr()+.14*(rg()-.5)), az=TAU*rg();
      const h=(.055+.19*rg())*(saison==='hiver'?.68:1), l=.035+.14*rg(), a=[x,hauteur(x,z)-.009,z], b=[x+l*Math.cos(az)+.055*vent,a[1]+h,Math.max(-1.61,Math.min(1.61,z+l*Math.sin(az)))];
      lame(i%7===0?sec:i%3===0?claire:herbe,a,b,(loin?.045:.014)+.014*rg(),.0016,az+1.57,.008,!loin&&i%4!==0);}
    // Joncs groupés en lisière humide, tiges hautes et lames latérales.
    const rr=rng(s^0x86bc21), groupes=loin?6:11;
    for(let i=0;i<groupes;i++){const x=-2.58+5.16*(i+.22+.55*rr())/groupes,z=(i%2?1:-1)*(.46+.14*rr());
      for(let j=0;j<(loin?1:3);j++){const az=TAU*rr(), a=[x+.10*(rr()-.5),0,z+.065*(rr()-.5)];a[1]=Math.max(.055,hauteur(a[0],a[2])-.015);
        const h=(.34+.42*rr())*(saison==='hiver'?.83:1),b=add(a,[.11*Math.cos(az)+.12*vent,h,.10*Math.sin(az)]), p=saison==='hiver'||j===2?sec:jonc;
        lame(p,a,b,loin?.027:.008,.0028,az,.015);
        if(!loin)for(const t of [.28,.57]){const c=mix(a,b,t), q=az+(t<.5?1.8:-1.6);lame(p,c,add(c,[.16*Math.cos(q)+.04*vent,.13+.14*rr(),.16*Math.sin(q)]),.013,.002,q,.012);}}
    }
    // Feuilles rousses échouées ou flottantes, légèrement gondolées.
    const rf=rng(s^0xa27135), nf=loin?6:48;
    for(let i=0;i<nf;i++){const x=-2.76+5.52*rf(), z=(rf()-.5)*(i%3===0?.75:2.7),az=TAU*rf(), l=(.055+.075*rf())*(saison==='automne'?1:.72), xx=x+l*Math.cos(az),zz=z+l*Math.sin(az);
      const a=[x,Math.max(y,hauteur(x,z))+.006,z], b=[xx,Math.max(y,hauteur(xx,zz))+.010,zz];lame(feuilles,a,b,.012+.014*rf(),.0025,az+Math.PI/2,.006);}
    const rw=rng(s^0xa2e9), nr=loin?2:12;
    for(let i=0;i<nr;i++){const x=-2.72+5.44*rw(),z=(rw()-.5)*.62,l=.06+.17*rw();lame(rides,[x,y+.002,z],[x+l,y+.003,z+.009*(rw()-.5)],.005+.004*rw(),.0008,Math.PI/2);}
    return pieces.filter(p=>p.tri.length);
  }
  B.poste[NOM]={placement:{recul:[1.65,4.0],pas:6,souplesse:.20,rayon:Math.hypot(3,1.65),raccord:6},creer};
})(globalThis.BITUME=globalThis.BITUME||{});
