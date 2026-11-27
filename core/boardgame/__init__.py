"""Self-contained board-game rule adapters."""

from __future__ import annotations

from . import chess, gomoku, xiangqi

BOARDS = {
    "gomoku": gomoku,
    "xiangqi": xiangqi,
    "chess": chess,
}

__all__ = ["BOARDS"]
