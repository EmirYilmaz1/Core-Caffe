// What the panel asks Windows for: pictures from the disk or the clipboard, voice
// typing, and a picture of the café. Mods have no call for these, so each one runs a short PowerShell script.
//
// The scripts are plain ASCII and arrive on the standard input, which needs no quoting
// and no change of the execution policy. They get their words from the environment.

import { t } from './language.js';

const POWERSHELL = ['powershell.exe', '-NoLogo', '-NoProfile', '-STA', '-WindowStyle', 'Hidden', '-Command', '& ([ScriptBlock]::Create([Console]::In.ReadToEnd()))'];

const COMMON = `
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
$types = '.png', '.jpg', '.jpeg', '.gif', '.webp'

# A small copy to show in the panel. Nothing if Windows cannot read the picture.
function Get-Small($path) {
  $image = $null; $small = $null; $pen = $null
  try {
    $image = [System.Drawing.Image]::FromFile($path)
    if ($image.PropertyIdList -contains 274) {
      switch ($image.GetPropertyItem(274).Value[0]) {
        3 { $image.RotateFlip('Rotate180FlipNone') }
        6 { $image.RotateFlip('Rotate90FlipNone') }
        8 { $image.RotateFlip('Rotate270FlipNone') }
      }
    }
    foreach ($side in 200, 120, 70) {
      $scale = [Math]::Min(1.0, $side / [Math]::Max($image.Width, $image.Height))
      $wide = [int][Math]::Max(1.0, $image.Width * $scale)
      $high = [int][Math]::Max(1.0, $image.Height * $scale)
      $small = New-Object System.Drawing.Bitmap $wide, $high
      $pen = [System.Drawing.Graphics]::FromImage($small)
      $pen.InterpolationMode = 'HighQualityBicubic'
      $pen.DrawImage($image, 0, 0, $wide, $high)
      $bytes = New-Object System.IO.MemoryStream
      $small.Save($bytes, [System.Drawing.Imaging.ImageFormat]::Png)
      $pen.Dispose(); $small.Dispose()
      if ($bytes.Length -le 80000) { return @{ png = [Convert]::ToBase64String($bytes.ToArray()); width = $wide; height = $high } }
    }
  } catch { } finally { if ($image) { $image.Dispose() } }
  return @{ png = ''; width = 0; height = 0 }
}
function Write-Photos($paths) {
  $all = @(foreach ($path in $paths) {
    $small = Get-Small $path
    @{ path = $path; name = [System.IO.Path]::GetFileName($path); png = $small.png; width = $small.width; height = $small.height }
  })
  [Console]::Out.Write((ConvertTo-Json -Compress -InputObject $all))
}
`;

// The window belongs to an invisible one that stays on top, or it would open behind the app.
const PICK = `${COMMON}
$owner = New-Object System.Windows.Forms.Form
$owner.TopMost = $true; $owner.ShowInTaskbar = $false; $owner.Opacity = 0; $owner.StartPosition = 'CenterScreen'
$owner.Show(); $owner.Activate()
$dialog = New-Object System.Windows.Forms.OpenFileDialog
$dialog.Title = $env:CORE_CAFFE_TITLE
$dialog.Filter = $env:CORE_CAFFE_KIND + '|' + (($types | ForEach-Object { '*' + $_ }) -join ';')
$dialog.Multiselect = $true
$paths = @()
if ($dialog.ShowDialog($owner) -eq 'OK') { $paths = @($dialog.FileNames | Select-Object -First ([int]$env:CORE_CAFFE_MOST)) }
$owner.Close()
Write-Photos $paths
`;

// A copied picture has no file yet. Files that were copied in the Explorer do.
const PASTE = `${COMMON}
$paths = @()
$image = [System.Windows.Forms.Clipboard]::GetImage()
if ([System.Windows.Forms.Clipboard]::ContainsFileDropList()) {
  $paths = @([System.Windows.Forms.Clipboard]::GetFileDropList() | Where-Object { $types -contains [System.IO.Path]::GetExtension($_).ToLowerInvariant() } | Select-Object -First ([int]$env:CORE_CAFFE_MOST))
} elseif ($image) {
  $folder = Join-Path ([System.IO.Path]::GetTempPath()) 'core-caffe'
  [void][System.IO.Directory]::CreateDirectory($folder)
  $path = Join-Path $folder ('pano-' + (Get-Date -Format 'yyyyMMdd-HHmmss-fff') + '.png')
  $image.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
  $paths = @($path)
}
Write-Photos $paths
`;

// Win+H opens the voice typing of Windows, which writes where the cursor is.
const DICTATE = `
$ErrorActionPreference = 'Stop'
Add-Type -Namespace CoreCaffe -Name Keys -MemberDefinition '[DllImport("user32.dll")] public static extern void keybd_event(byte key, byte scan, uint flags, UIntPtr extra);'
Start-Sleep -Milliseconds 150
foreach ($press in @(0x5B, 0), @(0x48, 0), @(0x48, 2), @(0x5B, 2)) { [CoreCaffe.Keys]::keybd_event($press[0], 0, $press[1], [UIntPtr]::Zero) }
`;

