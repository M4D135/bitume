// Même programme hors ligne sous macOS et Windows. Ne crée aucune sortie.
// Tient l'allègement des voitures de Maillage.hpp sur les vrais modèles :
//   maillage voiture.modele [compacte.modele ...]
// Vérifie d'abord que le modèle rangé redonne les triangles de l'export.
// La mesure est refaite ici sans rien reprendre de l'allègement, dans les deux
// sens : ce que le modèle montrait est encore là, à l'écart annoncé près, et
// rien n'apparaît là où il n'y avait rien. Puis huit regards sur la voiture
// comparent la matière visible dans chaque case d'un centimètre.
#include "Types.hpp"
#include "Maillage.hpp"
#include "Modeles.hpp"
#include "Indices.hpp"
#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <fstream>
#include <map>
#include <set>
#include <string>
#include <string_view>

namespace {
using namespace bitume;
using maillage::P;
int echecs=0;
void tenir(bool ok,const char* quoi){
    if(!ok){std::fprintf(stderr,"ÉCHEC : %s\n",quoi);++echecs;}
}
std::vector<Sommet> lire(const char* nom){
    std::ifstream f(nom,std::ios::binary|std::ios::ate);
    if(!f){std::fprintf(stderr,"Fichier illisible : %s\n",nom);std::exit(2);}
    std::vector<uint8_t> brut(size_t(f.tellg()));
    f.seekg(0);f.read(reinterpret_cast<char*>(brut.data()),std::streamsize(brut.size()));
    const ModeleRange range(brut);
    std::vector<Sommet> v;v.reserve(range.indices.size());
    for(auto i:range.indices)v.push_back(range.sommets[i]);
    uint32_t somme=~0u;
    const auto* o=reinterpret_cast<const uint8_t*>(v.data());
    for(size_t i=0;i<v.size()*sizeof(Sommet);++i){
        somme^=o[i];
        for(int b=0;b<8;++b)somme=somme>>1^(0xedb88320u&(0u-(somme&1u)));
    }
    tenir(~somme==range.controle,"triangles de l'export retrouvés à l'octet près");
    // Un fichier tronqué ou d'un autre format est refusé, jamais mal lu.
    for(size_t coupe:{size_t(3),size_t(16),brut.size()/2,brut.size()-1}){
        bool refuse=false;
        try{ModeleRange(std::span(brut).first(coupe));}catch(const std::exception&){refuse=true;}
        tenir(refuse,"modèle tronqué refusé");
    }
    return v;
}
// Surface rangée par cases, pour trouver le triangle le plus proche d'un point
// parmi ceux de la même classe (groupe animé, et matière si elle compte).
struct Surface {
    struct T {P a,b,c;uint32_t classe;};
    std::vector<T> triangles;
    float pas=.01f;
    std::unordered_map<uint64_t,std::vector<uint32_t>> cases;
    static uint64_t cle(int x,int y,int z){
        auto v=[](int i){return uint64_t(uint32_t(i+(1<<20))&0x1fffffu);};
        return v(x)<<42|v(y)<<21|v(z);
    }
    int rang(float v)const{return int(std::floor(v/pas));}
    void ranger(float p){
        pas=p;cases.clear();
        for(size_t i=0;i<triangles.size();++i){
            const auto& t=triangles[i];
            auto [x0,x1]=std::minmax({t.a.x,t.b.x,t.c.x});auto [y0,y1]=std::minmax({t.a.y,t.b.y,t.c.y});auto [z0,z1]=std::minmax({t.a.z,t.b.z,t.c.z});
            for(int x=rang(x0);x<=rang(x1);++x)for(int y=rang(y0);y<=rang(y1);++y)for(int z=rang(z0);z<=rang(z1);++z)
                cases[cle(x,y,z)].push_back(uint32_t(i));
        }
    }
    float distance(P p,uint32_t classe,float borne)const{
        float m=borne*borne;
        for(int x=rang(p.x-borne);x<=rang(p.x+borne);++x)for(int y=rang(p.y-borne);y<=rang(p.y+borne);++y)for(int z=rang(p.z-borne);z<=rang(p.z+borne);++z){
            const auto it=cases.find(cle(x,y,z));
            if(it==cases.end())continue;
            for(auto i:it->second){
                const auto& t=triangles[i];
                if(t.classe!=classe)continue;
                const auto w=maillage::proche(p,t.a,t.b,t.c);
                const P e=p-maillage::melange(t.a,t.b,t.c,w);
                m=std::min(m,maillage::prod(e,e));
            }
        }
        return std::sqrt(m);
    }
};
template<class F> void partager(size_t n,F f){
    std::vector<std::future<void>> fils;
    const size_t k=std::max(1u,std::thread::hardware_concurrency());
    for(size_t q=0;q<k;++q)fils.push_back(std::async(std::launch::async,[=]{for(size_t i=q;i<n;i+=k)f(i);}));
    for(auto& x:fils)x.get();
}
// Retrait de la gomme sous le cercle nominal du pneu, aux milieux d'arêtes et
// aux centres des triangles dont les trois coins touchent ce cercle. Mêmes
// axes et mêmes rayons que matiere() dans Piste.metal.
float creux(const std::vector<Sommet>& sommets,const std::vector<uint32_t>& t){
    float pire=0;
    for(size_t i=0;i<t.size();i+=3){
        const auto& s=sommets[t[i]];
        const int g=int(s.groupe);
        if(s.matiere!=7.25f||g<1||g>4)continue;
        const bool avant=s.x>0;
        const float rayon=avant?.345f:.369f,x=avant?1.35f:-1.02f,y=rayon;
        float px[3],py[3];bool bande=true;
        for(size_t k=0;k<3;++k){
            px[k]=sommets[t[i+k]].x-x;py[k]=sommets[t[i+k]].y-y;
            bande&=rayon-std::hypot(px[k],py[k])<.001f;
        }
        if(!bande)continue;
        for(size_t k=0;k<3;++k)pire=std::max(pire,rayon-std::hypot(.5f*(px[k]+px[(k+1)%3]),.5f*(py[k]+py[(k+1)%3])));
        pire=std::max(pire,rayon-std::hypot((px[0]+px[1]+px[2])/3,(py[0]+py[1]+py[2])/3));
    }
    return pire;
}
// Ce que l'œil voit : tampon de profondeur, faces arrière éliminées comme dans
// le jeu, et dans chaque case la classe du triangle le plus proche.
struct Regard {P u,v,vers;};
Regard regard(P d){
    const float n=maillage::longueur(d);d=d*(1/n);
    P u=std::abs(d.y)<.9f?P{d.z,0,-d.x}:P{1,0,0};
    u=u*(1/maillage::longueur(u));
    return {u,maillage::vectoriel(d,u),d};
}
std::vector<uint32_t> regarder(const Surface& s,const std::vector<uint32_t>& classes,const Regard& r){
    constexpr int w=640,h=400;constexpr float pas=.01f,x0=-3.2f,y0=-2.f;
    std::vector<float> z(size_t(w)*h,-1e9f);
    std::vector<uint32_t> vue(size_t(w)*h);
    for(size_t t=0;t<s.triangles.size();++t){
        const P p[]={s.triangles[t].a,s.triangles[t].b,s.triangles[t].c};
        float x[3],y[3],q[3];
        for(int k=0;k<3;++k){x[k]=(maillage::prod(p[k],r.u)-x0)/pas;y[k]=(maillage::prod(p[k],r.v)-y0)/pas;q[k]=maillage::prod(p[k],r.vers);}
        // u × v = vers, d'où l'œil regarde : une aire positive lui fait face.
        const float a=(x[1]-x[0])*(y[2]-y[0])-(x[2]-x[0])*(y[1]-y[0]);
        if(a<=0)continue;
        const int ax=std::max(0,int(std::floor(std::min({x[0],x[1],x[2]})))),bx=std::min(w-1,int(std::ceil(std::max({x[0],x[1],x[2]}))));
        const int ay=std::max(0,int(std::floor(std::min({y[0],y[1],y[2]})))),by=std::min(h-1,int(std::ceil(std::max({y[0],y[1],y[2]}))));
        for(int j=ay;j<=by;++j)for(int i=ax;i<=bx;++i){
            const float cx=float(i)+.5f,cy=float(j)+.5f;
            const float e0=(x[1]-x[0])*(cy-y[0])-(y[1]-y[0])*(cx-x[0]);
            const float e1=(x[2]-x[1])*(cy-y[1])-(y[2]-y[1])*(cx-x[1]);
            const float e2=(x[0]-x[2])*(cy-y[2])-(y[0]-y[2])*(cx-x[2]);
            if(e0<0||e1<0||e2<0)continue;
            const float f=(e1*q[0]+e2*q[1]+e0*q[2])/a;
            const size_t c=size_t(j)*w+size_t(i);
            if(f>z[c]){z[c]=f;vue[c]=classes[t];}
        }
    }
    return vue;
}
}

