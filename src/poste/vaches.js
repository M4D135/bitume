(function(B){'use strict';B.poste=B.poste||{};
  // Petite troupe alpine : robes brune, grise et pie. x avant, y haut, z droite.
  const TAU=2*Math.PI, add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const lerp=(a,b,t)=>add(a,mul(sub(b,a),t));
  const palette={brune:[7,[.24,.123,.062]], grise:[7,[.25,.235,.195]],
    pie:[7,[.16,.071,.032]], creme:[7,[.70,.63,.48]],
    ombre:[7,[.095,.055,.036]], museau:[28,[.095,.075,.069]],
    mufle:[28,[.36,.23,.17]], interieur:[28,[.22,.105,.075]],
    corne:[7,[.53,.47,.35]], sabot:[7,[.062,.052,.045]],
    oeil:[17,[.019,.011,.007]], pis:[28,[.39,.23,.17]],
    cuir:[28,[.058,.031,.018]], cloche:[1.125,[.47,.31,.12]]};
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 130;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Un volume à sections elliptiques, tangent continu, caps fermés et normales
  // pondérées par angle. Les robes sont attribuées par face, sans doublon de peau.
  function loft(S,n,teinte,emit,phase=0){
    const p=[],f=[],norm=[];let prev;
    for(let i=0;i<S.length;i++){
      const a=S[i],c=a.slice(0,3),w=unit(sub(S[Math.min(i+1,S.length-1)].slice(0,3),S[Math.max(i-1,0)].slice(0,3)));
      let u=prev?sub(prev,mul(w,dot(prev,w))):null;
      if(!u||Math.hypot(...u)<.1){const ref=Math.abs(w[1])<.85?[0,1,0]:[1,0,0];u=sub(ref,mul(w,dot(ref,w)));}
      u=unit(u);prev=u;const v=cross(w,u);
      for(let j=0;j<n;j++){const t=TAU*j/n+phase;p.push(add(c,add(mul(u,a[3]*Math.cos(t)),mul(v,a[4]*Math.sin(t)))));}
    }
    const end=p.length-n, first=p.push(S[0].slice(0,3))-1,last=p.push(S[S.length-1].slice(0,3))-1;
    for(let j=0;j<n;j++){
      const k=(j+1)%n;f.push([first,k,j,0,j],[last,end+j,end+k,S.length-2,j]);
      for(let i=0;i<S.length-1;i++){const a=i*n+j,b=i*n+k,c=a+n,d=b+n;f.push([a,b,c,i,j],[b,d,c,i,j]);}
    }
    for(let i=0;i<p.length;i++)norm.push([0,0,0]);
    const face=f.map(t=>{const [a,b,c]=t.map(k=>p[k]),N=unit(cross(sub(b,a),sub(c,a)));
      for(let j=0;j<3;j++){const k=t[j],u=sub(p[t[(j+1)%3]],p[k]),v=sub(p[t[(j+2)%3]],p[k]);norm[k]=add(norm[k],mul(N,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));}return N;});
    const smooth=norm.map(unit);
    f.forEach((t,i)=>{const N=face[i],nn=t.slice(0,3).map(k=>dot(smooth[k],N)>1e-5?smooth[k]:N);
      emit(typeof teinte==='function'?teinte(t[3],t[4],mul(add(add(p[t[0]],p[t[1]]),p[t[2]]),1/3)):teinte,t.slice(0,3).map(k=>p[k]).concat(nn));});
  }
  function ell(c,r,axis,n,k,teinte,emit){
    const w=unit(axis),S=[];for(let i=0;i<k;i++){const t=Math.PI*(i+.22)/(k-.56),x=-Math.cos(t)*r[0],s=Math.sin(t);S.push(add(c,mul(w,x)).concat([r[1]*s,r[2]*s]));}loft(S,n,teinte,emit);
  }
  // Interpolation du profil, sans ajout de bruit géométrique sur la silhouette.
  function affiner(S){const R=[];for(let i=0;i<S.length-1;i++){const a=S[Math.max(0,i-1)],b=S[i],c=S[i+1],d=S[Math.min(S.length-1,i+2)];R.push(b,b.map((v,k)=>(-a[k]+9*v+9*c[k]-d[k])/16));}R.push(S[S.length-1]);return R;}
  const placement={recul:[4,16],pas:18,souplesse:0,rayon:4.2,raccord:0};
  B.poste['vaches']={placement,creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1, saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
    const rand=rng(seed(o.graine)),pieces=[],by=Object.create(null);
    function piece(k){if(!by[k]){const [mat,couleur]=palette[k];by[k]={nom:'poste-vaches-'+k,tri:[],mat,couleur:couleur.map((v,i)=>Math.min(1,v*(saison==='hiver'&&['brune','grise','pie','creme'].includes(k)?[1.07,1.08,1.11][i]:1))),groupe:'vaches'};pieces.push(by[k]);}return by[k];}
    const poses=[[-1.65,-1.50,-.50,'brune'],[1.53,-1.23,-.33,'grise'],[-.32,1.68,2.77,'pie']];
    poses.forEach(([ox,oz,az,robe],id)=>{
      const couche=id===0,broute=id===2,s=.94+.09*rand(),a=az+.16*(rand()-.5),ca=Math.cos(a),sa=Math.sin(a),decal=.08*(rand()-.5);
      const pos=p=>[ox+s*(ca*p[0]-sa*p[2]),s*p[1],oz+s*(sa*p[0]+ca*p[2])];
      const nor=p=>[ca*p[0]-sa*p[2],p[1],sa*p[0]+ca*p[2]];
      const emit=(k,t)=>piece(k).tri.push(t.slice(0,3).map(pos).concat(t.slice(3).map(nor)));
      const M=(S,n,k,phase=0)=>loft(S,n,k,emit,phase),E=(c,r,w,n,k,m)=>ell(c,r,w,n,k,m,emit);
      const y=couche?.49:1.04, sh=couche?.68:1.25, h=couche?.90:broute?.32:1.36;
      const body=[[-1.02,y+.035,0,.13,.18],[-.91,y+.035,0,.30,.29],[-.67,y+.02,0,.38,.35],[-.34,y-.015,0,couche?.40:.43,.39],[.04,y-.04,0,couche?.425:.44,.40],[.38,y,0,.40,.34],[.64,y+.06,0,.36,.29],[.78,y+.09,0,.24,.20]];
      const coat=(i,j,p)=>{const [x,v,z]=p, t=Math.atan2(z,v-y);return robe==='pie'&&((x<-.65+.10*Math.sin(3*t+.4)&&v>y-.24)||(x>.11+.10*Math.cos(2*t)&&x<.48+.09*Math.sin(3*t)&&v<y+.30)||(z>.22&&x<-.26+.05*Math.sin(5*t)&&x>-.52))?'creme':robe;};
      M(loin?body.filter((_,i)=>[0,2,4,6,7].includes(i)):affiner(body),loin?5:14,coat);
      const neck=broute?[[.40,y+.10,0,.25,.23],[.68,.94,0,.27,.22],[.91,.73,0,.23,.18],[1.08,.44,0,.18,.15],[1.18,.35,0,.15,.13]]:
        [[.41,y+.07,0,.24,.21],[.67,sh-.07,0,.28,.22],[.84,h-.12,0,.23,.18],[.97,h-.045,0,.17,.14]];
      M(loin?[neck[0],neck[2],neck[neck.length-1]]:neck,loin?4:14,robe);
      // Tête longue, arcade et front larges, chanfrein effilé, mufle carré.
      const x=broute?1.15:.94,dy=broute?-.20:-.12;
      const head=[[x-.10,h+.02,0,.145,.16],[x+.035,h+.035,0,.188,.19],[x+.20,h+dy*.40,0,.15,.142],[x+.36,h+dy*.85,0,.112,.12],[x+.405,h+dy,0,.085,.108]];
      M(loin?[head[0],head[1],head[3],head[4]]:head,loin?4:14,robe);
      const nose=[[x+.35,h+dy*.82,0,.103,.119],[x+.46,h+dy,0,.09,.13],[x+.49,h+dy-.006,0,.069,.112]];
      M(loin?[nose[0],nose[2]]:nose,loin?3:12,id===1?'museau':'mufle');
      for(const z of [-1,1]){
        const ear=[ [x+.015,h+.075,z*.137,.047,.045],[x-.025,h+.09,z*.255,.052,.070],[x-.095,h+.055,z*.36,.023,.032],[x-.12,h+.035,z*.385,.006,.008] ];
        M(loin?[ear[0],ear[2]]:ear,loin?3:8,robe);
        if(!loin)E([x-.02,h+.106,z*.259],[.062,.018,.036],[.1,0,z],7,4,'interieur');
        const horn=[[x-.01,h+.16,z*.112,.039,.037],[x-.025,h+.23,z*.19,.033,.031],[x+.005,h+.275,z*.26,.023,.021],[x+.07,h+.32,z*.30,.009,.009],[x+.095,h+.353,z*.305,.002,.002]];
        M(loin?[horn[0],horn[2],horn[4]]:horn,loin?3:9,'corne');
        if(!loin){E([x+.11,h+.031,z*.154],[.053,.034,.022],[1,0,0],8,5,'ombre');E([x+.12,h+.035,z*.174],[.024,.020,.012],[1,0,0],8,5,'oeil');E([x+.463,h+dy+.019,z*.105],[.029,.014,.013],[.4,0,z],8,5,'museau');}
      }
      // Quatre membres distincts : épaule et jarret, boulet et onglons.
      for(const avant of [false,true])for(const cote of [-1,1]){
        const xx=(avant?.54:-.70),zz=cote*.235,base=xx+(cote===1?decal:-decal);
        let S,hoofX,hoofZ;
        if(couche){const v=avant?1:-1;hoofX=base-v*.31;hoofZ=zz+cote*.10;
          S=[[xx,y-.08,zz,.17,.12],[xx+v*.16,.23,zz+cote*.025,.106,.080],[xx+v*.06,.135,hoofZ,.074,.066],[hoofX,.095,hoofZ,.043,.05]];
        }else{hoofX=base+(broute&&avant?.16:cote*.045);hoofZ=zz+cote*.012;
          S=[[xx,y-.07,zz,.16,.12],[xx+(avant?-.02:.12),.76,zz,.125,.095],[xx+(avant?.01:-.14),.46,zz,.065,.060],[hoofX-.025,.22,hoofZ,.046,.048],[hoofX,.105,hoofZ,.044,.047]];}
        M(loin?[S[0],S[2],S[S.length-1]]:S,loin?4:10,robe,loin?Math.PI/4:0);
        if(loin)M([[hoofX,.13,hoofZ,.058,.054],[hoofX,0,hoofZ,.085,.064]],4,'sabot',Math.PI/4);
        else{M([[hoofX,.13,hoofZ,.055,.050],[hoofX,.055,hoofZ,.068,.060]],10,'sabot');
          for(const d of [-1,1])M([[hoofX+.015,.085,hoofZ+d*.030,.064,.029],[hoofX+.015,0,hoofZ+d*.030,.083,.029]],8,'sabot');}
      }
      if(!loin){ // Pis discret et trayons, ventre moins cylindrique.
        E([-.35,y-.34,0],[.22,.105,.15],[1,0,0],12,7,'pis');
        for(const a of [-.47,-.23])for(const z of [-.065,.065])M([[a,y-.405,z,.027,.028],[a+.01,Math.max(.035,y-.49),z,.015,.017]],7,'pis');
      }
      const tail=[[-.92,y+.24,0,.048,.045],[-1.05,y+.14,.02,.036,.034],[-1.10,y-.10,.04,.026,.026],[-1.13,couche?.18:.45,.10,.018,.019],[-1.15,couche?.13:.31,.15,.028,.027]];
      M(loin?[tail[0],tail[2],tail[4]]:tail,loin?3:8,robe);
      if(!loin)E(tail[4].slice(0,3),[.095,.035,.038],[.05,-1,.3],9,6,'ombre');
      // Collier et sonnaille trapézoïdale, sous le cou de la vache debout.
      if(id===1){const c=[.79,sh-.06,0],w=unit([.78,.63,0]),u=[-w[1],w[0],0],v=[0,0,1];
        if(!loin){const N=16;for(let j=0;j<N;j++){const A=TAU*j/N,B=TAU*(j+1)/N;const q=t=>add(c,add(mul(u,.273*Math.cos(t)),mul(v,.219*Math.sin(t))));M([q(A).concat([.022,.028]),q(B).concat([.022,.028])],5,'cuir');}}
        const b=[.92,.94,0];M([[b[0],b[1]+.045,0,.026,.033],[b[0],b[1]-.02,0,.057,.058],[b[0]+.018,b[1]-.16,0,.106,.08]],loin?4:12,'cloche');
        if(!loin){M([[b[0]+.018,b[1]-.15,0,.108,.083],[b[0]+.018,b[1]-.177,0,.113,.087]],12,'cloche');E([b[0]+.018,b[1]-.19,0],[.043,.022,.023],[0,1,0],8,5,'sabot');}
      }
    });return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
