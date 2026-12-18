#Requires -Version 5.1
<#
.SYNOPSIS
Construit BITUME x64 avec Direct3D 11 sur Windows 10 ou 11.
.EXAMPLE
.\natif\windows\compiler.ps1 -Tests
.EXAMPLE
.\natif\windows\compiler.ps1 -Dossier 'D:\Bitume build' -HorsLigne -Export 'D:\Export Metal'
.DESCRIPTION
Le premier lancement place LLVM-MinGW, Node et sa licence dans le cache
outils du dossier de compilation. -HorsLigne exige un cache deja rempli.
-Export accepte les ressources compressees des exporteurs du Mac. Sans
ce parametre, les memes scripts sont lances depuis les sources du jeu.
Pour reproduire la revision de jeu en ligne, conserver les fins de ligne LF
du depot (git -c core.autocrlf=false clone ...).
#>
[CmdletBinding()]
param(
    [string] $Dossier = (Join-Path $env:LOCALAPPDATA 'BITUME\build'),
    [string] $Export,
    [switch] $HorsLigne,
    [switch] $Tests
)
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$Dossier = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Dossier)
if ($Export) { $Export = (Resolve-Path -LiteralPath $Export).ProviderPath }
$Outils = Join-Path $Dossier 'outils'
$Jeu = Join-Path $Dossier 'jeu'
$Ressources = Join-Path $Jeu 'Ressources'
$CSO = Join-Path $Jeu 'CSO'
foreach ($Chemin in @($Outils, $Ressources, $CSO)) {
    [void] [IO.Directory]::CreateDirectory($Chemin)
}

function Get-OutilBitume([string] $Nom, [string] $Adresse, [string] $SHA256) {
    $Cible = Join-Path $Outils $Nom
    if (Test-Path -LiteralPath $Cible -PathType Leaf) {
        if ((Get-FileHash -LiteralPath $Cible -Algorithm SHA256).Hash -ne $SHA256) {
            throw "Empreinte SHA-256 incorrecte pour $Cible"
        }
    } else {
        if ($HorsLigne) { throw "Fichier absent du cache hors ligne : $Cible" }
        Write-Host "Telechargement de $Nom"
        $Temporaire = "$Cible.$PID.part"
        $Protocole = [Net.ServicePointManager]::SecurityProtocol
        try {
            [Net.ServicePointManager]::SecurityProtocol = $Protocole -bor [Net.SecurityProtocolType]::Tls12
            Invoke-WebRequest -UseBasicParsing -Uri $Adresse -OutFile $Temporaire
            if ((Get-FileHash -LiteralPath $Temporaire -Algorithm SHA256).Hash -ne $SHA256) {
                throw "Empreinte SHA-256 incorrecte pour $Nom"
            }
            [IO.File]::Move($Temporaire, $Cible)
        } finally {
            [Net.ServicePointManager]::SecurityProtocol = $Protocole
            if (Test-Path -LiteralPath $Temporaire) { Remove-Item -LiteralPath $Temporaire }
        }
    }
    return $Cible
}

function Invoke-ProgrammeBitume([string] $Exe, [string[]] $Arguments) {
    & $Exe @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Exe a echoue (code $LASTEXITCODE)." }
}

$LLVM = 'llvm-mingw-20261215-ucrt-x86_64'
$Archive = Get-OutilBitume "$LLVM.zip" `
    "https://github.com/mstorsjo/llvm-mingw/releases/download/20261215/$LLVM.zip" `
    '3a8a99a53ba23f48e8f9c41214e3170a97aeb1b0b7d9dd2eb4e2c514669a2797'
$Compilateur = Join-Path $Outils "$LLVM\bin\x86_64-w64-mingw32-clang++.exe"
if (-not (Test-Path -LiteralPath $Compilateur -PathType Leaf)) {
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    [IO.Compression.ZipFile]::ExtractToDirectory($Archive, $Outils)
}
if (-not (Test-Path -LiteralPath $Compilateur -PathType Leaf)) { throw "Compilateur absent : $Compilateur" }
$Node = Get-OutilBitume 'node-v24.18.0-x64.exe' `
    'https://nodejs.org/dist/v24.18.0/win-x64/node.exe' `
    '9a4eb5f1c29c6a2e93852ead46b999e284a6a5ca8bab4d4e241d587d025a52de'
