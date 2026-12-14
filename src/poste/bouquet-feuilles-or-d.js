(function(B){'use strict';B.poste=B.poste||{};
  const NOM='bouquet-feuilles-or-d', TAU=2*Math.PI;
  const add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]);
  const mul=(a,s)=>a.map(x=>x*s), dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const up=[0,1,0];
  const palettes={
    automne:[[.150,.096,.016],[.62,.36,.06],[.32,.186,.030],[.022,.031,.007]],
    printemps:[[.085,.15,.025],[.21,.34,.067],[.13,.23,.036],[.036,.075,.012]],
    ete:[[.039,.078,.013],[.13,.23,.031],[.067,.135,.020],[.022,.031,.007]],
    hiver:[[.096,.047,.015],[.24,.126,.035],[.15,.077,.023],[.048,.035,.014]]
  };
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 541;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Normales par nappe : la tranche mince de la feuille reste un pli net.
  function mesh(piece,p,faces,orienter){
    const centre=mul(p.reduce(add,[0,0,0]),1/p.length), acc=p.map(()=>[0,0,0]);
    const f=faces.map(face=>{
      const q=face.slice();let n=cross(sub(p[q[1]],p[q[0]]),sub(p[q[2]],p[q[0]]));
      if(orienter&&dot(n,sub(p[q[0]],centre))<0){[q[1],q[2]]=[q[2],q[1]];n=mul(n,-1);}
      n=unit(n);
      for(let j=0;j<3;j++){
        const a=sub(p[q[(j+1)%3]],p[q[j]]),b=sub(p[q[(j+2)%3]],p[q[j]]);
        acc[q[j]]=add(acc[q[j]],mul(n,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));
      }
      return [q,n];
    });
    for(const [q,n] of f){
      const ns=q.map(i=>{const a=unit(acc[i]);return dot(a,n)>.04?a:n;});
      piece.tri.push([...q.map(i=>p[i]),...ns]);
    }
  }
  function rameau(piece,a,b,r0,r1,phase){
    const d=unit(sub(b,a)),u=unit(cross(d,Math.abs(d[1])>.9?[1,0,0]:up)),v=cross(d,u),p=[];
    for(let k=0;k<2;k++)for(let j=0;j<3;j++){
      const t=phase+j*TAU/3,r=k?r1:r0;
      p.push(add(k?b:a,add(mul(u,r*Math.cos(t)),mul(v,r*Math.sin(t)))));
    }
    mesh(piece,p,[[0,2,1],[3,4,5],[0,1,4],[0,4,3],[1,2,5],[1,5,4],[2,0,3],[2,3,5]],true);
  }
  function petiole(piece,a,b){
    const d=unit(sub(b,a)),u=unit(cross(d,Math.abs(d[1])>.9?[1,0,0]:up)),v=cross(d,u);
    const p=[b];for(let j=0;j<3;j++)p.push(add(a,add(mul(u,.0009*Math.cos(j*TAU/3)),mul(v,.0009*Math.sin(j*TAU/3)))));
    mesh(piece,p,[[1,2,3],[0,2,1],[0,3,2],[0,1,3]],true);
  }
  function feuille(piece,base,d,longueur,largeur,roll,pli,usure,r,loin,encoche){
    const v0=unit(cross(up,d)),n0=cross(d,v0),v=add(mul(v0,Math.cos(roll)),mul(n0,Math.sin(roll))),n=cross(d,v);
    const point=(t,w,h)=>add(base,add(mul(d,t*longueur),add(mul(v,w*largeur),mul(n,h))));
    const bord=[point(0,0,0)];
    if(loin){bord.push(point(.46,1,-.002),point(1,0,pli),point(.54,-.84,-.001));}
    else{
      // Contour dissymétrique, une encoche rare et un bout desséché retroussé.
      bord.push(point(.20,.58,-.0015),point(.46,1-usure*.28,-.003+r()*.004));
      if(encoche)bord.push(point(.56,.60-usure*.22,.002+pli*.24));
      bord.push(point(.76,.58,.001+pli*.55),point(1,0,pli),point(.73,-.65,.002+pli*.36),
        point(.51,-.94+usure*.10,-.004+r()*.004),point(.23,-.56,-.001));
    }
    const m=bord.length, nervure=.0035+.0035*r(), haut=point(.45,.025,nervure+pli*.24),bas=point(.45,.025,nervure-.0023+pli*.24);
    const f1=[],f2=[];for(let j=0;j<m;j++){f1.push([m,(j+1)%m,j]);f2.push([m,j,(j+1)%m]);}
    mesh(piece,[...bord,haut],f1,false);mesh(piece,[...bord,bas],f2,false);
  }
  B.poste[NOM]={placement:{recul:[2,12],pas:.68,souplesse:.76,rayon:.52,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},g=seed(o.graine),loin=o.niveau===1;
    const saison=typeof o.saison==='string'&&Object.hasOwn(palettes,o.saison)?o.saison:'automne', hiver=saison==='hiver';
    const vent=typeof o.vent==='number'&&Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
    const pieces=[],memo=Object.create(null), noms=['or-ombre','or-clair','or-poussiere','olive'];
    function piece(i){if(!memo[i]){memo[i]={nom:'poste-'+NOM+'-'+(i===4?'rameaux':noms[i]),tri:[],mat:i===4?26:27,couleur:(i===4?[.050,.036,.026]:palettes[saison][i]).slice(),groupe:NOM};pieces.push(memo[i]);}return memo[i];}
    const r0=rng(g),phase=r0()*TAU;
    const bois=piece(4), orientations=[0,2.04,4.19,.87,3.13,5.35], attaches=[];
    const hauteurs=[.20,.34,.25,.31,.16,.37],portees=[.405,.382,.415,.375,.403,.365];
    for(let k=0;k<6;k++){
      const r=rng(g^Math.imul(k+1,0x9e3779b1)),a=phase+orientations[k]+.18*(r()-.5);
      const ext=[Math.cos(a),0,Math.sin(a)],lat=[-ext[2],0,ext[0]],s=portees[k]*(.94+.10*r());
      const h=hauteurs[k]*(.86+.25*r()),decal=.085*(r()-.5),p0=k<3?[0,0,0]:attaches[k-3];
      const p2=add(add(mul(ext,s),mul(lat,decal*.45)),[vent*.016,h,0]);
      const p1=add(mix(p0,p2,.34),add(mul(lat,decal),[0,.038,0]));
      const p3=add(mix(p0,p2,.72),add(mul(lat,-decal*.58),[0,.020,0]));
      const chemin=t=>t<.34?mix(p0,p1,t/.34):t<.72?mix(p1,p3,(t-.34)/.38):mix(p3,p2,(t-.72)/.28);
      if(k<3)attaches.push(loin?mix(p0,p2,.34):p1);
      if(loin)rameau(bois,p0,p2,k<3?.0052:.0030,.0008,a);
      else{rameau(bois,p0,p1,k<3?.0052:.0030,.0030,a);rameau(bois,p1,p3,.0030,.0018,a+.16);rameau(bois,p3,p2,.0018,.0008,a+.30);}
      const ordre=Array.from({length:10},(_,i)=>({i,score:i+4.4*(r()-.5)})).sort((a,b)=>a.score-b.score);
      const teintes=[];ordre.forEach(({i},rang)=>{teintes[i]=rang===0?3:rang<4?0:rang<7?2:1;});
      for(let j=0;j<10;j++){
        const q=rng(g^Math.imul(k*10+j+1,0x85ebca6b)),side=j%2?1:-1;
        const t=.15+j*.088+.078*(q()-.5),a0=loin?mix(p0,p2,t):chemin(t);
        const pitch=.07+.90*(q()-.5)+(k%3===1?.12:0);
        const d=unit(add(add(mul(ext,.49+.39*q()),mul(lat,side*(.25+.68*q()))),[0,pitch,0]));
        const len=.0605+.027*q(),wid=len*(.285+.105*q()),roll=(q()-.5)*2.65;
        const usure=q()<.23?.28+.55*q():0,pli=(q()-.52)*.017+(usure>.3?.003:0);
        // Répartition stable, trois ors et une minorité olive ; les feuilles les plus internes restent sombres.
        const teinte=teintes[j];
        const p=add(a0,mul(d,.009+.006*q()));
        if(loin&&j!==0&&j!==3&&j!==6&&j!==9)continue;
        if(hiver&&(j!==3&&j!==9||k%2===1&&j===3))continue;
        if(!loin)petiole(bois,a0,p);
        feuille(piece(teinte),loin?a0:p,d,len,wid,roll,pli,usure,q,loin,j%3===0);
      }
    }
    // Le point bas des collets est exactement sur le plan de montage y=0.
    const sommets=new Set();let minY=Infinity;
    for(const p of pieces)for(const t of p.tri)for(let i=0;i<3;i++){sommets.add(t[i]);minY=Math.min(minY,t[i][1]);}
    for(const p of sommets)p[1]-=minY;
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
