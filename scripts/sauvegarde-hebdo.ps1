# =====================================================================
# Carte Memoire - Sauvegarde automatique, chaque semaine
#
# Lance par la tache planifiee Windows « Carte Memoire - sauvegarde » (dimanche 20 h ;
# si l'ordinateur etait eteint, a la connexion suivante). Fait la meme chose que
#   node scripts/backup.mjs
# et garde ce que le script affiche dans un journal :
#   Documents\Carte-Memoire-sauvegardes\journaux\AAAA-MM-JJ_HHhMM.txt
# Les journaux de plus de 60 jours sont effaces, comme les sauvegardes.
# En cas d'echec, une fenetre le signale (avec le chemin du journal).
#
# Recreer la tache (PowerShell, une seule fois) :
#   $action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument '-NoProfile -ExecutionPolicy Bypass -WindowStyle Minimized -File "C:\dev\carte-memoire\scripts\sauvegarde-hebdo.ps1"'
#   $trigger = New-ScheduledTaskTrigger -Weekly -DaysOfWeek Sunday -At 20:00
#   $settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -ExecutionTimeLimit (New-TimeSpan -Hours 3) -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
#   Register-ScheduledTask -TaskName 'Carte Memoire - sauvegarde' -Action $action -Trigger $trigger -Settings $settings
# La supprimer :
#   Unregister-ScheduledTask -TaskName 'Carte Memoire - sauvegarde'
# =====================================================================

$ErrorActionPreference = 'Continue'
$root = Split-Path -Parent $PSScriptRoot
$journaux = Join-Path ([Environment]::GetFolderPath('MyDocuments')) 'Carte-Memoire-sauvegardes\journaux'
New-Item -ItemType Directory -Force $journaux | Out-Null
$journal = Join-Path $journaux ((Get-Date -Format 'yyyy-MM-dd_HH\hmm') + '.txt')

# cmd garde la sortie de node telle quelle (UTF-8), messages d'erreur compris
Set-Location $root
cmd /c "node scripts\backup.mjs > `"$journal`" 2>&1"
$code = $LASTEXITCODE

Get-ChildItem $journaux -Filter '*.txt' | Where-Object { $_.LastWriteTime -lt (Get-Date).AddDays(-60) } | Remove-Item -Force

if ($code -ne 0) {
  $message = "La sauvegarde de Carte Memoire a echoue.`n`nLe detail est dans :`n$journal`n`nTu peux la relancer a la main : node scripts/backup.mjs"
  (New-Object -ComObject WScript.Shell).Popup($message, 0, 'Carte Memoire - sauvegarde', 48) | Out-Null
}
exit $code
