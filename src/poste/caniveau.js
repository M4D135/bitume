(function(B){'use strict';
  B.poste=B.poste||{};
  // Section longitudinale de 4 m, en mètres. Les deux profils terminaux
  // restent strictement identiques, même entre graines et niveaux de détail.
  const profil=[[-.36,.20],[-.345,.232],[-.31,.24],[-.23,.24],[-.20,.214],[-.16,.10],[-.12,.045],[.12,.045],[.16,.10],[.20,.214],[.23,.24],[.31,.24],[.345,.232],[.36,.20]];
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>a.map(v=>v/Math.hypot(...a));
  const add=(a,b)=>a.map((v,i)=>v+b[i]);
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 95;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Les indices décrivent des surfaces fermées orientées. Le lissage est
  // limité aux faces compatibles ; les arêtes du béton restent franches.
  function mesh(p,v,f,smooth,seuil=.45){
    const ns=f.map(([a,b,c])=>unit(cross(sub(v[b],v[a]),sub(v[c],v[a]))));
    const autour=v.map(()=>[]);f.forEach((face,i)=>face.forEach(j=>autour[j].push(i)));
    f.forEach((face,i)=>{
      const n=ns[i];
      const normal=j=>smooth?unit(autour[j].reduce((s,k)=>dot(n,ns[k])>seuil?add(s,ns[k]):s,[0,0,0])):n.slice();
      p.tri.push([...face.map(j=>v[j]),...face.map(normal)]);
    });
  }
  function quad(f,a,b,c,d){f.push([a,b,c],[a,c,d]);}
  function hauteur(z){for(let i=1;i<profil.length;i++){const [b,y]=profil[i], [a,h]=profil[i-1];if(z<=b)return h+(y-h)*(z-a)/(b-a);}return .20;}
  function beton(p){
    const v=[],f=[],n=profil.length;
    // 4 rangées : haut et bas à chaque extrémité.
    for(const x of [-2,2])for(const haut of [true,false])for(const [z,y] of profil)v.push([x,haut?y:0,z]);
    for(let i=0;i<n-1;i++){
      const j=i+1;
      quad(f,i,j,2*n+j,2*n+i); // dessus
      quad(f,n+i,3*n+i,3*n+j,n+j); // dessous
      quad(f,i,n+i,n+j,j); // bout -x
      quad(f,2*n+i,2*n+j,3*n+j,3*n+i); // bout +x
    }
    quad(f,0,2*n,3*n,n);
    quad(f,n-1,2*n-1,4*n-1,3*n-1);
    mesh(p,v,f,true,.80);
  }
  // Fonte : prismes à coins tronqués et chanfreins sur les deux faces.
  function bloc(p,x,z,l,w,y,h,b){
    const v=[],f=[];
    if(!b){
      for(const yy of [y,y+h])for(const [a,c] of [[-1,-1],[-1,1],[1,1],[1,-1]])v.push([x+a*l/2,yy,z+c*w/2]);
      quad(f,3,2,1,0);quad(f,4,5,6,7);
      for(let i=0;i<4;i++){const j=(i+1)%4;quad(f,i,j,j+4,i+4);}
    }else{
      for(let k=0;k<4;k++){
        const bord=k===0||k===3?b*.65:0,a=l/2-bord,c=w/2-bord,d=b*.8;
        const yy=[y,y+b,y+h-b,y+h][k];
        for(const [u,t] of [[-a+d,-c],[-a,-c+d],[-a,c-d],[-a+d,c],[a-d,c],[a,c-d],[a,-c+d],[a-d,-c]])v.push([x+u,yy,z+t]);
      }
      for(let i=1;i<7;i++){f.push([0,i+1,i],[24,24+i,25+i]);}
      for(let k=0;k<3;k++)for(let i=0;i<8;i++){const a=k*8+i,b=k*8+(i+1)%8;quad(f,a,b,b+8,a+8);}
    }
    mesh(p,v,f,false);
  }
  // Volume mince, fermé, pour mousse, dépôts et feuilles. Anneau horizontal
  // irrégulier et deux sommets ; les feuilles ont une nervure bombée réelle.
  function depot(p,x,z,rx,rz,a,h,n,r,offset=0,support=hauteur){
    const v=[[x,support(z)+offset+h*.82,z],[x,support(z)+offset-.001,z]],f=[];
    for(let i=0;i<n;i++){
      const t=i*2*Math.PI/n,k=.84+.16*r(),u=rx*Math.cos(t)*k,w=rz*Math.sin(t)*k;
      const xx=x+u*Math.cos(a)-w*Math.sin(a),zz=z+u*Math.sin(a)+w*Math.cos(a);
      v.push([xx,support(zz)+offset+h*(.12+.10*r()),zz]);
    }
    for(let i=0;i<n;i++){const j=2+i,k=2+(i+1)%n;f.push([0,k,j],[1,j,k]);}
    mesh(p,v,f,true);
  }
  function feuille(p,x,z,l,w,a,h,r,loin){
    if(loin){depot(p,x,z,l,w,a,h,3,r,.003);return;}
    const v=[[x,hauteur(z)+h+.003,z],[x,hauteur(z)+.0005,z]],f=[];
    for(const [u,t] of [[1,0],[.30,.72],[-.37,1],[-1,0],[-.31,-.85],[.39,-.63]]){
      const xx=x+l*u*Math.cos(a)-w*t*Math.sin(a),zz=z+l*u*Math.sin(a)+w*t*Math.cos(a);
      v.push([xx,hauteur(zz)+.003+h*(.12+.38*r()),zz]);
    }
    for(let i=0;i<6;i++){const j=2+i,k=2+(i+1)%6;f.push([0,k,j],[1,j,k]);}
    mesh(p,v,f,true);
  }
  B.poste['caniveau']={
    placement:{recul:[.05,.40],pas:4,souplesse:0,rayon:.36,raccord:4},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,g=seed(o.graine);
      const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
      const palettes={printemps:[[.10,.17,.036],[.17,.23,.055]],ete:[[.075,.115,.028],[.14,.16,.040]],automne:[[.24,.105,.025],[.12,.052,.017]],hiver:[[.083,.044,.024],[.045,.027,.014]]};
      const p=[],piece=(nom,mat,couleur)=>{const a={nom:'poste-caniveau-'+nom,mat,couleur:couleur.slice(),groupe:'caniveau',tri:[]};p.push(a);return a;};
      const ciment=piece('beton',23,[.275,.267,.245]);beton(ciment);
      const fer=piece('cadre-fonte',7,[.056,.059,.055]),barres=piece('barreaux-fonte',7,[.087,.086,.078]);
      // Grille encastrée sur les deux lèvres intérieures, barreaux ouverts.
      const b=loin?0:.0025,xc=.39;
      for(const z of [-.222,.222])bloc(fer,xc,z,.82,.036,.218,.032,b);
      for(const x of [xc-.392,xc+.392])bloc(fer,x,0,.036,.408,.218,.032,b);
      const nb=loin?7:15;
      for(let i=0;i<nb;i++)bloc(barres,xc-.35+.70*i/(nb-1),0,loin?.038:.021,.408,.222,.026,b);
      const mousse0=piece('mousse-sombre',27,[.049,.077,.025]),mousse1=piece('mousse-claire',27,[.091,.131,.044]);
      const feuille0=piece('feuilles-0',27,palettes[saison][0]),feuille1=piece('feuilles-1',27,palettes[saison][1]);
      const r=rng(g^0xa32145d3),horsGrille=m=>{let x=-1.87+3.74*m();return x>-.14&&x<.92?x<.39?x-.76:x+.76:x;};
      // Mousse en petites colonies sur les zones humides, pas un ruban vert.
      for(let i=0;i<(loin?4:38);i++){
        const m=rng(g^Math.imul(i+1,0x93d765dd)),centre=[-1.62,-.68,1.17,1.64][i%4];
        const x=centre+(m()-.5)*(i<4?.12:.29),z=(i%2?1:-1)*(.132+.020*m());
        depot(i%3?mousse0:mousse1,x,z,.030+.030*m(),.010+.006*m(),.3*(m()-.5),.004+.007*m(),loin?3:6,m,.0015);
      }
      for(let i=0;i<(loin?4:saison==='automne'?34:saison==='hiver'?23:17);i++){
        const m=rng(g^Math.imul(i+1,0x65b3a68d)),x=horsGrille(m),z=(m()-.5)*.14,a=m()*Math.PI*2;
        feuille(i%3?feuille0:feuille1,x,z,.025+.036*m(),.012+.015*m(),a,.005+.010*m(),m,loin);
      }
      const limon=piece('limon-humide',7,[.125,.109,.081]);
      for(let i=0;i<(loin?2:18);i++){
        const m=rng(g^Math.imul(i+1,0x3fba7651)),x=horsGrille(m),z=(i%2?1:-1)*(.085+.020*m());
        depot(limon,x,z,.042+.052*m(),.013+.011*m(),.16*(m()-.5),.0014,loin?3:4,m,.0008);
      }
      if(!loin){
        const oxyde=piece('oxydation-fonte',7,[.112,.065,.037]);
        for(let i=0;i<8;i++){
          const x=xc-.34+.68*r(),z=(i%2?1:-1)*(.222+.005*(r()-.5));
          depot(oxyde,x,z,.010+.013*r(),.003+.003*r(),0,.0007,4,r,.001,()=>.250);
        }
        const pores=piece('granulats-sombres',23,[.17,.165,.151]),eclats=piece('granulats-clairs',23,[.39,.373,.34]);
        for(let i=0;i<48;i++){
          const x=-1.93+3.86*r(),z=(i%2?1:-1)*(.265+.045*r());
          depot(i%4?pores:eclats,x,z,.004+.009*r(),.003+.005*r(),r()*Math.PI,.0008+.0012*r(),4,r,.001);
        }
      }
      return p;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
