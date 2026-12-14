(function (B) {
  'use strict';
  B.poste = B.poste || {};
  const NOM = 'rideau-lointain-b', TAU = 2 * Math.PI;
  // Trois étages atmosphériques : sous-bois olive, or épars, fond assourdi.
  // Les couleurs sont linéaires ; aucune texture, aucun panneau vertical.
  const PALETTES = {
    printemps: [[.029,.056,.013],[.073,.134,.025],[.156,.231,.047]],
    ete: [[.022,.031,.007],[.041,.068,.013],[.092,.126,.024]],
    automne: [[.029,.037,.009],[.150,.096,.016],[.62,.36,.06]],
    hiver: [[.035,.030,.018],[.097,.052,.022],[.178,.099,.031]]
  };
  const add = (a,b) => a.map((v,i)=>v+b[i]);
  const sub = (a,b) => a.map((v,i)=>v-b[i]);
  const mul = (a,k) => a.map(v=>v*k);
  const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a,1/Math.hypot(...a));
  const lerp = (a,b,t) => add(a,mul(sub(b,a),t));
  const clamp = (x,a,b) => Math.max(a,Math.min(b,x));
  function seed(g) {
    if (typeof g === 'number' && Number.isFinite(g)) return g>>>0;
    if (typeof g === 'string') {
      let h=2166136261;
      for(let i=0;i<g.length;i++) h=Math.imul(h^g.charCodeAt(i),16777619);
      return h>>>0;
    }
    return 373;
  }
  function rng(s) {
    return () => {s=(s+0x6d2b79f5)>>>0; let t=Math.imul(s^(s>>>15),1|s);
      t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};
  }
  // Volumes fermés : normales pondérées par angle, repli sur la face aux plis aigus.
  function mesh(piece,p,f) {
    const c=mul(p.reduce(add,[0,0,0]),1/p.length), n=p.map(()=>[0,0,0]);
    const volume=f.reduce((sum,t)=>sum+dot(sub(p[t[0]],c),cross(sub(p[t[1]],c),sub(p[t[2]],c))),0);
    const faces=f.map(ids=>{
      const t=ids.slice();let v=cross(sub(p[t[1]],p[t[0]]),sub(p[t[2]],p[t[0]]));
      if(volume<0){[t[1],t[2]]=[t[2],t[1]];v=mul(v,-1);}
      v=unit(v);
      for(let j=0;j<3;j++){
        const a=t[j],u=sub(p[t[(j+1)%3]],p[a]),w=sub(p[t[(j+2)%3]],p[a]);
        n[a]=add(n[a],mul(v,Math.atan2(Math.hypot(...cross(u,w)),dot(u,w))));
      }
      return [t,v];
    });
    const smooth=n.map(unit);
    for(const [t,v] of faces) piece.tri.push(t.map(i=>p[i]).concat(t.map(i=>dot(smooth[i],v)>1e-5?smooth[i]:v)));
  }
  // Tige avec sections horizontales : le pied repose exactement à y=0.
  function trunk(piece,a,b,c,r,phase,loin){
    const n=loin?3:4,p=[],f=[];
    const rings=loin?[[a,r]]:[[a,r],[b,r*.65],[c,r*.08]];
    for(const [q,rad] of rings)for(let k=0;k<n;k++){
      const ang=phase+k*TAU/n;p.push(add(q,[rad*Math.cos(ang),0,rad*Math.sin(ang)]));
    }
    for(let k=1;k<n-1;k++)f.push([0,k,k+1]);
    if(loin){p.push(c);for(let k=0;k<n;k++)f.push([k,n,(k+1)%n]);}
    else{
      for(let j=0;j<2;j++)for(let k=0;k<n;k++){
        const i=j*n+k,h=j*n+(k+1)%n;f.push([i,h+n,h],[i,i+n,h+n]);
      }
      for(let k=1;k<n-1;k++)f.push([2*n,2*n+k+1,2*n+k]);
    }
    mesh(piece,p,f);
  }
  function branch(piece,a,b,r,phase){
    const w=unit(sub(b,a)),u=unit(cross(w,Math.abs(w[1])>.9?[1,0,0]:[0,1,0])),v=cross(w,u);
    const p=[],f=[[0,2,1],[3,4,5]];
    for(let j=0;j<2;j++)for(let k=0;k<3;k++){
      const t=phase+k*TAU/3;p.push(add(j?b:a,mul(add(mul(u,Math.cos(t)),mul(v,Math.sin(t))),r*(j?.15:1))));
    }
    for(let k=0;k<3;k++){const h=(k+1)%3;f.push([k,h,h+3],[k,h+3,k+3]);}
    mesh(piece,p,f);
  }
  // Lobes convexes distincts, à enveloppe bosselée ; les petits lobes se
  // chevauchent sur les trois profondeurs et ne dessinent pas de billes alignées.
  const PHI=(1+Math.sqrt(5))/2;
  const ICO=[[-1,PHI,0],[1,PHI,0],[-1,-PHI,0],[1,-PHI,0],[0,-1,PHI],[0,1,PHI],
    [0,-1,-PHI],[0,1,-PHI],[PHI,0,-1],[PHI,0,1],[-PHI,0,-1],[-PHI,0,1]];
  const IF=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],
    [10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];
  function crown(piece,c,r,n,double,rand){
    const p=[],f=[],az=rand()*TAU,tilt=(rand()-.5)*1.6,roll=(rand()-.5)*2.1;
    function rotate(q){
      let [x,y,z]=unit(q),u=x*Math.cos(roll)-y*Math.sin(roll),v=x*Math.sin(roll)+y*Math.cos(roll);
      x=u;y=v*Math.cos(tilt)-z*Math.sin(tilt);z=v*Math.sin(tilt)+z*Math.cos(tilt);
      u=x*Math.cos(az)-z*Math.sin(az);z=x*Math.sin(az)+z*Math.cos(az);
      const w=.85+.25*rand();return [clamp(c[0]+u*r[0]*w,-15,15),clamp(c[1]+y*r[1]*w,.12,14),c[2]+z*r[2]*w];
    }
    if(double){for(const q of ICO)p.push(rotate(q));f.push(...IF);}
    else{
      p.push(rotate([0,-1,0]),rotate([0,1,0]));
      for(let k=0;k<n;k++){const a=k*TAU/n;p.push(rotate([Math.cos(a),.13*(rand()-.5),Math.sin(a)]));}
      for(let k=0;k<n;k++){const h=(k+1)%n;f.push([0,2+k,2+h],[1,2+h,2+k]);}
    }
    mesh(piece,p,f);
  }
  B.poste[NOM] = {
    placement: {recul:[70,90],pas:30,souplesse:.12,rayon:16.5,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), loin=o.niveau===1;
      const saison=typeof o.saison==='string'&&Object.prototype.hasOwnProperty.call(PALETTES,o.saison)?o.saison:'automne';
      const hiver=saison==='hiver', vent=typeof o.vent==='number'&&Number.isFinite(o.vent)?clamp(o.vent,-1,1):0;
      const pieces=[],table=Object.create(null);
      function piece(plan,teinte){
        const key='p'+plan+'-'+(teinte<0?'tronc':'feuille'+teinte);
        if(!table[key]){
          const base=teinte<0?[.050,.036,.026]:PALETTES[saison][teinte];
          const brume=plan*.15, nuance=teinte<0?.85+plan*.10:1;
          const couleur=base.map((v,i)=>v*nuance*(1-brume)+brume*[.094,.083,.061][i]);
          table[key]={nom:'poste-'+NOM+'-'+key,tri:[],mat:teinte<0?26:27,couleur,groupe:NOM};pieces.push(table[key]);
        }
        return table[key];
      }
      const tirage=(p,i,k)=>rng(s^Math.imul(p+1,0x9e3779b1)^Math.imul(i+1,0x85ebca6b)^Math.imul(k+1,0xc2b2ae35));
      // Les arbres restent au même endroit dans les deux LOD et aux quatre saisons.
      // Le plan médian porte la crête dominante ; les intervalles sont volontairement inégaux.
      const counts=[11,10,9];
      for(let plan=0;plan<3;plan++)for(let i=0;i<counts[plan];i++){
        const r=tirage(plan,i,0),n=counts[plan];
        const x=-13.1+26.2*i/(n-1)+(.95*(r()-.5))+(plan===1?.24:0);
        const z=[-3.8,.15,4.0][plan]+1.65*(r()-.5)+.46*Math.sin(i*1.71+plan);
        const h=plan===1&&i===4?14:9.4+3.9*r()+.45*Math.sin(i*1.21+plan*.8);
        const a=[x,0,z], b=[x+.46*(r()-.5),h*.51,z+.52*(r()-.5)];
        const c=[clamp(x+1.15*(r()-.5)+.28*vent,-14.4,14.4),h,z+1.35*(r()-.5)+.20*vent];
        const rad=.075+.102*r(), phase=r()*TAU, bois=piece(plan,-1);
        trunk(bois,a,b,c,rad,phase,loin);
        const radius=1.25+1.00*r(), hauteur=1.75+1.3*r();
        const centre=[c[0],h-hauteur*.8,c[2]], teinte=r()<.29?1:0;
        if(loin){
          if(!hiver||i%4===0)crown(piece(plan,hiver?1:teinte),centre,[radius*1.23,hauteur,1.42+.49*r()],6,false,tirage(plan,i,5));
          else if(hiver){const q=lerp(b,c,.48);branch(bois,q,add(q,[i%2?.95:-.95,1.55,.47]),rad*.31,phase);}
          continue;
        }
        // Deux fourches divergentes et décalées, visibles surtout hors saison.
        const fourches=[];
        for(let j=0;j<2;j++){
          const rr=tirage(plan,i,1+j),az=phase+j*(2.15+.9*rr()),q=lerp(a,b,.65+.34*rr());
          const end=[clamp(q[0]+(1.05+rr())*Math.cos(az),-14.8,14.8),Math.min(h-.3,q[1]+1.6+1.9*rr()),q[2]+(1.0+rr())*Math.sin(az)];
          fourches.push(end);
          branch(bois,q,end,rad*(.37+.1*rr()),az);
        }
        if(hiver&&i%4!==0){
          // Rameaux dénudés au lieu d'une masse opaque en hiver.
          for(let j=0;j<4;j++){
            const rr=tirage(plan,i,12+j),q=lerp(b,c,.1+j*.21),az=phase+j*2.39;
            const end=[clamp(q[0]+1.4*Math.cos(az),-14.9,14.9),Math.min(h-.12,q[1]+.9+rr()),q[2]+1.4*Math.sin(az)];
            branch(bois,q,end,rad*.24,az);
          }
          continue;
        }
        crown(piece(plan,hiver?1:teinte),centre,[radius,hauteur,1.35+.55*r()],5,true,tirage(plan,i,5));
        const nb=hiver?2:7+(i%3===0?1:0);
        for(let j=0;j<nb;j++){
          const rr=tirage(plan,i,6+j),az=phase+j*2.39996323+.65*(rr()-.5);
          const rrh=.88+.48*rr(), dy=(rr()-.55)*2.8;
          const cy=clamp(centre[1]+dy,2.4,h-.8),crx=(.66+.48*rr())*rrh,cry=.64+.73*rr();
          const origine=j<2?fourches[j]:j===6?fourches[i%2]:centre;
          const e=j<2||j===6?.44:1;
          const q=[clamp(origine[0]+e*Math.cos(az)*radius*(.35+.54*rr()),-14.1,14.1),Math.min(j<2||j===6?origine[1]+.45+dy*.35:cy,h-cry),origine[2]+e*Math.sin(az)*(.72+.75*rr())];
          // Or ponctuel sur les lobes supérieurs, sombre à la base et dans la trouée.
          const k=hiver?1:j===6?0:rr()<.55?0:(dy>0&&rr()<.52?2:1);
          crown(piece(plan,k),q,[crx,cry,.64+.63*rr()],4,false,rr);
        }
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