// The browser that comes with Windows draws the page without a window, with a profile of
// its own that is gone afterwards. It may keep a strip at the bottom for itself, so its
// window is higher than the page, and the picture is cut out of it.
const CAPTURE = `${COMMON}
$places = $env:ProgramFiles, [Environment]::GetEnvironmentVariable('ProgramFiles(x86)'), $env:LOCALAPPDATA
$browser = foreach ($name in 'Microsoft\\Edge\\Application\\msedge.exe', 'Google\\Chrome\\Application\\chrome.exe') {
  foreach ($place in $places) { if ($place) { $path = Join-Path $place $name; if (Test-Path -LiteralPath $path) { $path } } }
}
if (-not $browser) { throw 'Microsoft Edge or Google Chrome is missing' }
$work = Join-Path ([System.IO.Path]::GetTempPath()) ('core-caffe-' + [Guid]::NewGuid().ToString('N'))
$whole = $null; $picture = $null
try {
  [void][System.IO.Directory]::CreateDirectory($work)
  $shot = Join-Path $work 'shot.png'
  $wide = [int]$env:CORE_CAFFE_WIDE; $high = [int]$env:CORE_CAFFE_HIGH
  $process = Start-Process -FilePath @($browser)[0] -PassThru -WindowStyle Hidden -ArgumentList @(
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check', '--disable-extensions',
    '--disable-sync', '--disable-background-networking', '--disable-component-update', '--force-device-scale-factor=2',
    ('--window-size=' + $wide + ',' + ($high + 200)), ('--user-data-dir="' + (Join-Path $work 'profile') + '"'),
    ('--screenshot="' + $shot + '"'), ('"' + ([Uri]$env:CORE_CAFFE_PAGE).AbsoluteUri + '"'))
  if (-not $process.WaitForExit(40000)) { $process.Kill(); throw 'The browser took too long' }
  for ($i = 0; $i -lt 50 -and -not (Test-Path -LiteralPath $shot); $i++) { Start-Sleep -Milliseconds 200 }
  if (-not (Test-Path -LiteralPath $shot)) { throw 'The browser made no picture' }
  $whole = [System.Drawing.Bitmap]::FromFile($shot)
  $picture = $whole.Clone((New-Object System.Drawing.Rectangle 0, 0, ([Math]::Min($whole.Width, 2 * $wide)), ([Math]::Min($whole.Height, 2 * $high))), [System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
  $folder = Join-Path ([Environment]::GetFolderPath('MyPictures')) 'Core Caffe'
  [void][System.IO.Directory]::CreateDirectory($folder)
  $path = Join-Path $folder ('cafe-' + (Get-Date -Format 'yyyyMMdd-HHmmss') + '.png')
  $picture.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
  try { [System.Windows.Forms.Clipboard]::SetImage($picture) } catch { }
  [Console]::Out.Write($path)
} finally {
  if ($picture) { $picture.Dispose() }
  if ($whole) { $whole.Dispose() }
  Remove-Item -LiteralPath $env:CORE_CAFFE_PAGE -Force -ErrorAction SilentlyContinue
  for ($i = 0; $i -lt 10 -and (Test-Path -LiteralPath $work); $i++) { Remove-Item -LiteralPath $work -Recurse -Force -ErrorAction SilentlyContinue; Start-Sleep -Milliseconds 200 }
}
`;

async function run($, script, env = {}, timeoutMs = 30000) {
  const { exitCode, stdout, stderr } = await $.process.run(POWERSHELL, { stdin: script, env, timeoutMs });
  if (exitCode !== 0) throw new Error(stderr.trim().split('\n')[0] || `PowerShell ${exitCode}`);
  return stdout;
}

/** @typedef {{ path: string, name: string, png: string, width: number, height: number }} Photo */
/** @returns {Photo[]} */
const photos = (text) => JSON.parse(text.trim() || '[]');

/** Lets the user choose up to `most` pictures. None if they change their mind. */
export async function pick($, most) {
  const env = { CORE_CAFFE_TITLE: t('Choose photos'), CORE_CAFFE_KIND: t('Photos'), CORE_CAFFE_MOST: `${most}` };
  return photos(await run($, PICK, env, 10 * 60 * 1000));
}

/** The picture on the clipboard, or the picture files that were copied. */
export async function paste($, most) {
  return photos(await run($, PASTE, { CORE_CAFFE_MOST: `${most}` }));
}

/** Takes a picture of a page, saves it with the user's pictures, and copies it. @returns where it is */
export async function capture($, page, [wide, high]) {
  const path = `${await $.env.get('TEMP')}\\core-caffe-${await $.clock.now()}.html`;
  await $.fs.write(path, page);
  return (await run($, CAPTURE, { CORE_CAFFE_PAGE: path, CORE_CAFFE_WIDE: `${wide}`, CORE_CAFFE_HIGH: `${high}` }, 90 * 1000)).trim();
}

export async function dictate($) {
  await run($, DICTATE);
}

/** Only where the panel, the files and the microphone are on the same Windows computer. */
export async function isHere($) {
  const { platform, isHosted, isWorkspaceRemote } = await $.session.info();
  return platform === 'windows' && !isHosted && !isWorkspaceRemote;
}
