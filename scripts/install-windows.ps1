param(
  [switch]$DryRun,
  [switch]$Uninstall
)

$ErrorActionPreference = 'Stop'

$RepoRoot = Split-Path -Parent $PSScriptRoot
$BinDir = [System.IO.Path]::GetFullPath((Join-Path $RepoRoot 'bin'))

if (-not (Test-Path (Join-Path $BinDir 'onecorner.cmd'))) {
  throw "Launcher not found at $BinDir\onecorner.cmd"
}

$EnvKey = [Microsoft.Win32.Registry]::CurrentUser.OpenSubKey('Environment', (-not $DryRun))
if (-not $EnvKey) {
  throw 'Could not open HKCU:\Environment'
}

try {
  $RawPath = $EnvKey.GetValue('Path', '', [Microsoft.Win32.RegistryValueOptions]::DoNotExpandEnvironmentNames)
  $ValueKind = try { $EnvKey.GetValueKind('Path') } catch { [Microsoft.Win32.RegistryValueKind]::ExpandString }
  $Entries = @()
  if ($RawPath -ne '') {
    $Entries = @($RawPath -split ';' | Where-Object { $_ -ne '' })
  }

  $TargetNorm = $BinDir.TrimEnd('\').ToLowerInvariant()
  $Filtered = @($Entries | Where-Object { $_.TrimEnd('\').ToLowerInvariant() -ne $TargetNorm })

  if ($Uninstall) {
    if ($Filtered.Count -eq $Entries.Count) {
      Write-Output "One Corner launcher directory is not on user PATH: $BinDir"
      exit 0
    }
    $NewPath = ($Filtered -join ';')
    if ($DryRun) {
      Write-Output "Dry run: would remove $BinDir from user PATH"
      Write-Output "Resulting PATH: $NewPath"
      exit 0
    }
    $EnvKey.SetValue('Path', $NewPath, $ValueKind)
    Write-Output "Removed $BinDir from user PATH. Open a new terminal to apply."
  } else {
    if ($Filtered.Count -ne $Entries.Count) {
      Write-Output "One Corner launcher directory is already on user PATH: $BinDir"
      exit 0
    }
    $NewPath = (($Entries + $BinDir) -join ';')
    if ($DryRun) {
      Write-Output "Dry run: would add $BinDir to user PATH"
      Write-Output "Resulting PATH: $NewPath"
      exit 0
    }
    $EnvKey.SetValue('Path', $NewPath, $ValueKind)
    Write-Output "Added $BinDir to user PATH. Open a new terminal to run 'onecorner'."
  }
} finally {
  $EnvKey.Close()
}

if (-not $DryRun) {
  Add-Type -Namespace Win32 -Name NativeMethods -MemberDefinition @'
[DllImport("user32.dll", SetLastError = true, CharSet = CharSet.Auto)]
public static extern IntPtr SendMessageTimeout(
  IntPtr hWnd, uint Msg, UIntPtr wParam, string lParam,
  uint fuFlags, uint uTimeout, out UIntPtr lpdwResult);
'@
  $Result = [UIntPtr]::Zero
  [void][Win32.NativeMethods]::SendMessageTimeout(
    [IntPtr]0xffff, 0x001A, [UIntPtr]::Zero, 'Environment', 2, 5000, [ref]$Result
  )
}
