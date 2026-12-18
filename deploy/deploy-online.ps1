[CmdletBinding()]
param(
    [ValidateSet('Bootstrap','Promote','Deploy','Rollback','Verify','Recover')]
    [string]$Action = 'Deploy',
    [Parameter(Mandatory)][ValidateSet('Dev','Production')][string]$Environment,
    [string]$IdentityFile = "$env:USERPROFILE\.ssh\dongjel_relay",
    [switch]$Plan,
    [switch]$Apply
)
$ErrorActionPreference = 'Stop'
if ($Plan -and $Apply) { throw 'Choose Plan or Apply.' }
$mode = if ($Apply) { 'apply' } else { 'plan' }
& node.exe (Join-Path $PSScriptRoot 'operator.mjs') $Action.ToLowerInvariant() $mode $IdentityFile $Environment.ToLowerInvariant()
if ($LASTEXITCODE -ne 0) { throw "Gameportal $Action failed." }
