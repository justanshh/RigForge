# Builds the RigForge panel from REA\RigForge.jsx (engine source) and REA\compact-ui.jsx.
#
# The bundle is:
#   head (engine, up to the init block)
#   + Duik icon declarations extracted from the original buildUI
#   + REA\compact-ui.jsx (the canonical panel UI)
#   + init block (calls init(), which builds the UI)
#   + tail (top-level catch and IIFE close)
#
# The result is written to %LOCALAPPDATA%\Temp\opencode and checked with node --check.
# Add -Install to copy it to the EffectCraft ScriptUI Panels folder.
#
# Usage:
#   powershell -ExecutionPolicy Bypass -File REA\build-panel.ps1
#   powershell -ExecutionPolicy Bypass -File REA\build-panel.ps1 -Install
param(
    [switch]$Install
)

$ErrorActionPreference = 'Stop'

$rea = $PSScriptRoot
$root = Split-Path -Parent $rea
$tmp = Join-Path $env:LOCALAPPDATA 'Temp\opencode'
$srcPath = Join-Path $rea 'engine.jsx'
$uiPath = Join-Path $rea 'compact-ui.jsx'

if ( !( Test-Path $tmp ) ) { New-Item -ItemType Directory -Path $tmp -Force | Out-Null }
if ( !( Test-Path $srcPath ) ) { throw "Missing engine source: $srcPath" }
if ( !( Test-Path $uiPath ) ) { throw "Missing UI source: $uiPath" }

$src = [IO.File]::ReadAllText( $srcPath, [Text.Encoding]::UTF8 )
$ui = [IO.File]::ReadAllText( $uiPath, [Text.Encoding]::UTF8 )

# ---- head: everything before the init block ----
$iInit = $src.IndexOf( "rfLog('about to init t=" )
if ( $iInit -lt 0 ) { throw "Could not find the init block marker (rfLog('about to init t=)." }
$head = $src.Substring( 0, $iInit )

# ---- init block: from the marker to the original buildUI (ui.jsx marker) ----
$iUi = $src.IndexOf( '// ====== ui.jsx======', $iInit )
if ( $iUi -lt 0 ) { throw 'Could not find the ui.jsx marker after the init block.' }
$initBlock = $src.Substring( $iInit, $iUi - $iInit )

# ---- tail: top-level catch + IIFE close ----
$iTail = $src.LastIndexOf( '} catch (e) {' )
if ( $iTail -lt 0 ) { throw 'Could not find the top-level catch block.' }
$tail = $src.Substring( $iTail )

# ---- icons: from the icons marker inside buildUI to the next module marker ----
$iBuildUI = $src.IndexOf( 'function buildUI', $iUi )
if ( $iBuildUI -lt 0 ) { throw 'Could not find the original buildUI function.' }
$iIcons = $src.IndexOf( '// ====== icons.jsx======', $iBuildUI )
if ( $iIcons -lt 0 ) { throw 'Could not find the icons block inside buildUI.' }

# Module markers look like: // ====== titleBar.jsx======
# (the many // ====== w12_add.png.jsxinc====== markers do not match because of the
#  "inc" before "======").
$markerRegex = [regex]'(?m)^// ====== [^\r\n]*\.jsx======'
$nextMarker = $markerRegex.Match( $src, $iIcons + 1 )
if ( !$nextMarker.Success -or $nextMarker.Index -le $iIcons ) { throw 'Could not find the end of the icons block.' }
$icons = $src.Substring( $iIcons, $nextMarker.Index - $iIcons )

Write-Host ( "Head:    {0:N0} chars" -f $head.Length )
Write-Host ( "Icons:   {0:N0} chars (ends at '{1}')" -f $icons.Length, ( $src.Substring( $nextMarker.Index, 40 ) -split "`n" )[0] )
Write-Host ( "UI:      {0:N0} chars from compact-ui.jsx" -f $ui.Length )
Write-Host ( "Init:    {0:N0} chars" -f $initBlock.Length )
Write-Host ( "Tail:    {0:N0} chars" -f $tail.Length )

# ---- keep the debug log quiet: drop build marker logs from the spliced sections ----
$markerLog = [regex]"(?m)^[ \t]*rfLog\('M [^\r\n]*'\);[ \t]*\r?\n"
$head = $markerLog.Replace( $head, '' )
$icons = $markerLog.Replace( $icons, '' )

# Do not open the debug window (the debug log file is still written).
$head = $head.Replace( 'if ( !rfLogWin ) {', 'if ( false && !rfLogWin ) {' )

# Do not add the debug log statictext to the panel: the panel only shows the UI.
$head = $head.Replace(
    'if ( !rfLogPanelText && thisObj && thisObj.add ) {',
    'if ( false && !rfLogPanelText && thisObj && thisObj.add ) {' )

$bundle = $head + $icons + $ui + $initBlock + $tail

$out = Join-Path $tmp 'RigForgePanel.jsx'
$check = Join-Path $tmp 'RigForgePanel-check.js'
[IO.File]::WriteAllText( $out, $bundle, (New-Object System.Text.UTF8Encoding($false)) )
Copy-Item $out $check -Force
Write-Host ( "Built {0} ({1:N0} chars)" -f $out, $bundle.Length )

# ---- syntax check ----
& node --check $check
if ( $LASTEXITCODE -ne 0 ) { throw "node --check failed on $check" }
Write-Host 'node --check OK'

if ( $Install )
{
    $installDir = Join-Path $env:APPDATA 'EffectCraft\Scripts\ScriptUI Panels'
    if ( !( Test-Path $installDir ) ) { New-Item -ItemType Directory -Path $installDir -Force | Out-Null }
    $dest = Join-Path $installDir 'RigForge.jsx'
    Copy-Item $out $dest -Force
    Write-Host "Installed to $dest"
}
