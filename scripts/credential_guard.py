"""Small tracked-file check. Never echo a matching line."""
import re,subprocess,sys
from pathlib import Path
patterns=[rb'-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----',
          rb'\b(?:sk_live_|ghp_|github_pat_|xox[baprs]-)[A-Za-z0-9_-]{20,}',
          rb'postgres(?:ql)?://[^\s:@/]+:[^\s@]{8,}@[A-Za-z0-9.-]+\.(?:neon\.tech|supabase\.(?:co|com))']
files=subprocess.check_output(['git','ls-files','-z']).decode().split('\0')
bad=0
for name in filter(None,files):
 p=Path(name)
 if p.is_symlink() or not p.is_file():continue
 if (p.name.startswith('.env') and p.name!='.env.example') or any(re.search(r,p.read_bytes()) for r in patterns):
  bad+=1
if bad:sys.exit(f'Private review required for {bad} tracked files. Matches withheld.')
print('No common credential markers found in tracked files.')
