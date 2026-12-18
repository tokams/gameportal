[CmdletBinding()]
param(
    [ValidateSet('Promote','Deploy','Rollback','Verify','Recover','Status')]
    [string]$Action = 'Status',
    [Parameter(Mandatory)][ValidateSet('Dev','Production')][string]$Environment,
    [string]$IdentityFile = "$env:USERPROFILE\.ssh\dongjel_relay",
    [switch]$Plan,
    [switch]$Apply
)
$ErrorActionPreference = 'Stop'
$relay = Join-Path $PSScriptRoot '..\..\relay-platform\relay.ps1'
& $relay -Target "gameportal/$($Environment.ToLowerInvariant())" -Repository (Join-Path $PSScriptRoot '..') `
    -Action $Action -IdentityFile $IdentityFile -Plan:$Plan -Apply:$Apply
