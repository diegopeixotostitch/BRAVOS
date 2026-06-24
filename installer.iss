; Inno Setup Script for Futebol dos Bravos
; Generates a professional Windows installer (.exe)

[Setup]
AppId={{D1A39D9E-4E6C-4B28-A7D0-FB83B7E98711}}
AppName=Futebol dos Bravos
AppVersion=1.0.0
AppPublisher=Mundial de Seleções - Futebol dos Bravos
DefaultDirName={localappdata}\Programs\Futebol dos Bravos
DefaultGroupName=Futebol dos Bravos
DisableProgramGroupPage=yes
OutputDir=.
OutputBaseFilename=FutebolDosBravosSetup
SetupIconFile=bola.ico
Compression=lzma
SolidCompression=yes
WizardStyle=modern
PrivilegesRequired=lowest

[Languages]
Name: "brazilianportuguese"; MessagesFile: "compiler:Languages\BrazilianPortuguese.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"; Flags: unchecked

[Files]
; Main Executable
Source: "dist-prod\FutebolDosBravos.exe"; DestDir: "{app}"; Flags: ignoreversion

; Standalone Node runtime bin
Source: "dist-prod\bin\*"; DestDir: "{app}\bin"; Flags: ignoreversion recursesubdirs createallsubdirs

; Compiled App Frontend & Backend
Source: "dist-prod\dist\*"; DestDir: "{app}\dist"; Flags: ignoreversion recursesubdirs createallsubdirs

; Initial Data / DB JSON
Source: "dist-prod\data\*"; DestDir: "{app}\data"; Flags: ignoreversion recursesubdirs createallsubdirs

; Production dependencies (better-sqlite3, etc.)
Source: "dist-prod\node_modules\*"; DestDir: "{app}\node_modules"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{group}\Futebol dos Bravos"; Filename: "{app}\FutebolDosBravos.exe"
Name: "{commondesktop}\Futebol dos Bravos"; Filename: "{app}\FutebolDosBravos.exe"; Tasks: desktopicon

[Run]
Filename: "{app}\FutebolDosBravos.exe"; Description: "Iniciar Futebol dos Bravos"; Flags: nowait postinstall skipifsilent
