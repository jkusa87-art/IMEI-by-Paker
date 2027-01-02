; Instalator „IMEI by Paker” – NSIS 3, kodowanie UTF-8
Unicode true
ManifestDPIAware true
!define APPNAME "IMEI by Paker"
!define EXE "IMEI by Paker.exe"
!ifndef VERSION
  !define VERSION "1.5.4"
!endif
!ifndef SRCDIR
  !define SRCDIR "dist\win-unpacked"
!endif
!define UNINSTKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\PakerIMEI"

!ifdef LEGACY ; 32 bity, Windows 7 i nowsze
OutFile "IMEI-Windows7.exe"
InstallDir "$PROGRAMFILES32\IMEI by Paker"
!else
OutFile "IMEI-Setup-${VERSION}.exe"
InstallDir "$PROGRAMFILES64\IMEI by Paker"
!endif
InstallDirRegKey HKLM "${UNINSTKEY}" "InstallLocation"
RequestExecutionLevel admin
SetCompressor /SOLID lzma
SetCompressorDictSize 64
VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "${APPNAME}"
VIAddVersionKey "FileDescription" "Instalator ${APPNAME}"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "ProductVersion" "${VERSION}"
VIAddVersionKey "LegalCopyright" "Copyright © 2026 PakerSoft (pakersoft.com) – licencja GPL v3"
VIAddVersionKey "CompanyName" "Paker"

!include "MUI2.nsh"
!include "x64.nsh"
!include "FileFunc.nsh"
!include "LogicLib.nsh"
!ifdef LEGACY
  !include "WinVer.nsh"
!endif
!include "nsDialogs.nsh"
!include "skroty.nsh"
!include "StrFunc.nsh"
${StrStr}
${UnStrStr}

!define MUI_ICON "icon.ico"
!define MUI_UNICON "icon.ico"
!define MUI_WELCOMEFINISHPAGE_BITMAP "welcome.bmp"
!define MUI_UNWELCOMEFINISHPAGE_BITMAP "welcome.bmp"
!define MUI_HEADERIMAGE
!define MUI_HEADERIMAGE_RIGHT
!define MUI_HEADERIMAGE_BITMAP "header.bmp"
!define MUI_ABORTWARNING
!define MUI_LANGDLL_REGISTRY_ROOT "HKLM"
!define MUI_LANGDLL_REGISTRY_KEY "Software\Paker\IMEI"
!define MUI_LANGDLL_REGISTRY_VALUENAME "InstallerLanguage"

!define MUI_WELCOMEPAGE_TITLE "$(T_WELCOME)"
!ifdef LEGACY
  !define MUI_WELCOMEPAGE_TEXT "$(T_WELCOME_TEXT)$\r$\n$\r$\n$(T_WIN7)"
!else
  !define MUI_WELCOMEPAGE_TEXT "$(T_WELCOME_TEXT)"
!endif

!define MUI_PAGE_CUSTOMFUNCTION_SHOW WelcomeAnimShow
!define MUI_PAGE_CUSTOMFUNCTION_LEAVE WelcomeAnimLeave
!insertmacro MUI_PAGE_WELCOME
Page custom LangPageShow LangPageLeave

; ───── animowany ekran powitalny (4 klatki, kolejność tam i z powrotem) ─────
Var AnimIdx
Var AnimImg
Function WelcomeAnimShow
  InitPluginsDir
  File "/oname=$PLUGINSDIR\wa1.bmp" "welcome-1.bmp"
  File "/oname=$PLUGINSDIR\wa2.bmp" "welcome-2.bmp"
  File "/oname=$PLUGINSDIR\wa3.bmp" "welcome-3.bmp"
  File "/oname=$PLUGINSDIR\wa4.bmp" "welcome-4.bmp"
  StrCpy $AnimIdx 0
  StrCpy $AnimImg ""
  ; Play only when Windows allows client-area animation.
  Push $0
  Push $1
  System::Call 'user32::SystemParametersInfoW(i 0x1042, i 0, *i .r0, i 0)i.r1'
  ${If} $1 != 0
  ${AndIf} $0 != 0
    ${NSD_CreateTimer} WelcomeAnimTick 200
  ${EndIf}
  Pop $1
  Pop $0
