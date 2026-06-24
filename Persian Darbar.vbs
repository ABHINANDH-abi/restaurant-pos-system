Set WshShell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")

' Start Backend Server silently in the background (0 = hidden window)
WshShell.Run "cmd /c cd server && npm run dev", 0, False

' Start Frontend Client silently in the background (0 = hidden window)
WshShell.Run "cmd /c cd client && npm run dev", 0, False

' Wait 4 seconds for servers to initialize
Wscript.Sleep 4000

' Locate Chrome or Edge installation paths for Standalone App Window Mode
Dim chromePath, chromePath86, edgePath, launchCmd
chromePath = WshShell.ExpandEnvironmentStrings("%ProgramFiles%") & "\Google\Chrome\Application\chrome.exe"
chromePath86 = WshShell.ExpandEnvironmentStrings("%ProgramFiles(x86)%") & "\Google\Chrome\Application\chrome.exe"
edgePath = WshShell.ExpandEnvironmentStrings("%ProgramFiles(x86)%") & "\Microsoft\Edge\Application\msedge.exe"

If fso.FileExists(chromePath) Then
    launchCmd = """" & chromePath & """ --app=http://localhost:5173"
ElseIf fso.FileExists(chromePath86) Then
    launchCmd = """" & chromePath86 & """ --app=http://localhost:5173"
ElseIf fso.FileExists(edgePath) Then
    launchCmd = """" & edgePath & """ --app=http://localhost:5173"
Else
    ' Fallback to default browser tab if no standalone engine is located
    launchCmd = "cmd /c start http://localhost:5173"
End If

WshShell.Run launchCmd, 1, False
