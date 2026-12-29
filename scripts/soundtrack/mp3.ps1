# Wandelt soundtrack\wav\*.wav in MP3 (192 kbit/s) um, mit dem Encoder von Windows.
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime]
$null = [Windows.Media.Transcoding.MediaTranscoder, Windows.Media, ContentType = WindowsRuntime]
$null = [Windows.Media.MediaProperties.MediaEncodingProfile, Windows.Media, ContentType = WindowsRuntime]
$ext = [System.WindowsRuntimeSystemExtensions].GetMethods()
$op = ($ext | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]
$act = ($ext | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncActionWithProgress`1' })[0]
function Wait-Op($o, $t) { $k = $op.MakeGenericMethod($t).Invoke($null, @($o)); $k.Wait(); $k.Result }
$root = Join-Path (Get-Location) 'soundtrack'
$null = New-Item -ItemType Directory -Force (Join-Path $root 'mp3')
$folder = Wait-Op ([Windows.Storage.StorageFolder]::GetFolderFromPathAsync((Join-Path $root 'mp3'))) ([Windows.Storage.StorageFolder])
foreach ($f in Get-ChildItem (Join-Path $root 'wav') -Filter *.wav) {
  $src = Wait-Op ([Windows.Storage.StorageFile]::GetFileFromPathAsync($f.FullName)) ([Windows.Storage.StorageFile])
  $dst = Wait-Op ($folder.CreateFileAsync($f.BaseName + '.mp3', [Windows.Storage.CreationCollisionOption]::ReplaceExisting)) ([Windows.Storage.StorageFile])
  $profile = [Windows.Media.MediaProperties.MediaEncodingProfile]::CreateMp3([Windows.Media.MediaProperties.AudioEncodingQuality]::High)
  $job = Wait-Op ((New-Object Windows.Media.Transcoding.MediaTranscoder).PrepareFileTranscodeAsync($src, $dst, $profile)) ([Windows.Media.Transcoding.PrepareTranscodeResult])
  if (-not $job.CanTranscode) { Write-Output "$($f.Name): $($job.FailureReason)"; continue }
  $act.MakeGenericMethod([double]).Invoke($null, @($job.TranscodeAsync())).Wait()
  Write-Output "$($f.BaseName).mp3 $([math]::Round((Get-Item (Join-Path $root ('mp3\' + $f.BaseName + '.mp3'))).Length / 1MB, 1)) MB"
}