FunctionEnd
Function WelcomeAnimTick
  Push $0
  IntOp $AnimIdx $AnimIdx + 1
  ${If} $AnimIdx >= 6
    ${NSD_KillTimer} WelcomeAnimTick
    StrCpy $AnimIdx 0
  ${EndIf}
  ${If} $AnimIdx > 3
    IntOp $0 7 - $AnimIdx
  ${Else}
    IntOp $0 $AnimIdx + 1
  ${EndIf}
  ${If} $AnimImg != ""
    ${NSD_FreeImage} $AnimImg
  ${EndIf}
  ${NSD_SetStretchedImage} $mui.WelcomePage.Image "$PLUGINSDIR\wa$0.bmp" $AnimImg
  Pop $0
FunctionEnd
Function WelcomeAnimLeave
  ${NSD_KillTimer} WelcomeAnimTick
FunctionEnd

!insertmacro MUI_PAGE_LICENSE "license.txt"
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES

!define MUI_FINISHPAGE_TITLE "$(T_FINISH)"
!define MUI_FINISHPAGE_TEXT "$(T_FINISH_TEXT)"
!define MUI_FINISHPAGE_RUN ""
!define MUI_FINISHPAGE_RUN_TEXT "$(T_RUN)"
!define MUI_FINISHPAGE_RUN_FUNCTION RunAsUser
!define MUI_PAGE_CUSTOMFUNCTION_SHOW FinishImgShow
!insertmacro MUI_PAGE_FINISH

!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES

!define LP_FULL
!insertmacro MUI_LANGUAGE "English"
!insertmacro MUI_LANGUAGE "Polish"
!insertmacro MUI_LANGUAGE "German"
!insertmacro MUI_LANGUAGE "French"
!insertmacro MUI_LANGUAGE "Spanish"
!insertmacro MUI_LANGUAGE "Italian"
!insertmacro MUI_LANGUAGE "PortugueseBR"
!insertmacro MUI_LANGUAGE "Dutch"
!insertmacro MUI_LANGUAGE "Czech"
!insertmacro MUI_LANGUAGE "Slovak"
!insertmacro MUI_LANGUAGE "Ukrainian"
!insertmacro MUI_LANGUAGE "Russian"
!insertmacro MUI_LANGUAGE "Turkish"
!insertmacro MUI_LANGUAGE "SimpChinese"
!include "langpage.nsh"
!ifdef LEGACY
  !include "win7.nsh"
!endif
!insertmacro MUI_RESERVEFILE_LANGDLL

LangString APPTITLE ${LANG_POLISH} "Sprawdź IMEI i numer seryjny by Paker"
LangString APPTITLE ${LANG_ENGLISH} "IMEI and Serial Number Check by Paker"
Name "$(APPTITLE)"
BrandingText "$(APPTITLE) ${VERSION}"
LangString T_WELCOME ${LANG_POLISH} "Sprawdź IMEI i numer seryjny by Paker"
LangString T_WELCOME ${LANG_ENGLISH} "IMEI and Serial Number Check by Paker"
LangString T_WELCOME_TEXT ${LANG_POLISH} "Darmowy program z rodziny Paker – bez konta.$\r$\n$\r$\nSprawdza telefon po numerze IMEI (model, zdjęcie, parametry, system) i komputer po numerze seryjnym (producent, data produkcji, gwarancja). Numer może sam odczytać ze zdjęcia naklejki.$\r$\n$\r$\nKliknij Dalej, aby kontynuować."
LangString T_WELCOME_TEXT ${LANG_ENGLISH} "A free program from the Paker family – no account needed.$\r$\n$\r$\nIt checks a phone by its IMEI (model, picture, specs, system) and a computer by its serial number (manufacturer, production date, warranty). It can read the number from a photo of the sticker.$\r$\n$\r$\nClick Next to continue."
LangString T_FINISH ${LANG_POLISH} "Gotowe"
LangString T_FINISH ${LANG_ENGLISH} "Done"
LangString T_FINISH_TEXT ${LANG_POLISH} "Sprawdź IMEI i numer seryjny by Paker jest zainstalowany.$\r$\n$\r$\nNumery IMEI i seryjne zostają na Twoim komputerze. Kamera jest używana tylko podczas skanowania."
LangString T_FINISH_TEXT ${LANG_ENGLISH} "IMEI and Serial Number Check by Paker is installed.$\r$\n$\r$\nIMEI and serial numbers stay on your computer. The camera is used only while scanning."
LangString T_RUN ${LANG_POLISH} "Uruchom Sprawdź IMEI i numer seryjny by Paker"
LangString T_RUN ${LANG_ENGLISH} "Run IMEI and Serial Number Check by Paker"
LangString M_X64 ${LANG_POLISH} "Ten program wymaga 64-bitowego Windows 10 lub 11."
LangString M_X64 ${LANG_ENGLISH} "This program requires 64-bit Windows 10 or 11."
LangString M_SHORTCUT ${LANG_POLISH} "Sprawdzanie telefonu po IMEI i komputera po numerze seryjnym"
LangString M_SHORTCUT ${LANG_ENGLISH} "Check a phone by IMEI and a computer by serial number"

