param([string]$Src, [string]$Name, [string]$Hex = '#ffffff')
Add-Type -AssemblyName System.Drawing
$img = [System.Drawing.Image]::FromFile($Src)
$bmp = New-Object System.Drawing.Bitmap 1200, 750
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.InterpolationMode = 'HighQualityBicubic'; $g.SmoothingMode = 'HighQuality'; $g.PixelOffsetMode = 'HighQuality'
$g.Clear([System.Drawing.ColorTranslator]::FromHtml($Hex))
$s = [Math]::Max(1200 / $img.Width, 750 / $img.Height)
$w = [int]($img.Width * $s); $h = [int]($img.Height * $s)
$g.DrawImage($img, [int]((1200 - $w) / 2), 0, $w, $h)
$g.Dispose(); $img.Dispose()
$bmp.Save("C:\dev\Portfolio-Altahhan\thumbs\$Name.png", [System.Drawing.Imaging.ImageFormat]::Png); $bmp.Dispose()
