#pragma once
// Site d'essai de la mise à jour, sur cette machine seulement (127.0.0.1) : des
// réponses choisies à l'avance, entières, coupées, muettes ou redirigées.
#include <atomic>
#include <chrono>
#include <map>
#include <mutex>
#include <stdexcept>
#include <string>
#include <thread>
#include <vector>
#ifdef _WIN32
#include <winsock2.h>
#include <ws2tcpip.h>
#else
#include <arpa/inet.h>
#include <csignal>
#include <netinet/in.h>
#include <sys/socket.h>
#include <unistd.h>
#endif

class ServeurEssai {
#ifdef _WIN32
    using Prise=SOCKET;
    static void fermer(Prise p){closesocket(p);}
    struct Reseau {Reseau(){WSADATA d;WSAStartup(MAKEWORD(2,2),&d);}~Reseau(){WSACleanup();}} reseau;
#else
    using Prise=int;
    static void fermer(Prise p){close(p);}
#endif
    static constexpr Prise aucune=Prise(-1);
    Prise ecoute=aucune;
    std::thread fil;
    std::vector<std::thread> clients;   // un serveur muet n'en bloque pas un autre
    std::atomic<bool> fin{false};
    std::mutex verrou;
    std::vector<std::string> recues;
    void servir(Prise p){
        std::string demande;
        char bloc[4096];
        while(demande.find("\r\n\r\n")==demande.npos){
            const auto n=recv(p,bloc,sizeof(bloc),0);
            if(n<=0)return;
            demande.append(bloc,size_t(n));
        }
        {std::lock_guard g(verrou);recues.push_back(demande);}
        const auto debut=demande.find(' ')+1;
        const auto chemin=demande.substr(debut,demande.find(' ',debut)-debut);
        Reponse r;
        {
            std::lock_guard g(verrou);
            const auto it=reponses.find(chemin);
            if(it!=reponses.end())r=it->second;else r.code=404;
        }
        const size_t annonce=r.annonce?r.annonce:r.corps.size();
        const std::string tete="HTTP/1.1 "+std::to_string(r.code)+" Essai\r\nContent-Length: "+std::to_string(annonce)+
            "\r\nConnection: close\r\n"+r.entetes+"\r\n";
        auto envoyer=[&](const std::string& s){
            for(size_t i=0;i<s.size()&&!fin;){
                const auto n=send(p,s.data()+i,int(std::min<size_t>(s.size()-i,1<<16)),0);
                if(n<=0)return;
                i+=size_t(n);
                if(r.lenteur)std::this_thread::sleep_for(std::chrono::milliseconds(r.lenteur));
            }
        };
        envoyer(tete);envoyer(r.corps);
        // Serveur qui se tait sans fermer la connexion.
        for(int i=0;r.silence&&i<r.silence/10&&!fin;++i)std::this_thread::sleep_for(std::chrono::milliseconds(10));
    }
public:
    struct Reponse {
        std::string corps={};
        int code=200;
        std::string entetes={};   // lignes terminées par \r\n
        size_t annonce=0;         // longueur annoncée, si elle diffère du corps
        int lenteur=0;            // ms entre deux blocs de 64 Ko
        int silence=0;            // ms sans réponse ni fermeture à la fin
    };
    std::map<std::string,Reponse> reponses;
    int port=0;
    ServeurEssai(){
#ifndef _WIN32
        std::signal(SIGPIPE,SIG_IGN);
#endif
        ecoute=socket(AF_INET,SOCK_STREAM,0);
        sockaddr_in a{};
        a.sin_family=AF_INET;a.sin_addr.s_addr=htonl(INADDR_LOOPBACK);
        socklen_t n=sizeof(a);
        if(ecoute==aucune||bind(ecoute,reinterpret_cast<sockaddr*>(&a),n)||listen(ecoute,8)||
           getsockname(ecoute,reinterpret_cast<sockaddr*>(&a),&n))throw std::runtime_error("Serveur d'essai impossible");
        port=ntohs(a.sin_port);
        fil=std::thread([this]{
            while(!fin){
                const Prise p=accept(ecoute,nullptr,nullptr);
                if(p==aucune)break;
                clients.emplace_back([this,p]{servir(p);fermer(p);});
            }
            for(auto& c:clients)c.join();
        });
    }
    ~ServeurEssai(){
        fin=true;
        // Une dernière connexion réveille accept().
        const Prise p=socket(AF_INET,SOCK_STREAM,0);
        sockaddr_in a{};
        a.sin_family=AF_INET;a.sin_addr.s_addr=htonl(INADDR_LOOPBACK);a.sin_port=htons(uint16_t(port));
        connect(p,reinterpret_cast<sockaddr*>(&a),sizeof(a));fermer(p);
        fil.join();fermer(ecoute);
    }
    std::string origine()const{return "http://127.0.0.1:"+std::to_string(port);}
    void repondre(const std::string& chemin,Reponse r){std::lock_guard g(verrou);reponses[chemin]=std::move(r);}
    std::vector<std::string> demandes(){std::lock_guard g(verrou);return recues;}
};
