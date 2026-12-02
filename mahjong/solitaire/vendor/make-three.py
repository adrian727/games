#!/usr/bin/env python3
"""Turn the three.js npm package's ES modules into one classic script, three.js, that sets window.THREE.

Module scripts don't load from file://, and the games here are plain files with no build step, so the
library is kept as one ordinary script. Usage (from this folder):
    npm pack three && tar xzf three-*.tgz      # gives ./package
    python3 make-three.py package > three.js
It takes build/three.core.js and build/three.module.js (the WebGL renderer) and
examples/jsm/geometries/RoundedBoxGeometry.js, and rewrites their import and export lines.
"""
import re, sys, json

root = sys.argv[1]
def read(p): return open(f'{root}/{p}', encoding='utf-8').read()

def names(clause):
    """'A, B as C' -> [(local, exported)]"""
    out = []
    for part in clause.replace('\n', ' ').split(','):
        part = part.strip()
        if not part: continue
        m = re.fullmatch(r'(\S+)\s+as\s+(\S+)', part)
        out.append((m.group(1), m.group(2)) if m else (part, part))
    return out

EXPORT = re.compile(r'^export\s*\{([^}]*)\}\s*;?\s*$', re.M)
REEXPORT = re.compile(r'^export\s*\{([^}]*)\}\s*from\s*[\'"][^\'"]+[\'"]\s*;?\s*$', re.M)
IMPORT = re.compile(r'^import\s*\{([^}]*)\}\s*from\s*[\'"][^\'"]+[\'"]\s*;?\s*$', re.M)

def module(src, source_obj):
    """Wrap one module as a function of its imports' object; returns code for an expression."""
    pre, ret = [], []
    for m in IMPORT.finditer(src):
        pre.append('const { ' + ', '.join(f'{a}: {b}' if a != b else a for a, b in names(m.group(1))) + f' }} = {source_obj};')
    for m in REEXPORT.finditer(src):
        ret += [f'{b}: {source_obj}.{a}' for a, b in names(m.group(1))]
    src = REEXPORT.sub('', src)
    for m in EXPORT.finditer(src):
        ret += [f'{b}: {a}' for a, b in names(m.group(1))]
    src = IMPORT.sub('', EXPORT.sub('', src))
    if re.search(r'^\s*(import|export)\b', src, re.M):
        sys.exit('an import or export line was not converted')
    return '(function () {\n' + '\n'.join(pre) + '\n' + src + '\nreturn { ' + ', '.join(ret) + ' };\n})()'

version = json.loads(read('package.json'))['version']
print(f'/* three.js {version}, https://threejs.org/ (MIT licence, see LICENSE). Made from the npm package by make-three.py: '
      'build/three.core.js, build/three.module.js and examples/jsm/geometries/RoundedBoxGeometry.js as one classic script. */')
print('(function () {\n\'use strict\';')
print('const __core = ' + module(read('build/three.core.js'), '{}') + ';')
print('const THREE = Object.assign({}, __core, ' + module(read('build/three.module.js'), '__core') + ');')
print('Object.assign(THREE, ' + module(read('examples/jsm/geometries/RoundedBoxGeometry.js'), 'THREE') + ');')
print('window.THREE = THREE;\n})();')
