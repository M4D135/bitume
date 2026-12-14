(function(B){'use strict';B.poste=B.poste||{};
  // Sorbus aucuparia jeune : axe élancé, rameaux ascendants, feuilles imparipennées.
  const TAU=2*Math.PI, add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const horiz=a=>[Math.cos(a),0,Math.sin(a)], up=[0,1,0];
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g!=='string')return 46;let h=2166136261;
    for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  function basis(d){const u=unit(cross(d,Math.abs(d[1])>.94?[1,0,0]:up));return [u,cross(d,u)];}
  B.poste['sorbier']={placement:{recul:[2.0,8],pas:5.2,souplesse:.52,rayon:1.75,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), loin=o.niveau===1;
      const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
      const feuillu=saison!=='hiver', fleurs=saison==='printemps', fruits=saison==='ete'||saison==='automne';
      const vent=Number.isFinite(o.vent)?Math.max(-1,Math.min(1,o.vent)):0;
      const r=rng(s^0x9e3779b9), phase=r()*TAU, pieces=[], table=Object.create(null);
      const palette={tronc:[26,[.125,.105,.087]],rameaux:[26,[.155,.095,.063]],petioles:[26,[.21,.105,.042]],
        feuille0:[27,[.085,.17,.035]],feuille1:[27,[.12,.23,.045]],feuille2:[27,[.16,.27,.065]],
        fruit0:[17,[.72,.105,.012]],fruit1:[17,[.92,.22,.022]],fruit2:[17,[.51,.045,.009]],
        fleur0:[27,[.84,.77,.57]],fleur1:[27,[.65,.62,.40]],calice:[7,[.13,.061,.021]]};
      if(saison==='printemps'){
        palette.feuille0[1]=[.12,.28,.05];palette.feuille1[1]=[.18,.36,.065];palette.feuille2[1]=[.23,.40,.09];
      }else if(saison==='automne'){
        palette.feuille0[1]=[.28,.14,.026];palette.feuille1[1]=[.55,.235,.035];palette.feuille2[1]=[.40,.065,.016];
      }else if(saison==='ete'){
        palette.fruit0[1]=[.48,.10,.018];palette.fruit1[1]=[.73,.26,.025];palette.fruit2[1]=[.31,.24,.035];
      }
      function piece(n){if(!table[n]){const [mat,couleur]=palette[n];table[n]={nom:'poste-sorbier-'+n,tri:[],mat,couleur:couleur.slice(),groupe:'sorbier'};pieces.push(table[n]);}return table[n];}
      // Déformation continue : aucun changement de topologie au vent.
      const plie=p=>[p[0]+vent*.13*(p[1]/4)**2,p[1],p[2]+vent*.055*(p[1]/4)**2];
      function mesh(n,points,faces,oriente=false){
        const p=points.map(plie), centre=mul(p.reduce(add,[0,0,0]),1/p.length), acc=p.map(()=>[0,0,0]);
        const fs=faces.map(f=>{let [a,b,c]=f;let v=cross(sub(p[b],p[a]),sub(p[c],p[a]));
          if(!oriente&&dot(v,sub(p[a],centre))<0){[b,c]=[c,b];v=mul(v,-1);}
          const normal=unit(v), ids=[a,b,c];
          for(let j=0;j<3;j++){const i=ids[j],u=sub(p[ids[(j+1)%3]],p[i]),w=sub(p[ids[(j+2)%3]],p[i]);
            acc[i]=add(acc[i],mul(normal,Math.atan2(Math.hypot(...cross(u,w)),dot(u,w))));}
          return {ids,normal};});
        const smooth=acc.map(unit), out=piece(n).tri;
        for(const {ids,normal} of fs){const ns=ids.map(i=>dot(smooth[i],normal)>1e-5?smooth[i]:normal);
          out.push([...ids.map(i=>p[i]),...ns]);}
      }
      function tube(n,a,b,ra,rb,k,angle=0,sol=false){
        const d=unit(sub(b,a)), [u,v]=sol?[[1,0,0],[0,0,1]]:basis(d), p=[], f=[];
        for(let l=0;l<2;l++)for(let i=0;i<k;i++){const t=angle+i*TAU/k;
          p.push(add(l?b:a,mul(add(mul(u,Math.cos(t)),mul(v,Math.sin(t))),l?rb:ra)));}
        for(let i=0;i<k;i++){const j=(i+1)%k;f.push([i,j,k+j],[i,k+j,k+i]);}
        for(let i=1;i<k-1;i++)f.push([0,i+1,i],[k,k+i,k+i+1]);mesh(n,p,f);
      }
      function leaf(n,a,b,w,roll,detail){
        const d=unit(sub(b,a)), [u,v]=basis(d), side=add(mul(u,Math.cos(roll)),mul(v,Math.sin(roll))), normal=cross(d,side);
        const p=[a], f=[];const offsets=detail?[[.28, .82],[.64,1],[1,0],[.64,-1],[.28,-.82]]:[[.48,1],[1,0],[.48,-1]];
        for(const [t,x] of offsets)p.push(add(mix(a,b,t),mul(side,w*x)));
        const k=p.length, m=mix(a,b,.47);p.push(add(m,mul(normal,w*.18)),add(m,mul(normal,-w*.075)));
        for(let i=0;i<k;i++){const j=(i+1)%k;f.push([k,i,j],[k+1,j,i]);}mesh(n,p,f);
      }
      function feuilleLoin(n,a,b,w,roll){
        const d=unit(sub(b,a)),[u,v]=basis(d), side=add(mul(u,Math.cos(roll)),mul(v,Math.sin(roll))), normal=cross(d,side), m=mix(a,b,.44);
        mesh(n,[a,b,add(m,mul(side,w)),add(m,add(mul(side,-w),mul(normal,w*.24)))],[[0,2,1],[0,1,3],[0,3,2],[1,2,3]]);
      }
      function pointe(n,a,b,w,angle){const d=unit(sub(b,a)),[u,v]=basis(d),p=[b];
        for(let i=0;i<3;i++){const t=angle+i*TAU/3;p.push(add(a,add(mul(u,w*Math.cos(t)),mul(v,w*Math.sin(t)*.32))));}
        mesh(n,p,[[1,2,3],[0,2,1],[0,3,2],[0,1,3]]);}
      function baie(n,c,rx,ry,angle,detail){const p=[add(c,[0,ry,0]),add(c,[0,-ry,0])],f=[],k=detail?5:3;
        for(let i=0;i<k;i++)p.push(add(c,mul(horiz(angle+i*TAU/k),rx)));
        for(let i=0;i<k;i++){const j=2+(i+1)%k;f.push([0,2+i,j],[1,j,2+i]);}mesh(n,p,f);}
      // Rachis légèrement arqué, folioles opposées et foliole terminale.
      function fronde(a,az,tilt,len,id,interieur=false){
        const q=rng(s^Math.imul(id+101,0x85ebca6b)), d=unit(add(horiz(az),[0,tilt,0])), side=horiz(az+Math.PI/2);
        const b=add(a,mul(d,len)), base=mix(a,b,.04), roll=(q()<.5?-1:1)*(.64+.55*q());
        pointe('petioles',a,b,.0025,az);
        const paires=loin?2:3;
        for(let k=0;k<paires;k++)for(const signe of [-1,1]){
          const t=.23+k*(.59/paires)+(signe===1?.018:0), p=mix(base,b,t);
          const ll=len*(.35-.13*t)*(.92+.20*q()), w=ll*(.20+.045*q());
          const dir=unit(add(add(mul(side,signe),mul(d,.34+.34*t)),[0,(q()-.5)*.75,0]));
          const fin=add(p,mul(dir,ll)), n='feuille'+Math.floor(q()*3);
          if(loin||interieur)feuilleLoin(n,p,fin,w*(loin?1.8:1.04),roll+(q()-.5)*.45);else leaf(n,p,fin,w,roll+(q()-.5)*.6,(id+k)%3===0);
        }
        const p=mix(base,b,.76), fin=add(b,[0,-.015,0]), w=len*.075, n='feuille'+id%3;
        if(loin||interieur)feuilleLoin(n,p,fin,w*(loin?1.35:.85),roll);else leaf(n,p,fin,w*.85,roll,id%3===0);
      }
      function grappe(a,az,id){
        const q=rng(s^Math.imul(id+211,0xc2b2ae35)), c=add(a,add(mul(horiz(az),.035),[0,fleurs?.065:-.05,0]));
        pointe('petioles',a,c,.004,az);const nb=loin?3:17;
        for(let i=0;i<nb;i++){
          const t=i*2.399963+q()*.4, ray=(loin?.048:.067)*Math.sqrt((i+.35)/nb);
          const b=add(c,add(mul(horiz(t),ray),[0,(fleurs?.025:-.06)*(i/nb)+.019*(q()-.5),0]));
          if(!loin&&i%4===0)pointe('petioles',c,b,.0018,t);
          const n=(fleurs?'fleur':'fruit')+(fleurs?i%2:i%3), rx=(fleurs?.016:.014)*(.84+.30*q())*(loin?1.8:1);
          if(loin)pointe(n,add(b,[0,-rx,0]),add(b,[0,rx,0]),rx,t);else baie(n,b,rx,rx*(fleurs?.43:1.06),t,i%3===0);
        }
      }
      // Le leader conserve les mêmes ancrages aux deux niveaux de détail.
      const lean=horiz(phase), axe=y=>add([0,y,0],mul(lean,.095*(y/4)**1.5));
      const sections=loin?[0,1.35,2.65,3.94]:[0,.62,1.35,2.05,2.75,3.35,3.94];
      const diam=y=>.058*(1-y/4)**.88+.0028;
      const p=[],f=[],k=loin?4:7;
      for(const y of sections)for(let j=0;j<k;j++)p.push(add(axe(y),mul(horiz(phase+j*TAU/k),diam(y))));
      for(let i=0;i<sections.length-1;i++)for(let j=0;j<k;j++){
        const a=i*k+j,b=i*k+(j+1)%k;f.push([a,b+k,b],[a,a+k,b+k]);}
      const top=(sections.length-1)*k;
      for(let j=1;j<k-1;j++)f.push([0,j,j+1],[top,top+j+1,top+j]);mesh('tronc',p,f,true);
      for(let i=0;i<12;i++){
        const q=rng(s^Math.imul(i+1,0x27d4eb2d)), y=1.14+i*.205+.09*(q()-.5), az=phase+i*2.399963+.32*(q()-.5);
        const d=horiz(az), side=horiz(az+Math.PI/2), a=axe(y);
        const len=(.21+.69*Math.sin(Math.PI*(i+1.3)/13.4))*(.87+.22*q()), rise=(.31+.23*q())*(1-Math.max(0,y-3.0)*.75);
        const m=add(a,add(mul(d,len*.52),[0,rise*.46,0])), b=add(a,add(mul(d,len),[0,rise,0]));
        const rad=.019*(1-i/15);
        if(loin){pointe('rameaux',a,b,rad,az);}else{tube('rameaux',a,m,rad,rad*.58,4,az);tube('rameaux',m,b,rad*.58,.004,3,az+.4);}
        for(let j=0;j<5;j++){
          const sign=j%2===0?1:-1, t=j===4?.57:.25+j*.24, root=mix(a,b,t),
            tip=add(root,add(mul(d,j===4?-.07:.06+.10*q()),add(mul(side,sign*(.11+.18*q())),[0,(.01+.30*q())*(y>3.0?.55:1),0])));
          const orientation=az+sign*(.55+1.6*q())+(j===4?2.1:0), pente=y>3.0?Math.min(.08,1.35*(q()-.5)):1.35*(q()-.5), longueur=.40+.13*q();
          if(loin&&j!==2&&!(j===0&&i%4===0))continue;
          pointe('rameaux',root,tip,.0045,az+j);
          if(feuillu)fronde(tip,orientation,pente,longueur*(loin?1.12:1),i*5+j,j<2||j===4);
          if(j===2&&(fruits||fleurs)&&i%(loin?4:2)===0)grappe(tip,az,i);
        }
      }
      // Bouquet apical plus léger que la couronne basse.
      if(!loin)for(let j=0;j<4;j++){
        const az=phase+j*TAU/4, a=axe(3.47+j*.055), b=add(a,add(mul(horiz(az),.19),[0,.18,0]));
        pointe('rameaux',a,b,.006,az);if(feuillu)fronde(b,az,-.23,.38,60+j);
        if((fruits||fleurs)&&j===1)grappe(b,az,20);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
