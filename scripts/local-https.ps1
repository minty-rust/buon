# Run with PowerShell 7 in the Buon folder.
using namespace System.Formats.Asn1
using namespace System.Security.Cryptography
using namespace System.Security.Cryptography.X509Certificates

param(
  [Parameter(Mandatory)][ipaddress]$LanAddress,
  [string]$Directory = (Join-Path $PSScriptRoot '../.local-https')
)

$ErrorActionPreference = 'Stop'
$nameConstraintsOid = '2.5.29.30'

# The CA may only sign for localhost and private IPv4 ranges, so a leaked CA key
# cannot be used to impersonate public websites on a device that trusts it.
$permittedNetworks = @(
  @('127.0.0.0', '255.0.0.0'),
  @('10.0.0.0', '255.0.0.0'),
  @('172.16.0.0', '255.240.0.0'),
  @('192.168.0.0', '255.255.0.0')
)

function Test-PermittedAddress([ipaddress]$Address) {
  $bytes = $Address.GetAddressBytes()
  foreach ($network in $permittedNetworks) {
    $base = ([ipaddress]$network[0]).GetAddressBytes()
    $mask = ([ipaddress]$network[1]).GetAddressBytes()
    if (@(0..3 | Where-Object { ($bytes[$_] -band $mask[$_]) -ne $base[$_] }).Count -eq 0) { return $true }
  }
  return $false
}

function New-NameConstraintsExtension {
  $writer = [AsnWriter]::new([AsnEncodingRules]::DER)
  $permittedTag = [Asn1Tag]::new([TagClass]::ContextSpecific, 0, $true)
  [void]$writer.PushSequence()
  [void]$writer.PushSequence($permittedTag)
  [void]$writer.PushSequence()
  $writer.WriteCharacterString([UniversalTagNumber]::IA5String, 'localhost', [Asn1Tag]::new([TagClass]::ContextSpecific, 2))
  $writer.PopSequence()
  foreach ($network in $permittedNetworks) {
    [void]$writer.PushSequence()
    $range = ([ipaddress]$network[0]).GetAddressBytes() + ([ipaddress]$network[1]).GetAddressBytes()
    $writer.WriteOctetString([byte[]]$range, [Asn1Tag]::new([TagClass]::ContextSpecific, 7))
    $writer.PopSequence()
  }
  $writer.PopSequence($permittedTag)
  $writer.PopSequence()
  [X509Extension]::new($nameConstraintsOid, $writer.Encode(), $true)
}

function New-SerialNumber {
  $serial = [RandomNumberGenerator]::GetBytes(16)
  # Positive and minimally encoded: top bit clear, next bit set.
  $serial[0] = ($serial[0] -band 0x7F) -bor 0x40
  $serial
}

function New-Authority($Key, [DateTimeOffset]$Start) {
  $request = [CertificateRequest]::new('CN=Buon Local Development CA', $Key, [HashAlgorithmName]::SHA256, [RSASignaturePadding]::Pkcs1)
  $request.CertificateExtensions.Add([X509BasicConstraintsExtension]::new($true, $true, 0, $true))
  $request.CertificateExtensions.Add([X509KeyUsageExtension]::new([X509KeyUsageFlags]::KeyCertSign, $true))
  $request.CertificateExtensions.Add([X509SubjectKeyIdentifierExtension]::new($request.PublicKey, $false))
  $request.CertificateExtensions.Add((New-NameConstraintsExtension))
  $request.CreateSelfSigned($Start, $Start.AddYears(1))
}

function New-ServerCertificate($Authority, $Key, [ipaddress]$Address, [DateTimeOffset]$Start) {
  $request = [CertificateRequest]::new('CN=Buon Local Preview', $Key, [HashAlgorithmName]::SHA256, [RSASignaturePadding]::Pkcs1)
  $names = [SubjectAlternativeNameBuilder]::new()
  $names.AddDnsName('localhost')
  $names.AddIpAddress([ipaddress]::Loopback)
  if (!$Address.Equals([ipaddress]::Loopback)) { $names.AddIpAddress($Address) }
  $request.CertificateExtensions.Add($names.Build())
  $request.CertificateExtensions.Add([X509BasicConstraintsExtension]::new($false, $false, 0, $true))
  $request.CertificateExtensions.Add([X509KeyUsageExtension]::new([X509KeyUsageFlags]'DigitalSignature, KeyEncipherment', $true))
  $purposes = [OidCollection]::new()
  [void]$purposes.Add([Oid]::new('1.3.6.1.5.5.7.3.1'))
  $request.CertificateExtensions.Add([X509EnhancedKeyUsageExtension]::new($purposes, $false))
  $expires = [DateTimeOffset]$Authority.NotAfter
  $end = if ($expires -lt $Start.AddDays(90)) { $expires } else { $Start.AddDays(90) }
  $request.Create($Authority, $Start.AddMinutes(1), $end, (New-SerialNumber))
}

if ($LanAddress.AddressFamily -ne [System.Net.Sockets.AddressFamily]::InterNetwork) {
  throw 'Use the IPv4 address of your Wi-Fi adapter.'
}
if (!(Test-PermittedAddress $LanAddress)) {
  throw "$LanAddress is not a private network address (10.x, 172.16-31.x, 192.168.x)."
}

New-Item -ItemType Directory -Force $Directory | Out-Null
$caPath = Join-Path $Directory 'buon-ca.pem'
$caKeyPath = Join-Path $Directory 'ca-key.pem'
$start = [DateTimeOffset]::UtcNow.AddMinutes(-5)
$serverKey = [RSA]::Create(2048)
$authority = $null
$certificate = $null

try {
  if ((Test-Path -LiteralPath $caPath) -and (Test-Path -LiteralPath $caKeyPath)) {
    $authority = [X509Certificate2]::CreateFromPemFile($caPath, $caKeyPath)
    $constrained = $null -ne $authority.Extensions[$nameConstraintsOid]
    if (!$constrained -or [DateTimeOffset]$authority.NotAfter -le $start.AddDays(1)) {
      $authority.Dispose()
      $authority = $null
      Write-Warning 'Replacing the old local CA. Remove the old "Buon Local Development CA" profile from your iPhone and install the new buon-ca.cer.'
    }
  }
  if (!$authority) {
    $rootKey = [RSA]::Create(2048)
    try {
      $authority = New-Authority $rootKey $start
      [IO.File]::WriteAllText($caPath, $authority.ExportCertificatePem())
      [IO.File]::WriteAllText($caKeyPath, $rootKey.ExportPkcs8PrivateKeyPem())
    } finally {
      $rootKey.Dispose()
    }
  }

  $certificate = New-ServerCertificate $authority $serverKey $LanAddress $start
  [IO.File]::WriteAllBytes((Join-Path $Directory 'buon-ca.cer'), $authority.Export([X509ContentType]::Cert))
  [IO.File]::WriteAllText((Join-Path $Directory 'buon.pem'), $certificate.ExportCertificatePem())
  [IO.File]::WriteAllText((Join-Path $Directory 'buon-key.pem'), $serverKey.ExportPkcs8PrivateKeyPem())
  Write-Output "Local HTTPS certificate prepared for https://${LanAddress}:4174/ (CA valid until $($authority.NotAfter.ToString('yyyy-MM-dd')))"
} finally {
  if ($certificate) { $certificate.Dispose() }
  if ($authority) { $authority.Dispose() }
  $serverKey.Dispose()
}