$Licence = Get-OutilBitume 'LICENSE-Node.txt' `
    'https://raw.githubusercontent.com/nodejs/node/v24.18.0/LICENSE' `
    '148eacf7863ef4329224a29398623077200a27194aa075569faf4a0a85566ca5'

$Options = @('-std=c++20', '-DWIN32_LEAN_AND_MEAN', '-D_WIN32_WINNT=0x0A00',
    '-DUNICODE', '-D_UNICODE', '-DNOMINMAX', '-I.', '-I../macos', "-I$Dossier",
    '-O2', '-municode', '-static')
$HLSL = Join-Path $Dossier 'Piste.hlsl'
$FXC = Join-Path $Dossier 'shaders.exe'
$Binaire = Join-Path $Jeu 'BITUME.exe'

Push-Location -LiteralPath $PSScriptRoot
try {
    Invoke-ProgrammeBitume $Node @('partage.cjs', $Dossier)
    Invoke-ProgrammeBitume $Node @('shaders/generer.cjs', $HLSL)
    Invoke-ProgrammeBitume $Node @('tests/shaders.cjs')
    Invoke-ProgrammeBitume $Compilateur ($Options + @('tests/shaders.cpp', '-o', $FXC, '-ld3dcompiler'))
    $Rapport = Invoke-ProgrammeBitume $FXC @($HLSL, $CSO)
    $Rapport
    $Journal = Join-Path $Dossier 'fxc.log'
    [IO.File]::WriteAllLines($Journal, [string[]] $Rapport)
    Invoke-ProgrammeBitume $Node @('tests/shaders.cjs', $Journal)

    $Preparation = @('ressources.cjs', $Ressources)
    if ($Export) { $Preparation += $Export }
    Invoke-ProgrammeBitume $Node $Preparation
    Copy-Item -LiteralPath $Node -Destination (Join-Path $Ressources 'node.exe')
    Copy-Item -LiteralPath $Licence -Destination $Ressources

    Invoke-ProgrammeBitume $Compilateur ($Options + @('-mwindows', 'BITUME.cpp', '-o', $Binaire,
        '-ld3d11', '-ldxgi', '-ld2d1', '-ldwrite', '-lwindowscodecs', '-lole32',
        '-lwinmm', '-lxinput1_4', '-lshell32', '-lgdi32', '-ldwmapi', '-luuid'))
    if ($Tests) {
        Invoke-ProgrammeBitume $Node @('tests/physique.cjs', $Ressources)
        Invoke-ProgrammeBitume $Node @('tests/physique-salon.cjs', $Ressources)
        $Essai = Join-Path $Dossier 'test-physique.exe'
        Invoke-ProgrammeBitume $Compilateur ($Options + @('tests/physique.cpp', '-o', $Essai))
        Invoke-ProgrammeBitume $Essai @($Ressources)
        # Ces quatre tests exposent main et se passent de fenetre et de sortie sonore.
        $Console = @($Options | Where-Object { $_ -ne '-municode' -and $_ -ne '-O2' }) + @('-O3')
        foreach ($Nom in @('interface', 'physique-chrono', 'son', 'radio')) {
            $Essai = Join-Path $Dossier "test-$Nom.exe"
            if ($Nom -in @('son', 'radio')) {
                $Cas = @('-include', 'SonWin.hpp', "../macos/tests/$Nom.cpp", '-lwinmm')
            } else {
                $Cas = @("tests/$Nom.cpp")
            }
            Invoke-ProgrammeBitume $Compilateur ($Console + $Cas + @('-o', $Essai))
            Invoke-ProgrammeBitume $Essai @()
        }
    }
    Get-FileHash -LiteralPath $Binaire -Algorithm SHA256
    Write-Host "Dossier du jeu : $Jeu"
} finally {
    Pop-Location
}
