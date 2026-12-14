(function(B){'use strict';
  B.poste=B.poste||{};
  // Cornus sanguinea : cépée, feuilles opposées ovales à nervure arquée,
  // cymes blanches puis drupes noir bleuté. Toutes les cotes sont en mètres.
  const TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]);
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const norm=a=>mul(a,1/Math.hypot(...a));
  const mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const polar=(a,r,y)=>[Math.cos(a)*r,y,Math.sin(a)*r];
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 46;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  const feuilles={
    printemps:[[.080,.153,.030],[.130,.215,.044],[.185,.285,.060],[.059,.110,.024]],
    ete:[[.037,.091,.022],[.070,.145,.030],[.103,.190,.041],[.049,.119,.024]],
    automne:[[.144,.021,.054],[.260,.036,.068],[.315,.061,.079],[.096,.037,.052]]
  };
  const placement={recul:[1.1,5],pas:2.8,souplesse:.62,rayon:1.70,raccord:0};
  function creer(options){
    const o=options&&typeof options==='object'?options:{};
    const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
    const hiver=saison==='hiver', loin=o.niveau===1, g=seed(o.graine);
    const vent=Number.isFinite(o.vent)?Math.max(0,Math.min(1,o.vent)):0;
    const pieces=[], index=Object.create(null);
    const tirage=(famille,i)=>rng(g^Math.imul(famille,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
    function piece(nom,mat,couleur){
      if(!index[nom]){index[nom]={nom:'poste-cornouiller-'+nom,tri:[],mat,couleur:couleur.slice(),groupe:'cornouiller'};pieces.push(index[nom]);}
      return index[nom];
    }
    const bois=piece('bois-age',26,[.091,.045,.032]);
    const rouge=piece('rameaux-carmin',26,hiver?[.280,.035,.038]:[.176,.038,.033]);
    const vif=piece('rameaux-corail',26,hiver?[.395,.064,.043]:[.230,.071,.040]);
    const feuille=i=>piece('feuille-'+i,27,feuilles[saison][i]);
    function maillage(p,points,faces){
      // Même flèche de vent pour tous les organes, nulle au niveau du sol.
      const pts=points.map(([x,y,z])=>[x+vent*.031*y*y,y,z+vent*.012*y*y]);
      const centre=mul(pts.reduce(add,[0,0,0]),1/pts.length);
      let volume=0;
      for(const [a,b,c] of faces)volume+=dot(sub(pts[a],centre),cross(sub(pts[b],centre),sub(pts[c],centre)));
      if(volume<0)faces=faces.map(([a,b,c])=>[a,c,b]);
      const ns=pts.map(()=>[0,0,0]);
      for(const f of faces){
        const n=norm(cross(sub(pts[f[1]],pts[f[0]]),sub(pts[f[2]],pts[f[0]])));
        for(let j=0;j<3;j++){
          const i=f[j],u=sub(pts[f[(j+1)%3]],pts[i]),v=sub(pts[f[(j+2)%3]],pts[i]);
          ns[i]=add(ns[i],mul(n,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));
        }
      }
      const lisses=ns.map(norm);
      for(const [a,b,c] of faces)p.tri.push([pts[a],pts[b],pts[c],lisses[a],lisses[b],lisses[c]]);
    }
    function tube(p,chemin,rayons,n,phase,sol){
      const pts=[],fs=[];
      for(let j=0;j<chemin.length;j++){
        const w=sol&&j===0?[0,1,0]:norm(sub(chemin[Math.min(j+1,chemin.length-1)],chemin[Math.max(0,j-1)]));
        const u=norm(cross(w,Math.abs(w[0])<.90?[1,0,0]:[0,0,1])),v=cross(w,u);
        for(let k=0;k<n;k++){const a=phase+TAU*k/n;pts.push(add(chemin[j],add(mul(u,rayons[j]*Math.cos(a)),mul(v,rayons[j]*Math.sin(a)))));}
      }
      for(let j=0;j<chemin.length-1;j++)for(let k=0;k<n;k++){
        const a=j*n+k,b=j*n+(k+1)%n;fs.push([a,b,b+n],[a,b+n,a+n]);
      }
      const fin=(chemin.length-1)*n;
      for(let k=1;k<n-1;k++)fs.push([0,k+1,k],[fin,fin+k,fin+k+1]);
      maillage(p,pts,fs);
    }
    function pointe(p,a,b,rayon){
      const w=norm(sub(b,a)),u=norm(cross(w,Math.abs(w[0])<.9?[1,0,0]:[0,0,1])),v=cross(w,u);
      const pts=[b];for(let k=0;k<3;k++)pts.push(add(a,add(mul(u,rayon*Math.cos(k*TAU/3)),mul(v,rayon*Math.sin(k*TAU/3)))));
      maillage(p,pts,[[1,2,3],[0,2,1],[0,3,2],[0,1,3]]);
    }
    function limbe(p,base,d,long,larg,roll,bas){
      const u=norm(d),a=norm(cross(u,[0,1,0])),b=cross(a,u);
      const v=add(mul(a,Math.cos(roll)),mul(b,Math.sin(roll))),w=cross(u,v);
      const point=(t,l,h=0)=>add(base,add(mul(u,long*t),add(mul(v,larg*l),mul(w,long*h))));
      if(bas){maillage(p,[point(0,0),point(.44,1),point(.44,-1),point(1,0.07,.08)],[[0,1,2],[0,3,1],[0,2,3],[1,3,2]]);return;}
      // Limbe ovale acuminé, léger bombement le long de la nervure médiane.
      const pts=[point(0,0),point(.24,.68),point(.57,1),point(1,.04),point(.60,-.96),point(.26,-.70),point(.49,0,.040),point(.48,0,-.018)];
      const fs=[];for(let i=0;i<6;i++)fs.push([6,i,(i+1)%6],[7,(i+1)%6,i]);
      maillage(p,pts,fs);
    }
    function paire(base,az,r,bas=false){
      const l=(bas?.235:.135)*( .80+.45*r());
      const cote=az+(.38+.55*r());
      for(let s=0;s<2;s++){
        const a=cote+s*Math.PI+.17*(r()-.5);
        limbe(feuille(Math.floor(r()*4)),base,polar(a,.94,.06+1.00*(r()-.5)),l*(.88+.24*r()),l*(bas?.48:.35),2.5*(r()-.5),bas);
      }
    }
    function drupe(base,r){
      const rad=.0047+.0015*r(),pts=[add(base,[0,rad,0]),add(base,[0,-rad,0])],fs=[];
      for(let j=0;j<4;j++)pts.push(add(base,polar(j*TAU/4,rad,0)));
      for(let j=0;j<4;j++)fs.push([0,2+j,2+(j+1)%4],[1,2+(j+1)%4,2+j]);
      const pruine=r()<.32;
      maillage(piece(pruine?'drupe-pruine':'drupe-noire',27,pruine?[.023,.024,.038]:[.008,.007,.012]),pts,fs);
    }
    function fleur(base,r){
      const p=piece('petales-ivoire',27,[.73,.69,.50]),phase=r()*TAU;
      for(let j=0;j<4;j++){
        const a=phase+j*TAU/4,d=polar(a,1,.12),v=polar(a+Math.PI/2,1,0);
        const q=add(base,mul(d,.002)),fin=add(base,mul(d,.009));
        maillage(p,[q,add(add(base,mul(d,.005)),mul(v,.003)),add(add(base,mul(d,.005)),mul(v,-.003)),add(fin,[0,.0015,0])],[[0,1,2],[0,3,1],[0,2,3],[1,3,2]]);
      }
    }
    const phase=tirage(1,0)()*TAU;
    for(let i=0;i<9;i++){
      const r=tirage(2,i),a=phase+i*2.39996323+.48*(r()-.5);
      const h=i===0?1.98:1.12+.78*r(),et=i===0?.24:.57+.38*r();
      const pied=polar(a,.045+.15*r(),0),courbe=(t)=>add(pied,add(polar(a,et*t*(.65+.35*t),h*t),polar(a+Math.PI/2,.20*Math.sin(Math.PI*t)*(.5+rCourbe),0)));
      const rCourbe=r()-.5;
      const chemin=[pied,courbe(.27),courbe(.54),courbe(.78),courbe(1)];
      const rad=.008+.008*r();
      const tronc=i%3===0?bois:rouge;
      if(loin)tube(tronc,[pied,chemin[2],chemin[4]],[rad,rad*.58,.0022],3,a,true);
      else tube(tronc,chemin,[rad,rad*.78,rad*.52,rad*.28,.0018],5,a,true);
      if(hiver){
        const q=tirage(5,i);
        if(!loin)for(let k=0;k<3;k++){
          const base=k===0?mix(chemin[1],chemin[2],.33):mix(chemin[2],chemin[3],.38+.37*(k-1));
          const az=a+k*2.7+.42*q();
          const m=add(base,polar(az,.10+.06*q(),.15+.09*q()));
          const b=add(m,polar(az+.3,.09+.05*q(),.18+.08*q()));
          tube(vif,[base,m,b],[.003,.0019,.0007],4,az,false);
        }else if(i<7){const b=mix(chemin[2],chemin[4],.48);pointe(vif,b,add(b,polar(a+1.7,.19,.26)),.0028);}
      }
      if(!hiver&&!loin){paire(mix(chemin[3],chemin[4],.44),a+.7,r);paire(mix(chemin[3],chemin[4],.91),a+2.1,r);}
      for(let j=0;j<2;j++){
        const t=tirage(3,2*i+j),az=a+(j?1:-1)*(.72+.58*t());
        const position=j===0?.12+.47*t():.16+.62*t();
        const depart=loin?(j===0?mix(pied,chemin[2],.5+.5*position):mix(chemin[2],chemin[4],position*.52)):(j===0?mix(chemin[1],chemin[2],position):mix(chemin[2],chemin[3],position));
        const long=.31+.23*t();
        const milieu=add(depart,polar(az,long*.49,.15+.12*t()));
        const bout=add(depart,polar(az,long,.30+.24*t()));
        const mat=j===0?rouge:vif;
        if(loin){
          if(hiver||j===0)tube(mat, [depart,bout],[rad*.45,.0017],3,az,false);
        }else tube(mat,[depart,milieu,bout],[rad*.45,rad*.28,.0015],4,az,false);
        const an=az+(j?-.75:.75)+.50*(t()-.5),depart2=loin?mix(depart,bout,.69):mix(milieu,bout,.38);
        const fin=add(depart2,polar(an,.20+.11*t(),.10+.20*t()));
        if(loin){if(hiver&&j===0)tube(vif,[depart2,fin],[.0036,.001],3,an,false);}
        else if(hiver)tube(vif,[depart2,fin],[.0036,.001],3,an,false);
        else pointe(vif,depart2,fin,.0036);
        if(!hiver){
          if(loin){if(j===0){paire(mix(depart,bout,.83),az,t,true);paire(mix(chemin[2],chemin[4],.67),a+1.4,t,true);}}
          else{
            for(let k=0;k<3;k++)paire(k===0?mix(depart,milieu,.52):mix(milieu,bout,.12+.38*k),az+k*1.53,t);
            for(let k=0;k<2;k++)paire(mix(depart2,fin,.40+.47*k),an+k*1.45,t);
          }
        }
        // Petites cymes terminales irrégulières ; les drupes restent noires en automne.
        if(!hiver&&j===0){
          const f=tirage(4,i);
          if(saison==='printemps'&&(!loin||i<3)){
            const n=loin?1:2;for(let k=0;k<n;k++){const b=loin?bout:add(bout,polar(f()*TAU,.010+.013*f(),.009+.004*f()));if(!loin)pointe(vif,bout,b,.0009);fleur(b,f);}
          }else if((saison==='ete'||saison==='automne')&&(!loin||i<6)){
            const n=loin?1:3;for(let k=0;k<n;k++){const b=loin?bout:add(bout,polar(f()*TAU,.008+.012*f(),-.005-.011*f()));if(!loin)pointe(vif,bout,b,.0009);drupe(b,f);}
          }
        }
      }
    }
    return pieces.filter(p=>p.tri.length);
  }
  B.poste['cornouiller']={placement,creer};
})(globalThis.BITUME=globalThis.BITUME||{});
