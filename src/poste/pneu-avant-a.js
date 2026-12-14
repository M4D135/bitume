(function(B){'use strict';B.poste=B.poste||{};
  // Mission 0305 : slick AV, axe de roue Z, centre (0,.31,0).
  // Section fermée (carcasse creuse), sans jante ; cotes en mètres.
  const NOM='pneu-avant-a', TAU=2*Math.PI;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const h=Math.hypot(...a);return a.map(v=>v/h);};
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Demi-section [z,rayon], du milieu de la bande au siège de talon.
  // Le retour intérieur suit la doublure : le pneu n'est pas un tore plein.
  const EX=[[0,.310],[.045,.3097],[.090,.3083],[.121,.3055],
    [.139,.3010],[.156,.292],[.166,.278],[.170,.257],
    [.167,.239],[.158,.218],[.147,.208],[.151,.201],
    [.144,.195],[.137,.186],[.127,.180]];
  const IN=[[.113,.180],[.117,.221],[.140,.265],[.111,.287],[0,.296]];
  function profil(loin){
    const e=loin?[EX[0],EX[2],EX[4],EX[6],EX[7],EX[9],EX[12],EX[14]]:EX;
    const k=loin?[IN[0],IN[2],IN[4]]:IN;
    const miroir=p=>[-p[0],p[1]];
    return e.slice(1).reverse().map(miroir).concat(e,k,k.slice(0,-1).reverse().map(miroir));
  }
  const point=(t,r,z)=>[r*Math.cos(t),.31+r*Math.sin(t),z];
  function carcasse(piece,p,n){
    const m=p.length, v=[], ns=[];
    for(let i=0;i<n;i++){
      const t=TAU*i/n, c=Math.cos(t),s=Math.sin(t);
      for(let j=0;j<m;j++){
        const a=p[(j+m-1)%m],b=p[j],d=p[(j+1)%m];
        const u=unit([b[0]-a[0],b[1]-a[1]]),w=unit([d[0]-b[0],d[1]-b[1]]);
        const l=unit([u[0]+w[0],-u[1]-w[1]]);
        v.push(point(t,b[1],b[0]));ns.push([l[0]*c,l[0]*s,l[1]]);
      }
    }
    function face(a,b,c){piece.tri.push([v[a],v[b],v[c],ns[a],ns[b],ns[c]]);}
    for(let i=0;i<n;i++)for(let j=0;j<m;j++){
      const a=i*m+j,b=((i+1)%n)*m+j,c=((i+1)%n)*m+(j+1)%m,d=i*m+(j+1)%m;
      face(a,b,c);face(a,c,d);
    }
  }
  function rayon(z,loin){
    const e=loin?[EX[0],EX[2],EX[4],EX[6]]:EX;
    z=Math.abs(z);
    for(let j=1;j<e.length;j++)if(z<=e[j][0]){
      const a=e[j-1],b=e[j];return a[1]+(b[1]-a[1])*(z-a[0])/(b[0]-a[0]);
    }
    return e[e.length-1][1];
  }
  // Projection sur le vrai chordage, pas sur un cylindre analytique flottant.
  function surface(t,z,delta,n,loin){
    const pas=TAU/n, f=((t%pas)+pas)%pas;
    const r=rayon(z,loin)*Math.cos(pas/2)/Math.cos(f-pas/2);
    return point(t,Math.min(.310,r+delta),z);
  }
  // Dépôt de gomme aplati, quatre sommets irréguliers et deux pôles.
  // Chaque îlot est fermé, partiellement enfoui et de teinte homogène.
  function depot(piece,t,z,lt,lz,h,n,loin,r){
    const v=[],angle=(r()-.5)*.8, c=Math.cos(angle),s=Math.sin(angle);
    for(let j=0;j<4;j++){
      const a=TAU*j/4, x=lt*Math.cos(a)*(.75+.5*r()),y=lz*Math.sin(a)*(.75+.5*r());
      v.push(surface(t+(c*x-s*y)/.31,z+s*x+c*y,.00014,n,loin));
    }
    v.push(surface(t+.12*lt/.31,z-.09*lz,h,n,loin),surface(t,z,-.0012,n,loin));
    const ns=v.map(()=>[0,0,0]),fs=[];
    for(let j=0;j<4;j++)for(const p of [4,5]){
      let a=j,b=(j+1)%4;if(p===5)[a,b]=[b,a];
      const norm=cross(sub(v[b],v[a]),sub(v[p],v[a]));
      fs.push([a,b,p]);for(const i of [a,b,p])for(let k=0;k<3;k++)ns[i][k]+=norm[k];
    }
    for(const [a,b,c] of fs){
      const f=unit(cross(sub(v[b],v[a]),sub(v[c],v[a])));
      const normal=i=>{const g=unit(ns[i]);return dot(g,f)>.04?g:f;};
      piece.tri.push([v[a],v[b],v[c],normal(a),normal(b),normal(c)]);
    }
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:.68,souplesse:0,rayon:.31,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,n=loin?20:56;
      const r=rng(seed(o.graine)),pieces=[];
      const piece=(nom,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat:7.25,couleur,groupe:NOM};pieces.push(p);return p;};
      const corps=piece('carcasse',[.056,.060,.068]);carcasse(corps,profil(loin),n);
      const gomme=piece('gomme-rapportee',[.096,.088,.077]);
      const grain=piece('grain-use',[.123,.110,.096]);
      const traces=piece('frottement',[.081,.078,.073]);
      const nb=loin?8:131, nt=loin?3:24;
      for(let i=0;i<nb;i++){
        const t=TAU*(i+r())/nb,z=(r()-.5)*.268;
        depot(i%4===0?grain:gomme,t,z,.0015+.0024*r(),.0009+.0017*r(),.00040+.00065*r(),n,loin,r);
      }
      for(let i=0;i<nt;i++){
        const t=TAU*r(),z=(i%2?1:-1)*(.068+.067*r());
        depot(traces,t,z,.007+.008*r(),.00035+.00024*r(),.00028+.00018*r(),n,loin,r);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
