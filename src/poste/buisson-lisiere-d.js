(function(B){'use strict';B.poste=B.poste||{};
  // Noisetier de lisière vieillissant : sept cannes et rameaux disjoints.
  const NOM='buisson-lisiere-d', T=2*Math.PI;
  const add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]);
  const mul=(a,s)=>a.map(x=>x*s), dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const polar=a=>[Math.cos(a),0,Math.sin(a)];
  const clip=(x,a,b)=>Math.max(a,Math.min(b,x));
  function rng(g){
    let s=551;
    if(typeof g==='number'&&Number.isFinite(g))s=g>>>0;
    else if(typeof g==='string'){s=2166136261;for(let i=0;i<g.length;i++)s=Math.imul(s^g.charCodeAt(i),16777619)>>>0;}
    return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};
  }
  // Triangles orientés avec une normale moyenne pondérée par angle.
  function mesh(p,V,F){
    const N=V.map(()=>[0,0,0]);let vol=0;
    for(const [a,b,c] of F)vol+=dot(V[a],cross(V[b],V[c]));
    if(vol<0)F=F.map(([a,b,c])=>[a,c,b]);
    const fn=F.map(f=>{
      const n=unit(cross(sub(V[f[1]],V[f[0]]),sub(V[f[2]],V[f[0]])));
      for(let j=0;j<3;j++){const k=f[j],u=sub(V[f[(j+1)%3]],V[k]),v=sub(V[f[(j+2)%3]],V[k]);N[k]=add(N[k],mul(n,Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))));}return n;
    });
    const S=N.map(n=>Math.hypot(...n)>1e-14?unit(n):[0,1,0]);
    F.forEach((f,i)=>p.tri.push([...f.map(k=>V[k]),...f.map(k=>dot(S[k],fn[i])>1e-6?S[k]:fn[i])]));
  }
  function tube(p,C,R,n,phase){
    const V=[],F=[];
    for(let k=0;k<C.length;k++){
      const w=unit(sub(C[Math.min(k+1,C.length-1)],C[Math.max(0,k-1)]));
      const u=unit(cross(w,Math.abs(w[1])>.9?[1,0,0]:[0,1,0])),v=cross(w,u);
      for(let j=0;j<n;j++){const a=phase+j*T/n,rad=R[k]*(1+.09*Math.sin(j*2.7+phase));let q=add(C[k],add(mul(u,rad*Math.cos(a)),mul(v,rad*Math.sin(a))));if(k===0&&C[0][1]===0)q[1]=0;V.push(q);}
    }
    for(let k=0;k<C.length-1;k++)for(let j=0;j<n;j++){const a=k*n+j,b=k*n+(j+1)%n;F.push([a,b,b+n],[a,b+n,a+n]);}
    const k=(C.length-1)*n;for(let j=1;j<n-1;j++)F.push([0,j+1,j],[k,k+j,k+j+1]);mesh(p,V,F);
  }
  // Limbe fermé, nervure bombée, bords gaufrés et apex recourbé.
  function leaf(p,a,d,L,W,roll,usure,loin){
    const w=unit(d),u=unit(cross(w,Math.abs(w[1])>.95?[1,0,0]:[0,1,0])),v=cross(w,u);
    const U=add(mul(u,Math.cos(roll)),mul(v,Math.sin(roll))),H=cross(w,U);
    const point=(t,s,h)=>add(a,add(mul(w,L*t),add(mul(U,W*s),mul(H,L*h))));
    const V=loin?[point(0,0,0),point(.44,-.50,-.04),point(1,.08*usure,-.10*usure),point(.50,.50,-.035)]:[
      point(0,0,0),point(.26,-.40,-.034),point(.61,-.48*(1-.28*usure),-.065),point(1-.12*usure,.10*usure,-.10*usure),point(.62,.46,-.025-.09*usure),point(.25,.39,-.05)];
    const n=V.length;V.push(point(.46,.018,.044),point(.46,.018,.021));
    const F=[];for(let j=0;j<n;j++){const k=(j+1)%n;F.push([n,j,k],[n+1,k,j]);}mesh(p,V,F);
  }
  const palettes={
    automne:[[.024,.033,.009],[.055,.063,.017],[.097,.079,.024],[.155,.089,.033],[.202,.132,.046],[.082,.071,.044]],
    printemps:[[.034,.061,.012],[.074,.119,.022],[.119,.174,.035],[.157,.194,.051],[.230,.205,.071],[.101,.113,.039]],
    ete:[[.020,.044,.010],[.035,.071,.015],[.063,.100,.022],[.091,.122,.028],[.145,.147,.040],[.067,.076,.031]],
    hiver:[[.038,.030,.014],[.064,.047,.021],[.101,.066,.029],[.153,.085,.035],[.189,.113,.051],[.088,.070,.041]]
  };
  B.poste[NOM]={placement:{recul:[.8,3.8],pas:2.3,souplesse:.52,rayon:1.55,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(o.graine),s=Object.hasOwn(palettes,o.saison)?o.saison:'automne';
    const vent=Number.isFinite(o.vent)?clip(o.vent,-1,1):0, pieces=[],cache={};
    const piece=(nom,mat,couleur)=>cache[nom]||(pieces.push(cache[nom]={nom:'poste-'+NOM+'-'+nom,mat,couleur:couleur.slice(),groupe:NOM,tri:[]}),cache[nom]);
    const bois=piece('tiges',26,[.050,.036,.026]),gris=piece('rameaux-vieillis',26,[.085,.067,.047]);
    const feuilles=i=>piece('limbe-'+i,27,palettes[s][i]);
    const phase=r()*T, hauteurs=[1.43,1.26,.94,1.50,1.16,1.34,1.02], rayons=[.46,.75,.70,.38,.77,.57,.79];
    for(let i=0;i<7;i++){
      const az=phase+i*2.39996323+.35*(r()-.5),e=polar(az),l=polar(az+Math.PI/2),h=1.04*hauteurs[i]*(.97+.06*r()),rad=rayons[i]*(.92+.16*r());
      const pied=add(mul(e,.065+.095*r()),mul(l,.06*(r()-.5)));
      const canne=t=>add(pied,add(mul(e,rad*Math.pow(t,1.30)),add(mul(l,.14*Math.sin(Math.PI*t)*(i%2?1:-1)),[vent*.10*t*t,h*t,0])));
      const C=(loin?[0,.45,1]:[0,.28,.65,1]).map(canne);
      const ray=[.022,.017,.009,.0025].map(x=>x*(.79+.35*r())), R=loin?[ray[0],(ray[1]+ray[2])*.5,ray[3]]:ray;
      tube(i%3===0?gris:bois,C,R,loin?3:5,az);
      // Les attaches des rameaux sont sur les segments réellement construits.
      const attache=t=>{const ts=loin?[0,.45,1]:[0,.28,.65,1];let k=0;while(k<ts.length-2&&t>ts[k+1])k++;return mix(C[k],C[k+1],(t-ts[k])/(ts[k+1]-ts[k]));};
      if(!loin&&i%3===0){const a=attache(.32),b=add(a,add(mul(l,.085),[0,.045,0]));tube(gris,[a,b],[.005,.0032],3,az);}
      for(let j=0;j<5;j++){
        const t=.42+j*.125+.025*(r()-.5),a=attache(t),side=j%2?1:-1;
        const direction=unit(add(polar(az+side*(.55+1.6*r())),[0,-.16+.68*r(),0]));
        const L=(.26+.17*r())*(1-.34*j/4),b=add(a,mul(direction,L)),pale=r(),damage=r(),biais=r();
        const present=!loin||j===0||j===2||j===4;
        if(present&&(!loin||j===2))tube(j%2?bois:gris,[a,b],[.0057*(1-.4*j/4),.0015],3,az+j);
        for(let k=0;k<7;k++){
          const q=k===6?1:.19+Math.floor(k/2)*.30+(k%2)*.065;
          const p=j===4&&k===6?C[C.length-1]:loin&&j!==2?attache(Math.min(.99,t+(k===0?.012:.079))):mix(a,b,q),angle=Math.atan2(direction[2],direction[0])+(k===6?0:(k%2?1:-1)*(1.0+.45*r()));
          const d=unit(add(polar(angle),[0,(r()-.52)*1.46+(j===4?.22:0),0]));
          const len=.144+.068*r(),width=len*(.60+.18*r()),roll=(r()-.5)*2.5,wear=clip((r()-.56)*2,0,1),chance=r();
          const couleur=chance<.19?0:chance<.44?1:chance<.69?2:chance<.86?3:chance<.94?4:5;
          if(!present||(loin&&k!==0&&k!==4))continue;
          if(s==='hiver'&&wear<.63&&!(i%3===0&&j===4&&k===4))continue;
          if(s==='automne'&&damage>.84&&k===2)continue;
          const lod=loin?1.57:1;
          // Chatons pendants au printemps, rares noisettes en fin d'été ;
          // remplacent un limbe dans le même budget, jamais des billes de décor.
          if(s==='printemps'&&k===4&&pale<.28){leaf(piece('chatons',27,[.188,.141,.060]),p,[.08,-1,.12],.095,.019,.1,.18,loin);continue;}
          if((s==='ete'||s==='automne')&&k===4&&biais<.16){leaf(piece('fruits',27,s==='ete'?[.093,.103,.025]:[.117,.067,.028]),p,[.15,-1,.11],.042,.035,0,.08,loin);continue;}
          leaf(feuilles(couleur),p,d,len*lod,width*(loin?1.75:1),roll,wear,loin);
        }
      }
    }
    // Cote nominale de 1,60 m ; transformation inverse des normales.
    let haut=0;for(const p of pieces)for(const t of p.tri)for(let k=0;k<3;k++)haut=Math.max(haut,t[k][1]);
    const sy=1.6/haut;
    for(const p of pieces)for(const t of p.tri){
      for(let k=0;k<6;k++){const v=t[k];t[k]=k<3?[v[0],v[1]*sy,v[2]]:unit([v[0],v[1]/sy,v[2]]);}
      const n=unit(cross(sub(t[1],t[0]),sub(t[2],t[0])));for(let k=3;k<6;k++)if(dot(n,t[k])<=1e-6)t[k]=n.slice();
    }
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
