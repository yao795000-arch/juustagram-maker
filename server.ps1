param(
    [int]$Port = 8080,
    [string]$BindHost = "127.0.0.1",
    [switch]$OpenBrowser
)

$ErrorActionPreference = "Stop"

$RootDir = [System.IO.Path]::GetFullPath($PSScriptRoot)
$NormalizedRoot = $RootDir.TrimEnd([System.IO.Path]::DirectorySeparatorChar) + [System.IO.Path]::DirectorySeparatorChar
$ServerUrl = "http://$($BindHost):$Port/"

$MimeTypes = @{
    ".html"  = "text/html; charset=utf-8"
    ".htm"   = "text/html; charset=utf-8"
    ".css"   = "text/css; charset=utf-8"
    ".js"    = "application/javascript; charset=utf-8"
    ".mjs"   = "application/javascript; charset=utf-8"
    ".json"  = "application/json; charset=utf-8"
    ".png"   = "image/png"
    ".jpg"   = "image/jpeg"
    ".jpeg"  = "image/jpeg"
    ".gif"   = "image/gif"
    ".webp"  = "image/webp"
    ".svg"   = "image/svg+xml; charset=utf-8"
    ".ico"   = "image/x-icon"
    ".woff2" = "font/woff2"
    ".woff"  = "font/woff"
    ".ttf"   = "font/ttf"
    ".txt"   = "text/plain; charset=utf-8"
    ".md"    = "text/markdown; charset=utf-8"
}

function Test-AlreadyRunning {
    try {
        $ProgressPreference = 'SilentlyContinue'
        $resp = Invoke-WebRequest -Uri $ServerUrl -UseBasicParsing -TimeoutSec 2 -ErrorAction Stop
        if ($resp.StatusCode -eq 200 -and $resp.Content -match "JUUSTAGRAM") {
            return $true
        }
    } catch {}
    return $false
}

function Open-UrlInBrowser {
    if (-not $OpenBrowser) { return }
    try {
        Start-Process $ServerUrl
    } catch {
        Write-Host "[WARN] Unable to open browser automatically. Please visit: $ServerUrl" -ForegroundColor Yellow
    }
}

function Resolve-StaticFile {
    param([string]$RawPath)

    $PathOnly = ($RawPath -split '\?')[0]
    $DecodedPath = [System.Uri]::UnescapeDataString($PathOnly)
    if ([string]::IsNullOrWhiteSpace($DecodedPath) -or $DecodedPath -eq "/") {
        $DecodedPath = "/index.html"
    }

    $RelativePath = $DecodedPath.TrimStart("/").Replace("/", [System.IO.Path]::DirectorySeparatorChar)
    $CandidatePath = [System.IO.Path]::GetFullPath([System.IO.Path]::Combine($RootDir, $RelativePath))

    $IsInsideRoot = $CandidatePath.StartsWith($NormalizedRoot, [System.StringComparison]::OrdinalIgnoreCase) -or
                    $CandidatePath.Equals($RootDir, [System.StringComparison]::OrdinalIgnoreCase)

    if (-not $IsInsideRoot) {
        return @{ Status = 403; Reason = "Forbidden"; ContentType = "text/plain; charset=utf-8"; Bytes = [System.Text.Encoding]::UTF8.GetBytes("403 Forbidden") }
    }

    if (Test-Path -LiteralPath $CandidatePath -PathType Container) {
        $CandidatePath = Join-Path $CandidatePath "index.html"
    }

    if (Test-Path -LiteralPath $CandidatePath -PathType Leaf) {
        $Ext = [System.IO.Path]::GetExtension($CandidatePath).ToLowerInvariant()
        $ContentType = if ($MimeTypes.ContainsKey($Ext)) { $MimeTypes[$Ext] } else { "application/octet-stream" }
        $Bytes = [System.IO.File]::ReadAllBytes($CandidatePath)
        return @{ Status = 200; Reason = "OK"; ContentType = $ContentType; Bytes = $Bytes }
    }

    return @{ Status = 404; Reason = "Not Found"; ContentType = "text/plain; charset=utf-8"; Bytes = [System.Text.Encoding]::UTF8.GetBytes("404 Not Found: $DecodedPath") }
}

