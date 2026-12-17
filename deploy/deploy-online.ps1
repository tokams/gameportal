[CmdletBinding()]
param(
    [ValidateSet('Bootstrap','Promote','Deploy','Rollback','Verify','Recover')]
    [string]$Action = 'Deploy',
    [string]$IdentityFile = "$env:USERPROFILE\.ssh\dongjel_relay",
    [switch]$Plan,
    [switch]$Apply
)
$ErrorActionPreference = 'Stop'
if ($Plan -and $Apply) { throw 'Choose Plan or Apply.' }
$mode = if ($Apply) { 'apply' } else { 'plan' }
& node.exe (Join-Path $PSScriptRoot 'operator.mjs') $Action.ToLowerInvariant() $mode $IdentityFile
if ($LASTEXITCODE -ne 0) { throw "Gameportal $Action failed." }
