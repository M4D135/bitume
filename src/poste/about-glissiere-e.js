(function(B){'use strict';B.poste=B.poste||{};
  const NOM='about-glissiere-e';
  const add=(a,b)=>a.map((v,i)=>v+b[i]);
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  // Normales par famille de surfaces : plis de tôle nets, ondes lissées.
  function mesh(piece,p,faces){
    const sums=new Map(), normals=[];
    for(const [a,b,c,g] of faces){
      const n=unit(cross(sub(p[b],p[a]),sub(p[c],p[a]))); normals.push(n);
      for(const [i,j,k] of [[a,b,c],[b,c,a],[c,a,b]]){
        const u=sub(p[j],p[i]),v=sub(p[k],p[i]);
        const angle=Math.atan2(Math.hypot(...cross(u,v)),dot(u,v));
        const key=g+':'+i;sums.set(key,add(sums.get(key)||[0,0,0],mul(n,angle)));
      }
    }
    const smooth=new Map([...sums].map(([k,v])=>[k,unit(v)]));
    faces.forEach(([a,b,c,g],i)=>{
      const n=normals[i],ns=[a,b,c].map(k=>{const s=smooth.get(g+':'+k);return dot(s,n)>1e-5?s:n;});
      piece.tri.push([p[a],p[b],p[c],...ns]);
    });
  }
  function quad(f,a,b,c,d,g){f.push([a,b,c,g],[a,c,d,g]);}
  // Section ouverte de W, épaissie et fermée aux deux extrémités.
  // Le bord routier est -z ; le nez descend dans le sens +x.
  function rail(piece,stations,profil){
    const m=profil.length,n=2*m,p=[],f=[];
    for(const [x,bas,h,z,onde] of stations){
      for(let dos=0;dos<2;dos++)for(let j=0;j<m;j++){
        const [u,v]=profil[dos?m-1-j:j];
        p.push([x===2?x-.025*(1-Math.sin(Math.PI*u)):x,bas+h*u,z+v*onde+(dos?.0035:0)]);
      }
    }
    for(let i=0;i<stations.length-1;i++)for(let j=0;j<n;j++){
      const k=(j+1)%n,g=j<m-1?'avant':j===m-1?'haut':j<n-1?'dos':'bas';
      quad(f,i*n+j,i*n+k,(i+1)*n+k,(i+1)*n+j,g);
    }
    const end=(stations.length-1)*n;
    for(let j=0;j<m-1;j++){
      quad(f,j,n-1-j,n-2-j,j+1,'coupe-depart');
      quad(f,end+j,end+j+1,end+n-2-j,end+n-1-j,'coupe-fin');
    }
    mesh(piece,p,f);
  }
  function box(piece,x0,x1,y0,y1,z0,z1){
    const p=[[x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0],[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]],f=[];
    [[0,3,2,1],[4,5,6,7],[0,1,5,4],[3,7,6,2],[0,4,7,3],[1,2,6,5]].forEach((q,i)=>quad(f,...q,i));mesh(piece,p,f);
  }
  // Tête de boulon hexagonale, chanfreinée, axe z.
  function boulon(piece,x,y,z,r){
    const p=[],f=[],n=6;
    for(const [zz,rr] of [[z,r],[z-.005,r],[z-.008,r*.74]])for(let j=0;j<n;j++){
      const a=j*Math.PI/3;p.push([x+rr*Math.cos(a),y+rr*Math.sin(a),zz]);
    }
    for(let k=0;k<2;k++)for(let j=0;j<n;j++)quad(f,k*n+j,(k+1)*n+j,(k+1)*n+(j+1)%n,k*n+(j+1)%n,'flanc'+j);
    for(let j=1;j<n-1;j++){f.push([0,j,j+1,'dos'],[2*n,2*n+j+1,2*n+j,'face']);}
    mesh(piece,p,f);
  }
  function graine(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  B.poste[NOM]={placement:{recul:[.55,.85],pas:4,souplesse:0,rayon:2.1,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
    const h=graine(o.graine),patine=((Math.imul(h^0x7f4a7c15,2654435761)>>>0)/4294967296-.5)*.045;
    const pieces=[];
    const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
    const acier=piece('lisse',1.125,[.34+patine,.29+patine,.25+patine]);
    const stations=[[-2,.43,.32,0,1],[-1.60,.43,.32,0,1],[-1.05,.405,.32,0,1],[-.35,.33,.32,.012,1],[.40,.22,.29,.034,1],[1.08,.105,.23,.070,.92],[1.60,.022,.15,.112,.72],[1.85,.004,.094,.145,.43],[1.96,0,.063,.164,.33],[2,0,.045,.175,.28]];
    const profil=[[0,.006],[.055,-.007],[.12,-.030],[.20,-.065],[.29,-.074],[.39,-.038],[.50,-.004],[.61,-.038],[.71,-.074],[.80,-.065],[.88,-.030],[.945,-.007],[1,.006]];
    rail(acier,loin?stations.filter((_,i)=>[0,2,4,6,9].includes(i)):stations,loin?profil.filter((_,i)=>[0,2,4,6,8,10,12].includes(i)):profil);
    const poteaux=piece('poteaux',1.125,[.245,.221,.199]);
    for(const [x,haut,z] of [[-1.73,.64,.015],[-.68,.56,.035],[.50,.39,.065]]){
      box(poteaux,x-.045,x+.045,0,haut,z+.023,z+.102);
      if(!loin)box(poteaux,x-.085,x+.085,haut-.115,haut-.048,z+.013,z+.026);
    }
    const support=piece('support-reflecteur',7.375,[.049,.045,.039]);
    box(support,-1.53,-1.28,.637,.681,-.084,-.050);
    const reflet=piece('bande-reflechissante',17,[.67,.61,.47]);
    box(reflet,-1.515,-1.295,.645,.673,-.088,-.083);
    if(!loin){
      const fix=piece('fixations',1.125,[.42,.37,.31]);
      for(const [x,y,z] of [[-1.73,.525,-.073],[-1.73,.655,-.073],[-.68,.456,-.066],[-.68,.592,-.066],[.50,.285,-.041],[.50,.398,-.041]])boulon(fix,x,y,z,.012);
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
