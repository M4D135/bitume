(function(B){'use strict';
  B.poste=B.poste||{};
  const NOM='gant-droit-a', TAU=2*Math.PI;
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,s)=>a.map(v=>v*s), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>mul(a,1/Math.hypot(...a));
  const mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const gauss=(x,c,w)=>Math.exp(-Math.pow((x-c)/w,2));
  function seed(g){
    if(typeof g==='number'&&Number.isFinite(g))return g>>>0;
    if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}
    return 313;
  }
  function courbe(p,t){
    const n=p.length-1, s=clamp(t,0,1)*n,i=Math.min(n-1,Math.floor(s)),u=s-i;
    const a=p[Math.max(0,i-1)],b=p[i],c=p[i+1],d=p[Math.min(n,i+2)];
    return b.map((v,k)=>.5*((2*v)+(-a[k]+c[k])*u+(2*a[k]-5*v+4*c[k]-d[k])*u*u+(-a[k]+3*v-3*c[k]+d[k])*u*u*u));
  }
  // Balayage à repère local : les anneaux ont u×v=tangente. Les caps sont
  // réellement fermés, même dans la concavité de la prise (pas de centre global).
  function surface(piece,points,faces){
    const ns=points.map(()=>[0,0,0]);
    const fn=faces.map(f=>{
      const n=cross(sub(points[f[1]],points[f[0]]),sub(points[f[2]],points[f[0]]));
      const d=unit(n);
      for(let j=0;j<3;j++){
        const a=sub(points[f[(j+1)%3]],points[f[j]]),b=sub(points[f[(j+2)%3]],points[f[j]]);
        ns[f[j]]=add(ns[f[j]],mul(d,Math.atan2(Math.hypot(...cross(a,b)),dot(a,b))));
      }
      return d;
    });
    const normal=ns.map(unit);
    faces.forEach((f,i)=>piece.tri.push([...f.map(k=>points[k]),...f.map(k=>dot(normal[k],fn[i])>1e-5?normal[k]:fn[i])]));
  }
  function tube(piece,n,m,centre,radii,ref,deform){
    const p=[],f=[];
    for(let i=0;i<=n;i++){
      const t=i/n,c=centre(t),w=unit(sub(centre(Math.min(1,t+.0001)),centre(Math.max(0,t-.0001))));
      const u=unit(sub(ref,mul(w,dot(ref,w)))),v=cross(w,u),r=radii(t);
      for(let j=0;j<m;j++){
        const a=j*TAU/m, s=deform?deform(t,a):1;
        p.push(add(c,add(mul(u,r[0]*Math.cos(a)*s),mul(v,r[1]*Math.sin(a)*s))));
      }
    }
    const a=p.length;p.push(centre(0),centre(1));
    for(let j=0;j<m;j++){
      const k=(j+1)%m;f.push([a,k,j],[a+1,n*m+j,n*m+k]);
      for(let i=0;i<n;i++){
        const l=i*m+j,h=i*m+k;f.push([l,h,h+m],[l,h+m,l+m]);
      }
    }
    surface(piece,p,f);
  }
  const palette={
    cuir:[28,[.50,.36,.24]], doigts:[28,[.39,.27,.175]], pouce:[28,[.49,.348,.232]],
    renfort:[28,[.26,.17,.105]], couture:[28,[.27,.18,.115]], fil:[29.125,[.62,.45,.29]],
    poignet:[28,[.46,.325,.215]], rouge:[28,[.35,.032,.022]], bord:[28,[.30,.20,.13]]
  };
  const placement={recul:[0,0],pas:.25,souplesse:0,rayon:.16,raccord:0};
  B.poste[NOM]={placement,creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1;
    const phase=seed(o.graine)/4294967296*TAU;
    const pieces=[],cache=Object.create(null);
    const piece=k=>{if(!cache[k]){const [mat,couleur]=palette[k];cache[k]={nom:'poste-'+NOM+'-'+k,tri:[],mat,couleur:couleur.slice(),groupe:NOM};pieces.push(cache[k]);}return cache[k];};
    const ux=[-1,0,0],uy=[0,1,0];
    // Axe local de la jante fictive : (x,z)=(0,0), diamètre 26 mm. Aucun volant livré.
    // Le dos du gant regarde le pilote (-x), le poignet s'éloigne vers +z et -y.
    const pa=[[-.034,.022,.098],[-.033,.041,.080],[-.027,.067,.053],[-.022,.093,.045],[-.013,.119,.038],[-.004,.136,.031]];
    const pr=[[.014,.030],[.019,.034],[.023,.040],[.023,.038],[.018,.027],[.006,.010]];
    const pc=t=>courbe(pa,t),rr=t=>courbe(pr,t).map(v=>Math.max(.003,v));
    const ride=(t,a)=>{
      const dos=Math.pow(Math.max(0,Math.cos(a)),1.5);
      const vague=(c,w,h,k)=>h*gauss(t,c+.028*Math.sin(a*2+k),w);
      return 1+dos*(vague(.13,.050,.105,0)-vague(.19,.035,.075,1)+vague(.26,.045,.115,2)-vague(.33,.035,.071,2)+vague(.39,.038,.090,3)-vague(.45,.028,.052,3)+vague(.52,.034,.056,4))
        +.012*Math.sin(a*5+t*24+phase)+.008*Math.sin(a*11-t*38+phase)+.005*Math.sin(a*17+t*93+phase)*dos;
    };
    tube(piece('cuir'),loin?8:39,loin?12:32,pc,rr,ux,ride);
    // Quatre doigts séparés, courbure progressive autour de la jante.
    const hauteurs=[.131,.111,.091,.073];
    hauteurs.forEach((y,i)=>{
      const s=1-i*.075, p=[[-.006,y-.007,.030+i*.003],[.012,y,.022],[.024,y-.001,.006],
        [.020,y-.003,-.013], [.004,y-.006,-.022],[-.014,y-.009,-.015]];
      const r=[[.0095*s,.010*s],[.011*s,.011*s],[.010*s,.0098*s],[.009*s,.009*s],[.008*s,.0085*s],[.003*s,.004*s]];
      const pli=(t,a)=>1-.075*gauss(t,.40+.025*i,.053)*(1+.45*Math.cos(a*2))-.065*gauss(t,.72,.045)+.012*Math.sin(5*a+19*t+phase);
      tube(piece('doigts'),loin?6:12,loin?7:12,t=>courbe(p,t),t=>courbe(r,t),uy,pli);
    });
    // Pouce opposable, posé côté pilote, extrémité arrondie sur le côté intérieur.
    const tp=[[-.025,.075,.049],[-.037,.092,.032],[-.033,.110,.015],[-.026,.124,-.004],[-.021,.128,-.020],[-.019,.124,-.027]];
    const tr=[[.007,.010],[.012,.014],[.014,.014],[.012,.012],[.009,.010],[.002,.003]];
    const tc=t=>courbe(tp,t),tt=t=>courbe(tr,t),tpli=(t,a)=>1-.11*gauss(t,.58,.06)+.075*gauss(t,.48,.063)-.035*gauss(t,.73,.04)+.012*Math.sin(a*6+t*25+phase);
    tube(piece('pouce'),loin?7:17,loin?8:16,tc,tt,ux,tpli);
    // Renfort de paume en cuir plus foncé, volume très plat du côté de la jante.
    const pad=[[-.008,.051,.074],[.001,.067,.057],[.006,.091,.043],[.004,.113,.036]];
    const rp=[[.0007,.003],[.004,.022],[.004,.025],[.0007,.003]];
    tube(piece('renfort'),loin?4:10,loin?7:12,t=>courbe(pad,t),t=>courbe(rp,t),ux);
    // Manchette : même orientation que l'avant-bras, bourrelet et bande rouge.
    const wp=[[-.035,.010,.109],[-.034,.017,.103],[-.033,.028,.093],[-.032,.041,.081]];
    const wc=t=>courbe(wp,t),wr=t=>[.018+.002*Math.sin(Math.PI*t),.032+.004*Math.sin(Math.PI*t)];
    tube(piece('poignet'),loin?3:8,loin?10:24,wc,wr,ux,(t,a)=>1+.027*Math.sin(a*4+10*t+phase));
    tube(piece('rouge'),loin?2:5,loin?10:24,t=>wc(.18+.40*t),t=>{const r=wr(.18+.40*t),b=.0008+.0012*Math.sin(Math.PI*t);return [r[0]+b,r[1]+b];},ux);
    // Points évalués sur le dos exact du cuir : deux coutures fines, non peintes.
    function enveloppe(centre,radii,pli,t,a,offset){
      const c=centre(t),w=unit(sub(centre(Math.min(1,t+.0001)),centre(Math.max(0,t-.0001)))),u=unit(sub(ux,mul(w,dot(ux,w)))),v=cross(w,u),r=radii(t),s=pli(t,a);
      return add(c,add(mul(u,(r[0]*s+offset)*Math.cos(a)),mul(v,(r[1]*s+offset)*Math.sin(a))));
    }
    const dos=(t,a,offset)=>enveloppe(pc,rr,ride,t,a,offset);
    function ligne(t,j,off){const q=.10+.79*t;return dos(q,-.13+.19*Math.sin(q*3.1)+j*.17,off);}
    for(const j of [-1,1]){
      tube(piece('couture'),loin?5:19,loin?4:6,t=>ligne(t,j,.0010),()=>[.00068,.00068],uy);
      if(!loin)for(let k=0;k<19;k++){
        const a=(k+.17)/19,b=(k+.71)/19;
        tube(piece('fil'),1,4,t=>ligne(a+(b-a)*t,j,.0016),()=>[.00031,.00031],uy);
      }
    }
    if(!loin){
      // Couture périphérique du panneau latéral et liserés de la manchette.
      tube(piece('bord'),15,6,t=>dos(.18+.68*t,-1.13+.16*Math.sin(t*4),.0007),()=>[.00065,.00065],uy);
      tube(piece('rouge'),8,8,t=>dos(.61+.23*t,1.05-.12*Math.sin(Math.PI*t),.0002),t=>[.0010,.002+.0028*Math.sin(Math.PI*t)],ux);
      // Couture fine du pouce : joint de la pièce de cuir, loin du point de contact.
      tube(piece('couture'),12,6,t=>enveloppe(tc,tt,tpli,.20+.67*t,.86+.18*t,.00045),()=>[.00043,.00043],uy);
    }
    // Sol conventionnel : translation unique de toutes les pièces; garde la prise.
    let min=Infinity;for(const p of pieces)for(const tr of p.tri)for(let i=0;i<3;i++)min=Math.min(min,tr[i][1]);
    const vus=new Set();for(const p of pieces)for(const tr of p.tri)for(let i=0;i<3;i++)if(!vus.has(tr[i])){vus.add(tr[i]);tr[i][1]-=min;}
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
