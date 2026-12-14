(function(B){'use strict';B.poste=B.poste||{};
  // Phragmites : axes longitudinaux x, largeur z, toutes les teintes en RGB linéaire.
  const TAU=2*Math.PI, add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const fit=p=>[clamp(p[0],-1.955,1.955),p[1],clamp(p[2],-.705,.705)];
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 62;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  const palettes={
    printemps:[[.103,.155,.037],[.18,.215,.065],[.087,.119,.039],[.074,.133,.029],[.118,.188,.041],[.173,.232,.057],[.091,.143,.044]],
    ete:[[.141,.163,.047],[.219,.220,.078],[.092,.126,.037],[.065,.119,.026],[.099,.157,.031],[.149,.201,.045],[.075,.127,.039]],
    automne:[[.207,.144,.054],[.294,.211,.085],[.143,.100,.039],[.14,.136,.041],[.233,.192,.067],[.323,.248,.096],[.10,.111,.038]],
    hiver:[[.168,.124,.065],[.232,.177,.096],[.104,.081,.045],[.145,.112,.057],[.221,.161,.086],[.274,.208,.122],[.104,.085,.044]]
  };
  // Maillages fermés : les anneaux sont ordonnés autour de l'axe croissant.
  // Normales pondérées par angle, pli dur uniquement si le lissage retourne une face.
  function mesh(piece,p,f){
    const n=p.map(()=>[0,0,0]), faces=f.map(t=>{
      const a=p[t[0]],b=p[t[1]],c=p[t[2]], d=unit(cross(sub(b,a),sub(c,a)));
      for(let j=0;j<3;j++){const k=t[j],u=sub(p[t[(j+1)%3]],p[k]),v=sub(p[t[(j+2)%3]],p[k]);
        n[k]=add(n[k],mul(d,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));}return d;});
    const ns=n.map(v=>Math.hypot(...v)>1e-12?unit(v):[0,1,0]);
    f.forEach((t,i)=>piece.tri.push([...t.map(j=>p[j]),...t.map(j=>dot(ns[j],faces[i])>1e-5?ns[j]:faces[i])]));
  }
  function frame(w,az){const u0=[-Math.sin(az),0,Math.cos(az)], proj=sub(u0,mul(w,dot(w,u0)));
    const u=unit(Math.hypot(...proj)>1e-7?proj:cross([0,1,0],w));return [u,cross(w,u)];}
  function rings(piece,centres,widths,depths,sides,az,pointed){
    const p=[],f=[], rows=[];
    for(let i=0;i<centres.length;i++){
      const c=centres[i],w=unit(sub(centres[Math.min(i+1,centres.length-1)],centres[Math.max(0,i-1)]));
      if(pointed&&(i===0||i===centres.length-1)){rows.push([p.length]);p.push(c);continue;}
      // Pied de chaume rigoureusement horizontal, au sol.
      const [u,v]=frame(!pointed&&i===0?[0,1,0]:w,az),row=[],m=Math.max(widths[i],depths[i]);
      const centre=[clamp(c[0],-2+m,2-m),c[1],clamp(c[2],-.75+m,.75-m)];
      for(let j=0;j<sides;j++){const a=j*TAU/sides;row.push(p.length);p.push(add(centre,add(mul(u,widths[i]*Math.cos(a)),mul(v,depths[i]*Math.sin(a)))));}rows.push(row);
    }
    for(let i=0;i<rows.length-1;i++){const a=rows[i],b=rows[i+1];
      for(let j=0;j<sides;j++){const k=(j+1)%sides;
        if(a.length===1)f.push([a[0],b[k],b[j]]);
        else if(b.length===1)f.push([a[j],a[k],b[0]]);
        else f.push([a[j],a[k],b[k]],[a[j],b[k],b[j]]);}}
    if(!pointed){const a=rows[0],b=rows[rows.length-1];for(let j=1;j<sides-1;j++)f.push([a[0],a[j+1],a[j]],[b[0],b[j],b[j+1]]);}
    mesh(piece,p,f);
  }
  function spindle(piece,a,b,w,d,sides,az){rings(piece,[a,mix(a,b,.40),b],[0,w,0],[0,d,0],sides,az,true);}
  function leaf(piece,a,az,length,width,broken,low,extra){
    const dir=[Math.cos(az),0,Math.sin(az)], at=(dist,y)=>fit([a[0]+dir[0]*length*dist,Math.max(.009,a[1]+y*length),a[2]+dir[2]*length*dist]);
    const b=at(.24,.35),c=at(.62,broken?.39:.43),d=at(broken?.89:1,broken?-.23:.08);
    // La cassure est une vraie variation de pente, non un triangle de couleur.
    if(low)rings(piece,[a,mix(b,c,.32),d],[0,width*1.9,0],[0,.006,0],3,az,true);
    else rings(piece,[a,b,c,d],[0,width,width*(broken?.62:.56),0],[0,.004,.002,0],extra?3:4,az,true);
  }
  B.poste['roseaux']={placement:{recul:[1.2,5],pas:4,souplesse:.86,rayon:Math.hypot(2,.75),raccord:4},creer(options){
    const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), low=o.niveau===1;
    const saison=Object.prototype.hasOwnProperty.call(palettes,o.saison)?o.saison:'automne';
    const hiver=saison==='hiver', printemps=saison==='printemps';
    const vent=Number.isFinite(o.vent)?clamp(o.vent,-1,1):0;
    const palette=palettes[saison].concat([[.255,.165,.075],[.111,.073,.035],
      printemps?[.185,.127,.074]:[.153,.086,.041],saison==='ete'?[.219,.171,.089]:[.251,.146,.069],
      hiver?[.284,.223,.142]:[.342,.215,.106],[.105,.075,.038]]);
    const names=['chaume-miel','chaume-clair','chaume-ombre','limbe-vert','limbe-olive','limbe-clair','limbe-ombre','feuille-cassee','feuille-seche','panicule-brune','panicule-fauve','barbes-claires','litiere'];
    const pieces=[],table=[];
    const piece=i=>{if(!table[i]){table[i]={nom:'poste-roseaux-'+names[i],tri:[],mat:27,couleur:palette[i].slice(),groupe:'roseaux'};pieces.push(table[i]);}return table[i];};
    for(let i=0;i<56;i++){
      const col=i>>2,row=i%4;
      if(low&&row!==col%4&&i!==1&&i!==25&&i!==51)continue;
      const r=rng(s^Math.imul(i+1,0x9e3779b1)), az=r()*TAU;
      const root=[-1.84+col*(3.68/13)+.22*(r()-.5),0,-.54+row*.36+.25*(r()-.5)];
      const headed=i%2===0&&(!printemps||i%8===0||i===26)&&(!hiver||i%4===0||i===26);
      const plen=.25+.11*r(), top=i===26?2.4:1.55+.72*r();
      const h=headed?top-plen:top-(printemps?.20:0), lean=.06+.12*r()+.24*vent;
      const line=t=>fit([root[0]+lean*t*t+.06*Math.cos(az)*t, h*t, root[2]+.16*Math.sin(az)*t*t]);
      const foot=line(0), mid=line(.51), end=line(1), radius=.007+.004*r();
      if(low)rings(piece(i%3),[foot,end],[radius*1.3,radius*.62],[radius*1.3,radius*.62],3,az,false);
      else rings(piece(i%3),[foot,mid,end],[radius,radius*.82,radius*.53],[radius,radius*.82,radius*.53],3,az,false);
      for(let j=0;j<(low?2:2+(i%2===0?1:0));j++){
        const a=line((j===2?.12:.29+j*.27)+.12*r()), dir=az+j*2.39+.85*(r()-.5), len=(.52+.34*r())*(hiver?.73:1);
        const width=.025+.010*r(), broken=j===0&&i%3!==0||hiver&&j===1||j===2&&i%4===0;
        leaf(piece(broken?7+(i%2):3+(i+j)%4),a,dir,len,width,broken,low,j===2);
      }
      if(headed){
        const tip=fit([end[0]+.08*Math.cos(az)+.055*vent,top,end[2]+.07*Math.sin(az)]);
        const p=mix(end,tip,.30),q=mix(end,tip,.72),w=(.023+.012*r())*(low?1.9:1);
        rings(piece(9+(i%4===0?0:1)),[end,p,q,tip],[0,w,w*.64,0],[0,w*.85,w*.55,0],3,az,true);
        if(!low)for(let k=0;k<5;k++){
          const t=.08+.15*k+.05*r(),a=mix(end,tip,t),angle=az+k*2.4+.5*r(),spread=(.068+.047*r())*(1-.58*t);
          const b=fit(add(a,[spread*Math.cos(angle),Math.min(plen*(.31+.12*r()),top-a[1]-.018),spread*Math.sin(angle)]));
          spindle(piece(k%3===0?11:10),a,b,.017+.009*r(),.009+.005*r(),3,angle);
        }
      }
    }
    // Quatre éclats au sol définissent le gabarit de raccord sans plaque rectangulaire.
    const edges=[[-2,0,-.19],[2,0,.24],[-.77,0,-.75],[.79,0,.75]];
    edges.forEach((a,i)=>{const b=[a[0]*.91,.035,a[2]*.81];spindle(piece(12),a,b,.009,.005,3,i*1.7);});
    if(!low)for(let i=0;i<12;i++){const r=rng(s^Math.imul(i+1,0x85ebca6b)),a=[-1.78+3.56*r(),.009,.61*(2*r()-1)],az=r()*TAU;
      const b=fit(add(a,[.20*Math.cos(az),.028,.20*Math.sin(az)]));spindle(piece(12),a,b,.012,.003,3,az);}
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
