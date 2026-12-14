(function(B){'use strict';B.poste=B.poste||{};
  // Molinia caerulea : feuillage basal en fontaine, chaumes et panicules aérées.
  const TAU=2*Math.PI, OR=2.399963229728653;
  const palettes={
    printemps:[[.065,.105,.021],[.115,.165,.033],[.158,.205,.048],[.096,.089,.036],[.145,.128,.057],[.110,.085,.043],[.097,.064,.035]],
    ete:[[.075,.112,.025],[.133,.170,.042],[.180,.218,.065],[.156,.140,.049],[.224,.190,.080],[.190,.123,.052],[.163,.086,.092]],
    automne:[[.228,.132,.025],[.490,.310,.049],[.690,.480,.085],[.266,.151,.038],[.447,.300,.077],[.307,.188,.050],[.208,.103,.034]],
    hiver:[[.155,.111,.056],[.300,.224,.117],[.412,.324,.183],[.173,.115,.065],[.328,.245,.144],[.211,.148,.083],[.129,.085,.048]]
  };
  const noms=['lames-ombre','lames-or','lames-claires','chaumes-sombres','chaumes-clairs','ramilles','epillets'];
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const norm=a=>Math.hypot(...a), unit=a=>mul(a,1/norm(a));
  const mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function seed(v){if(typeof v==='number'&&Number.isFinite(v))return v>>>0;
    if(typeof v==='string'){let h=2166136261;for(let i=0;i<v.length;i++)h=Math.imul(h^v.charCodeAt(i),16777619);return h>>>0;}return 61;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Tube effilé fermé, sections orthogonales à la tangente locale ; lissage
  // pondéré par l'angle, sans mélanger les normales de lames indépendantes.
  function tube(piece,centres,largeurs,epaisseurs,n,az){
    const p=[],f=[],m=centres.length-1;
    const ref=[-Math.sin(az),0,Math.cos(az)];
    for(let i=0;i<m;i++){
      const w=unit(sub(centres[i+1],centres[Math.max(0,i-1)]));
      const r=i===0&&centres[i][1]===0?[0,1,0]:w;
      const u0=unit(sub(ref,mul(r,dot(ref,r)))),v0=cross(r,u0);
      const torsion=n===3&&m===4?.20*Math.sin(az+1.9*i):0;
      const u=add(mul(u0,Math.cos(torsion)),mul(v0,Math.sin(torsion))),v=cross(r,u);
      for(let j=0;j<n;j++){
        const a=j*TAU/n,q=add(centres[i],add(mul(u,Math.cos(a)*largeurs[i]),mul(v,Math.sin(a)*epaisseurs[i])));
        p.push(q);
      }
    }
    p.push(centres[m]);const tip=p.length-1;
    for(let j=1;j<n-1;j++)f.push([0,j+1,j]);
    for(let i=0;i<m-1;i++)for(let j=0;j<n;j++){
      const a=i*n+j,b=i*n+(j+1)%n;f.push([a,b,b+n],[a,b+n,a+n]);
    }
    for(let j=0;j<n;j++)f.push([(m-1)*n+j,(m-1)*n+(j+1)%n,tip]);
    const ns=p.map(()=>[0,0,0]);const faces=f.map(t=>{
      const q=t.map(i=>p[i]),fn=unit(cross(sub(q[1],q[0]),sub(q[2],q[0])));
      for(let j=0;j<3;j++){
        const a=sub(q[(j+1)%3],q[j]),b=sub(q[(j+2)%3],q[j]);
        ns[t[j]]=add(ns[t[j]],mul(fn,Math.atan2(norm(cross(a,b)),dot(a,b))));
      }return fn;
    });
    const smooth=ns.map(unit);
    f.forEach((t,i)=>{const fn=faces[i];piece.tri.push([...t.map(j=>p[j]),...t.map(j=>dot(smooth[j],fn)>1e-6?smooth[j]:fn)]);});
  }
  function creer(options){
    const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), loin=o.niveau===1;
    const saison=typeof o.saison==='string'&&Object.prototype.hasOwnProperty.call(palettes,o.saison)?o.saison:'automne';
    const printemps=saison==='printemps',hiver=saison==='hiver';
    const vent=typeof o.vent==='number'&&Number.isFinite(o.vent)?clamp(o.vent,-1,1):0;
    const pieces=[],parNom=[];const piece=i=>{
      if(!parNom[i]){parNom[i]={nom:'poste-molinie-'+noms[i],tri:[],mat:i<3?27:18.125,couleur:palettes[saison][i].slice(),groupe:'molinie'};pieces.push(parNom[i]);}return parNom[i];};
    const tirage=(f,i)=>rng(s^Math.imul(f,0x9e3779b1)^Math.imul(i+1,0x85ebca6b));
    const bend=(p)=>[p[0]+.13*vent*p[1]*p[1],p[1],p[2]+.035*vent*p[1]*p[1]];
    const nl=loin?15:80;
    // Les racines occupent seulement le coeur dense, jamais le diamètre entier.
    for(let k=0;k<nl;k++){
      const i=loin?Math.floor(k*80/nl):k,r=tirage(1,i),a=i*OR+.8*(r()-.5),d=[Math.cos(a),0,Math.sin(a)];
      const racine=mul(d,.018+.20*Math.sqrt(r()));
      const classe=i%4, port=classe===0?.34:classe===1?.83:.60;
      const radius=port*(.69+.31*r())*(printemps?.74:hiver?1.04:1),h=(.29+.48*r())*(classe===0?1.12:classe===1?.66:1)*(printemps?.76:hiver?.69:1);
      const courbe=classe===0?1.50:2.28+.28*r()+(hiver?.12:0);
      const fin=h*Math.sin(courbe);
      const largeur=.0055+.0055*r();
      const point=(rad,y)=>bend(add(racine,add(mul(d,rad),[0,y,0])));
      const col=i%7<2?0:i%7<5?1:2;
      if(loin){
        tube(piece(col),[point(0,0),point(radius*.43,h*.92),point(radius,fin)],[largeur*.9,largeur*2.7],[.0014,.0018],3,a);
      }else{
        const arc=t=>point(radius*Math.pow(t,1.35),h*Math.sin(courbe*t));
        tube(piece(col),[arc(0),arc(.23),arc(.47),arc(.73),arc(1)],
          [largeur*.65,largeur*1.35,largeur*1.22,largeur*.78],[.00065,.0006,.00052,.00040],3,a);
      }
    }
    // Chaumes de 1 à 3 mm de rayon, presque nus au-dessus des feuilles.
    const nc=loin?7:18;
    for(let k=0;k<nc;k++){
      const i=loin?Math.floor(k*18/nc):k,r=tirage(2,i),a=i*OR+.9*(r()-.5),d=[Math.cos(a),0,Math.sin(a)];
      const base=mul(d,.025+.12*Math.sqrt(r())), dep=.17+.40*r();
      if(printemps&&i%3!==0)continue;
      const hauteur=(i===0?1.35:1.08+.25*r()-.17*(dep-.17))*(printemps?.73:hiver?.94:1), rayon=.0011+.0014*r();
      const point=(t)=>bend(add(base,add(mul(d,dep*t*t),[0,hauteur*t,0])));
      const pied=point(0),milieu=point(.55),coude=point(.84),sommet=point(1);
      if(loin){
        tube(piece(3+i%2),[pied,milieu,sommet],[rayon*1.6,rayon],[rayon*1.6,rayon],3,a);
        if(!printemps&&(!hiver||i%2===0))tube(piece(6),[point(.88),add(sommet,[.012,.045,0])],[.007],[.005],3,a+.5);
      }else{
        tube(piece(3+i%2),[pied,milieu,coude,sommet],[rayon,rayon*.85,rayon*.48],[rayon,rayon*.85,rayon*.48],3,a);
        if(!printemps&&(!hiver||i%2===0))tube(piece(6),[point(.975),add(sommet,[.008,.044,0])],[.0039],[.0023],3,a);
        // Trois ramilles asymétriques, épillets étroits et non sphériques.
        for(let j=0;j<3;j++){
          if(printemps&&j>0)continue;
          const t=.79+j*.073,ang=a+j*2.1+.5*r(),long=(.055+.055*r())*(1-j*.16);
          const p=point(t),q=add(p,[long*Math.cos(ang),.075+.018*r(),long*Math.sin(ang)]);
          const tip=add(q,[.010*Math.cos(ang),.023+.018*r(),.010*Math.sin(ang)]);
          tube(piece(5),[p,q],[.001],[.001],3,ang);
          if(!printemps&&(!hiver||j===0))tube(piece(6),[q,tip],[.0034+.0016*r()],[.0021],3,ang+.3);
          if(!printemps&&!hiver&&i%2===0&&j===0){
            const p2=mix(p,q,.72);
            tube(piece(6),[p2,add(p2,[-.010*Math.cos(ang),.028,-.010*Math.sin(ang)])],[.0025],[.0016],3,ang);
          }
        }
      }
    }
    return pieces;
  }
  B.poste['molinie']={placement:{recul:[.4,2.4],pas:1.65,souplesse:.86,rayon:1.15,raccord:0},creer};
})(globalThis.BITUME=globalThis.BITUME||{});
