#pragma once
#include "Direct3D.hpp"

namespace bitume {

// Après EndDraw et avant Present, la surface contient à la fois la scène
// résolue (MSAA compris) et le HUD. Aucune lecture GPU hors capture.
inline void Direct3D::capturer(const fs::path& chemin){
    verifier(bool(affichage.texture),"Aucune image à capturer");
    D3D11_TEXTURE2D_DESC d{};
    affichage.texture->GetDesc(&d);
    verifier(d.Format==DXGI_FORMAT_B8G8R8A8_UNORM&&d.SampleDesc.Count==1&&d.ArraySize==1&&d.MipLevels==1,
             "Format de la surface de capture non pris en charge");
    d.Usage=D3D11_USAGE_STAGING;d.BindFlags=0;d.MiscFlags=0;d.CPUAccessFlags=D3D11_CPU_ACCESS_READ;
    ComPtr<ID3D11Texture2D> lecture;
    verifierHR(gpu->CreateTexture2D(&d,nullptr,&lecture),"Surface de lecture");
    ctx->CopyResource(lecture.Get(),affichage.texture.Get());
    // Direct2D ignore l'alpha de cette chaîne DXGI. Le recopier dans le PNG
    // rendrait certaines zones transparentes. Ôter aussi le pas de ligne GPU.
    const UINT ligne=3*d.Width;
    std::vector<BYTE> bgr(size_t(ligne)*d.Height);
    D3D11_MAPPED_SUBRESOURCE source{};
    verifierHR(ctx->Map(lecture.Get(),0,D3D11_MAP_READ,0,&source),"Lecture de l'écran");
    for(UINT y=0;y<d.Height;++y){
        auto src=static_cast<const BYTE*>(source.pData)+size_t(y)*source.RowPitch;
        auto dst=bgr.data()+size_t(y)*ligne;
        for(UINT x=0;x<d.Width;++x,src+=4,dst+=3){
            dst[0]=src[0];dst[1]=src[1];dst[2]=src[2];
        }
    }
    ctx->Unmap(lecture.Get(),0);

    if(chemin.has_parent_path())fs::create_directories(chemin.parent_path());
    ComPtr<IWICImagingFactory> wic;
    verifierHR(CoCreateInstance(CLSID_WICImagingFactory,nullptr,CLSCTX_INPROC_SERVER,IID_PPV_ARGS(&wic)),
               "Initialisation du codec d'image");
    ComPtr<IWICStream> sortie;
    verifierHR(wic->CreateStream(&sortie),"Flux de capture");
    verifierHR(sortie->InitializeFromFilename(chemin.c_str(),GENERIC_WRITE),"Ouverture de la capture");
    ComPtr<IWICBitmapEncoder> png;
    verifierHR(wic->CreateEncoder(GUID_ContainerFormatPng,nullptr,&png),"Codec PNG");
    verifierHR(png->Initialize(sortie.Get(),WICBitmapEncoderNoCache),"Initialisation PNG");
    ComPtr<IWICBitmapFrameEncode> image;
    verifierHR(png->CreateNewFrame(&image,nullptr),"Image PNG");
    verifierHR(image->Initialize(nullptr),"Initialisation de l'image");
    verifierHR(image->SetSize(d.Width,d.Height),"Taille de l'image");
    GUID couleurs=GUID_WICPixelFormat24bppBGR;
    verifierHR(image->SetPixelFormat(&couleurs),"Couleurs de l'image");
    verifier(IsEqualGUID(couleurs,GUID_WICPixelFormat24bppBGR),"Format PNG inattendu");
    verifierHR(image->WritePixels(d.Height,ligne,UINT(bgr.size()),bgr.data()),"Écriture PNG");
    verifierHR(image->Commit(),"Finalisation de l'image");
    verifierHR(png->Commit(),"Finalisation de la capture");
}

} // namespace bitume
