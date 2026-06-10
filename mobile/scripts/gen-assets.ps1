# Generates branded PNG assets for the Nutshell app (icon, adaptive icon, splash, favicon).
# Pure System.Drawing so it runs on Windows with no extra deps.
# Re-run after tweaking the palette in src/theme.ts.

Add-Type -AssemblyName System.Drawing

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$assets = Join-Path $root "assets"
New-Item -ItemType Directory -Force -Path $assets | Out-Null

# Palette (mirrors src/theme.ts)
$cream   = [System.Drawing.ColorTranslator]::FromHtml("#f7f1e8")
$brown   = [System.Drawing.ColorTranslator]::FromHtml("#8b5e2b")
$brownHi = [System.Drawing.ColorTranslator]::FromHtml("#a8703a")
$accent  = [System.Drawing.ColorTranslator]::FromHtml("#c98a3b")

function New-CashewPath {
    param([single]$cx, [single]$cy, [single]$scale, [single]$rotDeg)
    # Normalized cashew (kidney) silhouette, x:-1..1 y:-0.7..0.7
    $pts = @(
        @(-0.92, 0.08),   # left tip
        @(-0.62,-0.66), @(0.62,-0.66), @(0.92, 0.08),   # top convex edge
        @(0.66, 0.62), @(0.22, 0.10), @(0.00, 0.34),    # bottom-right + into notch
        @(-0.22, 0.62), @(-0.66, 0.46), @(-0.92, 0.08)  # bottom-left back to tip
    )
    $path = New-Object System.Drawing.Drawing2D.GraphicsPath
    $rad = [Math]::PI * $rotDeg / 180.0
    $cos = [Math]::Cos($rad); $sin = [Math]::Sin($rad)
    $tp = foreach ($p in $pts) {
        $x = $p[0] * $scale; $y = $p[1] * $scale
        $rx = $x * $cos - $y * $sin; $ry = $x * $sin + $y * $cos
        New-Object System.Drawing.PointF (($cx + $rx), ($cy + $ry))
    }
    # tp[0] start; then 3 beziers of 3 pts each
    $path.AddBezier($tp[0], $tp[1], $tp[2], $tp[3]) | Out-Null
    $path.AddBezier($tp[3], $tp[4], $tp[5], $tp[6]) | Out-Null
    $path.AddBezier($tp[6], $tp[7], $tp[8], $tp[9]) | Out-Null
    $path.CloseFigure()
    return $path
}

function Save-Icon {
    param([int]$size, [string]$file, [System.Drawing.Color]$bg, [single]$cashewScale, [bool]$transparentBg, [bool]$rounded)
    $bmp = New-Object System.Drawing.Bitmap($size, $size)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic

    if ($transparentBg) {
        $g.Clear([System.Drawing.Color]::Transparent)
    } elseif ($rounded) {
        $g.Clear([System.Drawing.Color]::Transparent)
        $r = [int]($size * 0.22)
        $rp = New-Object System.Drawing.Drawing2D.GraphicsPath
        $rp.AddArc(0, 0, 2*$r, 2*$r, 180, 90) | Out-Null
        $rp.AddArc($size-2*$r, 0, 2*$r, 2*$r, 270, 90) | Out-Null
        $rp.AddArc($size-2*$r, $size-2*$r, 2*$r, 2*$r, 0, 90) | Out-Null
        $rp.AddArc(0, $size-2*$r, 2*$r, 2*$r, 90, 90) | Out-Null
        $rp.CloseFigure()
        $brush = New-Object System.Drawing.SolidBrush($bg)
        $g.FillPath($brush, $rp); $brush.Dispose(); $rp.Dispose()
    } else {
        $g.Clear($bg)
    }

    $cx = $size / 2.0; $cy = $size / 2.0
    $s = $size * $cashewScale
    # Soft drop shadow
    $shadow = New-CashewPath -cx ($cx + $size*0.012) -cy ($cy + $size*0.02) -scale $s -rotDeg -22
    $sb = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(40, 31, 27, 22))
    $g.FillPath($sb, $shadow); $sb.Dispose(); $shadow.Dispose()

    # Cashew body with vertical gradient
    $body = New-CashewPath -cx $cx -cy $cy -scale $s -rotDeg -22
    $bounds = $body.GetBounds()
    $grad = New-Object System.Drawing.Drawing2D.LinearGradientBrush($bounds, $accent, $brown, 70.0)
    $g.FillPath($grad, $body)
    # subtle highlight ridge
    $pen = New-Object System.Drawing.Pen($brownHi, [single]($size*0.012))
    $g.DrawPath($pen, $body)
    $pen.Dispose(); $grad.Dispose(); $body.Dispose()

    $g.Dispose()
    $bmp.Save((Join-Path $assets $file), [System.Drawing.Imaging.ImageFormat]::Png)
    $bmp.Dispose()
    Write-Host "wrote $file ($size x $size)"
}

function Save-Splash {
    param([int]$w, [int]$h, [string]$file)
    $bmp = New-Object System.Drawing.Bitmap($w, $h)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.Clear($cream)
    $cx = $w / 2.0; $cy = $h / 2.0
    $s = [Math]::Min($w, $h) * 0.34
    $shadow = New-CashewPath -cx ($cx + $w*0.006) -cy ($cy + $h*0.008) -scale $s -rotDeg -22
    $sb = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(35, 31, 27, 22))
    $g.FillPath($sb, $shadow); $sb.Dispose(); $shadow.Dispose()
    $body = New-CashewPath -cx $cx -cy $cy -scale $s -rotDeg -22
    $bounds = $body.GetBounds()
    $grad = New-Object System.Drawing.Drawing2D.LinearGradientBrush($bounds, $accent, $brown, 70.0)
    $g.FillPath($grad, $body); $grad.Dispose(); $body.Dispose()
    # Wordmark
    $font = New-Object System.Drawing.Font("Segoe UI Semibold", [single]($w*0.052), [System.Drawing.FontStyle]::Bold)
    $fmt = New-Object System.Drawing.StringFormat
    $fmt.Alignment = [System.Drawing.StringAlignment]::Center
    $tb = New-Object System.Drawing.SolidBrush($brown)
    $g.DrawString("Nutshell", $font, $tb, $cx, ($cy + $s*0.95), $fmt)
    $tb.Dispose(); $font.Dispose()
    $g.Dispose()
    $bmp.Save((Join-Path $assets $file), [System.Drawing.Imaging.ImageFormat]::Png)
    $bmp.Dispose()
    Write-Host "wrote $file ($w x $h)"
}

Save-Icon -size 1024 -file "icon.png"          -bg $cream -cashewScale 0.34 -transparentBg $false -rounded $false
Save-Icon -size 1024 -file "adaptive-icon.png" -bg ([System.Drawing.Color]::Transparent) -cashewScale 0.30 -transparentBg $true -rounded $false
Save-Icon -size 196  -file "favicon.png"       -bg $cream -cashewScale 0.36 -transparentBg $false -rounded $false
Save-Splash -w 1284 -h 1284 -file "splash.png"

Write-Host "All assets generated in $assets"
