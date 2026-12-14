(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='bouquet-feuilles-or-b', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function seed(v){
    if(typeof v==='number'&&Number.isFinite(v))return v>>>0;
    if(typeof v==='string'){let h=2166136261;for(let i=0;i<v.length;i++)h=Math.imul(h^v.charCodeAt(i),16777619);return h>>>0;}
    return 355;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Quatre teintes linéaires ; l'hiver laisse la ramure nue.
  const couleurs={
    automne:[[.150,.096,.016],[.345,.201,.031],[.62,.36,.06],[.022,.031,.007]],
    printemps:[[.065,.145,.024],[.115,.235,.034],[.215,.34,.058],[.035,.071,.012]],
    ete:[[.037,.076,.012],[.064,.132,.018],[.125,.208,.027],[.022,.031,.007]]
  };
  // Sept jets dissymétriques : direction, hauteur, longueur et densité distinctes.
  const jets=[[-.34,.34,-.16,11],[.35,.25,.045,10],[.19,.49,.245,8],[-.095,.27,.35,7],
    [.255,.43,-.255,9],[-.30,.16,.17,8],[-.065,.305,-.35,7]];
  function creer(options){
    const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), loin=o.niveau===1;
    const saison=typeof o.saison==='string'&&(o.saison==='hiver'||Object.hasOwn(couleurs,o.saison))?o.saison:'automne';
    const vent=typeof o.vent==='number'&&Number.isFinite(o.vent)?clamp(o.vent,-1,1):0;
    const tirage=(f,i)=>rng(s^Math.imul(f,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
    const pieces=[], cache=Object.create(null);
    function piece(nom,mat,couleur){
      if(!cache[nom]){cache[nom]={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(cache[nom]);}
      return cache[nom];
    }
    const bois=piece('rameaux',26,[.050,.036,.026]);
    const petiole=saison==='hiver'||loin?null:piece('petioles',26,saison==='automne'?[.118,.068,.025]:[.057,.087,.017]);
    // Déformation continue, ancrage immobile ; les normales suivent la forme.
    const plie=p=>[p[0]+vent*.095*p[1]*p[1],p[1],p[2]+vent*.048*p[1]*p[1]];
    function maille(p,p0,faces,coupure=0){
      const pts=p0.map(plie), ns=[pts.map(()=>[0,0,0]),pts.map(()=>[0,0,0])];
      // Les volumes de bois sont orientés par leur volume signé. Pour les
      // limbes, la face supérieure et la face inférieure ont leur propre lissage.
      let volume=0;const origine=pts[0];
      for(const [a,b,c] of faces)volume+=dot(sub(pts[a],origine),cross(sub(pts[b],origine),sub(pts[c],origine)));
      if(volume<0)faces=faces.map(([a,b,c])=>[a,c,b]);
      const fn=[];
      for(let i=0;i<faces.length;i++){
        const f=faces[i], n=unit(cross(sub(pts[f[1]],pts[f[0]]),sub(pts[f[2]],pts[f[0]])));
        fn.push(n);const tab=ns[coupure&&i>=coupure?1:0];
        for(let j=0;j<3;j++){
          const a=f[j], u=sub(pts[f[(j+1)%3]],pts[a]),v=sub(pts[f[(j+2)%3]],pts[a]);
          tab[a]=add(tab[a],mul(n,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));
        }
      }
      for(let i=0;i<faces.length;i++){
        const f=faces[i],n=fn[i],tab=ns[coupure&&i>=coupure?1:0];
        const lisse=f.map(j=>{const a=unit(tab[j]);return dot(a,n)>.035?a:unit(add(a,mul(n,1.05)));});
        p.tri.push([pts[f[0]],pts[f[1]],pts[f[2]],...lisse]);
      }
    }
    function anneau(p,d,r,phase,sol){
      const u=sol?[1,0,0]:unit(cross(d,Math.abs(d[1])>.91?[1,0,0]:[0,1,0]));
      const v=sol?[0,0,-1]:cross(d,u);
      return Array.from({length:3},(_,i)=>{const a=phase+i*TAU/3;return add(p,add(mul(u,r*Math.cos(a)),mul(v,r*Math.sin(a))));});
    }
    function tige(p,a,m,b,r,phase,sol=false,simple=false){
      const d=unit(sub(b,a)), pts=anneau(a,d,r,phase,sol), faces=[[0,2,1]];
      if(simple){pts.push(b);for(let i=0;i<3;i++)faces.push([i,(i+1)%3,3]);}
      else{
        pts.push(...anneau(m,unit(sub(b,a)),r*.60,phase+.16,false),b);
        for(let i=0;i<3;i++){const j=(i+1)%3;faces.push([i,j,j+3],[i,j+3,i+3],[i+3,j+3,6]);}
      }
      maille(p,pts,faces);
    }
    function feuille(p,base,d,cote,n,L,r,detail){
      const W=L*(.58+.25*r()), pli=.12+.15*r(), torsion=(r()-.5)*.38, chute=.12+.13*r();
      const courbe=r()*.14-.045, crete=.00075+.0006*r();
      // Contours différents, dissymétriques, avec épaulement et pointe effilée.
      let profil;
      if(detail===10)profil=[[0,0],[.18,-.34],[.32,-.49],[.46,-.39],[.62,-.54],[1,0],[.77,.35],[.55,.47],[.38,.36],[.21,.43]];
      else if(detail===8)profil=[[0,0],[.23,-.38],[.43,-.51],[.72,-.34],[1,0],[.69,.40],[.42,.51],[.18,.32]];
      else profil=[[0,0],[.35+.13*r(),-.50],[1,0],[.47+.13*r(),.49]];
      function point(u,v,h){
        const z=L*(courbe*Math.sin(Math.PI*u)-chute*u*u-pli*Math.abs(v)+torsion*v*(u-.3))+h;
        return add(base,add(mul(d,L*u),add(mul(cote,W*v),mul(n,z))));
      }
      const pts=profil.map(([u,v])=>point(v?clamp(u+(r()-.5)*.085,.11,.88):u,v*(.83+.28*r()),0));
      const centre=.43+.13*r(), asym=(r()-.5)*.12;
      pts.push(point(centre,asym,crete),point(centre,asym,-crete));
      const k=profil.length,faces=[];
      for(let i=0;i<k;i++)faces.push([k,i,(i+1)%k]);
      for(let i=0;i<k;i++)faces.push([k+1,(i+1)%k,i]);
      maille(p,pts,faces,k);
    }
    const rr=tirage(1,0), rotation=(rr()-.5)*.32;
    const tourne=p=>[p[0]*Math.cos(rotation)-p[2]*Math.sin(rotation),p[1],p[0]*Math.sin(rotation)+p[2]*Math.cos(rotation)];
    const racine=[0,0,0], noeud=[.018,.105,-.012], haut=[.038,.226,-.025];
    tige(bois,racine,noeud,haut,.009,rr()*TAU,true,false);
    let index=0;const rameaux=[];
    jets.forEach(([x,y,z,nb],i)=>{
      const r=tirage(2,i), az=Math.atan2(z,x)+(r()-.5)*.24;
      const parent=[-1,-1,1,-1,1,0,0][i];
      const a=parent<0?mix(noeud,haut,.06+.80*r()):mix(rameaux[parent][0],rameaux[parent][1],.35+.32*r()), fin=tourne([x*(1.015+.075*r()),y+(.5-r())*.045,z*(1.015+.075*r())]);
      const radial=unit([Math.cos(az+rotation),0,Math.sin(az+rotation)]), lateral=[-radial[2],0,radial[0]];
      const m=add(mix(a,fin,.49+.12*r()),add(mul(lateral,(r()-.5)*.085),[0,.045+.040*r(),0]));
      rameaux.push([a,m,fin]);
      tige(bois,a,m,fin,.0038+.0018*r(),r()*TAU,false,false);
      for(let j=0;j<nb;j++,index++){
        const f=tirage(3,index), t=.12+.85*Math.pow((j+.08+.84*f())/nb,[.72,1.08,.88,.58,.76,1.17,.82][i]);
        const attach=t<.55?mix(a,m,t/.55):mix(m,fin,(t-.55)/.45);
        const sens=f()<.48?1:-1, terminal=j===nb-1;
        const lateralite=terminal?.22:.35+1.04*f();
        const d=unit(add(mul(radial,.63+.38*f()),add(mul(lateral,sens*lateralite),[0,(f()-.5)*1.45+(i===2?.18:-.13),0])));
        const horiz=unit(cross([0,1,0],d)), angle=(f()-.5)*2.65;
        const inclinaison=angle+(terminal?(i%2?.24:-.32):0);
        const cote=unit(add(mul(horiz,Math.cos(inclinaison)),mul(cross(d,horiz),Math.sin(inclinaison))));
        const n=cross(d,cote), L=.063+.023*f();
        const base=add(attach,mul(d,loin?0:.009+.022*f()));
        const choisi=j===Math.floor(nb*.28)||j===Math.floor(nb*.62)||terminal;
        const teinte=choisi?(i+(terminal?2:j===Math.floor(nb*.28)?0:1))%4:(f()<.12?3:(f()<.33?0:(f()<.55?1:2)));
        if(saison==='hiver'||(loin&&!choisi))continue;
        const rayonPetiole=.00125+.00045*f(), phasePetiole=f()*TAU;
        if(!loin)tige(petiole,attach,attach,base,rayonPetiole,phasePetiole,false,true);
        const p=piece(['or-ombre','or-miel','or-clair','olive'][teinte],27,couleurs[saison][teinte]);
        feuille(p,base,d,cote,n,L,f,loin?4:index%5<2?10:8);
      }
    });
    return pieces;
  }
  B.poste[NOM]={placement:{recul:[1.2,6],pas:.76,souplesse:.78,rayon:.50,raccord:0},creer};
})(globalThis.BITUME=globalThis.BITUME||{});
