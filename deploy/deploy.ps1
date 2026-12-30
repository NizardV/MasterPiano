# Envoie index.html sur le serveur. La page est remplacée d'un coup, une fois le transfert complet.
$ErrorActionPreference = 'Stop'
$page = Join-Path $PSScriptRoot '..\index.html'
$dir = '/var/www/masterpiano'

scp $page "vps:$dir/index.html.new"
if ($LASTEXITCODE -ne 0) { throw 'Le transfert a échoué.' }
ssh vps "chmod 644 $dir/index.html.new && mv $dir/index.html.new $dir/index.html"
if ($LASTEXITCODE -ne 0) { throw 'La mise en place a échoué.' }
Write-Output 'MasterPiano est à jour.'
