(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='triangle-double-c', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  // Balayage de sections elliptiques, fermé aux deux bouts. Les petits
  // congés sont de véritables anneaux, et non un effet de texture.
  function tube(p,a,b,n,profil){
    const w=unit(sub(b,a)), u=unit(cross(Math.abs(w[1])<.95?[0,1,0]:[1,0,0],w)), v=cross(w,u);
    const pts=[], faces=[];
    for(const [t,rx,ry] of profil) for(let j=0;j<n;j++){
      const th=TAU*j/n;
      pts.push(add(mix(a,b,t),add(mul(u,rx*Math.cos(th)),mul(v,ry*Math.sin(th)))));
    }
    const m=profil.length;
    for(let k=0;k<m-1;k++)for(let j=0;j<n;j++){
      const i=k*n+j, l=k*n+(j+1)%n;
      faces.push([i,l,l+n],[i,l+n,i+n]);
    }
    const first=pts.length; pts.push(a,b);
    for(let j=0;j<n;j++){
      const l=(j+1)%n, k=(m-1)*n;
      faces.push([first,l,j],[first+1,k+j,k+l]);
    }
    const normals=pts.map(()=>[0,0,0]);
    for(const f of faces){
      const q=unit(cross(sub(pts[f[1]],pts[f[0]]),sub(pts[f[2]],pts[f[0]])));
      for(let j=0;j<3;j++){
        const i=f[j], d=sub(pts[f[(j+1)%3]],pts[i]), e=sub(pts[f[(j+2)%3]],pts[i]);
        normals[i]=add(normals[i],mul(q,Math.atan2(Math.hypot(...cross(d,e)),dot(d,e))));
      }
    }
    const ns=normals.map(unit);
    for(const f of faces)p.tri.push([...f.map(i=>pts[i]),...f.map(i=>ns[i])]);
  }
  function graine(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 490;
  }
  B.poste[NOM]={placement:{recul:[0,0],pas:.9,souplesse:0,rayon:.48,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, loin=o.niveau===1, pieces=[];
      const h=graine(o.graine), patine=((Math.imul(h^0x9e3779b9,1664525)>>>0)/4294967296-.5)*.004;
      const piece=(nom,mat,couleur)=>{const p={nom:'poste-'+NOM+'-'+nom,tri:[],mat,couleur,groupe:NOM};pieces.push(p);return p;};
      const haut=piece('triangle-superieur',17,[.015+patine,.018+patine,.021+patine]);
      const bas=piece('triangle-inferieur',17,[.015+patine,.018+patine,.021+patine]);
      const pousse=piece('biellette-poussee',17,[.035,.037,.039]);
      const yeux=piece('paliers-chassis',7,[.021,.024,.027]);
      const pivots=piece('rotules',1.125,[.18,.16,.135]);
      const fonderie=piece('porte-moyeu',7,[.042,.045,.049]);
      const moyeu=piece('fusee-moyeu',1.125,[.16,.145,.13]);
      const ecrous=piece('visserie',1.125,[.12,.112,.10]);
      const joints=loin?null:piece('soudures-et-conges',17,[.029,.032,.035]);
      const bagues=loin?null:piece('bagues-acier',1.25,[.29,.27,.24]);
      const n=loin?8:16;
      const hex=(p,a,b,r)=>tube(p,a,b,6,loin?[[0,r,r],[1,r,r]]:[[0,r*.87,r*.87],[.12,r,r],[.88,r,r],[1,r*.87,r*.87]]);
      const simple=(p,a,b,r,s,k=n)=>tube(p,a,b,k,loin?[[0,r,s],[1,r,s]]:[[0,r*.78,s*.78],[.10,r,s],[.90,r,s],[1,r*.78,s*.78]]);
      const niveaux=[{p:bas,y:.033,x:.215,q:[.018,.063,.307],r:.018},{p:haut,y:.253,x:.16,q:[-.008,.252,.304],r:.016}];
      for(const {p,y,x,q,r} of niveaux){
        for(const signe of [-1,1]){
          const a=[signe*x,y,-.342], b=q;
          const e=mix(a,b,.025), f=mix(a,b,.985);
          tube(p,e,f,n,loin?[[0,r,.009],[1,r*.82,.008]]:[[0,r*.65,.006],[.026,r,.010],[.10,r*1.04,.0105],[.82,r*.88,.0085],[.97,r*.84,.009],[1,r*.68,.007]]);
          // Paliers dans l'axe longitudinal, quatre points de reprise au châssis.
          const l=add(a,[-.023,0,0]), m=add(a,[.023,0,0]);
          tube(yeux,l,m,loin?8:12,loin?[[0,.033,.033],[1,.033,.033]]:[[0,.026,.026],[.12,.033,.033],[.88,.033,.033],[1,.026,.026]]);
          const ext=add(a,[signe*.024,0,0]), fin=add(a,[signe*.034,0,0]);
          if(!loin||signe===1) hex(ecrous,ext,fin,.016);
          if(!loin){
            tube(bagues,add(a,[-.026,0,0]),add(a,[-.020,0,0]),8,[[0,.021,.021],[.2,.023,.023],[1,.023,.023]]);
            tube(bagues,add(a,[.020,0,0]),add(a,[.026,0,0]),8,[[0,.023,.023],[.8,.023,.023],[1,.021,.021]]);
            const ca=mix(a,b,.045), cb=mix(a,b,.070);
            tube(joints,ca,cb,8,[[0,r,.010],[.24,r*1.09,.0118],[.66,r*1.08,.0117],[1,r,.010]]);
          }
        }
        const a=add(q,[0,-.025,0]), b=add(q,[0,.025,0]);
        tube(pivots,a,b,loin?8:12,loin?[[0,.021,.021],[1,.021,.021]]:[[0,.012,.012],[.14,.017,.017],[.36,.023,.023],[.64,.023,.023],[.86,.017,.017],[1,.012,.012]]);
        if(!loin) tube(joints,add(q,[0,-.013,0]),add(q,[0,.013,0]),12,[[0,.023,.023],[.18,.027,.027],[.82,.027,.027],[1,.023,.023]]);
      }
      // Porte-moyeu forgé, aminci au centre et épaulé aux rotules.
      tube(fonderie,[.007,.056,.303],[.007,.258,.303],n,loin?[[0,.029,.023],[.5,.040,.030],[1,.026,.023]]:[[0,.026,.021],[.075,.035,.025],[.26,.032,.025],[.49,.044,.032],[.76,.031,.024],[.93,.031,.026],[1,.024,.020]]);
      // Fusée étagée côté roue ; extrémité à z=.375.
      tube(moyeu,[.007,.156,.321],[.007,.156,.366],loin?8:20,loin?[[0,.044,.044],[.45,.044,.044],[1,.019,.019]]:[[0,.036,.036],[.05,.046,.046],[.32,.046,.046],[.38,.043,.043],[.42,.030,.030],[.48,.027,.027],[.93,.021,.021],[1,.020,.020]]);
      hex(ecrous,[.007,.156,.365],[.007,.156,.375],.019);
      // Tirant comprimé, incliné du triangle inférieur vers le haut du châssis.
      const a=[.052,.085,.197], b=[.073,.323,-.322];
      // Oreilles de reprise : la poussée ne se termine pas dans le vide.
      simple(yeux,[.052,.058,.197],a,.014,.013,loin?4:8);
      simple(yeux,[.138,.268,-.342],b,.018,.014,loin?4:8);
      tube(pousse,a,b,loin?8:12,loin?[[0,.010,.010],[1,.010,.010]]:[[0,.007,.007],[.055,.007,.007],[.10,.011,.011],[.90,.011,.011],[.945,.007,.007],[1,.007,.007]]);
      if(!loin){
        for(const t of [.055,.945]){
          const e=mix(a,b,t-.017), f=mix(a,b,t+.017);
          hex(ecrous,e,f,.013);
          simple(pivots,mix(a,b,t-.04),mix(a,b,t+.04),.0085,.0085,8);
        }
      }
      for(const e of [a,b]){
        const q=add(e,[0,-.013,0]), r=add(e,[0,.013,0]);
        simple(pivots,q,r,.016,.016,loin?6:12);
      }
      return pieces;
    }
  };
})(globalThis.BITUME=globalThis.BITUME||{});
