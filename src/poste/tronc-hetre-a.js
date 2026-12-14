(function(B){'use strict';B.poste=B.poste||{};
  // Hêtre de futaie : écorce fine, cicatrices refermées et mousses à l'ubac.
  const NOM='tronc-hetre-a', T=2*Math.PI;
  const palette={ecorce:[26,[.136,.122,.106]], bourrelet:[26,[.153,.138,.119]],
    cicatrice:[26,[.073,.060,.049]], pli:[26,[.093,.082,.070]],
    lichen:[26,[.153,.149,.124]], mousse0:[27,[.042,.052,.025]],
    mousse1:[27,[.055,.066,.030]], mousse2:[27,[.069,.077,.037]]};
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const add=(a,b)=>a.map((v,i)=>v+b[i]);
  const mul=(a,s)=>a.map(v=>v*s);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const unit=a=>mul(a,1/Math.hypot(...a));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 46;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  // Normales pondérées par angle, rupture volontaire sur les coupes et revers.
  function mesh(piece,p,faces,hard){
    const n=p.map(()=>[0,0,0]), fn=[];
    for(let i=0;i<faces.length;i++){
      const f=faces[i], d=unit(cross(sub(p[f[1]],p[f[0]]),sub(p[f[2]],p[f[0]])));fn.push(d);
      if(i>=hard)continue;
      for(let j=0;j<3;j++){const a=f[j],u=sub(p[f[(j+1)%3]],p[a]),v=sub(p[f[(j+2)%3]],p[a]);
        n[a]=add(n[a],mul(d,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));}
    }
    const smooth=n.map(v=>Math.hypot(...v)>1e-14?unit(v):[0,1,0]);
    faces.forEach((f,i)=>{const d=fn[i];piece.tri.push([...f.map(j=>p[j]),...f.map(j=>i<hard&&dot(d,smooth[j])>.04?smooth[j]:d)]);});
  }
  B.poste[NOM]={placement:{recul:[2,8],pas:2.8,souplesse:0,rayon:.47,raccord:0},
    creer(options){
      const o=options&&typeof options==='object'?options:{}, s=seed(o.graine), r=rng(s), loin=o.niveau===1;
      const saison=['printemps','ete','automne','hiver'].includes(o.saison)?o.saison:'automne';
      const pieces=[], map=Object.create(null);
      function piece(k){if(!map[k]){const [mat,c]=palette[k], couleur=c.slice();
        if(k.startsWith('mousse')){const f={printemps:1.16,ete:.89,automne:1,hiver:.78}[saison];couleur[0]*=saison==='ete'?1.09:f;couleur[1]*=f;couleur[2]*=f;}
        map[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur,groupe:NOM};pieces.push(map[k]);}return map[k];}
      const phase=r()*T, ph2=r()*T, ph3=r()*T;
      const plis=Array.from({length:7},(_,i)=>({y:.60+i*.62+.07*r(),a:r()*T,amp:.006+.006*r(),w:.036+.012*r()}));
      const N=loin?10:24;
      const ys=loin?[0,.12,.32,.7,1.3,1.85,2.45,3.15,3.8,4.4,5]:
        [0,.055,.12,.22,.38,...plis.flatMap(q=>[q.y-.08,q.y,q.y+.075]),4.83,5];
      function centre(y){return [.024*Math.sin(y*.62+phase)-.024*Math.sin(phase),0,.027*Math.sin(y*.52+ph2)-.027*Math.sin(ph2)];}
      function rayon(a,y){let v=.275-.012*(y-1.3)/3.7+.054*Math.exp(-y/.20);
        v+=Math.exp(-y/.25)*(.034*Math.cos(3*a+phase)+.019*Math.cos(5*a+ph2));
        v+=.007*Math.sin(2*a+phase+y*.3)+.0045*Math.sin(3*a+ph2-y*.55);
        v+=(loin?.0016:.0032)*Math.sin(7*a+ph3+.65*y)*Math.sin(2.7*y+ph2);
        for(const p of plis){const t=(y-p.y-.026*Math.sin(2*a+p.a))/p.w;
          v+=p.amp*(Math.exp(-t*t)-.55*Math.exp(-((t-1.6)**2)))*(.40+.34*Math.cos(a-p.a)+.19*Math.cos(3*a+p.a));}
        return v;}
      const p=[], f=[];
      for(const y of ys){const c=centre(y);for(let i=0;i<N;i++){const a=i*T/N,rad=rayon(a,y);p.push([c[0]+rad*Math.cos(a),y,c[2]+rad*Math.sin(a)]);}}
      for(let j=0;j<ys.length-1;j++)for(let i=0;i<N;i++){const a=j*N+i,b=j*N+(i+1)%N;f.push([a,a+N,b+N],[a,b+N,b]);}
      const hard=f.length;const bas=p.length,haut=bas+1,c0=centre(0),c5=centre(5);p.push([c0[0],0,c0[2]],[c5[0],5,c5[2]]);
      for(let i=0;i<N;i++){const j=(i+1)%N,k=(ys.length-1)*N;f.push([bas,i,j],[haut,k+j,k+i]);}
      mesh(piece('ecorce'),p,f,hard);
      // Coordonnées barycentriques sur le fût triangulé : pas de décalage LOD.
      function surface(a,y,d){const t=((a%T+T)%T)*N/T, i=Math.floor(t),u=t-i;
        let j=0;while(j<ys.length-2&&y>ys[j+1])j++;const v=(y-ys[j])/(ys[j+1]-ys[j]);
        const A=p[j*N+i],B=p[j*N+(i+1)%N],C=p[(j+1)*N+i],D=p[(j+1)*N+(i+1)%N];
        const q=u<=v?add(add(mul(A,1-v),mul(C,v-u)),mul(D,u)):add(add(mul(A,1-u),mul(D,v)),mul(B,u-v));
        return [q[0]+d*Math.cos(a),y,q[2]+d*Math.sin(a)];}
      // Petites lentilles fermées et irrégulières, incrustées dans l'écorce.
      function tache(k,a,y,wa,h,relief,n,rotation,ondulation,simple){
        const pts=[surface(a,y,relief)], faces=[], contour=[];
        for(let i=0;i<n;i++){const t=i*T/n, v=1+ondulation*(r()-.5), da=wa*Math.cos(t)*v,dy=h*Math.sin(t)*v+(k==='cicatrice'?h*.5*Math.cos(t)**2:0);
          contour.push([a+da*Math.cos(rotation)-dy*Math.sin(rotation)/.275, Math.max(.003,y+dy*Math.cos(rotation)+da*.275*Math.sin(rotation))]);}
        if(!simple)for(const [aa,yy] of contour)pts.push(surface(a+.54*(aa-a),y+.54*(yy-y),relief*.65));
        for(const [aa,yy] of contour)pts.push(surface(aa,yy,-.002));
        const back=pts.length;pts.push(surface(a,y,-.009));
        // Paramétrage (angle, hauteur) : la normale extérieure est -cross(da,dy).
        for(let i=0;i<n;i++){const j=(i+1)%n,A=1+i,B=1+j,C=1+n+i,D=1+n+j;faces.push([0,B,A]);if(!simple)faces.push([A,B,D],[A,D,C]);}
        const l=faces.length;for(let i=0;i<n;i++)faces.push([back,back-n+i,back-n+(i+1)%n]);
        mesh(piece(k),pts,faces,l);
      }
      // Yeux de branches cicatrisées : lentille grise, cœur étroit sombre.
      const yeux=[ [.40,.92,.19,.042,-.13],[2.12,1.66,.25,.053,.17],[4.28,2.55,.23,.046,-.18],[5.50,3.28,.19,.037,.13],[1.22,4.15,.22,.041,-.10] ];
      for(let i=0;i<(loin?3:yeux.length);i++){const [a,y,w,h,rot]=yeux[i], az=a+phase*.18, yy=y+.065*(r()-.5);
        if(!loin)tache('bourrelet',az,yy,w,h,.008,10,rot,.16);
        tache('cicatrice',az,yy+.003,w*.82,h*.30,.0105,loin?6:10,rot,.19);}
      if(!loin){for(let i=0;i<5;i++){const a=.65+i*2.15+phase, y=.57+i*.85;
        tache('pli',a,y,.35+.15*r(),.007+.004*r(),.005,8,.03*(r()-.5),.18);}
        for(let i=0;i<10;i++){const a=1.1+i*2.42+ph2,y=.52+i*.425;
          tache('lichen',a,y,.045+.085*r(),.012+.027*r(),.004,7,.35*(r()-.5),.65,true);}}
      // Nord local = -z. Bord de mousse morcelé, sans collier horizontal.
      const mousse=[[-.78,.075,.22,.056],[-.44,.13,.26,.09],[.02,.08,.28,.066],[.47,.10,.26,.078],
        [.04,.20,.23,.09],[-.30,.26,.18,.08],[.57,.20,.16,.065],[-.65,.21,.17,.07],
        [-.15,.36,.15,.076],[.19,.33,.13,.068],[-.48,.055,.15,.043],[.35,.055,.15,.042]];
      for(let i=0;i<(loin?3:mousse.length);i++){const [a,y,w,h]=mousse[i];tache('mousse'+i%3,-Math.PI/2+a+.07*(r()-.5),y,w,h,.008+.005*r(),6,.13*(r()-.5),.66);}
      if(!loin)for(let i=0;i<12;i++){const a=-Math.PI/2+(r()-.5)*1.55,y=.035+.39*r();tache('mousse'+(i+1)%3,a,y,.035+.07*r(),.009+.028*r(),.012,6,.2*(r()-.5),.8,true);}
      return pieces;
    }};
})(globalThis.BITUME=globalThis.BITUME||{});
