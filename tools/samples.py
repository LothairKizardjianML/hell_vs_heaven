"""Fetches the recorded instruments that tools/orchestra.py plays.

    python3 tools/samples.py [folder]

About 1.7 GB of real players, one note per file, from three free libraries,
each pinned to one commit. They stay on the computer (`samples/` is not in the
repository): the game only ships the finished recordings.
"""

import json
import subprocess
import sys
import urllib.parse
from pathlib import Path

SSO = 'Sonatina Symphonic Orchestra/Samples/'
DRUMS = 'VSCO 1 Percussion/drums/'

LIBRARIES = {
    # Creative Commons Sampling Plus 1.0
    'sso': ('peastman/sso', '825e240e', [SSO + f for f in (
        'Horns', 'Horn', 'Trombones', 'Bass Trombone', 'Trumpets', 'Tuba',
        '1st Violins', '2nd Violins', 'Violas', 'Celli', 'Basses', 'Cello',
        'Chorus', 'Percussion', 'Harp', 'Flutes', 'Oboes', 'Clarinets', 'Bassoons',
        'Violin', 'Flute', 'Cor Anglais', 'Bass Clarinet', 'Contrabassoon', 'Celeste',
        'Crotales')]),
    # CC0
    'vsco': ('sgossner/VSCO-2-CE', '44030090', [
        'Brass/F Horn/sus', 'Brass/F Horn/stac', 'Brass/Tenor Trombone/sus',
        'Brass/Tenor Trombone/stac', 'Brass/Tuba/sus', 'Brass/Tuba/stac',
        'Percussion/Timpani', 'Percussion/Timpani/Rolls', DRUMS + 'bass',
        DRUMS + 'other/ethnic/giant', DRUMS + 'other/ethnic/giant/mallet',
        DRUMS + 'other/ethnic/giant/sticks', DRUMS + 'tenor/tenor_lower',
        DRUMS + 'tenor/tenor_higher', 'VSCO 1 Percussion/varWood/log_drum', 'VSCO 1 Percussion/varMetal/Cymbals/clash',
        'VSCO 1 Percussion/varMetal/Cymbals/susp', 'Strings/Cello Section/susvib',
        'Strings/Cello Section/spic', 'Strings/Solo Contrabass/SusVib',
        'Strings/Solo Contrabass/Spic', 'Strings/Violin Section/susVib',
        'Strings/Violin Section/Spic', 'Strings/Viola Section/susvib',
        'Strings/Viola Section/spic']),
    # CC0
    'vcsl': ('sgossner/VCSL', '2a79b53b', [
        'Idiophones/Struck Idiophones/Anvil', 'Idiophones/Struck Idiophones/Gong 1',
        'Idiophones/Struck Idiophones/Tubular Bells 1',
        'Idiophones/Struck Idiophones/Woodblock', 'Idiophones/Struck Idiophones/Slit Drum',
        'Membranophones/Struck Membranophones/Bass Drum 2',
        'Membranophones/Struck Membranophones/Frame Drum',
        'Membranophones/Struck Membranophones/Timpani 2/Hit',
        'Aerophones/Edge-blown Aerophones/Pipe Organ/Loud',
        'Aerophones/Edge-blown Aerophones/Pipe Organ/Loud Pedal']),
}


def ask(url):
    """Curl brings the certificates that some Pythons lack."""
    return json.loads(subprocess.run(['curl', '-sS', '--fail', url], check=True,
                                     capture_output=True).stdout)


def main():
    root = Path(sys.argv[1] if len(sys.argv) > 1 else 'samples')
    jobs = []
    for name, (repo, commit, folders) in LIBRARIES.items():
        sha = ask(f'https://api.github.com/repos/{repo}/commits/{commit}')['sha']
        tree = ask(f'https://api.github.com/repos/{repo}/git/trees/{sha}?recursive=1')['tree']
        for f in tree:
            folder, _, file = f['path'].rpartition('/')
            if folder not in folders or not file.lower().endswith(('.wav', '.flac')):
                continue
            to = root / name / folder.removeprefix(SSO) / file
            if to.exists() and to.stat().st_size == f['size']:
                continue
            to.parent.mkdir(parents=True, exist_ok=True)
            url = f'https://raw.githubusercontent.com/{repo}/{sha}/' + urllib.parse.quote(f['path'])
            jobs.append((url, to, f['size']))
    print(len(jobs), 'files,', round(sum(j[2] for j in jobs) / 1e6), 'MB to fetch')
    if not jobs:
        return
    config = ''.join(f'url = "{u}"\noutput = "{t}"\n' for u, t, _ in jobs)
    subprocess.run(['curl', '-sS', '--fail', '--retry', '4', '--parallel', '--parallel-max', '12',
                    '--config', '-'], input=config.encode(), check=False)
    short = [str(t) for _, t, size in jobs if not t.exists() or t.stat().st_size != size]
    print('missing or cut short:', len(short), *short[:10])


main()
