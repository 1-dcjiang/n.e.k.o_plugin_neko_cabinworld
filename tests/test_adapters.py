from __future__ import annotations

from core.adapters import ReservedVisitorAdapter, SingleResidentAdapter


def test_single_resident_adapter_has_stable_primary_identity():
    adapter = SingleResidentAdapter(actor="yui", name="YUI")
    residents = adapter.list_residents()
    assert [item.actor for item in residents] == ["yui"]
    assert adapter.get_resident("yui").name == "YUI"
    assert adapter.get_resident("other") is None


def test_visitor_adapter_is_reserved_but_callable():
    caps = ReservedVisitorAdapter.capabilities()
    assert caps["supported"] is False
    assert ReservedVisitorAdapter.invite("neko", "guest")["error"] == (
        "visitor_adapter_not_enabled"
    )
