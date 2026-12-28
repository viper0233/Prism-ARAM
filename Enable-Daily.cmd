@echo off
setlocal
echo Prism - optional daily statistics check at 12:30 local time
echo This task runs as the current user. It requires Node.js 22 or newer.
echo Keep the extracted folder in place. Run Disable-Daily.cmd to remove it.
set "PRISM_DAILY=%~dp0src\daily.cjs"
powershell.exe -NoProfile -NonInteractive -Command "$ErrorActionPreference='Stop'; try { if(!(Test-Path -LiteralPath $env:PRISM_DAILY -PathType Leaf)){throw 'Extract the entire zip first.'}; $exe=(Get-Command node.exe -CommandType Application -ErrorAction Stop | Select-Object -First 1).Source; $ver=(& $exe --version); if(!$ver -or [int]($ver.TrimStart('v').Split('.')[0]) -lt 22){throw 'Node.js 22 or later is required for this task only.'}; $me=[Security.Principal.WindowsIdentity]::GetCurrent(); $name='PrismARAM-Update-'+$me.User.Value; $tag='Prism ARAM - public statistics only'; $old=Get-ScheduledTask -TaskName $name -TaskPath '\' -ErrorAction SilentlyContinue; if($old -and $old.Description -ne $tag){throw 'Task name is already taken.'}; $job=New-ScheduledTaskAction -Execute $exe -Argument ([string][char]34+$env:PRISM_DAILY+[char]34); $when=New-ScheduledTaskTrigger -Daily -At ([DateTime]::Today.AddHours(12).AddMinutes(30)); $who=New-ScheduledTaskPrincipal -UserId $me.Name -LogonType Interactive -RunLevel Limited; $settings=New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Minutes 6) -RestartCount 2 -RestartInterval (New-TimeSpan -Minutes 30) -MultipleInstances IgnoreNew; Register-ScheduledTask -TaskName $name -TaskPath '\' -Description $tag -Action $job -Principal $who -Settings $settings -Trigger $when -Force | Out-Null; Write-Host 'Enabled successfully. Daily at 12:30 when signed in.' } catch { Write-Host $_.Exception.Message; Write-Host 'Not enabled. Daily in-app updates still work without this task.'; exit 1 }"
set "PRISM_RC=%ERRORLEVEL%"
pause
exit /b %PRISM_RC%
