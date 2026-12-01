# -*- coding: utf-8 -*-
"""
Proxy script to invoke scripts/generate_dossier.py
"""
import subprocess
import sys
import os

script_path = os.path.join(os.path.dirname(__file__), "generate_dossier.py")
res = subprocess.run([sys.executable, script_path])
sys.exit(res.returncode)
