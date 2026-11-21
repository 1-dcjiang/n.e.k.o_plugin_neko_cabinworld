"""Test bootstrap: isolate pure core tests from the host plugin SDK."""

from __future__ import annotations

import sys
import types
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

plugin_module = types.ModuleType("plugin")
plugin_module.__path__ = []
sys.modules.setdefault("plugin", plugin_module)

sdk_module = types.ModuleType("plugin.sdk")
sdk_module.__path__ = []
sys.modules.setdefault("plugin.sdk", sdk_module)

sdk_plugin = types.ModuleType("plugin.sdk.plugin")


class Ok:
    def __init__(self, value=None):
        self.value = value


class Err:
    def __init__(self, error=None):
        self.error = error


class SdkError(Exception):
    pass


class NekoPluginBase:
    def __init__(self, ctx=None):
        self.ctx = ctx
        self.config_dir = ROOT


def _decorator(**_kwargs):
    def decorate(fn):
        return fn
    return decorate


sdk_plugin.Ok = Ok
sdk_plugin.Err = Err
sdk_plugin.SdkError = SdkError
sdk_plugin.NekoPluginBase = NekoPluginBase
sdk_plugin.neko_plugin = lambda cls: cls
sdk_plugin.lifecycle = _decorator
sdk_plugin.plugin_entry = _decorator
sdk_plugin.llm_tool = _decorator
sdk_plugin.ui = types.SimpleNamespace(context=_decorator)
sys.modules.setdefault("plugin.sdk.plugin", sdk_plugin)

plugins_module = types.ModuleType("plugin.plugins")
plugins_module.__path__ = []
sys.modules.setdefault("plugin.plugins", plugins_module)

cabin_module = types.ModuleType("plugin.plugins.neko_cabinworld")
cabin_module.__path__ = [str(ROOT)]
sys.modules.setdefault("plugin.plugins.neko_cabinworld", cabin_module)