LangString APPTITLE ${LANG_GERMAN} "IMEI- und Seriennummern-Prüfung by Paker"
LangString T_WELCOME ${LANG_GERMAN} "IMEI- und Seriennummern-Prüfung by Paker"
LangString T_WELCOME_TEXT ${LANG_GERMAN} "Kostenloses Programm der Paker-Familie – ohne Konto.$\r$\n$\r$\nPrüft ein Handy per IMEI (Modell, Bild, Daten, System) und einen Computer per Seriennummer (Hersteller, Herstellungsdatum, Garantie). Die Nummer kann es vom Foto des Aufklebers lesen.$\r$\n$\r$\nKlicken Sie auf Weiter."
LangString T_FINISH ${LANG_GERMAN} "Fertig"
LangString T_FINISH_TEXT ${LANG_GERMAN} "IMEI- und Seriennummern-Prüfung by Paker wurde installiert.$\r$\n$\r$\nIMEI- und Seriennummern bleiben auf Ihrem Computer. Die Kamera wird nur beim Scannen verwendet."
LangString T_RUN ${LANG_GERMAN} "IMEI- und Seriennummern-Prüfung by Paker starten"
LangString M_X64 ${LANG_GERMAN} "Dieses Programm benötigt Windows 10 oder 11 (64 Bit)."
LangString M_SHORTCUT ${LANG_GERMAN} "Handy per IMEI und Computer per Seriennummer prüfen"
LangString APPTITLE ${LANG_FRENCH} "Vérification IMEI et n° de série by Paker"
LangString T_WELCOME ${LANG_FRENCH} "Vérification IMEI et n° de série by Paker"
LangString T_WELCOME_TEXT ${LANG_FRENCH} "Programme gratuit de la famille Paker – sans compte.$\r$\n$\r$\nIl vérifie un téléphone par son IMEI (modèle, photo, caractéristiques, système) et un ordinateur par son numéro de série (fabricant, date de fabrication, garantie). Il lit le numéro sur la photo de l’étiquette.$\r$\n$\r$\nCliquez sur Suivant pour continuer."
LangString T_FINISH ${LANG_FRENCH} "Terminé"
LangString T_FINISH_TEXT ${LANG_FRENCH} "Vérification IMEI et n° de série by Paker est installé.$\r$\n$\r$\nLes numéros IMEI et de série restent sur votre ordinateur. La caméra ne sert que pendant la lecture."
LangString T_RUN ${LANG_FRENCH} "Lancer Vérification IMEI et n° de série by Paker"
LangString M_X64 ${LANG_FRENCH} "Ce programme nécessite Windows 10 ou 11 en 64 bits."
LangString M_SHORTCUT ${LANG_FRENCH} "Vérifier un téléphone par IMEI et un ordinateur par numéro de série"
LangString APPTITLE ${LANG_SPANISH} "Comprobar IMEI y n.º de serie by Paker"
LangString T_WELCOME ${LANG_SPANISH} "Comprobar IMEI y n.º de serie by Paker"
LangString T_WELCOME_TEXT ${LANG_SPANISH} "Programa gratuito de la familia Paker, sin cuenta.$\r$\n$\r$\nComprueba un teléfono por su IMEI (modelo, foto, especificaciones, sistema) y un ordenador por su número de serie (fabricante, fecha de fabricación, garantía). Lee el número de la foto de la etiqueta.$\r$\n$\r$\nHaz clic en Siguiente para continuar."
LangString T_FINISH ${LANG_SPANISH} "Listo"
LangString T_FINISH_TEXT ${LANG_SPANISH} "Comprobar IMEI y n.º de serie by Paker está instalado.$\r$\n$\r$\nLos números IMEI y de serie se quedan en tu equipo. La cámara solo se usa al escanear."
LangString T_RUN ${LANG_SPANISH} "Ejecutar Comprobar IMEI y n.º de serie by Paker"
LangString M_X64 ${LANG_SPANISH} "Este programa requiere Windows 10 u 11 de 64 bits."
LangString M_SHORTCUT ${LANG_SPANISH} "Comprobar un teléfono por IMEI y un ordenador por número de serie"
LangString APPTITLE ${LANG_ITALIAN} "Verifica IMEI e numero di serie by Paker"
LangString T_WELCOME ${LANG_ITALIAN} "Verifica IMEI e numero di serie by Paker"
LangString T_WELCOME_TEXT ${LANG_ITALIAN} "Programma gratuito della famiglia Paker, senza account.$\r$\n$\r$\nVerifica un telefono dall’IMEI (modello, foto, caratteristiche, sistema) e un computer dal numero di serie (produttore, data di produzione, garanzia). Legge il numero dalla foto dell’etichetta.$\r$\n$\r$\nFai clic su Avanti per continuare."
LangString T_FINISH ${LANG_ITALIAN} "Fine"
LangString T_FINISH_TEXT ${LANG_ITALIAN} "Verifica IMEI e numero di serie by Paker è installato.$\r$\n$\r$\nI numeri IMEI e di serie restano sul computer. La fotocamera si usa solo durante la scansione."
LangString T_RUN ${LANG_ITALIAN} "Avvia Verifica IMEI e numero di serie by Paker"
LangString M_X64 ${LANG_ITALIAN} "Questo programma richiede Windows 10 o 11 a 64 bit."
LangString M_SHORTCUT ${LANG_ITALIAN} "Verifica un telefono dall’IMEI e un computer dal numero di serie"
LangString APPTITLE ${LANG_PORTUGUESEBR} "Verificar IMEI e número de série by Paker"
LangString T_WELCOME ${LANG_PORTUGUESEBR} "Verificar IMEI e número de série by Paker"
LangString T_WELCOME_TEXT ${LANG_PORTUGUESEBR} "Programa gratuito da família Paker – sem conta.$\r$\n$\r$\nVerifica um telemóvel pelo IMEI (modelo, foto, especificações, sistema) e um computador pelo número de série (fabricante, data de fabrico, garantia). Lê o número a partir da foto da etiqueta.$\r$\n$\r$\nClique em Avançar para continuar."
LangString T_FINISH ${LANG_PORTUGUESEBR} "Concluído"
LangString T_FINISH_TEXT ${LANG_PORTUGUESEBR} "Verificar IMEI e número de série by Paker foi instalado.$\r$\n$\r$\nOs números IMEI e de série ficam no seu computador. A câmara só é usada durante a leitura."
LangString T_RUN ${LANG_PORTUGUESEBR} "Executar Verificar IMEI e número de série by Paker"
LangString M_X64 ${LANG_PORTUGUESEBR} "Este programa requer Windows 10 ou 11 de 64 bits."
LangString M_SHORTCUT ${LANG_PORTUGUESEBR} "Verificar um telemóvel pelo IMEI e um computador pelo número de série"
LangString APPTITLE ${LANG_DUTCH} "IMEI- en serienummercontrole by Paker"
LangString T_WELCOME ${LANG_DUTCH} "IMEI- en serienummercontrole by Paker"
LangString T_WELCOME_TEXT ${LANG_DUTCH} "Gratis programma uit de Paker-familie – zonder account.$\r$\n$\r$\nControleert een telefoon via het IMEI (model, foto, specificaties, systeem) en een computer via het serienummer (fabrikant, productiedatum, garantie). Het leest het nummer van een foto van de sticker.$\r$\n$\r$\nKlik op Volgende om door te gaan."
LangString T_FINISH ${LANG_DUTCH} "Klaar"
LangString T_FINISH_TEXT ${LANG_DUTCH} "IMEI- en serienummercontrole by Paker is geïnstalleerd.$\r$\n$\r$\nIMEI- en serienummers blijven op uw computer. De camera wordt alleen tijdens het scannen gebruikt."
LangString T_RUN ${LANG_DUTCH} "IMEI- en serienummercontrole by Paker starten"
LangString M_X64 ${LANG_DUTCH} "Dit programma vereist 64-bits Windows 10 of 11."
LangString M_SHORTCUT ${LANG_DUTCH} "Telefoon via IMEI en computer via serienummer controleren"
LangString APPTITLE ${LANG_CZECH} "Kontrola IMEI a sériového čísla by Paker"
LangString T_WELCOME ${LANG_CZECH} "Kontrola IMEI a sériového čísla by Paker"
LangString T_WELCOME_TEXT ${LANG_CZECH} "Bezplatný program z rodiny Paker – bez účtu.$\r$\n$\r$\nOvěří telefon podle IMEI (model, fotka, parametry, systém) a počítač podle sériového čísla (výrobce, datum výroby, záruka). Číslo umí přečíst z fotky štítku.$\r$\n$\r$\nPokračujte tlačítkem Další."
LangString T_FINISH ${LANG_CZECH} "Hotovo"
LangString T_FINISH_TEXT ${LANG_CZECH} "Kontrola IMEI a sériového čísla by Paker je nainstalován.$\r$\n$\r$\nČísla IMEI a sériová čísla zůstávají ve vašem počítači. Kamera se používá jen při skenování."
LangString T_RUN ${LANG_CZECH} "Spustit Kontrola IMEI a sériového čísla by Paker"
LangString M_X64 ${LANG_CZECH} "Tento program vyžaduje 64bitový Windows 10 nebo 11."
LangString M_SHORTCUT ${LANG_CZECH} "Ověření telefonu podle IMEI a počítače podle sériového čísla"
LangString APPTITLE ${LANG_SLOVAK} "Kontrola IMEI a sériového čísla by Paker"
LangString T_WELCOME ${LANG_SLOVAK} "Kontrola IMEI a sériového čísla by Paker"
LangString T_WELCOME_TEXT ${LANG_SLOVAK} "Bezplatný program z rodiny Paker – bez účtu.$\r$\n$\r$\nOverí telefón podľa IMEI (model, fotka, parametre, systém) a počítač podľa sériového čísla (výrobca, dátum výroby, záruka). Číslo vie prečítať z fotky štítku.$\r$\n$\r$\nPokračujte tlačidlom Ďalej."
LangString T_FINISH ${LANG_SLOVAK} "Hotovo"
LangString T_FINISH_TEXT ${LANG_SLOVAK} "Kontrola IMEI a sériového čísla by Paker je nainštalovaný.$\r$\n$\r$\nČísla IMEI a sériové čísla zostávajú vo vašom počítači. Kamera sa používa len pri skenovaní."
LangString T_RUN ${LANG_SLOVAK} "Spustiť Kontrola IMEI a sériového čísla by Paker"
LangString M_X64 ${LANG_SLOVAK} "Tento program vyžaduje 64-bitový Windows 10 alebo 11."
LangString M_SHORTCUT ${LANG_SLOVAK} "Overenie telefónu podľa IMEI a počítača podľa sériového čísla"
LangString APPTITLE ${LANG_UKRAINIAN} "Перевірка IMEI та серійного номера by Paker"
LangString T_WELCOME ${LANG_UKRAINIAN} "Перевірка IMEI та серійного номера by Paker"
LangString T_WELCOME_TEXT ${LANG_UKRAINIAN} "Безкоштовна програма з родини Paker – без облікового запису.$\r$\n$\r$\nПеревіряє телефон за IMEI (модель, фото, характеристики, система) і комп’ютер за серійним номером (виробник, дата виготовлення, гарантія). Може прочитати номер із фото наліпки.$\r$\n$\r$\nНатисніть «Далі», щоб продовжити."
LangString T_FINISH ${LANG_UKRAINIAN} "Готово"
LangString T_FINISH_TEXT ${LANG_UKRAINIAN} "Перевірка IMEI та серійного номера by Paker встановлено.$\r$\n$\r$\nНомери IMEI та серійні залишаються на вашому комп’ютері. Камера використовується лише під час сканування."
LangString T_RUN ${LANG_UKRAINIAN} "Запустити Перевірка IMEI та серійного номера by Paker"
LangString M_X64 ${LANG_UKRAINIAN} "Для програми потрібна 64-бітна Windows 10 або 11."
LangString M_SHORTCUT ${LANG_UKRAINIAN} "Перевірка телефону за IMEI і комп’ютера за серійним номером"
LangString APPTITLE ${LANG_RUSSIAN} "Проверка IMEI и серийного номера by Paker"
LangString T_WELCOME ${LANG_RUSSIAN} "Проверка IMEI и серийного номера by Paker"
LangString T_WELCOME_TEXT ${LANG_RUSSIAN} "Бесплатная программа из семейства Paker – без учётной записи.$\r$\n$\r$\nПроверяет телефон по IMEI (модель, фото, характеристики, система) и компьютер по серийному номеру (производитель, дата производства, гарантия). Может прочитать номер с фото наклейки.$\r$\n$\r$\nНажмите «Далее», чтобы продолжить."
LangString T_FINISH ${LANG_RUSSIAN} "Готово"
LangString T_FINISH_TEXT ${LANG_RUSSIAN} "Проверка IMEI и серийного номера by Paker установлена.$\r$\n$\r$\nНомера IMEI и серийные остаются на вашем компьютере. Камера используется только при сканировании."
LangString T_RUN ${LANG_RUSSIAN} "Запустить Проверка IMEI и серийного номера by Paker"
LangString M_X64 ${LANG_RUSSIAN} "Для программы нужна 64-разрядная Windows 10 или 11."
LangString M_SHORTCUT ${LANG_RUSSIAN} "Проверка телефона по IMEI и компьютера по серийному номеру"
LangString APPTITLE ${LANG_TURKISH} "IMEI ve Seri No Sorgulama by Paker"
LangString T_WELCOME ${LANG_TURKISH} "IMEI ve Seri No Sorgulama by Paker"
LangString T_WELCOME_TEXT ${LANG_TURKISH} "Paker ailesinden ücretsiz program – hesap gerekmez.$\r$\n$\r$\nTelefonu IMEI ile (model, resim, özellikler, sistem), bilgisayarı seri numarasıyla (üretici, üretim tarihi, garanti) sorgular. Numarayı etiketin fotoğrafından okuyabilir.$\r$\n$\r$\nDevam etmek için İleri’ye tıklayın."
LangString T_FINISH ${LANG_TURKISH} "Bitti"
LangString T_FINISH_TEXT ${LANG_TURKISH} "IMEI ve Seri No Sorgulama by Paker yüklendi.$\r$\n$\r$\nIMEI ve seri numaraları bilgisayarınızda kalır. Kamera yalnızca tarama sırasında kullanılır."
LangString T_RUN ${LANG_TURKISH} "IMEI ve Seri No Sorgulama by Paker uygulamasını çalıştır"
LangString M_X64 ${LANG_TURKISH} "Bu program 64 bit Windows 10 veya 11 gerektirir."
LangString M_SHORTCUT ${LANG_TURKISH} "Telefonu IMEI, bilgisayarı seri numarası ile sorgula"
LangString APPTITLE ${LANG_SIMPCHINESE} "IMEI 与序列号查询 by Paker"
LangString T_WELCOME ${LANG_SIMPCHINESE} "IMEI 与序列号查询 by Paker"
LangString T_WELCOME_TEXT ${LANG_SIMPCHINESE} "Paker 系列免费程序,无需账号。$\r$\n$\r$\n可按 IMEI 查询手机(型号、图片、参数、系统),按序列号查询电脑(制造商、生产日期、保修)。还能从标签照片中识别号码。$\r$\n$\r$\n点击“下一步”继续。"
LangString T_FINISH ${LANG_SIMPCHINESE} "完成"
LangString T_FINISH_TEXT ${LANG_SIMPCHINESE} "IMEI 与序列号查询 by Paker 已安装。$\r$\n$\r$\nIMEI 和序列号只保存在您的电脑上。摄像头仅在扫描时使用。"
LangString T_RUN ${LANG_SIMPCHINESE} "运行 IMEI 与序列号查询 by Paker"
LangString M_X64 ${LANG_SIMPCHINESE} "本程序需要 64 位 Windows 10 或 11。"
LangString M_SHORTCUT ${LANG_SIMPCHINESE} "按 IMEI 查手机,按序列号查电脑"

