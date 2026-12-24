/* Décors de fête livrés (fetes.cjs), lus dans les archives comme le fait le jeu :
   neuf circuits, deux saisons, rien sur la chaussée, neige là où il neige.
     node natif/macos/tests/fetes.cjs DOSSIER_RESSOURCES */
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {inflateRawSync}=require('node:zlib');
const dossier=process.argv[2],SANS_NEIGE=['marseille','ovale-des-forges'];
const index=fs.readFileSync(path.join(dossier,'index.txt'),'utf8').trim().split(/\r?\n/).map(l=>l.split('\t')[0]);
assert.equal(index.length,9);
const total={sapins:0,ampoules:0,bonnets:0,objets:0,octets:0};
for(const id of index){
  const trace=fs.readFileSync(path.join(dossier,id+'.bin')),points=[];
  for(let i=4;i<trace.length;i+=32)points.push([0,4,8,12].map(k=>trace.readFloatLE(i+k)));
  // Cases de 32 m : la distance à la chaussée se lit sans parcourir le tour.
  const cases=new Map(),cle=(x,z)=>Math.floor(x/32)+'/'+Math.floor(z/32);
  for(const p of points){const k=cle(p[0],p[2]);if(!cases.has(k))cases.set(k,[]);cases.get(k).push(p);}
  const bord=([x,,z])=>{
    let meilleur=[1e9,0];
    for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(const p of cases.get(cle(x+32*i,z+32*j))||[]){
      const d=Math.hypot(x-p[0],z-p[2])-p[3];
      if(d<meilleur[0])meilleur=[d,p[1]];
    }
    return meilleur;
  };
  for(const saison of ['ete','hiver']){
    const nom=id+'-'+saison,brut=fs.readFileSync(path.join(dossier,nom+'.btd')),b=inflateRawSync(brut);
    const u=k=>b.readUInt32LE(k),f=k=>b.readFloatLE(k);
    assert.equal(u(0),0x42445432,nom);
    assert.equal(u(24)+u(28)+u(44),0,nom+' : ni terrain ni bandes de couleur');
    const lots=48+20*u(4)+4*u(8),poses=lots+36*u(12);
    let sapins=0,ampoules=0,neige=0;
    for(let i=0;i<u(12);i++){
      const a=lots+36*i,type=u(a+32),debut=u(a+24),fin=debut+u(a+28);
      assert([4,8].includes(type)&&fin<=u(16),nom);
      if(type===8)assert.equal(i+1,u(12),nom+' : arbres dans le dernier lot');
      for(let j=debut;j<fin;j++){
        const p=poses+48*j,o=[f(p),f(p+4),f(p+8)],taille=[f(p+12),f(p+16),f(p+20)],eclat=f(p+40);
        assert([...o,...taille].every(Number.isFinite)&&taille.every(x=>x>0),nom);
        const [d,y]=bord(o),emprise=type===8?.5*taille[0]:0;
        // Au-dessus de la piste, câbles et fanions laissent passer un camion.
        assert(d-emprise>1.2||o[1]-taille[1]>y+4.5,nom+' : pièce sur la chaussée à '+o.map(x=>x.toFixed(1)));
        if(type===8){sapins++;assert(taille[1]>4&&taille[1]<9,nom);}
        else if(eclat===4)ampoules++;
        else neige+=(u(p+36)>>>24)/8===3&&taille[0]>.6;
      }
    }
    if(saison==='ete')assert.equal(sapins+ampoules+neige,0,nom+' sans Noël');
    else{
      assert(sapins>=6&&ampoules>500,nom+' : sapins illuminés');
      assert.equal(neige>0,!SANS_NEIGE.includes(id),nom+' : bonshommes de neige');
    }
    assert(brut.length<900000,nom+' : '+brut.length+' octets');
    total.sapins+=sapins;total.ampoules+=ampoules;total.objets+=u(16);total.octets+=brut.length;
  }
}
console.log('Décors de fête : '+total.objets+' pièces, '+total.sapins+' sapins, '+total.ampoules+' ampoules sur neuf circuits, '+Math.round(total.octets/1024)+' Kio.');
