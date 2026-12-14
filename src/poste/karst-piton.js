(function(B){'use strict';
  B.poste=B.poste||{};
  const T=2*Math.PI, nom='karst-piton';
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 139;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Maillage indexé, pondération angulaire. Les joints de couleur gardent les mêmes normales.
  function emit(p,f,destination){const ns=p.map(()=>[0,0,0]), faces=[];
    for(const ids of f){const [a,b,c]=ids;const n=unit(cross(sub(p[b],p[a]),sub(p[c],p[a])));faces.push(n);
      for(let j=0;j<3;j++){const i=ids[j],u=sub(p[ids[(j+1)%3]],p[i]),v=sub(p[ids[(j+2)%3]],p[i]);
        ns[i]=add(ns[i],mul(n,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));}}
    const smooth=ns.map(v=>Math.hypot(...v)>1e-10?unit(v):[0,1,0]);
    f.forEach((ids,k)=>{const n=faces[k], normals=ids.map(i=>{const s=smooth[i],d=dot(s,n);return d>.08?s:unit(add(s,mul(n,.12-d)));});
      destination(k).tri.push([...ids.map(i=>p[i]),...normals]);});
  }
  // Coque fermée, deux anneaux horizontaux, pôles distincts et orientation extérieure.
  function coque(piece,c,rx,ry,rz,n,r,phase,detail){const p=[add(c,[0,-ry,0]),add(c,[0,ry,0])],f=[];
    for(let k=0;k<2;k++)for(let j=0;j<n;j++){const a=j*T/n+phase, v=1+detail*(r()-.5);
      p.push(add(c,[rx*Math.cos(a)*v,ry*(k?.38:-.34),rz*Math.sin(a)*v]));}
    for(let j=0;j<n;j++){const a=2+j,b=2+(j+1)%n,u=a+n,v=b+n;f.push([0,a,b],[a,u,b],[b,u,v],[1,v,u]);}
    emit(p,f,()=>piece);
  }
  function fuseau(piece,a,b,w,e,phase){const axis=unit(sub(b,a)),u0=unit(cross(axis,Math.abs(axis[1])>.9?[1,0,0]:[0,1,0])),v0=cross(axis,u0);
    const u=add(mul(u0,Math.cos(phase)),mul(v0,Math.sin(phase))),v=cross(axis,u), c=mix(a,b,.44);
    const p=[a,b,add(c,mul(u,w)),add(c,mul(v,e)),add(c,mul(u,-w)),add(c,mul(v,-e))],f=[];
    for(let j=0;j<4;j++){const k=2+j,l=2+(j+1)%4;f.push([0,l,k],[1,k,l]);}emit(p,f,()=>piece);
  }
  function creer(options){const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,g=seed(o.graine);
    const tirage=(fam,i)=>rng(g^Math.imul(fam,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
    const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
    const facteur={printemps:[.98,1.18,.88],ete:[.88,1.02,.92],automne:[1.12,.94,.79],hiver:[.91,.86,.92]}[saison];
    const palette={calcaire:[23,[.32,.30,.253]],clair:[23,[.365,.347,.295]],strates:[23,[.275,.260,.223]],fissures:[23,[.19,.18,.153]],patine:[23,[.235,.243,.199]],terre:[7,[.080,.074,.044]],bois:[26,[.083,.055,.033]],
      jungle0:[27,[.022,.066,.019]],jungle1:[27,[.037,.103,.025]],jungle2:[27,[.065,.145,.035]],jungle3:[27,[.103,.190,.055]]};
    const pieces=[],par=Object.create(null);function piece(k){if(!par[k]){const [mat,col]=palette[k];par[k]={nom:'poste-'+nom+'-'+k,tri:[],mat,couleur:col.map((v,i)=>k.startsWith('jungle')?v*facteur[i]:v),groupe:nom};pieces.push(par[k]);}return par[k];}
    const r=tirage(1,0),ph=Array.from({length:7},()=>r()*T), N=loin?24:72,H=loin?14:35;
    const profil=[10.9,9.5,8.2,7.5,7.9,7.1,7.0,6.7,6.8,6.1,6.4,6.8,5.7,5.6,4.7];
    function paroi(a,t){const j=Math.min(13,Math.floor(t*14)),v=t*14-j,base=profil[j]*(1-v)+profil[j+1]*v;
      const x=a+.11*Math.sin(5*t+ph[0])+.055*Math.sin(12*t+ph[1]);
      const lobe=1+.16*Math.cos(3*x+ph[2])+.09*Math.sin(5*x+ph[3])+.055*Math.sin(8*x+ph[4])+.09*Math.sin(2*a+ph[0])*Math.sin(t*5);
      const gorge=Math.pow(.5+.5*Math.cos(12*x+ph[5]),7),fin=Math.sin(23*x+ph[6]+.6*Math.sin(t*9));
      const pied=Math.pow(1-t,6)*1.3*(.5+.5*Math.cos(6*x+ph[1]));
      const rad=base*lobe-(.85+.43*Math.sin(t*7+ph[2]))*gorge+.24*fin+.14*Math.sin(t*75+3*a)+.24*Math.sin(t*15+7*a+ph[3])+pied;
      const cx=1.35*Math.sin(2.4*t+ph[0])*t,cz=1.1*Math.sin(3*t+ph[3])*t;
      return [cx+rad*Math.cos(a),41.0*t+Math.pow(t,8)*(.65*Math.sin(a*3+ph[4])+.35*Math.cos(a*5+ph[2])),cz+.76*rad*Math.sin(a)];}
    const p=[],f=[],m=[];
    for(let k=0;k<=H;k++)for(let j=0;j<N;j++)p.push(paroi(j*T/N,k/H));
    p.push([0,0,0],[.8*Math.sin(2.4+ph[0]),42.05,.65*Math.sin(3+ph[3])]);
    const bas=p.length-2,haut=p.length-1;
    function face(ids,teinte){f.push(ids);m.push(teinte);}
    for(let j=0;j<N;j++){const l=(j+1)%N;face([bas,j,l],'strates');face([haut,H*N+l,H*N+j],'patine');}
    for(let k=0;k<H;k++)for(let j=0;j<N;j++){
      const a=j*T/N,t=(k+.5)/H,x=a+.11*Math.sin(5*t+ph[0])+.055*Math.sin(12*t+ph[1]);
      const rainure=Math.pow(.5+.5*Math.cos(12*x+ph[5]),7),coulure=Math.sin(7*x+ph[1])+.55*Math.sin(13*x-6*t+ph[2]);
      const strate=Math.sin(38*t+1.6*Math.sin(3*a+ph[3]))+.35*Math.sin(83*t+a);
      const mat=rainure>.8&&coulure>-.45?'fissures':coulure>1.18?'patine':strate<-.75?'strates':coulure<-.65&&strate>.25?'clair':'calcaire';
      const a0=k*N+j,b0=k*N+(j+1)%N,c0=a0+N,d0=b0+N;face([a0,c0,b0],mat);face([b0,c0,d0],mat);
    }
    emit(p,f,k=>piece(m[k]));
    // Points d'ancrage calculés sur la coque réelle, pas sur un cylindre approximatif.
    function arbre(base,i,taille,dir){const q=tirage(3,i),h=taille*(.86+.25*q()),phase=q()*T;
      const vent=Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
      const incl=i>=100?.56:.16;
      const sommet=add(base,[dir[0]*h*incl+vent*.06*h,h*(i>=100?.53:.76),dir[2]*h*incl]);
      fuseau(piece('bois'),base,sommet,h*.035,h*.029,phase);
      const nb=loin?1:i>=100?2:3;
      for(let j=0;j<nb;j++){const a=phase+j*2.39996323,c=add(sommet,[Math.cos(a)*h*(loin?0:.24),h*(j===0?.12:j===1?-.06:.04),Math.sin(a)*h*(loin?0:.24)]);
        if(!loin&&j)fuseau(piece('bois'),mix(base,sommet,.57),c,h*.018,h*.013,a);
        const couleur=piece('jungle'+((i+j)%4));
        coque(couleur,c,h*(loin?.46:.33),h*(.23+.09*q()),h*(loin?.39:.31),loin?5:7,q,a,.46);
        if(!loin)for(let k=0;k<2;k++){const az=a+k*1.72+.3*q(),d=[Math.cos(az),.08+.22*q(),Math.sin(az)];
          const debut=add(c,mul(d,h*.15)),fin=add(c,mul(d,h*(.46+.14*q())));
          fuseau(piece('jungle'+((i+j+k+1)%4)),debut,fin,h*.105,h*.025,az);}
      }
    }
    // Canopée du plateau : racines sur les triangles supérieurs du calcaire.
    for(let i=0;i<(loin?13:24);i++){
      const q=tirage(2,i),a=i*2.39996323+q()*.36,j=Math.floor(((a%T+T)%T)/T*N),u=(a%T+T)%T/T*N-j;
      const bord=mix(p[H*N+j],p[H*N+(j+1)%N],u),t=i===0?0:.22+.69*Math.sqrt((i+.5)/24);
      const base=mix(p[haut],bord,t);base[1]-=.12;
      arbre(base,i,i===0?4.25:1.75+1.55*q(),[Math.cos(a),0,Math.sin(a)]);
    }
    // Bosquets dans les diaclases, avec racines encastrées et port sortant de la falaise.
    for(let i=0;i<(loin?7:22);i++){
      const q=tirage(4,i),angle=i*2.39996323+q()*.5,k=Math.max(2,Math.min(H-2,Math.round((.12+.80*q())*H)));
      const t=k/H, torsion=.11*Math.sin(5*t+ph[0])+.055*Math.sin(12*t+ph[1]);
      const faille=(Math.round((12*(angle+torsion)+ph[5])/T)*T-ph[5])/12-torsion;
      const j=Math.round(((faille%T+T)%T)/T*N)%N;
      const a=j*T/N,d=[Math.cos(a),0,Math.sin(a)],base=add(p[k*N+j],mul(d,-.18));
      arbre(base,100+i,1.3+1.45*q(),d);
      if(!loin){const c=add(base,[d[0]*.13,-.25,d[2]*.13]);coque(piece('terre'),c,.58,.40,.48,4,q,a,.3);
        const pied=add(base,[d[0]*.19,-.32,d[2]*.19]),bout=add(pied,[d[0]*.34,-1.25-.95*q(),d[2]*.34]);
        fuseau(piece('bois'),pied,bout,.035,.025,a);
        fuseau(piece('jungle'+i%4),mix(pied,bout,.22),add(bout,[d[0]*.09,.15,d[2]*.09]),.26,.085,a);}
    }
    // Le sommet de l'ensemble reste exactement à 45 m ; correction des normales
    // par l'inverse transposée, appliquée une seule fois à chaque sommet partagé.
    let ymax=0;for(const pc of pieces)for(const tr of pc.tri)for(let i=0;i<3;i++)ymax=Math.max(ymax,tr[i][1]);
    const sy=45/ymax, vus=new Set(),normes=new Set();
    for(const pc of pieces)for(const tr of pc.tri){for(let i=0;i<3;i++){const v=tr[i];if(!vus.has(v)){vus.add(v);v[1]*=sy;}}
      for(let i=3;i<6;i++){const n=tr[i];if(!normes.has(n)){normes.add(n);n[1]/=sy;const l=Math.hypot(...n);for(let j=0;j<3;j++)n[j]/=l;}}}
    return pieces;
  }
  B.poste[nom]={placement:{recul:[22,95],pas:75,souplesse:0,rayon:17,raccord:0},creer};
})(globalThis.BITUME=globalThis.BITUME||{});
