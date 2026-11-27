"""Stable extension points for residents and future visitor support."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Protocol, runtime_checkable


@dataclass(frozen=True)
class ResidentProfile:
    actor: str
    name: str
    room: str


@runtime_checkable
class ResidentAdapter(Protocol):
    api_version: int

    def list_residents(self) -> list[ResidentProfile]: ...

    def get_resident(self, actor: str) -> ResidentProfile | None: ...


@runtime_checkable
class VisitorAdapter(Protocol):
    """Reserved interface for the later invite/visit feature."""

    api_version: int

    def capabilities(self) -> dict[str, Any]: ...

    def invite(self, owner: str, guest: str, room: str = "") -> dict[str, Any]: ...

    def leave(self, actor: str) -> dict[str, Any]: ...


class SingleResidentAdapter:
    """Current production model: one primary catgirl, no visitor gameplay."""

    api_version = 1

    def __init__(self, actor: str = "neko", name: str = "猫娘") -> None:
        self._profile = ResidentProfile(actor=actor, name=name, room="home")

    def list_residents(self) -> list[ResidentProfile]:
        return [self._profile]

    def get_resident(self, actor: str) -> ResidentProfile | None:
        return self._profile if actor == self._profile.actor else None

    @staticmethod
    def capabilities() -> dict[str, Any]:
        return {"supported": True, "version": 1, "mode": "single"}


class ReservedVisitorAdapter:
    """Explicit adapter boundary; visitor gameplay stays off until implemented."""

    api_version = 1

    @staticmethod
    def capabilities() -> dict[str, Any]:
        return {
            "supported": False,
            "version": 1,
            "reason": "访客与邀请玩法尚未启用",
        }

    @staticmethod
    def invite(owner: str, guest: str, room: str = "") -> dict[str, Any]:
        return {
            "ok": False,
            "supported": False,
            "error": "visitor_adapter_not_enabled",
        }

    @staticmethod
    def leave(actor: str) -> dict[str, Any]:
        return {
            "ok": False,
            "supported": False,
            "error": "visitor_adapter_not_enabled",
        }
