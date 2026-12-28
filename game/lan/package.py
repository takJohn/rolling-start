"""Run from game/ after npm run offline and npm run build:lan.
python3 lan/package.py <official Node archive directory> <output directory>
"""
from pathlib import Path
import hashlib, json, shutil, sys, tarfile, tempfile, zipfile

archives,output=map(Path,sys.argv[1:])
output.mkdir(parents=True,exist_ok=True)
version=json.loads(Path('package.json').read_text())['version']
runtime='node-v22.24.0-'
checks={
    'darwin-arm64.tar.gz':'3c50870c74752340f1413be9b5005f1b1d71dbbe8e1a890a9425568614a75b5b',
    'darwin-x64.tar.gz':'c31d8e8e0312aa534472f9bbc08745cc00df11ec32038a29a52c34a486478741',
    'win-x64.zip':'4263b6f719b291ceec663d4416100e745429f3981e76eb97d362409e635e3366'
}
for suffix,expected in checks.items():
    if hashlib.sha256((archives/(runtime+suffix)).read_bytes()).hexdigest()!=expected:
        raise ValueError('Incorrect Node archive '+suffix)
for file in ['RollingStart.html','RollingStart-LAN/game/index.html']:
    if 'v'+version+' ' not in Path(file).read_text():
        raise ValueError('Rebuild '+file)

def pack(platform,root):
    mac=platform=='Mac'
    launcher='Start LAN.command' if mac else 'Start LAN.cmd'
    engine=root/'runtime'
    engine.mkdir()
    if mac:
        for arch in ['arm64','x64']:
            name=runtime+'darwin-'+arch
            with tarfile.open(archives/(name+'.tar.gz')) as src:
                binary=engine/('node-'+arch)
                binary.write_bytes(src.extractfile(name+'/bin/node').read())
                binary.chmod(0o755)
                (engine/'LICENSE.txt').write_bytes(src.extractfile(name+'/LICENSE').read())
        (root/launcher).write_text("""#!/bin/zsh
cd "${0:A:h}" || exit 1
arch=x64
if [[ "$(uname -m)" == arm64 ]]; then arch=arm64; fi
"./runtime/node-$arch" host.mjs --open || read "?Press Return to close."
""")
        (root/launcher).chmod(0o755)
    else:
        name=runtime+'win-x64'
        with zipfile.ZipFile(archives/(name+'.zip')) as src:
            (engine/'node.exe').write_bytes(src.read(name+'/node.exe'))
            (engine/'LICENSE.txt').write_bytes(src.read(name+'/LICENSE'))
        (root/launcher).write_bytes(b'@echo off\r\npushd "%~dp0" || exit /b 1\r\n"runtime\\node.exe" host.mjs --open\r\nif errorlevel 1 pause\r\npopd\r\n')
    source=Path('RollingStart-LAN')
    for file in ['host.mjs','LICENSE','QR-LICENSE.txt']:
        shutil.copyfile(source/file,root/file)
    shutil.copytree(source/'game',root/'game')
    shutil.copyfile('RollingStart.html',root/'RollingStart.html')
    notes=(source/'README.txt').read_text()
    (root/'README.txt').write_text(f"""ROLLING START v{version}    /    {platform}
Extract the whole ZIP first. Keep the files and folders together.

SOLO AND SPLIT SCREEN
Open RollingStart.html in your browser. No connection required.

LAN MULTIPLAYER
Double-click {launcher} on one computer.
The included Node.js runtime runs the host. Guests need only a browser.
"""+notes[notes.index('Keep the terminal open.'):])
    target=output/f'RollingStart-LAN-{platform}-v{version}.zip'
    with zipfile.ZipFile(target,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
        for f in sorted(root.rglob('*')):
            if f.is_file():z.write(f,f.relative_to(root.parent))
    with zipfile.ZipFile(target) as z:
        if z.testzip():raise ValueError('Corrupt ZIP')
    print(target,target.stat().st_size,hashlib.sha256(target.read_bytes()).hexdigest(),flush=True)

for platform in ['Windows-x64','Mac']:
    with tempfile.TemporaryDirectory() as stage:
        root=Path(stage)/'Rolling Start'
        root.mkdir()
        pack(platform,root)
