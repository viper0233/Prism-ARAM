@echo off
setlocal
powershell.exe -NoProfile -NonInteractive -Command "$ErrorActionPreference='Stop'; try { $me=[Security.Principal.WindowsIdentity]::GetCurrent(); $name='PrismARAM-Update-'+$me.User.Value; $old=Get-ScheduledTask -TaskName $name -TaskPath '\' -ErrorAction SilentlyContinue; if($old){ if($old.Description -ne 'Prism ARAM - public statistics only'){throw 'This task does not belong to Prism.'}; Unregister-ScheduledTask -TaskName $name -TaskPath '\' -Confirm:$false; Write-Host 'Daily task removed.' } else {Write-Host 'No Prism daily task was found.'} } catch {Write-Host $_.Exception.Message;exit 1}"
set "PRISM_RC=%ERRORLEVEL%"
pause
exit /b %PRISM_RC%