function Start-HttpListenerServer {
    $Listener = New-Object System.Net.HttpListener
    $Listener.Prefixes.Add($ServerUrl)
    $Listener.Start()

    Write-Host "========================================================" -ForegroundColor Cyan
    Write-Host "  Azur Lane Juustagram Maker Server Running (HttpListener)" -ForegroundColor Cyan
    Write-Host "  URL : $ServerUrl" -ForegroundColor Green
    Write-Host "  Root: $RootDir" -ForegroundColor Gray
    Write-Host "  Press Ctrl+C to stop." -ForegroundColor Yellow
    Write-Host "========================================================" -ForegroundColor Cyan

    Open-UrlInBrowser

    try {
        while ($Listener.IsListening) {
            $ContextTask = $Listener.GetContextAsync()
            while (-not $ContextTask.AsyncWaitHandle.WaitOne(200)) { }
            $Context = $ContextTask.GetAwaiter().GetResult()
            $Request = $Context.Request
            $Response = $Context.Response
            try {
                $Res = Resolve-StaticFile -RawPath $Request.Url.AbsolutePath
                $Response.StatusCode = $Res.Status
                $Response.ContentType = $Res.ContentType
                $Response.Headers.Add("Cache-Control", "no-cache, no-store, must-revalidate")
                $Response.Headers.Add("Pragma", "no-cache")
                $Response.Headers.Add("Expires", "0")
                $Response.ContentLength64 = $Res.Bytes.Length
                if ($Request.HttpMethod -ne "HEAD" -and $Res.Bytes.Length -gt 0) {
                    $Response.OutputStream.Write($Res.Bytes, 0, $Res.Bytes.Length)
                }
            } catch {
                try {
                    $Response.StatusCode = 500
                    $ErrBytes = [System.Text.Encoding]::UTF8.GetBytes("500 Internal Server Error")
                    $Response.ContentType = "text/plain; charset=utf-8"
                    $Response.ContentLength64 = $ErrBytes.Length
                    $Response.OutputStream.Write($ErrBytes, 0, $ErrBytes.Length)
                } catch {}
            } finally {
                try { $Response.OutputStream.Close() } catch {}
                try { $Response.Close() } catch {}
            }
        }
    } finally {
        if ($Listener.IsListening) { $Listener.Stop() }
        $Listener.Close()
    }
}

function Start-TcpFallbackServer {
    $IpAddr = [System.Net.IPAddress]::Parse($BindHost)
    $TcpListener = New-Object System.Net.Sockets.TcpListener($IpAddr, $Port)
    $TcpListener.Start()

    Write-Host "========================================================" -ForegroundColor Cyan
    Write-Host "  Azur Lane Juustagram Maker Server Running (TCP HTTP)" -ForegroundColor Cyan
    Write-Host "  URL : $ServerUrl" -ForegroundColor Green
    Write-Host "  Root: $RootDir" -ForegroundColor Gray
    Write-Host "  Press Ctrl+C to stop." -ForegroundColor Yellow
    Write-Host "========================================================" -ForegroundColor Cyan

    Open-UrlInBrowser

    try {
        while ($true) {
            if (-not $TcpListener.Pending()) {
                Start-Sleep -Milliseconds 30
                continue
            }
            $Client = $TcpListener.AcceptTcpClient()
            try {
                $Client.ReceiveTimeout = 3000
                $Client.SendTimeout = 5000
                $Stream = $Client.GetStream()
                $Reader = New-Object System.IO.StreamReader($Stream, [System.Text.Encoding]::ASCII, $false, 1024, $true)
                $RequestLine = $Reader.ReadLine()
                if ([string]::IsNullOrWhiteSpace($RequestLine)) { continue }

                while ($true) {
                    $HeaderLine = $Reader.ReadLine()
                    if ([string]::IsNullOrEmpty($HeaderLine)) { break }
                }

                $Parts = $RequestLine.Split(" ")
                $Method = if ($Parts.Length -ge 1) { $Parts[0].ToUpperInvariant() } else { "GET" }
                $RawPath = if ($Parts.Length -ge 2) { $Parts[1] } else { "/" }

                $Res = Resolve-StaticFile -RawPath $RawPath
                $HeaderText = "HTTP/1.1 $($Res.Status) $($Res.Reason)`r`n" +
                              "Content-Type: $($Res.ContentType)`r`n" +
                              "Content-Length: $($Res.Bytes.Length)`r`n" +
                              "Cache-Control: no-cache, no-store, must-revalidate`r`n" +
                              "Connection: close`r`n`r`n"
                $HeaderBytes = [System.Text.Encoding]::ASCII.GetBytes($HeaderText)
                $Stream.Write($HeaderBytes, 0, $HeaderBytes.Length)
                if ($Method -ne "HEAD" -and $Res.Bytes.Length -gt 0) {
                    $Stream.Write($Res.Bytes, 0, $Res.Bytes.Length)
                }
                $Stream.Flush()
            } catch {
                # Ignore transient client disconnects
            } finally {
                try { $Client.Close() } catch {}
            }
        }
    } finally {
        $TcpListener.Stop()
    }
}

# If Juustagram Maker is already running on this port, just open the browser cleanly
if (Test-AlreadyRunning) {
    Write-Host "========================================================" -ForegroundColor Green
    Write-Host "  Azur Lane Juustagram Maker is ALREADY running!" -ForegroundColor Green
    Write-Host "  URL : $ServerUrl" -ForegroundColor Green
    Write-Host "========================================================" -ForegroundColor Green
    Open-UrlInBrowser
    exit 0
}

$UseFallback = $false
try {
    if (-not [System.Net.HttpListener]::IsSupported) {
        $UseFallback = $true
    }
} catch {
    $UseFallback = $true
}

if (-not $UseFallback) {
    try {
        Start-HttpListenerServer
    } catch {
        Write-Host "[INFO] HttpListener unavailable ($($_.Exception.Message)); switching to TCP HTTP server..." -ForegroundColor Yellow
        Start-TcpFallbackServer
    }
} else {
    Start-TcpFallbackServer
}