; Uruchomienie programu na koncie użytkownika (bez uprawnień administratora) – przez Eksploratora.
Function RunAsUser
  Exec '"$WINDIR\explorer.exe" "$INSTDIR\${EXE}"'
FunctionEnd

Var FinImg
Function FinishImgShow
  InitPluginsDir
  File "/oname=$PLUGINSDIR\fin.bmp" "welcome.bmp"
  ${NSD_SetStretchedImage} $mui.FinishPage.Image "$PLUGINSDIR\fin.bmp" $FinImg
FunctionEnd

Section "Program" SecMain
  SectionIn RO
  SetShellVarContext all
  nsExec::ExecToStack '"$SYSDIR\tasklist.exe" /FI "IMAGENAME eq ${EXE}" /FO CSV /NH'
  Pop $0
  Pop $1
  ${StrStr} $2 $1 "${EXE}"
  ${If} $0 != "0"
  ${OrIf} $2 != ""
    IfSilent +2
    MessageBox MB_ICONSTOP "Close IMEI by Paker / Zamknij IMEI by Paker."
    SetErrorLevel 2
    Quit
  ${EndIf}
  ; folder instalacji zawsze kończy się na „IMEI by Paker” – odinstalowanie nie usunie cudzych plików
  ${GetFileName} "$INSTDIR" $0
  ${If} $0 != "IMEI by Paker"
    StrCpy $INSTDIR "$INSTDIR\IMEI by Paker"
  ${EndIf}
