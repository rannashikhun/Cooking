; রান্না শিখুন অ্যাপ অ্যাডমিন — Windows installer (NSIS, Unicode).
; Built by scripts/build-win.mjs, which passes APP_VERSION, APP_DIR, ICON_FILE, OUT_FILE.
; Installs for the current Windows user only, so no administrator permission is needed.

Unicode true
SetCompressor /SOLID lzma
ManifestDPIAware true

!define APP_NAME "রান্না শিখুন অ্যাপ অ্যাডমিন"
!define APP_EXE "RannaShikhunAppAdmin.exe"
!define APP_KEY "RannaShikhunAppAdmin"
!define UNINST_KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APP_KEY}"

Name "${APP_NAME}"
OutFile "${OUT_FILE}"
InstallDir "$LOCALAPPDATA\Programs\${APP_KEY}"
RequestExecutionLevel user
BrandingText "${APP_NAME} ${APP_VERSION}"

VIProductVersion "${APP_VERSION}.0"
VIAddVersionKey /LANG=1033 "ProductName" "Ranna Shikhun App Admin"
VIAddVersionKey /LANG=1033 "FileDescription" "Ranna Shikhun App Admin Setup"
VIAddVersionKey /LANG=1033 "CompanyName" "Ranna Shikhun"
VIAddVersionKey /LANG=1033 "FileVersion" "${APP_VERSION}"
VIAddVersionKey /LANG=1033 "ProductVersion" "${APP_VERSION}"
VIAddVersionKey /LANG=1033 "LegalCopyright" "Ranna Shikhun"

!include "MUI2.nsh"

!define MUI_ICON "${ICON_FILE}"
!define MUI_UNICON "${ICON_FILE}"
!define MUI_ABORTWARNING

!define MUI_WELCOMEPAGE_TITLE "${APP_NAME}"
!define MUI_WELCOMEPAGE_TEXT "এই প্রোগ্রাম আপনার কম্পিউটারে ${APP_NAME} ইনস্টল করবে।$\r$\n$\r$\nএখান থেকে রান্না শিখুন অ্যান্ড্রয়েড অ্যাপের ড্যাশবোর্ড, রেসিপি, ক্যাটাগরি, ইউজার, মেম্বারশিপ আর অ্যাপের চেহারা চালানো ও সাজানো যাবে।$\r$\n$\r$\nশুরু করতে Next চাপুন।"
!define MUI_FINISHPAGE_TITLE "ইনস্টল শেষ হয়েছে"
!define MUI_FINISHPAGE_TEXT "${APP_NAME} ইনস্টল হয়েছে। ডেস্কটপ আর স্টার্ট মেনুতে এর শর্টকাট আছে।"
!define MUI_FINISHPAGE_RUN "$INSTDIR\${APP_EXE}"
!define MUI_FINISHPAGE_RUN_TEXT "এখনই খুলুন"

!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH

!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES

!insertmacro MUI_LANGUAGE "English"

Section "Install"
  ; Close the app if it is open, so its files can be replaced.
  nsExec::Exec 'taskkill /F /IM "${APP_EXE}"'
  Sleep 500

  ; The folder is the app's own, so an update starts from a clean copy.
  RMDir /r "$INSTDIR"
  SetOutPath "$INSTDIR"
  File /r "${APP_DIR}/*.*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"

  CreateShortCut "$DESKTOP\${APP_NAME}.lnk" "$INSTDIR\${APP_EXE}" "" "$INSTDIR\${APP_EXE}" 0
  CreateShortCut "$SMPROGRAMS\${APP_NAME}.lnk" "$INSTDIR\${APP_EXE}" "" "$INSTDIR\${APP_EXE}" 0

  WriteRegStr HKCU "${UNINST_KEY}" "DisplayName" "${APP_NAME}"
  WriteRegStr HKCU "${UNINST_KEY}" "DisplayVersion" "${APP_VERSION}"
  WriteRegStr HKCU "${UNINST_KEY}" "Publisher" "Ranna Shikhun"
  WriteRegStr HKCU "${UNINST_KEY}" "DisplayIcon" "$INSTDIR\${APP_EXE}"
  WriteRegStr HKCU "${UNINST_KEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${UNINST_KEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegDWORD HKCU "${UNINST_KEY}" "NoModify" 1
  WriteRegDWORD HKCU "${UNINST_KEY}" "NoRepair" 1
SectionEnd

Section "Uninstall"
  nsExec::Exec 'taskkill /F /IM "${APP_EXE}"'
  Sleep 500
  Delete "$DESKTOP\${APP_NAME}.lnk"
  Delete "$SMPROGRAMS\${APP_NAME}.lnk"
  RMDir /r "$INSTDIR"
  DeleteRegKey HKCU "${UNINST_KEY}"
SectionEnd
