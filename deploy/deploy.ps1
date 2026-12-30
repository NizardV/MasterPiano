# Envoie le site sur le serveur. Les fichiers ne sont mis en place qu'une fois le transfert complet.
$ErrorActionPreference = 'Stop'
$dir = '/var/www/masterpiano'

function Assert-Success($message) { if ($LASTEXITCODE -ne 0) { throw $message } }

Push-Location (Join-Path $PSScriptRoot '..')
try {
    ssh vps "rm -rf $dir/.new && mkdir -p $dir/.new $dir/fonts"
    Assert-Success "La préparation a échoué."
    scp -r index.html app.js style.css fonts "vps:$dir/.new/"
    Assert-Success "Le transfert a échoué."
    ssh vps "cd $dir && chmod -R u=rwX,go=rX .new && mv .new/fonts/* fonts/ && mv .new/style.css .new/app.js . && mv .new/index.html . && rm -r .new"
    Assert-Success "La mise en place a échoué."
    Write-Output 'MasterPiano est en ligne : https://piano.nizard.dev'
}
finally { Pop-Location }