!ifdef LEGACY
  !insertmacro PakerInnaKopia "${UNINSTKEY}"
!endif
  SetOutPath "$INSTDIR"
  ; stary interfejs usuwany, by nie zostały nieużywane pliki po aktualizacji
  Delete "$INSTDIR\Uninstall IMEI by Paker.exe"
  Delete "$DESKTOP\IMEI by Paker.lnk"
  File /r /x "*.pdb" "${SRCDIR}\*.*"
  File "license.txt"
  WriteUninstaller "$INSTDIR\Odinstaluj.exe"

  WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\App Paths\${EXE}" "" "$INSTDIR\${EXE}"
  Delete "$SMPROGRAMS\IMEI by Paker.lnk"
  Delete "$SMPROGRAMS\IMEI and Serial Number Check by Paker.lnk"
  Delete "$SMPROGRAMS\Sprawdź IMEI i numer seryjny by Paker.lnk"
  Delete "$SMPROGRAMS\IMEI- und Seriennummern-Prüfung by Paker.lnk"
  Delete "$SMPROGRAMS\Vérification IMEI et n° de série by Paker.lnk"
  Delete "$SMPROGRAMS\Comprobar IMEI y n.º de serie by Paker.lnk"
  Delete "$SMPROGRAMS\Verifica IMEI e numero di serie by Paker.lnk"
  Delete "$SMPROGRAMS\Verificar IMEI e número de série by Paker.lnk"
  Delete "$SMPROGRAMS\IMEI- en serienummercontrole by Paker.lnk"
  Delete "$SMPROGRAMS\Kontrola IMEI a sériového čísla by Paker.lnk"
  Delete "$SMPROGRAMS\Перевірка IMEI та серійного номера by Paker.lnk"
  Delete "$SMPROGRAMS\Проверка IMEI и серийного номера by Paker.lnk"
  Delete "$SMPROGRAMS\IMEI ve Seri No Sorgulama by Paker.lnk"
  Delete "$SMPROGRAMS\IMEI 与序列号查询 by Paker.lnk"
  CreateShortCut "$SMPROGRAMS\$(APPTITLE).lnk" "$INSTDIR\${EXE}" "" "$INSTDIR\${EXE}" 0 SW_SHOWNORMAL "" "$(M_SHORTCUT)"

  WriteRegStr HKLM "${UNINSTKEY}" "DisplayName" "$(APPTITLE)"
  WriteRegStr HKLM "${UNINSTKEY}" "DisplayIcon" "$INSTDIR\${EXE},0"
  WriteRegStr HKLM "${UNINSTKEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKLM "${UNINSTKEY}" "Publisher" "pakersoft.com"
  WriteRegStr HKLM "${UNINSTKEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKLM "${UNINSTKEY}" "UninstallString" '"$INSTDIR\Odinstaluj.exe"'
  WriteRegStr HKLM "${UNINSTKEY}" "QuietUninstallString" '"$INSTDIR\Odinstaluj.exe" /S'
  WriteRegDWORD HKLM "${UNINSTKEY}" "NoModify" 1
  WriteRegDWORD HKLM "${UNINSTKEY}" "NoRepair" 1
  ${GetSize} "$INSTDIR" "/S=0K" $0 $1 $2
  WriteRegDWORD HKLM "${UNINSTKEY}" "EstimatedSize" "$0"

  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