// Un en-tête qui annonce un triangle, puis un flux qui en rend bien plus :
// refusé dès que la sortie dépasse la taille annoncée.
void bornes(){
    std::vector<uint8_t> entete={'M','O','D','1',1,0,0,0,3,0,0,0,0,0,0,0};
    auto brut=entete;brut.insert(brut.end(),{0x01,0xff,0xff,0x00,0x00});brut.resize(brut.size()+65535);
    // Bloc à codes fixes : un zéro, puis des renvois de 258 octets sans fin.
    auto renvois=entete;uint64_t bits=0;int nombre=0;
    auto poser=[&](uint32_t code,int n,bool huffman){
        for(int i=0;i<n;++i)bits|=uint64_t((code>>(huffman?n-1-i:i))&1u)<<nombre++;
        while(nombre>=8){renvois.push_back(uint8_t(bits));bits>>=8;nombre-=8;}
    };
    poser(1,1,false);poser(1,2,false);poser(0x30,8,true);
    for(int i=0;i<200000;++i){poser(0xc5,8,true);poser(0,5,true);}
    poser(0,7,true);poser(0,8,false);
    for(const auto* f:{&brut,&renvois}){
        std::string cause;
        try{ModeleRange m(*f);}catch(const std::exception& e){cause=e.what();}
        tenir(cause.find("trop de données")!=std::string::npos,"sortie bornée à la taille annoncée");
    }
    tenir(Inflate::decompresser(std::span(renvois).subspan(16)).size()==1+200000u*258,"même flux accepté sans taille annoncée");
}
int main(int argc,char** argv){
    bornes();
    if(argc<2){std::fprintf(stderr,"usage : maillage voiture.modele [autre.modele ...]\n");return 2;}
    for(int f=1;f<argc;++f)for(bool contour:{false,true}){
        const auto data=lire(argv[f]);
        size_t k=0;
        while(k<data.size()&&data[k].a>=.99999f)++k;
        tenir(data.size()%3==0&&k%3==0,"modèle en triangles entiers, opaques en tête");
        // Mêmes sommets que Rendu.hpp. Le contour de la carte d'ombre n'a ni
        // teinte ni matière ; ses normales disent seulement de quel côté il est.
        std::vector<Sommet> source(data.begin(),data.begin()+std::ptrdiff_t(k));
        if(contour)for(auto& v:source){v.r=v.g=v.b=v.a=1;v.matiere=0;}
        std::unordered_map<std::string_view,uint32_t> vus;
        std::vector<Sommet> sommets;std::vector<uint32_t> indices;
        for(const auto& v:source){
            const auto [it,neuf]=vus.try_emplace({reinterpret_cast<const char*>(&v),sizeof v},uint32_t(sommets.size()));
            if(neuf)sommets.push_back(v);
            indices.push_back(it->second);
        }
        const std::span<const Sommet> vs(sommets);const std::span<const uint32_t> is(indices);
        const std::span<const Etage> etages=contour?std::span<const Etage>(etagesOmbre):std::span<const Etage>(etagesVoiture);
        const auto t0=std::chrono::steady_clock::now();
        const auto allege=alleger(vs,is,etages,!contour);
        const double ms=std::chrono::duration<double,std::milli>(std::chrono::steady_clock::now()-t0).count();
        const auto seul=alleger(vs,is,etages,!contour,1);
        // Empreinte des listes : la même attendue sur le Mac et sur le PC.
        uint64_t empreinte=14695981039346656037ull;
        for(const auto& a:allege)for(auto i:a.indices)empreinte=(empreinte^i)*1099511628211ull;
        std::printf("%s%s : %zu triangles opaques, %zu étages en %.0f ms, empreinte %016llx\n",argv[f],contour?" (contour)":"",
                    k/3,etages.size(),ms,static_cast<unsigned long long>(empreinte));
        if(!contour)for(const auto& a:allege){
            auto tout=a.indices;tout.insert(tout.end(),indices.begin()+std::ptrdiff_t(k),indices.end());
            PlagesIndices plages;
            tenir(!plages.compacter(tout).empty(),"les indices d'un étage tiennent sur 16 bits");
        }
        // Classe d'un triangle : groupe animé et matière. La partie décimale du
        // groupe est un poids d'articulation, qui varie le long d'un bras.
        std::map<std::pair<int,float>,uint32_t> numeros;
        auto classe=[&](uint32_t i){return numeros.try_emplace({int(sommets[i].groupe),sommets[i].matiere},uint32_t(numeros.size())).first->second;};
        auto surface=[&](const std::vector<uint32_t>& t){
            Surface s;
            auto place=[&](uint32_t i){return P{sommets[i].x,sommets[i].y,sommets[i].z};};
            for(size_t i=0;i<t.size();i+=3)s.triangles.push_back({place(t[i]),place(t[i+1]),place(t[i+2]),classe(t[i])});
            return s;
        };
        Surface origine=surface(indices);
        // Teinte au dixième, pour ce que l'œil distingue d'une vue à l'autre.
        std::map<std::string,uint32_t> teintes;std::vector<std::string> noms{""};
        auto teinter=[&](const std::vector<uint32_t>& t){
            std::vector<uint32_t> c(t.size()/3);
            for(size_t i=0;i<c.size();++i){
                const auto& v=sommets[t[3*i]];char n[96];
                std::snprintf(n,sizeof n,"groupe %d, matière %.4f, teinte %.1f %.1f %.1f",int(v.groupe),double(v.matiere),double(v.r),double(v.g),double(v.b));
                const auto [it,neuve]=teintes.try_emplace(n,uint32_t(noms.size()));
                if(neuve)noms.push_back(n);
                c[i]=it->second;
            }
            return c;
        };
        const auto teintesOrigine=teinter(indices);
        std::vector<Regard> regards;
        for(P d:{P{.18f,-.21f,1},P{.14f,-1,.26f},P{1,-.21f,.1f},P{-.5f,-.35f,.8f}})for(float sens:{1.f,-1.f})regards.push_back(regard(d*sens));
        std::vector<std::vector<uint32_t>> vuesOrigine(regards.size());
        if(!contour)partager(regards.size(),[&](size_t i){vuesOrigine[i]=regarder(origine,teintesOrigine,regards[i]);});
        // Sommets d'un triangle plat : il ne couvre aucun pixel, rien à tenir.
        const maillage::Pieces<Sommet> modele(vs,is);
        std::vector<float> diagonales(modele.nombre);
        {
            std::vector<std::array<P,2>> boites(modele.nombre,{P{1e9f,1e9f,1e9f},P{-1e9f,-1e9f,-1e9f}});
            for(size_t i=0;i<indices.size();++i)if(modele.piece[i/3]!=UINT32_MAX){
                auto& [b,h]=boites[modele.piece[i/3]];const auto& v=sommets[indices[i]];
                b={std::min(b.x,v.x),std::min(b.y,v.y),std::min(b.z,v.z)};h={std::max(h.x,v.x),std::max(h.y,v.y),std::max(h.z,v.z)};
            }
            for(size_t i=0;i<boites.size();++i)diagonales[i]=maillage::longueur(boites[i][1]-boites[i][0]);
        }
        size_t precedent=k;
        for(size_t e=0;e<etages.size();++e){
            const auto& a=allege[e];const float E=etages[e].erreur;
            tenir(a.indices==seul[e].indices&&a.ecart==seul[e].ecart,"même étage avec un seul fil");
            tenir(!a.indices.empty()&&a.indices.size()%3==0&&a.indices.size()<=precedent,"étage plus sobre que le précédent");
            precedent=a.indices.size();
            tenir(a.ecart<=E,"écart annoncé sous l'écart permis");
            tenir(a.disparue<.5f*E,"seule une pièce plus petite que la moitié de l'écart disparaît");
            bool sains=true;
            for(size_t i=0;i<a.indices.size();i+=3){
                const auto x=a.indices[i],y=a.indices[i+1],z=a.indices[i+2];
                sains&=x<sommets.size()&&y<sommets.size()&&z<sommets.size()&&x!=y&&y!=z&&x!=z&&
                       int(sommets[x].groupe)==int(sommets[y].groupe)&&int(sommets[y].groupe)==int(sommets[z].groupe);
            }
            tenir(sains,"triangles entiers d'un seul groupe animé");
            Surface legere=surface(a.indices);
            legere.ranger(std::max(.01f,E));origine.ranger(std::max(.01f,2*E));
            // Aller : chaque coin d'une pièce gardée.
            std::vector<float> aller(indices.size());
            partager(indices.size(),[&](size_t i){
                const auto p=modele.piece[i/3];
                if(p==UINT32_MAX||diagonales[p]<.5f*E)return;
                const auto& v=sommets[indices[i]];
                aller[i]=legere.distance({v.x,v.y,v.z},origine.triangles[i/3].classe,2*E);
            });
            // Retour : les arêtes et le centre de chaque triangle gardé.
            std::vector<float> retour(legere.triangles.size());
            partager(retour.size(),[&](size_t i){
                const auto& t=legere.triangles[i];
                for(const std::array<float,3>& w:{std::array<float,3>{.5f,.5f,0},{0,.5f,.5f},{.5f,0,.5f},{1.f/3,1.f/3,1.f/3},{.6f,.2f,.2f},{.2f,.6f,.2f},{.2f,.2f,.6f}})
                    retour[i]=std::max(retour[i],origine.distance(maillage::melange(t.a,t.b,t.c,w),t.classe,4*E));
            });
            const float pireAller=*std::max_element(aller.begin(),aller.end()),pireRetour=*std::max_element(retour.begin(),retour.end());
            const auto audela=std::count_if(retour.begin(),retour.end(),[&](float d){return d>E*1.01f;});
            std::fflush(stdout);
            std::printf("  %5.1f mm : %6zu triangles (%2.0f %%), aller %5.2f mm, retour %5.2f mm (%td au-delà)",double(E)*1000,a.indices.size()/3,
                        100.*double(a.indices.size())/double(k),double(pireAller)*1000,double(pireRetour)*1000,audela);
            tenir(pireAller<=E*1.01f,"le modèle d'origine est encore là, à l'écart permis près");
            tenir(pireRetour<=(contour?4.f:2.2f)*E,"rien n'apparaît loin du modèle d'origine");
            tenir(double(audela)<=.02*double(retour.size()),"au plus 2 % des triangles dépassent l'écart permis au retour");
            if(contour){std::puts("");continue;}
            // matiere() lit le relief de deux pièces au millimètre. Les
            // cabochons des feux stop restent entiers et la bande de roulement
            // ne se creuse pas jusqu'aux 2 mm où commence l'épaule mouillée.
            size_t feux=0,feuxOrigine=0;
            for(size_t i=0;i<a.indices.size();i+=3)feux+=int(sommets[a.indices[i]].groupe)==7;
            for(size_t i=0;i<indices.size();i+=3)feuxOrigine+=int(sommets[indices[i]].groupe)==7;
            tenir(feux==feuxOrigine,"cabochons des feux stop entiers à chaque étage");
            const auto roulement=creux(sommets,a.indices);
            std::printf(", bande %.2f mm",double(roulement)*1000);
            tenir(roulement<.002f,"bande de roulement sous le seuil d'éclairage de l'épaule");
            // Surface visible de chaque matière.
            const auto c=teinter(a.indices);
            std::vector<std::vector<uint32_t>> vues(regards.size());
            partager(regards.size(),[&](size_t i){vues[i]=regarder(legere,c,regards[i]);});
            std::vector<std::array<double,2>> visible(noms.size());
            size_t couvertes=0,autres=0;
            for(size_t r=0;r<regards.size();++r)for(size_t i=0;i<vues[r].size();++i){
                const auto x=vuesOrigine[r][i],y=vues[r][i];
                ++visible[x][0];++visible[y][1];couvertes+=x!=0;autres+=x&&x!=y;
            }
            double pire=0;size_t coupable=0;
            for(size_t i=1;i<noms.size();++i)if(visible[i][0]>=1000){
                const double perte=(visible[i][0]-visible[i][1])/visible[i][0];
                if(perte>pire){pire=perte;coupable=i;}
            }
            std::printf(", cases changées %.2f %%, pire perte %.1f %%\n",100.*double(autres)/double(std::max<size_t>(1,couvertes)),100*pire);
            // Une pièce large d'un centimètre y perd un bord avant les autres.
            const double part=E<.002f?.02:E<.005f?.06:E<.01f?.1:.15;
            if(pire>.5*part)std::printf("    %s : %.0f -> %.0f cm²\n",noms[coupable].c_str(),visible[coupable][0],visible[coupable][1]);
            tenir(pire<=part,"chaque matière garde sa surface visible");
        }
        if(k>180000){   // la monoplace ; les voitures civiles sont déjà sobres
            const size_t milieu=contour?1:6;
            tenir(double(allege[milieu].indices.size())<(contour?.35:.52)*double(k),"allègement attendu à 6 mm");
        }
    }
    if(echecs){std::fprintf(stderr,"%d échec(s)\n",echecs);return 1;}
    std::puts("Allègement des voitures tenu");
    return 0;
}
