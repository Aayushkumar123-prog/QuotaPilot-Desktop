Unicode True
RequestExecutionLevel user
Name "QuotaPilot"
OutFile "QuotaPilot-Setup.exe"
Icon "payload\desktop\plane.ico"
UninstallIcon "payload\desktop\plane.ico"
InstallDir "$LOCALAPPDATA\Programs\QuotaPilot"
SetCompressor /SOLID lzma
ShowInstDetails nevershow
Page instfiles
UninstPage uninstConfirm
UninstPage instfiles

Section
  SetOutPath "$INSTDIR"
  File /r "payload\*"
  CreateShortCut "$SMPROGRAMS\QuotaPilot.lnk" "$INSTDIR\runtime\pythonw.exe" '-B "$INSTDIR\desktop_app.py"' "$INSTDIR\desktop\plane.ico"
  CreateShortCut "$DESKTOP\QuotaPilot.lnk" "$INSTDIR\runtime\pythonw.exe" '-B "$INSTDIR\desktop_app.py"' "$INSTDIR\desktop\plane.ico"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\QuotaPilot" "DisplayName" "QuotaPilot"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\QuotaPilot" "DisplayVersion" "1.2.0"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\QuotaPilot" "DisplayIcon" "$INSTDIR\desktop\plane.ico"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\QuotaPilot" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  Exec '"$INSTDIR\runtime\pythonw.exe" -B "$INSTDIR\desktop_app.py"'
SectionEnd

Section "Uninstall"
  Delete "$DESKTOP\QuotaPilot.lnk"
  Delete "$SMPROGRAMS\QuotaPilot.lnk"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\QuotaPilot"
  Delete "$INSTDIR\Uninstall.exe"
  Delete "$INSTDIR\desktop_app.py"
  Delete "$INSTDIR\LICENSE"
  Delete "$INSTDIR\notices.txt"
  RMDir /r "$INSTDIR\backend"
  RMDir /r "$INSTDIR\desktop"
  RMDir /r "$INSTDIR\frontend\dist"
  RMDir "$INSTDIR\frontend"
  RMDir /r "$INSTDIR\runtime"
  RMDir "$INSTDIR"
SectionEnd
