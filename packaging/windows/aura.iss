; Установщик Aura для Windows. Собирается в GitHub Actions после сборки dist\Aura.
[Setup]
AppId={{7A3E1D52-4C0B-4E19-9F5E-2B6C8D1A9E40}
AppName=Aura
AppVersion=0.5.0
AppPublisher=Aura (Sellbird, AGPL-3.0)
DefaultDirName={localappdata}\Programs\Aura
DefaultGroupName=Aura
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir=..\..\dist
OutputBaseFilename=Aura-Setup
Compression=lzma2
SolidCompression=yes
WizardStyle=modern

[Languages]
Name: "ru"; MessagesFile: "compiler:Languages\Russian.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"

[Files]
Source: "..\..\dist\Aura\*"; DestDir: "{app}"; Flags: recursesubdirs createallsubdirs ignoreversion

[Icons]
Name: "{group}\Aura"; Filename: "{app}\Aura.bat"; WorkingDir: "{app}"
Name: "{group}\Aura — первая настройка"; Filename: "{app}\Aura-setup.bat"; WorkingDir: "{app}"
Name: "{group}\Aura — команды"; Filename: "{app}\Aura-cmd.bat"; WorkingDir: "{app}"
Name: "{group}\Как пользоваться"; Filename: "{app}\README-RU.txt"
Name: "{autodesktop}\Aura"; Filename: "{app}\Aura.bat"; WorkingDir: "{app}"; Tasks: desktopicon

[Run]
Filename: "{app}\Aura.bat"; Description: "Запустить Aura"; Flags: postinstall nowait skipifsilent shellexec

[UninstallDelete]
Type: filesandordirs; Name: "{app}\python"
Type: filesandordirs; Name: "{app}\app"

[UninstallRun]
Filename: "powershell.exe"; Parameters: "-NoProfile -ExecutionPolicy Bypass -Command ""Get-Process python,pythonw -ErrorAction SilentlyContinue | Where-Object {{ $_.Path -like '{app}\*' } | Stop-Process -Force"""; Flags: runhidden; RunOnceId: "StopAura"

[Code]
// Работающая Aura (панель и значок в трее) держит свои файлы открытыми.
// Перед установкой поверх останавливаем только её процессы: те, что
// запущены из папки установки. Другие программы на Python не трогаем.
function PrepareToInstall(var NeedsRestart: Boolean): String;
var
  Code: Integer;
begin
  Exec('powershell.exe',
    '-NoProfile -ExecutionPolicy Bypass -Command "Get-Process python,pythonw -ErrorAction SilentlyContinue | Where-Object { $_.Path -like ''' +
    ExpandConstant('{app}') + '\*'' } | Stop-Process -Force"',
    '', SW_HIDE, ewWaitUntilTerminated, Code);
  Sleep(1500);
  Result := '';
end;
