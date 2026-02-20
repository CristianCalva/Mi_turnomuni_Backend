Param(
  [int]$Index = 855
)

$shell = New-Object -ComObject Shell.Application
$rb = $shell.Namespace(0xA)
$it = $rb.Items().Item($Index)
if (-not $it) {
  Write-Output "NOT_FOUND"
  exit 0
}

$restored = $false
$verbs = $it.Verbs()
for ($j = 0; $j -lt $verbs.Count; $j++) {
  $v = $verbs.Item($j)
  $name = $v.Name
  Write-Output ("VERB|{0}" -f $name)
  if ($name -match 'rest|Rest|Restaurar|Restore') {
    try {
      $v.DoIt()
      $restored = $true
      Write-Output ("RESTORED_BY_VERB|{0}" -f $name)
      break
    } catch {
      Write-Output ("VERB_INVOKE_FAILED|{0}" -f $name)
    }
  }
}

if (-not $restored) {
  try {
    $it.InvokeVerb()
    Write-Output 'RESTORED_BY_INVOKEVERB'
  } catch {
    Write-Output 'RESTORE_FAILED'
  }
}
