(function(B){'use strict';B.poste=B.poste||{};
  // Pont maçonné : x longitudinal, z courant transversal, lit y=0.
  const N='pont-pierre', PI=Math.PI, TAU=2*PI;
  const palette={mortier:[23,[.095,.084,.069]],pierre0:[23,[.205,.185,.151]],pierre1:[23,[.159,.151,.133]],pierre2:[23,[.245,.220,.178]],pierre3:[23,[.121,.119,.110]],voussoir0:[23,[.205,.192,.163]],voussoir1:[23,[.158,.147,.122]],chaperon:[23,[.198,.190,.173]],chaussee:[7,[.080,.074,.063]],eau:[17,[.045,.084,.074]],rides:[1.25,[.105,.153,.143]],mousse:[27,[.058,.075,.025]],galets:[23,[.136,.129,.114]]};
  const sub=(a,b)=>a.map((v,i)=>v-b[i]), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], unit=a=>a.map(v=>v/Math.hypot(...a));
  function seed(g){if(typeof g==='number'&&Number.isFinite(g))return g>>>0;if(typeof g==='string'){let h=2166136261;for(let i=0;i<g.length;i++)h=Math.imul(h^g.charCodeAt(i),16777619);return h>>>0;}return 107;}
  function rng(s){return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
  function triangle(p,a,b,c,na,nb,nc){const n=unit(cross(sub(b,a),sub(c,a)));p.tri.push([a,b,c,na||n,nb||n,nc||n]);}
  function quad(p,a,b,c,d,na,nb,nc,nd){triangle(p,a,b,c,na,nb,nc);triangle(p,a,c,d,na,nc,nd);}
  // Convexes autonomes, chanfreins modelés, normales pondérées par angle.
  function convex(p,v,f){const center=[0,0,0], ns=v.map(()=>[0,0,0]);for(const a of v)for(let k=0;k<3;k++)center[k]+=a[k]/v.length;
    const faces=f.map(t=>{let [a,b,c]=t,n=cross(sub(v[b],v[a]),sub(v[c],v[a]));if(dot(n,sub(v[a],center))<0){[b,c]=[c,b];n=n.map(x=>-x);}n=unit(n);const ids=[a,b,c];for(let j=0;j<3;j++){const i=ids[j],u=sub(v[ids[(j+1)%3]],v[i]),w=sub(v[ids[(j+2)%3]],v[i]),ang=Math.atan2(Math.hypot(...cross(u,w)),dot(u,w));for(let k=0;k<3;k++)ns[i][k]+=n[k]*ang;}return [ids,n];});
    const smooth=ns.map(unit);for(const [ids,n] of faces)p.tri.push([...ids.map(i=>v[i]),...ids.map(i=>dot(smooth[i],n)>1e-6?unit(smooth[i].map((x,k)=>.66*x+.34*n[k])):n)]);}
  // Prisme d'un polygone XY convexe, double chanfrein sur les parements Z.
  function bloc(p,poly,z0,z1,b){const n=poly.length,c=[0,0],v=[],f=[];for(const a of poly){c[0]+=a[0]/n;c[1]+=a[1]/n;}
    const rings=b?[[z0,b],[z0+Math.min(.035,(z1-z0)*.22),0],[z1-Math.min(.035,(z1-z0)*.22),0],[z1,b]]:[[z0,0],[z1,0]];
    for(const [z,t] of rings)for(const a of poly)v.push([a[0]+(c[0]-a[0])*t,a[1]+(c[1]-a[1])*t,z]);
    const end=(rings.length-1)*n;for(let i=1;i<n-1;i++)f.push([0,i+1,i],[end,end+i,end+i+1]);
    for(let k=0;k<rings.length-1;k++)for(let i=0;i<n;i++){const a=k*n+i,b=k*n+(i+1)%n;f.push([a,b,b+n],[a,b+n,a+n]);}convex(p,v,f);}
  const deck=x=>3.06+.19*(1-(x/6)**2);
  const rect=(a,b,y0,y1)=>[[a,y0],[b,y0],[b,y1],[a,y1]];
  const profil=(a,b,h0,h1)=>[[a,deck(a)+h0],[b,deck(b)+h0],[b,deck(b)+h1],[a,deck(a)+h1]];
  // Solide non convexe à intrados ouvert : bandes orientées explicitement.
  // sections [x, bas, haut], z constant ; l'intrados reçoit ses propres normales.
  function ruban(p,s,z0,z1){const bot=s.map(([x,y])=>[x,y,z0]),top=s.map(([x,,y])=>[x,y,z0]),br=bot.map(a=>[a[0],a[1],z1]),tr=top.map(a=>[a[0],a[1],z1]);
    const normale=(i,arr,haut)=>{const a=arr[Math.max(0,i-1)],b=arr[Math.min(arr.length-1,i+1)];return unit(haut?[a[1]-b[1],b[0]-a[0],0]:[b[1]-a[1],a[0]-b[0],0]);};
    for(let i=0;i<s.length-1;i++){let j=i+1;quad(p,bot[i],top[i],top[j],bot[j]);quad(p,br[i],br[j],tr[j],tr[i]);
      const bi=normale(i,bot,false),bj=normale(j,bot,false),ti=normale(i,top,true),tj=normale(j,top,true);
      quad(p,bot[i],bot[j],br[j],br[i],bi,bj,bj,bi);quad(p,top[i],tr[i],tr[j],top[j],ti,ti,tj,tj);}
    const l=s.length-1;quad(p,bot[0],br[0],tr[0],top[0]);quad(p,bot[l],top[l],tr[l],br[l]);}
  function clip(poly,f){const out=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],u=f(a),v=f(b);if(u>=0)out.push(a);if((u>0&&v<0)||(u<0&&v>0)){const t=u/(u-v);out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);}}return out;}
  const rim=y=>y>=2.91?0:4.02*Math.sqrt(Math.max(0,1-(y/2.91)**2));
  function caillou(p,x,y,z,rx,ry,rz,r,n){const v=[[x,y,z],[x+.12*rx,y+ry,z-.10*rz]],f=[];for(let i=0;i<n;i++){const a=TAU*i/n,k=.8+.2*r();v.push([x+rx*k*Math.cos(a),y+ry*(.25+.18*r()),z+rz*k*Math.sin(a)]);}for(let i=0;i<n;i++)f.push([0,2+i,2+(i+1)%n],[1,2+(i+1)%n,2+i]);convex(p,v,f);}
  B.poste[N]={placement:{recul:[0,0],pas:26,souplesse:0,rayon:7.9,raccord:0},creer(options){
    const o=options&&typeof options==='object'?options:{},loin=o.niveau===1,r=rng(seed(o.graine)),pieces=[],m=Object.create(null);
    const saisons={printemps:[.071,.115,.029],ete:[.054,.093,.024],automne:[.079,.081,.027],hiver:[.042,.047,.027]};
    function p(k){if(!m[k]){const [mat,col]=palette[k];m[k]={nom:'poste-'+N+'-'+k,tri:[],mat,couleur:(k==='mousse'?(Object.hasOwn(saisons,o.saison)?saisons[o.saison]:saisons.automne):col).slice(),groupe:N};pieces.push(m[k]);}return m[k];}
    const n=loin?10:36,s=[[loin?-6:-5.965,0,deck(loin?-6:-5.965)]];for(let i=0;i<=n;i++){const a=PI*i/n,x=-3.56*Math.cos(a);s.push([x,2.46*Math.sin(a),deck(x)]);}s.push([loin?6:5.965,0,deck(loin?6:5.965)]);ruban(p('mortier'),s,-2.36,2.36);
    // Chaussee mate au profil longitudinal légèrement bombé, sans marquage.
    const route=Array.from({length:loin?5:13},(_,i)=>{const x=-6+12*i/(loin?4:12),h=deck(x);return [x,h-.025,h+.025];});ruban(p('chaussee'),route,-2.25,2.25);
    // Anneau porteur continu avec clef centrée ; chaque voussoir traverse le tablier.
    const arcs=loin?9:19;for(let i=0;i<arcs;i++){const a=PI*i/arcs+.004,b=PI*(i+1)/arcs-.004,ro=4.02+.025*(r()-.5),yo=2.91+.025*(r()-.5);const poly=[[-3.53*Math.cos(a),2.425*Math.sin(a)],[-3.53*Math.cos(b),2.425*Math.sin(b)],[-ro*Math.cos(b),yo*Math.sin(b)],[-ro*Math.cos(a),yo*Math.sin(a)]];bloc(p(i%3?'voussoir0':'voussoir1'),poly,-2.49,2.49,loin?0:.075);}
    // Assises irrégulières et joints en retrait. Taille des pierres adaptée au LOD.
    for(const side of [-1,1]){const z0=side<0?-2.465:2.33,z1=side<0?-2.33:2.465;
      const rows=loin?2:7;for(let j=0;j<rows;j++){const y0=j*3.045/rows+.023,y1=(j+1)*3.045/rows-.013;
        const cells=loin?4:10,ends=[-6];for(let i=1;i<cells;i++)ends.push(-6+12*i/cells+(j%2?.21:-.21)+(r()-.5)*.24);ends.push(6);for(let i=0;i<cells;i++){const x=ends[i],b=ends[i+1];if(b-x>.045){const l=x+.019,h=b-.019,tilt=(r()-.5)*(loin?.025:.105),dx=Math.min(.042,(h-l)*.12),q=[[l+dx*r(),y0],[h-dx*r(),y0+tilt*.3],[h-dx*r(),y1+tilt*.4],[l+dx*r(),y1-tilt*.3]];
          for(const sg of [-1,1]){const e0=rim(y0),e1=rim(y1),poly=clip(q,a=>sg*a[0]-(e0+(e1-e0)*(a[1]-y0)/(y1-y0)));if(poly.length>=3&&Math.abs(poly.reduce((v,a,i)=>v+a[0]*poly[(i+1)%poly.length][1]-a[1]*poly[(i+1)%poly.length][0],0))>.005){const relief=loin?0:.035*(r()-.35);bloc(p('pierre'+Math.floor(r()*4)),poly,z0+(side<0?-relief:0),z1+(side>0?relief:0),loin?0:.06+.075*r());}}}}}
      // Parapets pleins, deux lits de moellons et chaperon débordant.
      const a=side<0?-2.68:2.23,b=side<0?-2.23:2.68, count=loin?4:12;
      const wall=[[-6,deck(-6),deck(-6)+.76],[0,deck(0),deck(0)+.76],[6,deck(6),deck(6)+.76]];ruban(p('mortier'),wall,a+.025,b-.025);
      for(let j=0;j<(loin?1:2);j++){const num=loin?4:count+(j%2),step=12/num;for(let i=0;i<num;i++){const x=-6+i*step+.014,end=-6+(i+1)*step-.014;const h0=loin?.02:.025+j*.365,h1=loin?.75:.365+j*.365;bloc(p('pierre'+Math.floor(r()*4)),profil(x,end,h0,h1),a,b,loin?0:.09);}}
      for(let i=0;i<count;i++){const x=-6+i*12/count+.008,end=-6+(i+1)*12/count-.008;bloc(p('chaperon'),profil(x,end,.75,.91+.025*r()),a-.045,b+.045,loin?0:.12);}
      if(!loin)for(let i=0;i<25;i++){const x=-5.85+11.7*r(), y=deck(x)+.91, z=(a+b)/2+(r()-.5)*.28;caillou(p('mousse'),x,y,z,.04+.13*r(),.012+.027*r(),.025+.055*r(),r,5);}
      else for(let i=0;i<3;i++){const x=-5.5+i*5.2+.3*r();caillou(p('mousse'),x,deck(x)+.92,(a+b)/2,.13,.025,.07,r,4);}
    }
    // Culées : les faces de raccord au terrain restent maçonnées si elles émergent.
    if(!loin)for(const sg of [-1,1])for(let row=0;row<5;row++)for(let j=0;j<3;j++){
      const a=-2.32+j*4.64/3+.018+.04*r(),b=-2.32+(j+1)*4.64/3-.018-.04*r(),y0=row*.60+.018,y1=(row+1)*.60-.018;
      const q=p('pierre'+Math.floor(r()*4)),start=q.tri.length,z0=sg<0?5.86:-6,z1=sg<0?6:-5.86;
      bloc(q,[[a,y0],[b,y0+.018*r()],[b-.04*r(),y1],[a+.04*r(),y1-.022*r()]],z0,z1,0);
      // Rotation propre, avec normales transformées de la même façon.
      for(let k=start;k<q.tri.length;k++)q.tri[k]=q.tri[k].map(v=>[-v[2],v[1],v[0]]);
    }
    // Mousses plaquées près de la ligne d'eau et sous le bandeau, en îlots irréguliers.
    if(!loin)for(const sg of [-1,1])for(let j=0;j<15;j++){
      const x=(r()<.5?-1:1)*(4.18+1.50*r()),y=.18+1.15*r(),q=p('mousse'),start=q.tri.length;
      caillou(q,x,0,y,.08+.11*r(),.008+.015*r(),.025+.055*r(),r,5);
      for(let k=start;k<q.tri.length;k++)q.tri[k]=q.tri[k].map((v,i)=>sg>0?(i<3?[v[0],-v[2]+2*y,v[1]+2.462]:[v[0],-v[2],v[1]]):(i<3?[v[0],v[2],-v[1]-2.462]:[v[0],v[2],-v[1]]));
    }
    // Eau traversante : nappe mince fermée et relief doux en profil de courant.
    const ws=[],wn=loin?2:14;for(let i=0;i<=wn;i++){const x=-3.45+6.9*i/wn;ws.push([x,.088,.112+.009*Math.sin(i*.9+seed(o.graine)%13)]);}ruban(p('eau'),ws,-5.05,5.05);
    if(!loin){for(let i=0;i<36;i++){const x=-3.22+6.44*r(),z=(r()<.5?-1:1)*(2.55+2.35*r()),len=.08+.27*r();const u=(x+3.45)*wn/6.9,j=Math.floor(u),h=ws[j][2]+(ws[j+1][2]-ws[j][2])*(u-j);caillou(p('rides'),x,h-.004,z,len,.014,.015+.02*r(),r,4);}}
    for(let i=0;i<(loin?6:42);i++){const sign=i%2?1:-1,x=sign*(3.25+.46*r()),z=-4.76+9.52*r(),rx=.085+.15*r();caillou(p('galets'),x,0,z,rx,.085+.12*r(),rx*(.7+.35*r()),r,loin?4:6);}
    return pieces;
  }};
})(globalThis.BITUME=globalThis.BITUME||{});
