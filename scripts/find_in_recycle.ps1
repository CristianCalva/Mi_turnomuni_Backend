# Busca archivos cuyo nombre o ubicación original mencionen ".env" en la Papelera de reciclaje
$shell = New-Object -ComObject Shell.Application
$rb = $shell.Namespace(0xA)
$items = $rb.Items()
for ($i = 0; $i -lt $items.Count; $i++) {
  $it = $items.Item($i)
  $name = $it.Name
  $orig = $rb.GetDetailsOf($it, 1)
  if ($name -eq '.env' -or $name -like '*.env' -or $orig -like '*\\.env*' -or $orig -like '*.env*') {
    Write-Output ("MATCH|Index={0}|Name={1}|Original={2}" -f $i, $name, $orig)
  }
}
