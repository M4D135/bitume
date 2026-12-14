(function(B){'use strict';B.poste=B.poste||{};
  // Quai longitudinal : x avant, z côté eau, y=0 pied du mur.
  // Les extrémités x=±4, le tablier et le couronnement ont des profils fixes.
  const T=2*Math.PI, add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function rng(g){let s=46;if(typeof g==='number'&&Number.isFinite(g))s=g>>>0;
    else if(typeof g==='string'){s=2166136261;for(let i=0;i<g.length;i++)s=Math.imul(s^g.charCodeAt(i),16777619)>>>0;}
    return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^s>>>15,1|s);t^=t+Math.imul(t^t>>>7,61|t);return ((t^t>>>14)>>>0)/4294967296;};}
  // Volumes convexes : orientation par centre, normales pondérées par angle.
  function mesh(p,v,f,oriente){const c=mul(v.reduce(add,[0,0,0]),1/v.length),n=v.map(()=>[0,0,0]);
    const inverse=oriente&&f.reduce((s,[a,b,d])=>s+dot(sub(v[a],c),cross(sub(v[b],c),sub(v[d],c))),0)<0;
    const fs=f.map(a=>{let [i,j,k]=a;let q=cross(sub(v[j],v[i]),sub(v[k],v[i]));
      if(oriente?inverse:dot(q,sub(v[i],c))<0){[j,k]=[k,j];q=mul(q,-1);}const u=unit(q),ids=[i,j,k];
      for(let l=0;l<3;l++){const z=ids[l],a=sub(v[ids[(l+1)%3]],v[z]),b=sub(v[ids[(l+2)%3]],v[z]);n[z]=add(n[z],mul(u,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));}return ids;});
    const ns=n.map(unit);for(const [a,b,c] of fs){const fn=unit(cross(sub(v[b],v[a]),sub(v[c],v[a]))),norm=i=>dot(fn,ns[i])>.025?ns[i]:fn;p.tri.push([v[a],v[b],v[c],norm(a),norm(b),norm(c)]);}}
  function rings(p,v,m,k,plat){const f=[];for(let i=0;i<k-1;i++)for(let j=0;j<m;j++){const a=i*m+j,b=i*m+(j+1)%m;f.push([a,b,b+m],[a,b+m,a+m]);}
    for(let j=1;j<m-1;j++)f.push([0,j+1,j],[(k-1)*m,(k-1)*m+j,(k-1)*m+j+1]);const start=p.tri.length;mesh(p,v,f,true);if(plat)for(let i=start+(k-1)*m*2;i<p.tri.length;i++){const t=p.tri[i],n=unit(cross(sub(t[1],t[0]),sub(t[2],t[0])));t[3]=t[4]=t[5]=n;}}
  // Bloc à pans coupés : plan x/y ou x/z, extrusion sur le troisième axe.
  function block(p,c,s,axe,bevel,relief){const a=s[0]/2,b=s[1]/2,d=s[2]/2,h=bevel*Math.min(a,b,d);
    const contour=h?[[ -a+h,-b],[a-h,-b],[a,-b+h],[a,b-h],[a-h,b],[-a+h,b],[-a,b-h],[-a,-b+h]]:[[-a,-b],[a,-b],[a,b],[-a,b]];
    const v=[];for(const [z,k] of (relief?[[-d,1],[d*.38,1],[d,.91]]:[[-d,1],[d,1]]))for(const [x,y] of contour)v.push(add(c,axe===1?[x*k,z,y*k]:[x*k,y*k,z]));rings(p,v,contour.length,relief?3:2,true);}
  // Tour de révolution, profil (hauteur, rayon), y vertical.
  function lathe(p,c,profile,m){const v=[];for(const [h,r] of profile)for(let j=0;j<m;j++){const a=T*j/m;v.push(add(c,[r*Math.cos(a),h,r*Math.sin(a)]));}rings(p,v,m,profile.length);}
  // Anneau véritable, non convexe : normales analytiques et ordre des faces local.
  function torus(p,c,R,r,m,n){const v=[],ns=[];for(let i=0;i<m;i++)for(let j=0;j<n;j++){const a=T*i/m,b=T*j/n,u=[Math.cos(a),Math.sin(a),0],w=add(mul(u,Math.cos(b)),[0,0,Math.sin(b)]);v.push(add(c,add(mul(u,R),mul(w,r))));ns.push(w);}
    const tri=(a,b,c)=>{if(dot(cross(sub(v[b],v[a]),sub(v[c],v[a])),add(add(ns[a],ns[b]),ns[c]))<0)[b,c]=[c,b];p.tri.push([v[a],v[b],v[c],ns[a],ns[b],ns[c]]);};
    for(let i=0;i<m;i++)for(let j=0;j<n;j++){const a=i*n+j,b=((i+1)%m)*n+j,d=i*n+(j+1)%n,e=((i+1)%m)*n+(j+1)%n;tri(a,b,e);tri(a,e,d);}}
  function rod(p,a,b,r,m){const w=unit(sub(b,a)),u=unit(cross(w,Math.abs(w[1])<.9?[0,1,0]:[1,0,0])),v=cross(w,u),pts=[];
    for(const c of [a,b])for(let i=0;i<m;i++){const t=T*i/m;pts.push(add(c,add(mul(u,r*Math.cos(t)),mul(v,r*Math.sin(t)))));}rings(p,pts,m,2);}
  function fronde(p,a,b,larg){const w=unit(sub(b,a)),u=unit(cross(w,[0,0,1])),v=cross(w,u),m=add(a,mul(sub(b,a),.40));
    const pts=[a,b,add(m,mul(u,larg)),add(m,mul(v,larg*.19)),add(m,mul(u,-larg)),add(m,mul(v,-larg*.19))];
    const f=[];for(let i=0;i<4;i++){const j=2+i,k=2+(i+1)%4;f.push([0,j,k],[1,k,j]);}mesh(p,pts,f);}
  const palette={mortier:[23,[.096,.091,.077]],pierreA:[23,[.23,.215,.183]],pierreB:[23,[.17,.169,.151]],pierreC:[23,[.29,.274,.228]],humide:[23,[.087,.102,.092]],couronne:[23,[.36,.342,.295]],fer:[7,[.047,.049,.048]],rouille:[18.125,[.19,.075,.031]],algue:[27,[.034,.058,.018]],algueClaire:[27,[.062,.085,.026]],bouee:[17,[.64,.115,.045]],corde:[29.125,[.27,.20,.115]]};
  B.poste['port-quai']={placement:{recul:[2,4],pas:8,souplesse:0,rayon:4.6,raccord:8},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(o.graine),pieces=[],by={};
    const P=k=>{if(!by[k]){const [mat,couleur]=palette[k];by[k]={nom:'poste-port-quai-'+k,tri:[],mat,couleur:couleur.slice(),groupe:'port-quai'};pieces.push(by[k]);}return by[k];};
    // Noyau plein, sans jour aux joints entre modules.
    block(P('mortier'),[0,.76,0],[8,1.52,3.04],2,0);
    block(P('couronne'),[0,1.5425,0],[8,.045,3.28],2,0);
    const stone=(row,i)=>row===0||row===1&&i%5===0?'humide':['pierreA','pierreB','pierreC'][Math.floor(r()*3)];
    const rows=loin?2:5,cols=loin?5:13;
    for(let j=0;j<rows;j++){const h=1.48/rows,y=(j+.5)*h,offset=j%2?.42:0;
      const edges=[-4];for(let i=1;i<cols;i++)edges.push(-4+8*(i+offset)/cols+(r()-.5)*.11);edges.push(4);
      for(let i=0;i<edges.length-1;i++){const a=edges[i],b=edges[i+1],depth=.12+.055*r();
        block(P(stone(j,i)),[(a+b)/2,y+(r()-.5)*.025,1.52+depth/2],[b-a-.026,h-.025,depth],2,loin?0:.35+.4*r(),!loin&&(i+3*j)%7===0);}}
    // Couronnement en gros blocs, surface pavée en lits alternés.
    block(P(loin?'pierreA':'mortier'),[0,loin?1.610:1.585,-.25],[8,loin?.09:.04,2.80],2,0);
    const coping=loin?4:10;for(let i=0;i<coping;i++){const w=8/coping;block(P('couronne'),[-4+(i+.5)*w,1.64,1.40],[w-.018,.50,.15],1,loin?0:.6);}
    if(!loin){for(let j=0;j<3;j++){const z=-1.65+(j+.5)*.93,edges=[-4];for(let i=1;i<12;i++)edges.push(-4+8*(i+(j%2?.35:0))/12+(r()-.5)*.16);edges.push(4);for(let i=0;i<12;i++){const a=edges[i],b=edges[i+1];block(P(['pierreA','pierreB','pierreC'][Math.floor(r()*3)]),[(a+b)/2,1.63+(r()-.5)*.012,z],[b-a-.018,.912,.055],1,.6);}}
      for(let j=0;j<2;j++)for(let i=0;i<8;i++){const w=8/8;block(P(['pierreA','pierreB','pierreC'][Math.floor(r()*3)]),[-4+(i+.5)*w,(j+.5)*.735,-1.56],[w-.025,.705,.12],2,.65);}}
    // Trois bittes à tête champignon et anneaux d'amarrage en fer forgé.
    for(const x of [-2.7,0,2.7]){const c=[x,1.715,1.23];lathe(P('fer'),c,loin?[[0,.20],[.075,.20],[.32,.102],[.38,.19]]:[[0,.20],[.035,.22],[.075,.19],[.11,.12],[.30,.105],[.34,.19],[.39,.19],[.42,.155]],loin?5:12);
      if(!loin)for(let j=0;j<4;j++){const a=T*j/4;lathe(P('rouille'),add(c,[.16*Math.cos(a),.035,.16*Math.sin(a)]),[[0,.025],[.025,.025]],4);}
      block(P('rouille'),[x,1.22,1.69],[.20,.20,.06],2,loin?0:.6);
      torus(P('fer'),[x,1.11,1.76],.115,.025,loin?6:12,loin?4:6);}
    // Ligne de marée : traînées irrégulières, lanières épaisses et non des plans.
    const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
    const algues=loin?5:26;for(let i=0;i<algues;i++){const x=-3.85+7.7*(i+r()*.7)/algues,h=.12+.17*r(),z=1.71+.035*r(),y=.57+(r()-.5)*.16;
      const p=P(i%3?'algue':'algueClaire'),n=loin?1:(saison==='hiver'?2:4);
      for(let j=0;j<n;j++){const dx=(r()-.5)*.16;fronde(p,[x+dx*.5,y+.035*r(),z],[x+dx,y-h*(.55+.45*r()),z+.015+.06*r()],.018+.035*r());}}
    // Deux flotteurs d'amarrage oranges et cordages attachés aux anneaux.
    for(const x of [-2.7,2.7]){const bx=x+.25,cy=.62,z=1.96;
      lathe(P('bouee'),[bx,cy,z],loin?[[-.19,.08],[0,.20],[.19,.08]]:[[-.215,.055],[-.18,.13],[-.08,.19],[.055,.20],[.16,.145],[.205,.07]],loin?6:12);
      rod(P('corde'),[x,1.06,1.78],[bx,cy+.19,z],.016,loin?3:6);
      if(!loin)torus(P('fer'),[bx,cy+.22,z],.047,.012,8,5);}
    if(by.algueClaire){const f={printemps:1.13,ete:1.23,automne:1,hiver:.70}[saison];for(const k of ['algue','algueClaire'])if(by[k])by[k].couleur=by[k].couleur.map(v=>v*f);}
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
