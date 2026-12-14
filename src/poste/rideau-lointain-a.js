(function(B){'use strict';
  B.poste=B.poste||{};
  // Lisière d'automne 01/05 : la masse se lit derrière les fûts et non comme
  // une rangée de boules. x suit la route, z positif s'enfonce dans le bois.
  const NOM='rideau-lointain-a', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function seed(v){
    if(typeof v==='number'&&Number.isFinite(v))return v>>>0;
    if(typeof v==='string'){let h=2166136261;for(let i=0;i<v.length;i++)h=Math.imul(h^v.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Trois valeurs de feuillage par plan. La profondeur atténue le contraste,
  // sans faire appel à des cartes opaques ni peindre un brouillard fixe.
  const palettes={
    automne:[[.022,.031,.007],[.074,.052,.014],[.165,.100,.022]],
    printemps:[[.025,.049,.012],[.064,.105,.024],[.137,.188,.041]],
    ete:[[.018,.032,.006],[.038,.066,.013],[.084,.109,.024]]
  };
  const ecorce=[[.032,.023,.017],[.047,.035,.026],[.064,.050,.038]];
  const brume=[.103,.086,.061];
  // Les faces sont enroulées explicitement autour des anneaux. Les normales
  // sont pondérées par angle, avec garde locale aux raccords très aigus.
  function mesh(piece,p,f){
    const n=p.map(()=>[0,0,0]), fn=[];
    for(const t of f){
      const a=p[t[0]],b=p[t[1]],c=p[t[2]], d=unit(cross(sub(b,a),sub(c,a)));fn.push(d);
      for(let j=0;j<3;j++){
        const i=t[j],u=sub(p[t[(j+1)%3]],p[i]),v=sub(p[t[(j+2)%3]],p[i]);
        n[i]=add(n[i],mul(d,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));
      }
    }
    const ns=n.map(unit);
    for(let i=0;i<f.length;i++){
      const t=f[i],d=fn[i];
      piece.tri.push([...t.map(j=>p[j]),...t.map(j=>dot(ns[j],d)>.0001?ns[j]:unit(add(ns[j],mul(d,1.05))))]);
    }
  }
  // Anneaux horizontaux x/z, dans le sens positif des azimuts.
  function anneaux(piece,rings,bas,haut){
    const p=rings.flat(), f=[], n=rings[0].length;
    for(let k=0;k<rings.length-1;k++)for(let i=0;i<n;i++){
      const a=k*n+i,b=k*n+(i+1)%n,c=a+n,d=b+n;
      f.push([a,c,d],[a,d,b]);
    }
    if(bas){const k=p.length;p.push(bas);for(let i=0;i<n;i++)f.push([k,i,(i+1)%n]);}
    else for(let i=1;i<n-1;i++)f.push([0,i,i+1]);
    if(haut){const k=p.length,o=(rings.length-1)*n;p.push(haut);for(let i=0;i<n;i++)f.push([k,o+(i+1)%n,o+i]);}
    else{const o=(rings.length-1)*n;for(let i=1;i<n-1;i++)f.push([o,o+i+1,o+i]);}
    mesh(piece,p,f);
  }
  function tronc(piece,pied,haut,r,phase,loin,courbe){
    const n=loin?3:4, rings=[];
    for(const t of loin?[0]:[0,.36,.71]){
      const c=mix(pied,haut,t); c[0]+=courbe*Math.sin(Math.PI*t);
      rings.push(Array.from({length:n},(_,i)=>{
        const a=phase+i*TAU/n,rr=r*(1-.79*t)*(t===0?1.12:1);
        return add(c,[rr*Math.cos(a),0,rr*Math.sin(a)]);
      }));
    }
    anneaux(piece,rings,null,haut);
  }
  function rameau(piece,a,b,r,phase,loin){
    const w=unit(sub(b,a)),u=unit(cross(w,Math.abs(w[1])>.9?[1,0,0]:[0,1,0])),v=cross(u,w);
    const rings=(loin?[0]:[0,.72]).map(t=>Array.from({length:3},(_,i)=>{
      const az=phase+i*TAU/3,rr=r*(1-.81*t);
      return add(mix(a,b,t),add(mul(u,rr*Math.cos(az)),mul(v,rr*Math.sin(az))));
    }));
    anneaux(piece,rings,null,b);
  }
  // Volumes de feuillage irréguliers : deux étages décentrés, calotte haute
  // déportée, flancs dissymétriques. Chaque lobe est fermé, sans billboard.
  function houppier(piece,c,rx,ry,rz,phase,r,detail){
    rx=Math.min(rx,15-Math.abs(c[0]));ry=Math.min(ry,14-c[1]);
    const n=4, bascule=(r()-.5)*(detail===1?1.9:.42), az=phase+.7;
    const u=[Math.cos(az),0,Math.sin(az)], v=[-u[2],0,u[0]];
    const cb=Math.cos(bascule),sb=Math.sin(bascule);
    // Inclinaison dans l'espace des petits bouquets, sans pointe répétée.
    const local=(x,y,z)=>{const a=x*cb-y*sb,b=x*sb+y*cb;return add(c,add(mul(u,a*rx),add([0,b*ry,0],mul(v,z*rz))));};
    if(detail===2){
      const g=(1+Math.sqrt(5))/2;
      const pts=[[-1,g,0],[1,g,0],[-1,-g,0],[1,-g,0],[0,-1,g],[0,1,g],
        [0,-1,-g],[0,1,-g],[g,0,-1],[g,0,1],[-g,0,-1],[-g,0,1]];
      const f=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],
        [11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],
        [4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];
      const p=pts.map(q=>{const v=mul(unit(q),.86+.14*r());return local(v[0],v[1],v[2]);});
      mesh(piece,p,f);return;
    }
    const rings=(detail!==1?[-.53,.54]:[0]).map((t,k)=>Array.from({length:n},(_,i)=>{
      const a=phase+i*TAU/n+(k?.42:0),s=(.78+.22*r())*(k?.88:1);
      return local(Math.cos(a)*s,t+(r()-.5)*.18,Math.sin(a)*s);
    }));
    const bas=local(-.18-.13*r(),-.90,.22*r()-.11), haut=local(.36*r()-.18,.98,.30*r()-.15);
    anneaux(piece,rings,bas,haut);
  }
  B.poste[NOM]={
    placement:{recul:[75,85],pas:29,souplesse:.04,rayon:16.5,raccord:30},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), loin=o.niveau===1;
      const saison=o.saison==='hiver'?'hiver':Object.hasOwn(palettes,o.saison)?o.saison:'automne';
      const hiver=saison==='hiver', teintes=palettes[saison]||palettes.automne;
      const vent=Number.isFinite(o.vent)?clamp(o.vent,-1,1):0, pieces=[], index=Object.create(null);
      function piece(plan,ton){
        const cle=(ton<0?'tronc':'feuille-'+ton)+'-plan-'+(plan+1);
        if(!index[cle]){
          const couleur=ton<0?ecorce[plan].slice():mix(teintes[ton],brume,plan*.19);
          index[cle]={nom:'poste-'+NOM+'-'+cle,tri:[],mat:ton<0?26:27,couleur,groupe:NOM};pieces.push(index[cle]);
        }return index[cle];
      }
      for(let plan=0;plan<3;plan++)for(let i=0;i<8;i++){
        const r=rng(s^Math.imul(plan+1,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
        const x=clamp(-13+i*26/7+(r()-.5)*1.5+(plan-1)*1.55,-13.75,13.75);
        const z=(plan-1)*3.25+(r()-.5)*.92;
        const h=plan===2&&i===4?14:9.0+4.8*r();
        const rayon=.095+.095*r(), phase=r()*TAU, courbe=(r()-.5)*.66;
        const pied=[x,0,z], sommet=[x+(r()-.5)*.92+vent*.16,h,z+(r()-.5)*.86];
        const bois=piece(plan,-1);
        tronc(bois,pied,sommet,rayon,phase,loin,courbe);
        // Axes principaux au milieu de couronnes jointives, mais pas de mur
        // au sol : la vue passe entre les fûts jusqu'aux deux plans suivants.
        const lobes=[];
        const coeur=[clamp(x+(r()-.5)*.8,-13.6,13.6),h*(plan===0?.73:plan===1?.65:.63),z+(r()-.5)*.8];
        lobes.push([coeur,1.95+.60*r(),h*(plan===0?.25:.34),1.6+.5*r(),0]);
        const c0=[coeur[0]+(r()-.5)*.8,h*.82,z+(r()-.5)*1.0];
        const c1=[coeur[0]+(r()-.5)*1.2,h*(plan===0?.65:.49),z+(r()-.5)*1.1];
        lobes.push([c0,1.5+.55*r(),1.75+.42*r(),1.2+.65*r(),0]);
        lobes.push([c1,1.5+.55*r(),1.45+.45*r(),1.3+.5*r(),1]);
        for(let j=0;j<7;j++){
          const az=phase+j*2.39996323, distance=.78+1.22*r();
          const t=j===0?.91:plan>0&&j<3?.24+.24*r():.44+.43*r();
          const c=[x+distance*Math.cos(az)+vent*.12,h*t,z+distance*Math.sin(az)];
          c[0]=clamp(c[0],-14.15,14.15);
          const ton=j===6||j===0?2:j%3===0?1:0;
          lobes.push([c,.55+.85*r(),.39+.72*r(),.62+.75*r(),ton]);
        }
        if(hiver){
          const nb=loin?2:8;
          for(let j=0;j<nb;j++){
            const c=lobes[j+1][0], t=.35+.33*r();
            const a=mix(pied,sommet,t);a[0]+=courbe*Math.sin(Math.PI*t);
            const b=add(c,[(r()-.5)*.85,.85+.7*r(),(r()-.5)*.95]);b[0]=clamp(b[0],-15,15);b[1]=Math.min(14,b[1]);
            rameau(bois,a,b,rayon*.39,phase+j,loin);
            if(!loin){const q=mix(a,b,.65);const fin=add(b,[(r()-.5)*1.5,-.35,(r()-.5)*1.5]);fin[0]=clamp(fin[0],-15,15);rameau(bois,q,fin,rayon*.14,phase+j+.5,true);}
          }continue;
        }
        if(!loin)for(let j=0;j<2;j++){
          const t=.42+j*.12,a=mix(pied,sommet,t);a[0]+=courbe*Math.sin(Math.PI*t);
          rameau(bois,a,lobes[3+j][0],rayon*.42,phase+j,false);
        }
        for(let j=loin?0:1;j<(loin?1:10);j++){
          const [c,rx,ry,rz,ton]=lobes[j];
          houppier(piece(plan,ton),c,rx,ry,rz,phase+j*1.1,r,loin?0:j<3?2:1);
        }
      }
      // Remise à la cote exacte du rideau, avec transformation inverse des
      // normales. Les sommets partagés ne sont transformés qu'une fois.
      let xmin=Infinity,xmax=-Infinity,ymax=0;
      for(const p of pieces)for(const t of p.tri)for(let j=0;j<3;j++){
        const v=t[j];xmin=Math.min(xmin,v[0]);xmax=Math.max(xmax,v[0]);ymax=Math.max(ymax,v[1]);
      }
      const sx=30/(xmax-xmin),sy=14/ymax,cx=(xmin+xmax)/2;
      const points=new Map(),normales=new Map();
      for(const p of pieces)for(const t of p.tri)for(let j=0;j<3;j++){
        const v=t[j],n=t[j+3];
        if(!points.has(v))points.set(v,[(v[0]-cx)*sx,v[1]*sy,v[2]]);
        if(!normales.has(n))normales.set(n,unit([n[0]/sx,n[1]/sy,n[2]]));
        t[j]=points.get(v);t[j+3]=normales.get(n);
      }
      for(const p of pieces)for(const t of p.tri){
        const d=unit(cross(sub(t[1],t[0]),sub(t[2],t[0])));
        for(let j=3;j<6;j++)if(dot(d,t[j])<=.0001)t[j]=unit(add(t[j],mul(d,1.05)));
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
