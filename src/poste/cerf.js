(function(B){'use strict';
  B.poste=B.poste||{};
  const TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,k)=>a.map(v=>v*k), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function rng(g){let s=2166136261; for(const c of String(typeof g==='string'||Number.isFinite(g)?g:127))s=Math.imul(s^c.charCodeAt(0),16777619);return()=>{s=(s+0x6d2b79f5)|0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return((t^(t>>>14))>>>0)/4294967296;};}
  // Sections elliptiques perpendiculaires au squelette; les deux pointes
  // partagent un sommet. Normales pondérées par angle, indépendantes des teintes.
  function loft(rings,n,emit,select){
    const p=[], rows=[], faces=[], normals=[];
    rings.forEach((r,i)=>{
      const a=r.slice(0,3),t=unit(sub(rings[Math.min(i+1,rings.length-1)].slice(0,3),rings[Math.max(i-1,0)].slice(0,3)));
      const ref=Math.abs(t[2])>.94?[0,1,0]:[0,0,1],u=unit(cross(ref,t)),v=cross(t,u);
      const row=[];for(let j=0;j<(r[3]===0?1:n);j++){const th=TAU*j/n;row.push(p.length);p.push(add(a,add(mul(u,r[3]*Math.cos(th)),mul(v,r[4]*Math.sin(th)))));}
      rows.push(row);
    });
    const face=(a,b,c,k,j)=>{if(a!==b&&b!==c&&c!==a)faces.push({ids:[a,b,c],k,j});};
    for(let k=0;k<rows.length-1;k++)for(let j=0;j<n;j++){
      const a=rows[k],b=rows[k+1],q=(j+1)%n;
      const i0=a[j%a.length],i1=a[q%a.length],i2=b[q%b.length],i3=b[j%b.length];
      face(i0,i1,i2,k,j);face(i0,i2,i3,k,j);
    }
    for(const k of [0,rows.length-1])if(rows[k].length>1){
      const c=p.length;p.push(rings[k].slice(0,3));
      for(let j=0;j<n;j++){const a=rows[k][j],b=rows[k][(j+1)%n];face(c,k? a:b,k? b:a,k,j);}
    }
    for(const _ of p)normals.push([0,0,0]);
    for(const f of faces){const [a,b,c]=f.ids.map(i=>p[i]);f.normal=unit(cross(sub(b,a),sub(c,a)));
      f.ids.forEach((id,j)=>{const u=sub(p[f.ids[(j+1)%3]],p[id]),v=sub(p[f.ids[(j+2)%3]],p[id]);normals[id]=add(normals[id],mul(f.normal,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));});}
    const ns=normals.map(unit);
    for(const f of faces)emit(select(f.k,Math.cos(TAU*(f.j+.5)/n),f.j),f.ids.map(i=>p[i]).concat(f.ids.map(i=>dot(ns[i],f.normal)>1e-7?ns[i]:f.normal)));
  }
  B.poste.cerf={placement:{recul:[8,28],pas:75,souplesse:0,rayon:2.4,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
    const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
    const coats={printemps:[.25,.126,.055],ete:[.35,.146,.047],automne:[.245,.107,.041],hiver:[.174,.126,.083]};
    const c=coats[saison], pieces=[], by={};
    const palette={cerf:c,biche:c.map((v,i)=>v*[1.11,1.14,1.18][i]),criniere:c.map(v=>v*.79),ventre:[.35,.254,.155],miroir:[.66,.53,.35],oreille:[.24,.125,.095],museau:[.115,.083,.061],noir:[.015,.011,.008],bois:[.36,.274,.175],pointe:[.56,.45,.32],sabot:[.038,.029,.022],pelage:c.map(v=>v*1.10),sourcil:c.map(v=>v*.82),eclat:[.72,.72,.68]};
    function piece(k){return by[k]||(by[k]={nom:'poste-cerf-'+k,tri:[],mat:k==='noir'?7.25: k==='bois'||k==='pointe'?26:7,couleur:palette[k].slice(),groupe:'cerf'},pieces.push(by[k]),by[k]);}
    const pose=v=>v===1||v==='broute'||v==='broutage'?1:0;
    const variant=Number.isInteger(o.variante)&&o.variante>=0&&o.variante<4?o.variante:null;
    const single=o.animal==='cerf'||o.animal==='biche'?o.animal:variant!==null?(variant<2?'cerf':'biche'):null;
    const animals=single?[single]:['cerf','biche'];
    animals.forEach(animal=>{
      const r=rng(String(typeof o.graine==='string'||Number.isFinite(o.graine)?o.graine:127)+':'+animal);
      const male=animal==='cerf',grazing=o.pose!==undefined?pose(o.pose):variant!==null?variant%2:male?0:1;
      const scale=(male?1:.86)*(.97+.06*r()), yaw=(male?-.13:.22)+.04*(r()-.5),angle=single?0:yaw,cs=Math.cos(angle),sn=Math.sin(angle),zoff=single?0:male?-.79:.79,xoff=single?0:male?-.14:.15;
      const rot=p=>[cs*p[0]-sn*p[2],p[1],sn*p[0]+cs*p[2]],pos=p=>add(mul(rot(p),scale),[xoff,0,zoff]);
      const emit=(k,t)=>piece(k).tri.push(t.slice(0,3).map(pos).concat(t.slice(3).map(rot)));
      const mesh=(k,rows,n=loin?4:12,sel,smooth=false)=>{
        if(!loin&&smooth){const fine=[];for(let i=0;i<rows.length-1;i++){
          const a=rows[Math.max(0,i-1)],b=rows[i],c=rows[i+1],d=rows[Math.min(rows.length-1,i+2)];
          fine.push(b,b.map((v,j)=>{const m=(-a[j]+9*v+9*c[j]-d[j])/16;return j<3?m:Math.max(.001,m);}));
        }fine.push(rows[rows.length-1]);loft(fine,n,emit,sel?((i,c,j)=>sel(Math.floor(i/2),c,j)):(()=>k));}
        else loft(rows,n,emit,sel||(()=>k));
      };
      const ball=(k,a,b,ry,rz,n=loin?4:12)=>{const m=a.map((v,i)=>(v+b[i])/2),q=a.map((v,i)=>v*.75+b[i]*.25),w=a.map((v,i)=>v*.25+b[i]*.75);mesh(k,loin?[a.concat(0,0),m.concat(ry,rz),b.concat(0,0)]:[a.concat(0,0),q.concat(ry*.78,rz*.78),m.concat(ry,rz),w.concat(ry*.78,rz*.78),b.concat(0,0)],n);};
      const detail=loin?4:16;
      // Croupe, bassin, cage thoracique et poitrine dans une seule enveloppe.
      const torso=[[-.99,1.14,0,0,0],[-.86,1.16,0,.24,.17],[-.63,1.15,0,.34,.245],[-.34,1.13,0,.33,.23],[.03,1.16,0,.355,.245],[.33,1.18,0,.35,.245],[.53,1.20,0,.255,.18],[.64,1.24,0,0,0]].map(a=>male?a:[a[0],a[1],a[2],a[3]*.91,a[4]*.90]);
      mesh(animal,torso,detail,(k,co)=>k<2&&co<.38?'miroir':co<-.70?'ventre':animal,true);
      ball(animal,[-1.035,1.22,0],[-.87,1.28,0],.067,.073,loin?4:10);
      // Membres : grasset en avant, jarret en arrière; pas dissymétriques.
      for(const s of [-1,1])for(const rear of [false,true]){
        const z=s*(rear?.165:.155),shift=(s===1?.06:-.04)+(r()-.5)*.045+(grazing&&!rear?(s===1?.12:-.09):0);
        const rows=rear?[[-.66,1.23,z,.16,.135],[-.59,.98,z,.15,.116],[-.43,.73,z,.075,.069],[-.67,.47,z,.050,.045],[-.64+shift,.18,z,.032,.030],[-.61+shift,.08,z,.030,.030]]:[[.32,1.30,z,.125,.105],[.32,.99,z,.106,.08],[.34,.77,z,.062,.054],[.42+shift*.5,.48,z,.038,.035],[.43+shift,.17,z,.029,.027],[.46+shift,.08,z,.030,.028]];
        mesh(animal,rows,loin?4:10,(k)=>k>=3?'criniere':animal,true);
        const x=rows[5][0];mesh('sabot',[[x-.055,.057,z,.057,.039],[x+.065,.057,z,.057,.039]],loin?4:8);
        if(!loin)for(const d of [-1,1])ball('sabot',[x-.02,.055,z+d*.022],[x+.073,.055,z+d*.022],.055,.019,8);
      }
      // Cou fuselé, tête et mandibule tournent ensemble dans le plan sagittal.
      const head=grazing?[1.10,.44,0]:[.67,1.72,0],tilt=grazing?-.91:.04,ct=Math.cos(tilt),st=Math.sin(tilt);
      const hp=p=>add(head,[ct*p[0]-st*p[1],st*p[0]+ct*p[1],p[2]]);
      const hr=rows=>rows.map(a=>hp(a.slice(0,3)).concat(a.slice(3)));
      const neck=grazing?[[.15,1.20,0,.225,.165],[.58,1.06,0,.23,.16],[.87,.73,0,.145,.12],[1.10,.44,0,.105,.094]]:[[.17,1.20,0,.225,.165],[.43,1.44,0,.23,.17],[.57,1.66,0,.14,.115],[.69,1.74,0,.105,.094]];
      if(!male)neck.forEach(a=>{a[3]*=.84;a[4]*=.83;});
      mesh(male?'criniere':animal,neck,detail,(k,co)=>co<-.72?'ventre':male&&k>0?'criniere':animal,true);
      mesh(animal,hr([[-.17,.02,0,0,0],[-.105,.025,0,.125,.105],[.03,.015,0,.132,.122],[.17,-.015,0,.096,.084],[.285,-.058,0,.066,.059],[.35,-.056,0,0,0]]),loin?4:14,(k,co)=>k>=4?'museau':co<-.78?'ventre':animal,true);
      ball('noir',hp([.278,-.045,0]),hp([.367,-.054,0]),.043,.061,loin?4:10);
      if(!loin)ball('museau',hp([-.035,-.09,0]),hp([.295,-.105,0]),.044,.076,10);
      for(const s of [-1,1]){
        const ear=[[-.06,.08,s*.081,.04,.031],[-.105,.19,s*.17,.059,.037],[-.16,.27,s*.255,.044,.024],[-.20,.32,s*.30,0,0]].map((a,i)=>male?a:[a[0],a[1]+i*.009,a[2]+s*i*.008,a[3],a[4]]);
        mesh(animal,hr(loin?[ear[0],ear[1],ear[3]]:ear),loin?4:10,(k,co,j)=>!loin&&j>=2&&j<=4?'oreille':animal);
        ball('noir',hp([.012,.045,s*.113]),hp([.089,.043,s*.114]),.025,.016,loin?4:8);
        if(!loin){ball('eclat',hp([.048,.052,s*.127]),hp([.059,.052,s*.127]),.005,.004,6);ball('sourcil',hp([-.015,.079,s*.103]),hp([.10,.069,s*.104]),.016,.016,8);}
        if(male){
          // Bois de cerf élaphe, merrains arqués, andouillers et couronne.
          const spread=(.94+.12*r()),P=(x,y,z)=>hp([x,y,z*s*spread]);
          const ant=(rows,n=loin?3:8)=>mesh('bois',rows.map(a=>P(a[0],a[1],a[2]).concat(a[3],a[3])),n,(k)=>k===rows.length-2?'pointe':'bois',true);
          ant([[-.065,.105,.077,.038],[-.15,.32,.13,.033],[-.29,.50,.23,.026],[-.36,.68,.34,.021],[-.25,.83,.40,0]]);
          ant([[-.15,.32,.13,.024],[.01,.44,.17,.014],[.12,.51,.20,0]]);
          ant([[-.28,.49,.23,.021],[-.10,.61,.25,.012],[.035,.68,.26,0]]);
          ant([[-.35,.66,.33,.018],[-.42,.78,.42,.010],[-.45,.88,.48,0]]);
          if(!loin){ant([[-.34,.73,.36,.013],[-.18,.79,.51,.008],[-.12,.85,.55,0]],6);ant([[-.26,.81,.39,.010],[-.17,.87,.40,0]],6);}
        }
      }
      // Petites mèches plaquées : irrégularité de la crinière, sans cartes alpha.
      if(!loin)for(let i=0;i<52;i++){
        const t=.12+.74*r(),a=TAU*r(),k=Math.min(neck.length-2,Math.floor(t*(neck.length-1))),f=t*(neck.length-1)-k,A=neck[k],D=neck[k+1];
        const m=A.slice(0,3).map((v,j)=>v+(D[j]-v)*f),d=unit(sub(D.slice(0,3),A.slice(0,3))),u=unit(cross([0,0,1],d)),v=cross(d,u),out=add(mul(u,Math.cos(a)),mul(v,Math.sin(a)));
        const base=add(m,add(mul(u,Math.cos(a)*(A[3]+(D[3]-A[3])*f)*.96),mul(v,Math.sin(a)*(A[4]+(D[4]-A[4])*f)*.96)));
        const tip=add(base,add(mul(d,-.027-.012*r()),mul(out,.006+.006*r())));
        mesh(male?'criniere':'pelage',[base.concat(.007,.004),tip.concat(0,0)],4);
      }
      // Poils de couverture très courts, couchés vers la croupe; jamais de cartes.
      if(!loin)for(let i=0;i<42;i++){
        const k=1+Math.floor(r()*5),a=torso[k],b=torso[k+1],f=.15+.70*r(),az=TAU*r();
        const x=a[0]+(b[0]-a[0])*f,y=a[1]+(b[1]-a[1])*f,ry=a[3]+(b[3]-a[3])*f,rz=a[4]+(b[4]-a[4])*f;
        const co=Math.cos(az),si=Math.sin(az),base=[x,y+ry*co*.99,rz*si*.99],tip=add(base,[-.021-.012*r(),.004*co,.005*si]);
        mesh('pelage',[base.concat(.004,.003),tip.concat(0,0)],4);
      }
    });
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
