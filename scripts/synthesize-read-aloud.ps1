# Speaks each { "text", "out" } in a UTF-8 JSON list to an MP3, using a zh-TW
# voice already installed in Windows. Offline: no text leaves this computer.
# Called by scripts/generate-read-aloud-clips.js. Needs Windows PowerShell 5.1.
param([Parameter(Mandatory)][string]$ListPath, [string]$Voice = "Microsoft Yating", [int]$Bitrate = 64000)
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Runtime.WindowsRuntime
[void][Windows.Media.SpeechSynthesis.SpeechSynthesizer, Windows.Media.SpeechSynthesis, ContentType = WindowsRuntime]
[void][Windows.Media.Transcoding.MediaTranscoder, Windows.Media.Transcoding, ContentType = WindowsRuntime]
[void][Windows.Media.MediaProperties.MediaEncodingProfile, Windows.Media.MediaProperties, ContentType = WindowsRuntime]
[void][Windows.Storage.Streams.InMemoryRandomAccessStream, Windows.Storage.Streams, ContentType = WindowsRuntime]

$methods = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq "AsTask" -and $_.GetParameters().Count -eq 1 }
$asTaskOperation = $methods | Where-Object { $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' } | Select-Object -First 1
$asTaskProgress = $methods | Where-Object { $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncActionWithProgress`1' } | Select-Object -First 1
function Wait-Operation($operation, [Type]$type) { $t = $asTaskOperation.MakeGenericMethod($type).Invoke($null, @($operation)); $t.Wait(); $t.Result }
function Wait-Progress($action) { $t = $asTaskProgress.MakeGenericMethod([double]).Invoke($null, @($action)); $t.Wait() }

$synth = New-Object Windows.Media.SpeechSynthesis.SpeechSynthesizer
$chosen = [Windows.Media.SpeechSynthesis.SpeechSynthesizer]::AllVoices | Where-Object { $_.DisplayName -eq $Voice } | Select-Object -First 1
if (-not $chosen) { throw "Voice not installed: $Voice" }
$synth.Voice = $chosen

$items = [IO.File]::ReadAllText($ListPath, [Text.Encoding]::UTF8) | ConvertFrom-Json
foreach ($item in $items) {
  $wav = Wait-Operation ($synth.SynthesizeTextToStreamAsync($item.text)) ([Windows.Media.SpeechSynthesis.SpeechSynthesisStream])
  $mp3 = New-Object Windows.Storage.Streams.InMemoryRandomAccessStream
  $encoding = [Windows.Media.MediaProperties.MediaEncodingProfile]::CreateMp3([Windows.Media.MediaProperties.AudioEncodingQuality]::Medium)
  $encoding.Audio.ChannelCount = 1
  $encoding.Audio.SampleRate = 44100
  $encoding.Audio.Bitrate = $Bitrate
  $transcoder = New-Object Windows.Media.Transcoding.MediaTranscoder
  $prepared = Wait-Operation ($transcoder.PrepareStreamTranscodeAsync($wav, $mp3, $encoding)) ([Windows.Media.Transcoding.PrepareTranscodeResult])
  if (-not $prepared.CanTranscode) { throw "Cannot encode '$($item.text)': $($prepared.FailureReason)" }
  Wait-Progress ($prepared.TranscodeAsync())
  $mp3.Seek(0)
  $stream = [System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($mp3)
  $file = [IO.File]::Create($item.out)
  try { $stream.CopyTo($file) } finally { $file.Dispose(); $stream.Dispose() }
}
"$($items.Count) clips written with $Voice"
