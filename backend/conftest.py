import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "openhome.settings")

import django
django.setup()

pytest_plugins = ["pytest_django"]