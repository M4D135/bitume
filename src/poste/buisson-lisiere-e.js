(function(B){'use strict';B.poste=B.poste||{};
  const NOM='buisson-lisiere-e', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const polar=a=>[Math.cos(a),0,Math.sin(a)];
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 644;
  }
  function rng(s){return ()=>{s=(s+0x6d2b79f5)|0;let t=Math.imul(s^s>>>15,1|s);t^=t+Math.imul(t^t>>>7,61|t);return ((t^t>>>14)>>>0)/4294967296;};}
  const palettes={
    printemps:[[.027,.049,.012],[.051,.085,.018],[.084,.119,.029],[.119,.155,.040],[.043,.063,.016]],
    ete:[[.020,.035,.008],[.036,.055,.011],[.055,.073,.018],[.082,.100,.025],[.034,.046,.012]],
    automne:[[.022,.031,.007],[.055,.063,.016],[.094,.077,.022],[.150,.096,.016],[.112,.055,.020]],
    hiver:[[.032,.026,.015],[.075,.048,.019],[.108,.060,.022],[.139,.080,.028],[.051,.039,.015]]
  };
  // Normales par angle de coin : chaque volume reste indépendant et fermé.
  function mesh(p,v,f){
    const c=mul(v.reduce(add,[0,0,0]),1/v.length), n=v.map(()=>[0,0,0]);
    const vol=f.reduce((s,t)=>s+dot(sub(v[t[0]],c),cross(sub(v[t[1]],c),sub(v[t[2]],c))),0);
    if(vol<0)for(const t of f)[t[1],t[2]]=[t[2],t[1]];
    for(const t of f){
      const d=unit(cross(sub(v[t[1]],v[t[0]]),sub(v[t[2]],v[t[0]])));
      for(let j=0;j<3;j++){const i=t[j],a=sub(v[t[(j+1)%3]],v[i]),b=sub(v[t[(j+2)%3]],v[i]);n[i]=add(n[i],mul(d,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));}
    }
    const nn=n.map(unit);
    for(const t of f){
      const d=unit(cross(sub(v[t[1]],v[t[0]]),sub(v[t[2]],v[t[0]])));
      // Aux plis aigus, rabat uniquement la normale du coin fautif vers sa face.
      p.tri.push([...t.map(i=>v[i]),...t.map(i=>{const a=dot(nn[i],d);return a>.015?nn[i]:unit(add(nn[i],mul(d,.03-a)));})]);
    }
  }
  function tube(p,points,radii,sides){
    const v=[],f=[];
    for(let k=0;k<points.length;k++){
      const a=points[k],w=unit(sub(points[Math.min(k+1,points.length-1)],points[Math.max(0,k-1)]));
      const u=unit(cross(w,Math.abs(w[1])>.94?[1,0,0]:[0,1,0])),z=cross(w,u);
      for(let j=0;j<sides;j++){const t=TAU*j/sides;let b=add(a,add(mul(u,radii[k]*Math.cos(t)),mul(z,radii[k]*Math.sin(t))));if(k===0&&a[1]===0)b[1]=0;v.push(b);}
    }
    for(let k=0;k<points.length-1;k++)for(let j=0;j<sides;j++){const a=k*sides+j,b=k*sides+(j+1)%sides;f.push([a,b,b+sides],[a,b+sides,a+sides]);}
    for(let j=1;j<sides-1;j++){f.push([0,j+1,j]);const a=(points.length-1)*sides;f.push([a,a+j,a+j+1]);}
    mesh(p,v,f);
  }
  function pointe(p,a,b,r){
    const w=unit(sub(b,a)),u=unit(cross(w,Math.abs(w[1])>.94?[1,0,0]:[0,1,0])),z=cross(w,u),v=[b];
    for(let i=0;i<3;i++){const t=TAU*i/3;v.push(add(a,add(mul(u,r*Math.cos(t)),mul(z,r*Math.sin(t)))));}
    mesh(p,v,[[1,2,3],[0,2,1],[0,3,2],[0,1,3]]);
  }
  // Limbe lancéolé à nervure bombée ; le revers est réellement maillé.
  function leaf(p,a,d,len,wide,roll,detail){
    const w=unit(d),u=unit(cross(w,Math.abs(w[1])>.96?[1,0,0]:[0,1,0])),n=cross(w,u);
    const side=add(mul(u,Math.cos(roll)),mul(n,Math.sin(roll))),up=cross(side,w);
    const b=add(add(a,mul(w,len)),mul(up,-len*.035)),c=mix(a,b,.43),l=add(mix(a,b,.37),mul(side,wide)),r=add(mix(a,b,.49),mul(side,-wide*.88));
    const m=add(c,mul(up,len*.075)),q=add(c,mul(up,-len*.018));
    if(detail){
      const v=[a,l,add(mix(a,b,.67),mul(side,wide*.72)),b,add(mix(a,b,.73),mul(side,-wide*.59)),r,m,q],faces=[];
      for(let i=0;i<6;i++)faces.push([i,(i+1)%6,6],[i,7,(i+1)%6]);
      mesh(p,v,faces);
    }else mesh(p,[a,l,b,r,m,q],[[0,1,4],[1,2,4],[2,3,4],[3,0,4],[0,5,1],[1,5,2],[2,5,3],[3,5,0]]);
  }
  function bud(p,c,r){
    mesh(p,[add(c,[r,0,0]),add(c,[0,0,r]),add(c,[-r,0,0]),add(c,[0,0,-r]),add(c,[0,r,0]),add(c,[0,-r,0])],[[0,1,4],[1,2,4],[2,3,4],[3,0,4],[0,5,1],[1,5,2],[2,5,3],[3,5,0]]);
  }
  B.poste[NOM]={placement:{recul:[.55,3.8],pas:2.1,souplesse:.52,rayon:1.15,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), loin=o.niveau===1;
      const saison=typeof o.saison==='string'&&Object.hasOwn(palettes,o.saison)?o.saison:'automne';
      const vent=typeof o.vent==='number'&&Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
      const pieces=[],idx=Object.create(null),palette=palettes[saison];
      function piece(n,mat,couleur){if(!idx[n]){idx[n]={nom:'poste-'+NOM+'-'+n,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(idx[n]);}return idx[n];}
      const bois=piece('tiges',26,[.050,.036,.026]),ram=piece('rameaux',26,[.073,.050,.027]);
      const f=i=>piece('limbe-'+i,27,palette[i]);
      const tir=(i,j)=>rng(s^Math.imul(i+1,0x9e3779b1)^Math.imul(j+1,0x85ebca6b));
      const phase=tir(0,0)()*TAU;
      // Sept flèches inégales, des fenêtres entre les rameaux, aucun dôme.
      const hauteurs=[1.57,1.10,1.39,.86,1.19,.96,1.30];
      for(let i=0;i<7;i++){
        const r=tir(1,i),az=phase+i*2.39996323+.35*(r()-.5),d=polar(az),lat=polar(az+Math.PI/2);
        const h=hauteurs[i]*(.97+.045*r()),e=.32+.39*r();
        const a=mul(d,.035+.075*r()),b=add(mul(d,e*.19),[0,h*.36,0]);
        const c=add(add(mul(d,e*.61),mul(lat,.16*(r()-.5))),[vent*.045,h*.77,0]);
        const end=add(add(mul(d,e),mul(lat,.16*(r()-.5))),[vent*.075,h,0]);
        if(loin)tube(bois,[a,end],[.012,.0014],3);
        else tube(bois,[a,b,c,end],[.012+.004*r(),.009,.0045,.0012],4);
        // Trois rameaux décalés vers le haut, dont le dernier prolonge la flèche.
        for(let j=0;j<3;j++){
          const q=tir(i+10,j),t=[.34,.66,.85][j]+.12*(q()-.5);
          const base=loin?mix(a,end,t):t<.36?mix(a,b,t/.36):t<.77?mix(b,c,(t-.36)/.41):mix(c,end,(t-.77)/.23);
          const ang=az+(j===0?-.92:j===1?.96:-.32)+.45*(q()-.5),out=polar(ang),side=polar(ang+Math.PI/2);
          const reach=(j===0?.37:j===1?.30:.19)*(.8+.33*q()),rise=(j===0?.25:j===1?.20:.13)*(.8+.4*q());
          const tip=add(base,add(mul(out,reach),[vent*.018,rise,0]));
          if(!loin)tube(ram,[base,tip],[.0042,.0011],3);
          // Ancrages sur les tiges de chaque LOD ; feuilles alternes, non sphériques.
          const count=loin?((j===0&&i<5)?0:1):7;
          for(let k=0;k<count;k++){
            const z=tir(100+i*3+j,k),along=loin?.82:.20+.76*k/6+.045*(z()-.5);
            if(saison==='hiver'&&(k+j+i)%4!==0)continue;
            const foot=j===2&&k===6&&!loin?mix(c,end,.92):mix(base,tip,along),sign=(k%2?1:-1),spread=loin?.82:.36+.90*z();
            const dir=add(add(mul(out,.42+.45*z()),mul(side,sign*spread)),[0,.12+1.1*(z()-.5)+(k===6?.35:0),0]);
            const len=loin?.24+.035*z():.10+.10*z(),width=len*(loin?.37:.23+.09*z());
            if(loin)pointe(ram,base,foot,.0035);
            leaf(f(Math.floor(z()*5)),foot,dir,len,width,(z()-.5)*2.3,!loin&&(k===2||k===5));
          }
          if(!loin&&j===2&&(i%2===0)&&(saison==='printemps'||saison==='ete')){
            const p=piece(saison==='printemps'?'fleurs':'fruits',27,saison==='printemps'?[.40,.35,.22]:[.095,.019,.012]);
            bud(p,tip,saison==='printemps'?.013:.010);
          }
        }
      }
      return pieces.filter(p=>p.tri.length);
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