SectionEnd

; po cichej aktualizacji z programu (/S /RUN) – uruchom nową wersję na koncie użytkownika
Function .onInstSuccess
  ${GetParameters} $R0
  ClearErrors
  ${GetOptions} $R0 "/RUN" $R1
  ${IfNot} ${Errors}
    Exec '"$WINDIR\explorer.exe" "$INSTDIR\${EXE}"'
  ${EndIf}
FunctionEnd

Function .onInit
  Call LangParse
!ifdef LEGACY
  ${IfNot} ${AtLeastWin7}
    MessageBox MB_ICONSTOP "$(M_WIN7)"
    Abort
  ${EndIf}
  ${If} ${RunningX64} ; ten sam wpis co wydanie 64-bitowe, żeby widział go Menedżer
    SetRegView 64
  ${EndIf}
!else
  ${IfNot} ${RunningX64}
    MessageBox MB_ICONSTOP "$(M_X64)"
    Abort
  ${EndIf}
  SetRegView 64
!endif
FunctionEnd

Function un.onInit
  !insertmacro MUI_UNGETLANGUAGE
  ${If} ${RunningX64}
    SetRegView 64
  ${EndIf}
FunctionEnd

Section "Uninstall"
  SetShellVarContext all
  nsExec::ExecToStack '"$SYSDIR\tasklist.exe" /FI "IMAGENAME eq ${EXE}" /FO CSV /NH'
  Pop $0
  Pop $1
  ${UnStrStr} $2 $1 "${EXE}"
  ${If} $0 != "0"
  ${OrIf} $2 != ""
    IfSilent +2
    MessageBox MB_ICONSTOP "Close IMEI by Paker / Zamknij IMEI by Paker."
    SetErrorLevel 2
    Quit
  ${EndIf}
  DeleteRegKey HKLM "Software\Microsoft\Windows\CurrentVersion\App Paths\${EXE}"
  DeleteRegKey HKLM "Software\Paker\IMEI"
  !insertmacro PakerUsunSkroty "$INSTDIR\${EXE}" all
  Delete "$SMPROGRAMS\IMEI by Paker.lnk"
  Delete "$SMPROGRAMS\IMEI and Serial Number Check by Paker.lnk"
  Delete "$SMPROGRAMS\Sprawdź IMEI i numer seryjny by Paker.lnk"
  Delete "$SMPROGRAMS\IMEI- und Seriennummern-Prüfung by Paker.lnk"
  Delete "$SMPROGRAMS\Vérification IMEI et n° de série by Paker.lnk"
  Delete "$SMPROGRAMS\Comprobar IMEI y n.º de serie by Paker.lnk"
  Delete "$SMPROGRAMS\Verifica IMEI e numero di serie by Paker.lnk"
  Delete "$SMPROGRAMS\Verificar IMEI e número de série by Paker.lnk"
  Delete "$SMPROGRAMS\IMEI- en serienummercontrole by Paker.lnk"
  Delete "$SMPROGRAMS\Kontrola IMEI a sériového čísla by Paker.lnk"
  Delete "$SMPROGRAMS\Перевірка IMEI та серійного номера by Paker.lnk"
  Delete "$SMPROGRAMS\Проверка IMEI и серийного номера by Paker.lnk"
  Delete "$SMPROGRAMS\IMEI ve Seri No Sorgulama by Paker.lnk"
  Delete "$SMPROGRAMS\IMEI 与序列号查询 by Paker.lnk"
  !include "uninstall-files.nsh"
  Delete "$INSTDIR\license.txt"
  Delete "$INSTDIR\Odinstaluj.exe"
  RMDir "$INSTDIR"
  DeleteRegKey HKLM "${UNINSTKEY}"
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
SectionEnd

