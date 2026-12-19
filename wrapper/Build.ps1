[CmdletBinding()]
param(
    [ValidateSet('Test', 'NewKey', 'Release')]
    [string] $Action = 'Test',
    [ValidateRange(1, 2100000000)]
    [int] $VersionCode = 1
)

$ErrorActionPreference = 'Stop'
$image = 'eclipse-temurin:17-jdk-jammy@sha256:163b4478e9f04b27dfa6e0c598fe27727b7bf79b75acd2638cff9d264c258735'
$signing = Join-Path $env:USERPROFILE '.gameportal-tv'
$passFile = Join-Path $signing 'release.pass'
$sdk = Join-Path $PSScriptRoot 'build\sdk'
$output = Join-Path $PSScriptRoot 'dist'

function Get-AndroidArchive([string] $Name, [string] $Sha256,
        [string] $BaseUrl = 'https://dl.google.com/android/repository') {
    $path = Join-Path $sdk $Name
    if (-not (Test-Path -LiteralPath $path -PathType Leaf)) {
        $url = "$BaseUrl/$Name"
        curl.exe -fsSL --proto '=https' --max-time 300 --retry 2 --output "$path.part" $url
        if ($LASTEXITCODE -ne 0) { throw "Download failed for $Name" }
        Move-Item -LiteralPath "$path.part" -Destination $path
    }
    if ((Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash -ne $Sha256) {
        throw "Invalid SDK archive. Remove $path before retrying."
    }
}

$run = @('run', '--rm', '--network', 'none',
    '--mount', "type=bind,source=$PSScriptRoot,target=/project,readonly")

if ($Action -eq 'NewKey') {
    if (Test-Path -LiteralPath $signing) { throw "Refusing to replace $signing" }
    $owner = [Security.Principal.WindowsIdentity]::GetCurrent().User
    $acl = [Security.AccessControl.DirectorySecurity]::new()
    $acl.SetAccessRuleProtection($true, $false)
    $acl.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new(
        $owner, 'FullControl', 'ContainerInherit,ObjectInherit', 'None', 'Allow'))
    [IO.Directory]::CreateDirectory($signing, $acl) | Out-Null
    $bytes = [byte[]]::new(48)
    $random = [Security.Cryptography.RandomNumberGenerator]::Create()
    try { $random.GetBytes($bytes) } finally { $random.Dispose() }
    $secret = ConvertTo-SecureString ([Convert]::ToBase64String($bytes)) -AsPlainText -Force
    $secret | ConvertFrom-SecureString | Set-Content -LiteralPath $passFile -Encoding ASCII
    $run += @('--mount', "type=bind,source=$signing,target=/signing")
} else {
    if ([string]::IsNullOrWhiteSpace($env:TV_START_URL)) { throw 'Set TV_START_URL before building.' }
    if ($Action -eq 'Release') {
        foreach ($file in @('release.p12', 'release.pass')) {
            if (-not (Test-Path -LiteralPath (Join-Path $signing $file) -PathType Leaf)) {
                throw "Missing $signing\$file. Restore your key, or use NewKey for a first release."
            }
        }
        New-Item -ItemType Directory -Force -Path $output | Out-Null
        $run += @('--mount', "type=bind,source=$signing,target=/signing,readonly",
            '--mount', "type=bind,source=$output,target=/output")
    }
    New-Item -ItemType Directory -Force -Path $sdk | Out-Null
    Get-AndroidArchive 'platform-36_r02.zip' '37607369a28c5b640b3a7998868d45898ebcb777565a0e85f9acf36f29631d2e'
    Get-AndroidArchive 'build-tools_r36_linux.zip' '5d9ac77fb6ff43d9da518a337b4fcf8f9097113df531d99ccefe80ef7ce8250b'
    Get-AndroidArchive 'bundletool-all-1.18.3.jar' 'a099cfa1543f55593bc2ed16a70a7c67fe54b1747bb7301f37fdfd6d91028e29' 'https://github.com/google/bundletool/releases/download/1.18.3'
    $run += @('--env', 'TV_START_URL')
}

$build = @($image, 'sh', '/project/build.sh', $Action.ToLowerInvariant(), $VersionCode)
if ($Action -eq 'Test') {
    docker @run @build
} else {
    $secret = Get-Content -LiteralPath $passFile | ConvertTo-SecureString
    $credential = [PSCredential]::new('gameportal-tv', $secret)
    $credential.GetNetworkCredential().Password | docker @run --interactive @build
}
if ($LASTEXITCODE -ne 0) { throw "Android TV $Action failed ($LASTEXITCODE)" }
if ($Action -eq 'Release') {
    foreach ($name in 'Gameportal.apk','Gameportal.aab') {
        Get-FileHash -LiteralPath (Join-Path $output $name) -Algorithm SHA256 | Format-List
    }
}
