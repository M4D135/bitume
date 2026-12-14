(function(B) {
  'use strict';
  B.poste=B.poste||{};
  // Cytisus scoparius : gerbe ouverte, rameaux verts anguleux, fleurs papilionacées.
  // Les couleurs sont linéaires ; les unités sont des mètres.
  const TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const palette={
    bois:[26,[.083,.054,.025]], tige0:[27,[.075,.169,.034]],tige1:[27,[.126,.238,.052]],
    tige2:[27,[.044,.112,.025]], feuille0:[27,[.062,.151,.032]],feuille1:[27,[.112,.206,.047]],
    jaune0:[27,[.89,.59,.012]],jaune1:[27,[.99,.76,.032]],carene:[27,[.72,.38,.008]],
    gousse0:[27,[.026,.018,.012]],gousse1:[27,[.055,.036,.023]],gousseVerte:[27,[.127,.176,.035]],
    feuilleRousse:[27,[.169,.107,.027]]
  };
  function graineEntiere(g) {
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let n=2166136261;for(let i=0;i<g.length;i++)n=Math.imul(n^g.charCodeAt(i),16777619);return n>>>0;}
    return 43;
  }
  function alea(s) {
    return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};
  }
  function repere(a,b,phase) {
    const w=unit(sub(b,a)), u=unit(cross(w,Math.abs(w[1])<.9?[0,1,0]:[1,0,0])),v=cross(w,u);
    return [add(mul(u,Math.cos(phase)),mul(v,Math.sin(phase))),add(mul(v,Math.cos(phase)),mul(u,-Math.sin(phase)))];
  }
  // Volumes fermés par des pointes ; ordre des anneaux direct autour de l'axe.
  // Les normales angulaires sont lissées sur chaque organe, jamais entre organes.
  function volume(piece,a,b,anneaux,cotes,phase) {
    const [u,v]=repere(a,b,phase),p=[a],f=[];
    for(const [centre,rx,ry] of anneaux)for(let k=0;k<cotes;k++){
      const t=k*TAU/cotes;p.push(add(centre,add(mul(u,rx*Math.cos(t)),mul(v,ry*Math.sin(t)))));
    }
    const haut=p.length;p.push(b);
    for(let k=0;k<cotes;k++){
      const j=(k+1)%cotes;
      f.push([0,1+j,1+k]);
      for(let i=0;i<anneaux.length-1;i++){
        const l=1+i*cotes,h=l+cotes;
        f.push([l+k,l+j,h+j],[l+k,h+j,h+k]);
      }
      const l=1+(anneaux.length-1)*cotes;f.push([l+k,l+j,haut]);
    }
    const normals=p.map(()=>[0,0,0]), faces=[];
    for(const t of f){
      const n=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));faces.push(n);
      for(let j=0;j<3;j++){
        const i=t[j],s=sub(p[t[(j+1)%3]],p[i]),r=sub(p[t[(j+2)%3]],p[i]);
        normals[i]=add(normals[i],mul(n,Math.atan2(Math.hypot(...cross(s,r)),dot(s,r))));
      }
    }
    const ns=normals.map(unit);
    for(let j=0;j<f.length;j++){
      const t=f[j],n=faces[j];
      piece.tri.push([...t.map(i=>p[i]),...t.map(i=>dot(ns[i],n)>1e-8?ns[i]:n)]);
    }
  }
  function fuseau(piece,a,b,rx,ry,cotes,phase,t=.48) {
    volume(piece,a,b,[[mix(a,b,t),rx,ry]],cotes,phase);
  }
  // Tétraèdre effilé, utilisé uniquement pour les petites formes du LOD.
  function pointe(piece,a,b,rx,ry,phase) {
    const [u,v]=repere(a,b,phase),p=[a];
    // base au point a, sauf l'ancrage : triangle perpendiculaire au segment.
    p[0]=add(a,mul(u,rx));
    p.push(add(a,add(mul(u,-.5*rx),mul(v,.8660254037844386*ry))),
      add(a,add(mul(u,-.5*rx),mul(v,-.8660254037844386*ry))),b);
    const f=[[0,2,1],[0,1,3],[1,2,3],[2,0,3]],ns=p.map(()=>[0,0,0]),fn=[];
    for(const t of f){
      const n=unit(cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]])));fn.push(n);
      for(const i of t)ns[i]=add(ns[i],n);
    }
    const n=ns.map(unit);
    for(let j=0;j<f.length;j++)piece.tri.push([...f[j].map(i=>p[i]),...f[j].map(i=>dot(n[i],fn[j])>1e-8?n[i]:fn[j])]);
  }
  B.poste['genet']={
    placement:{recul:[.8,4.5],pas:2.1,souplesse:.76,rayon:1.10,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{},g=graineEntiere(o.graine),loin=o.niveau===1;
      const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
      const vent=typeof o.vent==='number'&&Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
      const pieces=[],parTeinte=Object.create(null);
      const piece=nom=>{
        if(!parTeinte[nom]){const [mat,couleur]=palette[nom];parTeinte[nom]={nom:'poste-genet-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:'genet'};pieces.push(parTeinte[nom]);}
        return parTeinte[nom];
      };
      const tirage=(famille,i)=>alea(g^Math.imul(famille,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
      const phase=tirage(1,0)()*TAU;
      function fleur(a,d,az,r,petite){
        const cote=[Math.cos(az),0,Math.sin(az)],bout=add(a,add(mul(cote,.019),[0,.012,0]));
        const or=piece('jaune'+(r()<.65?1:0));
        if(petite){pointe(or,a,add(bout,[0,.023,0]),.024,.016,az);return;}
        const base=add(a,mul(d,.003));
        fuseau(or,base,add(bout,[0,.021,0]),.016+.004*r(),.005,3,az,.64);
        pointe(piece('carene'),add(a,[0,.004,0]),add(bout,[0,-.004,0]),.009,.006,az+.6);
      }
      function gousse(a,az,r,petite){
        const l=.032+.014*r(),b=add(a,[l*Math.cos(az),-.018-.015*r(),l*Math.sin(az)]);
        const p=piece(saison==='ete'?'gousseVerte':r()<.75?'gousse0':'gousse1');
        if(petite)pointe(p,a,b,.012,.005,az);
        else fuseau(p,a,b,.008+.0015*r(),.0028,4,az,.56);
      }
      for(let i=0;i<20;i++){
        if(loin&&i%5===4)continue; // sous-ensemble stable des mêmes ancrages
        const r=tirage(2,i),az=phase+i*2.39996323+.35*(r()-.5);
        const dir=[Math.cos(az),0,Math.sin(az)],perp=[-dir[2],0,dir[0]];
        const q=i===0?0:Math.sqrt(i/19),h=i===0?2:i<4?1.88+.09*r():1.97-.53*q+.25*(r()-.5);
        const ecart=.08+.67*q*(.78+.22*r())*(1+.09*Math.sin(az*2+.6)),racine=mul(dir,.055+.09*r());
        const courbe=t=>add(racine,add(mul(dir,ecart*Math.pow(t,1.35)),add(mul(perp,.045*Math.sin(Math.PI*t)),[.105*vent*t*t,h*t,0])));
        const fin=courbe(1),tige=piece('tige'+i%3);
        if(loin)fuseau(tige,racine,fin,.018,.014,3,az,.29);
        else {
          const pied=courbe(.12);
          // Base lignifiée, sommet à y=2 pour le rameau central.
          fuseau(piece('bois'),racine,pied,.013,.011,3,az,.33);
          volume(tige,courbe(.07),fin,[[courbe(.24),.012,.010],[courbe(.56),.009,.007],[courbe(.82),.0045,.0037]],3,az);
        }
        const nombre=loin?2:5;
        for(let j=0;j<nombre;j++){
          const s=tirage(10+j,i),t=(loin?[.37,.68]:[.19,.34,.49,.64,.78])[j]+.035*(s()-.5);
          const a=courbe(t),orient=az+(j%2?1:-1)*(.38+.9*s()),d=[Math.cos(orient),0,Math.sin(orient)];
          const longueur=(.28+.18*s())*(1-.38*t);
          const b=add(a,add(mul(d,longueur),[0,Math.min(1.975-a[1],(.31+.19*s())*(1-.38*t)),0]));
          if(loin){
            pointe(tige,a,b,.025,.017,orient);
            const f=mix(a,b,.55+.16*s());
            if(saison==='printemps')fleur(f,d,orient,s,true);
            else if(saison==='ete'||saison==='automne')gousse(f,orient,s,true);
            if(saison!=='hiver'&&j===0&&i%2===0){
              const u=mix(a,b,.30),v=add(u,[.046*Math.cos(orient+1.1),.044,.046*Math.sin(orient+1.1)]);
              pointe(piece(saison==='automne'?'feuilleRousse':'feuille'+i%2),u,v,.014,.006,orient);
            }
          }
          else {
            pointe(tige,a,b,.006,.0044,orient);
            if(saison!=='hiver')for(let k=0;k<(j===0?3:j===1?0:1);k++){
              const u=mix(a,b,j===0?.37:.25+.14*s()),theta=orient+(j===0?(k-1)*.96:((j+k)%2?1:-1)*1.14);
              const l=j===0?.024:.030,v=add(u,[l*Math.cos(theta),.018+.012*s(),l*Math.sin(theta)]);
              const nom=saison==='automne'&&s()<.55?'feuilleRousse':'feuille'+(i+k)%2;
              fuseau(piece(nom),u,v,.0055+.002*s(),.0016,3,theta,.47);
            }
          }
          if(!loin){
            for(let k=0;k<(j<2?1:2);k++){
              const f=mix(a,b,(j<2?.65:.45)+k*.32),theta=orient+(k?-.85:.65);
              if(saison==='printemps')fleur(f,d,theta,s,false);
              else if(saison==='ete'||saison==='automne')gousse(f,theta,s,false);
            }
          }
        }
        const s=tirage(30,i),a=courbe(.86);
        if(loin&&i%4!==0&&saison!=='hiver')continue;
        if(saison==='printemps')fleur(a,dir,az+.5,s,loin);
        else if(saison==='ete'||saison==='automne'||(saison==='hiver'&&i%3===0))gousse(a,az,s,loin);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
