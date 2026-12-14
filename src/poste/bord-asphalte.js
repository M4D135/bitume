(function(B){'use strict';B.poste=B.poste||{};
  // Bord droit : x longitudinal, z vers l'accotement. Profil fixe aux raccords.
  const TAU=2*Math.PI, add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>a+(b-a)*t;
  const palette={asphalte:[7,[.038,.041,.043]],terre:[18.125,[.105,.075,.043]],
    terreClaire:[18.125,[.116,.083,.047]],terreSombre:[18.125,[.095,.068,.039]],bitume:[7,[.023,.024,.024]],eclat:[7,[.057,.059,.058]],
    grain0:[23,[.075,.078,.073]],grain1:[23,[.13,.124,.108]],grain2:[23,[.23,.218,.186]],
    herbe0:[27,[.067,.121,.031]],herbe1:[27,[.114,.161,.040]],herbe2:[27,[.17,.126,.042]]};
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 98;}
  function alea(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  function face(p,a,b,c,na,nb,nc){const n=unit(cross(sub(b,a),sub(c,a)));p.tri.push([a,b,c,na&&dot(n,na)>1e-7?na:n,nb&&dot(n,nb)>1e-7?nb:n,nc&&dot(n,nc)>1e-7?nc:n]);}
  // Volume étoilé, normales pondérées par angle ; pas de lissage entre grains.
  function volume(p,v,f){const centre=mul(v.reduce(add,[0,0,0]),1/v.length), ns=v.map(()=>[0,0,0]);
    const fs=f.map(t=>{let [a,b,c]=t,n=cross(sub(v[b],v[a]),sub(v[c],v[a]));if(dot(n,sub(v[a],centre))<0){[b,c]=[c,b];n=mul(n,-1);}n=unit(n);
      const ids=[a,b,c];for(let j=0;j<3;j++){const i=ids[j],u=sub(v[ids[(j+1)%3]],v[i]),w=sub(v[ids[(j+2)%3]],v[i]);ns[i]=add(ns[i],mul(n,Math.atan2(Math.hypot(...cross(u,w)),dot(u,w))));}return ids;});
    const nn=ns.map(unit);for(const [a,b,c] of fs)face(p,v[a],v[b],v[c],nn[a],nn[b],nn[c]);}
  // Profils extrudés : lissage longitudinal, plis francs entre flanc et surface.
  function bande(p,sections){const m=sections[0].length,n=sections.length-1;
    for(let j=0;j<m;j++){const k=(j+1)%m, ns=[];
      for(let i=0;i<n;i++){const a=sections[i][j],b=sections[i][k],c=sections[i+1][k],d=sections[i+1][j];ns.push(unit(add(cross(sub(b,a),sub(c,a)),cross(sub(c,a),sub(d,a)))));}
      const lisse=sections.map((_,i)=>i===0?ns[0]:i===n?ns[n-1]:unit(add(ns[i-1],ns[i])));
      for(let i=0;i<n;i++){const a=sections[i][j],b=sections[i][k],c=sections[i+1][k],d=sections[i+1][j];face(p,a,b,c,lisse[i],lisse[i],lisse[i+1]);face(p,a,c,d,lisse[i],lisse[i+1],lisse[i+1]);}}
    for(let j=1;j<m-1;j++){face(p,sections[0][0],sections[0][j+1],sections[0][j]);face(p,sections[n][0],sections[n][j],sections[n][j+1]);}}
  function grain(p,x,y,z,rx,rz,h,n,r){const a=r()*TAU,v=[[x,y,z],[x+(r()-.5)*rx*.6,y+h,z+(r()-.5)*rz*.6]],f=[];
    for(let i=0;i<n;i++){const t=a+i*TAU/n,s=.76+.24*r();v.push([x+rx*s*Math.cos(t),y+h*(.26+.2*r()),z+rz*s*Math.sin(t)]);}
    for(let i=0;i<n;i++){const j=2+i,k=2+(i+1)%n;f.push([0,j,k],[1,k,j]);}volume(p,v,f);}
  function brin(p,x,y,z,h,az,largeur,penche){const u=[Math.cos(az),0,Math.sin(az)],w=[-u[2],0,u[0]];
    const a=add([x,y,z],mul(u,-largeur)),b=add([x,y,z],mul(u,largeur)),c=add([x,y+.001,z],mul(w,.002)),d=add([x,y+h,z],mul(w,penche));
    volume(p,[a,b,c,d],[[0,1,2],[0,3,1],[1,3,2],[2,3,0]]);}
  // Fissure en coin : nervure très fine à peine au-dessus de la chaussée.
  function fissure(p,a,b,w){const d=unit([b[0]-a[0],0,b[2]-a[2]]),u=[-d[2]*w,0,d[0]*w],c=add(a,u),e=add(a,mul(u,-1));
    volume(p,[c,e,b,add(a,[0,.0007,0])],[[0,1,2],[0,3,1],[1,3,2],[2,3,0]]);}
  B.poste['bord-asphalte']={placement:{recul:[0,0],pas:4,souplesse:0,rayon:2.1,raccord:4},creer(options){
    const o=options&&typeof options==='object'?options:{},g=seed(o.graine),loin=o.niveau===1,n=loin?8:40;
    const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
    const teintes={printemps:[[.061,.132,.029],[.098,.177,.045],[.125,.15,.043]],ete:[[.075,.117,.026],[.126,.153,.037],[.18,.144,.045]],automne:[palette.herbe0[1],palette.herbe1[1],palette.herbe2[1]],hiver:[[.069,.074,.029],[.113,.104,.038],[.153,.117,.052]]};
    const pieces=[],parNom=Object.create(null),piece=nom=>{if(!parNom[nom]){const [mat,col]=palette[nom],couleur=nom.startsWith('herbe')?teintes[saison][+nom.slice(-1)]:col;parNom[nom]={nom:'poste-bord-asphalte-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:'bord-asphalte'};pieces.push(parNom[nom]);}return parNom[nom];};
    const rng=(f,i)=>alea(g^Math.imul(f,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
    // Les deux extrémités ont strictement le même profil, tous LOD et graines.
    const profils=[];for(let i=0;i<=n;i++){const t=i/n,x=-2+4*t,r=rng(1,i*40/n),s=Math.sin(Math.PI*t),enveloppe=i===0||i===n?0:s;
      const bord=.025+enveloppe*(.075*Math.sin(t*TAU*3)+.045*Math.sin(t*TAU*7)+.145*(r()-.5));
      const haut=.032+enveloppe*(.012*(r()-.5)),terre=.012+enveloppe*.012*(r()-.5);
      profils.push({x,bord,haut,terre});}
    const a=profils.map(({x,bord,haut})=>[[x,0,-.48],[x,.026,-.48],[x,.029,-.27],[x,haut,bord],[x,0,bord+.025]]);
    const b=profils.map(({x,bord,terre})=>[[x,0,bord+.025],[x,terre,bord+.025],[x,terre*.9,.32],[x,.004,.60],[x,0,.60]]);
    bande(piece('asphalte'),a);bande(piece('terre'),b);
    function profil(x){const t=(x+2)*n/4,i=Math.min(n-1,Math.max(0,Math.floor(t))),u=t-i,p=profils[i],q=profils[i+1];return {bord:mix(p.bord,q.bord,u),haut:mix(p.haut,q.haut,u),terre:mix(p.terre,q.terre,u)};}
    // Hauteur exacte des triangles porteurs, y compris leurs diagonales.
    function sol(x,z){const t=(x+2)*n/4,i=Math.min(n-1,Math.max(0,Math.floor(t))),u=t-i;
      for(const sections of [a,b])for(let j=1;j<sections[i].length-1;j++){
        const A=sections[i][j],B=sections[i][j+1],C=sections[i+1][j+1],D=sections[i+1][j];
        const zl=mix(A[2],D[2],u),zr=mix(B[2],C[2],u);if(z<zl-1e-10||z>zr+1e-10||zr-zl<1e-9)continue;
        const yl=mix(A[1],D[1],u),yr=mix(B[1],C[1],u),zm=mix(A[2],C[2],u),ym=mix(A[1],C[1],u);
        return z<zm?mix(yl,ym,(z-zl)/Math.max(1e-9,zm-zl)):mix(ym,yr,(z-zm)/Math.max(1e-9,zr-zm));}
      return .004;}
    // Petites croûtes terreuses irrégulières, de faible relief et teintes voisines.
    if(!loin)for(let i=0;i<14;i++){const r=rng(7,i),x=-1.87+3.74*r(),p=profil(x),z=mix(p.bord+.11,.48,r()),rx=.032+.052*r(),rz=.019+.035*r(),h=.001+.0018*r();
      grain(piece(i%2?'terreClaire':'terreSombre'),x,Math.max(0,sol(x,z)-h*.25),z,rx,rz,h,5,r);}
    // Gravillons déchaussés : concentration au pied de la cassure, taille très variée.
    for(let i=0;i<(loin?22:128);i++){const r=rng(2,i),x=-1.92+3.84*r(),p=profil(x),t=r(),z=p.bord+.044+(.50-p.bord-.044)*t*t;
      const rx=(loin?.020:.004)+(loin?.019:.028)*r()*r(),rz=rx*(.5+.6*r()),h=rx*(.35+.32*r());
      grain(piece('grain'+(r()<.55?0:r()<.75?1:2)),x,Math.max(0,sol(x,z)-h*.22),z,rx,rz,h,loin?3:4,r);}
    // Micro-granulats : le goudron contient aussi du grain, pas uniquement son bord.
    if(!loin)for(let i=0;i<164;i++){const r=rng(6,i),x=-1.96+3.92*r(),p=profil(x),z=mix(-.455,p.bord-.013,r()),rx=.0025+.010*r()*r(),rz=rx*(.5+.6*r()),h=.001+.0025*r();
      grain(piece(i%5===0?'grain1':i%3===0?'grain0':'eclat'),x,Math.max(0,sol(x,z)-h*.25),z,rx,rz,h,3,r);}
    // Fragments noirs de la croûte et granulats clairs incrustés dans le goudron.
    for(let i=0;i<(loin?6:62);i++){const r=rng(3,i),x=-1.94+3.88*r(),p=profil(x),z=p.bord-.055*r()+.065*(r()-.45),rx=(loin?.015:.004)+.026*r(),rz=rx*(.55+.45*r()),h=.003+.005*r();
      grain(piece(i%4===0?'grain1':'eclat'),x,Math.max(0,sol(x,z)-h*.35),z,rx,rz,h,loin?3:4,r);}
    for(let i=0;i<(loin?3:19);i++){const r=rng(4,i),x=-1.8+3.6*r(),p=profil(x),z=p.bord-.017,xx=x+(.05+.13*r())*(r()<.5?-1:1),zz=Math.max(-.36,z-.09-.14*r());
      const w=.0017+.0028*r(),mx=mix(x,xx,.48)+.018*(r()-.5),mz=mix(z,zz,.42),m=[mx,sol(mx,mz)+.0015,mz];
      fissure(piece('bitume'),[x,sol(x,z)+.0018,z],loin?[xx,sol(xx,zz)+.0014,zz]:m,w);
      if(!loin)fissure(piece('bitume'),m,[xx,sol(xx,zz)+.0014,zz],w*.68);}
    for(let i=0;i<(loin?12:28);i++){const r=rng(5,i),x=-1.83+3.66*r(),p=profil(x),z=mix(p.bord+.10,.49,.12+.88*r());
      for(let j=0;j<(loin?1:5);j++){const az=r()*TAU,xx=x+.025*(r()-.5),zz=z+.025*(r()-.5),h=(.030+.105*r())*(saison==='hiver'?.68:1);
        brin(piece('herbe'+(i+j)%3),xx,sol(xx,zz),zz,h,az,.0025+.0035*r(),.012+.061*r());}}
    return pieces;}};
})(globalThis.BITUME=globalThis.BITUME||{});
