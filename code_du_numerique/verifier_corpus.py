#!/usr/bin/env python3
"""Contrôles structurels locaux du corpus Code du numérique. Standard library only."""
from __future__ import annotations
import json
import re
import sys
from collections import Counter
from pathlib import Path

BASE = Path(__file__).resolve().parent
JSONL = BASE / "articles.jsonl"
ART_DIR = BASE / "articles"
BOOKS = BASE / "livres"


def fail(message: str) -> None:
    print(f"ERREUR: {message}")
    raise SystemExit(1)


def main() -> int:
    records = []
    try:
        for line_no, line in enumerate(JSONL.read_text(encoding="utf-8").splitlines(), 1):
            if not line.strip():
                continue
            try:
                record = json.loads(line)
            except json.JSONDecodeError as exc:
                fail(f"JSONL ligne {line_no}: {exc}")
            if not isinstance(record.get("numero"), int) or not isinstance(record.get("texte"), str):
                fail(f"JSONL ligne {line_no}: champs numero/texte invalides")
            records.append(record)
    except OSError as exc:
        fail(f"Lecture JSONL impossible: {exc}")

    if not records:
        fail("aucun enregistrement trouvé")
    nums = Counter(r["numero"] for r in records)
    paths = [r.get("fichier") for r in records]
    if len(paths) != len(set(paths)):
        fail("chemins de fiches dupliqués dans le JSONL")

    for r in records:
        if not r.get("fichier"):
            fail(f"article {r['numero']}: chemin absent")
        p = BASE / r["fichier"]
        if not p.is_file():
            fail(f"fichier manquant: {p.relative_to(BASE)}")
        content = p.read_text(encoding="utf-8")
        if r["texte"].strip() not in content:
            fail(f"corps Markdown différent du JSONL pour {r['fichier']}")

    a317 = [r for r in records if r["numero"] == 317]
    a318 = [r for r in records if r["numero"] == 318]
    if len(a317) != 1 or len(a318) != 1:
        fail("il faut exactement une fiche pour chacun des articles 317 et 318")
    if "Les prestataires de services de confiance qualifiés font l’objet, au moins tous les vingt-quatre (24) mois" in a317[0]["texte"]:
        fail("le corps de l’article 318 est encore fusionné dans l’article 317")
    if "au moins tous les vingt-quatre (24) mois" not in a318[0]["texte"]:
        fail("le texte attendu de l’article 318 est absent")

    expected_status = {121, 125, 464}
    for n in expected_status:
        found = [r for r in records if r["numero"] == n]
        if len(found) != 1 or found[0].get("version_juridique") != "consolidation_non_officielle_2021":
            fail(f"article {n}: statut de consolidation manquant")
        if not any("2020-35" in x for x in found[0].get("modifie_par", [])):
            fail(f"article {n}: référence à la loi 2020-35 absente")

    old_terms = [
        re.compile(r"\bministre\s+des\s+communications\s+électroniques\s+et\s+de\s+la\s+poste\b", re.I),
        re.compile(r"\bministre\s+chargé\s+des\s+communications\s+électroniques\s+et\s+de\s+la\s+poste\b", re.I),
    ]
    residual = []
    for r in records:
        for pattern in old_terms:
            if pattern.search(r["texte"]):
                residual.append(r["numero"])
                break
    if residual:
        fail(f"ancienne dénomination ministérielle toujours présente dans les fiches: {sorted(set(residual))}")

    book = next(BOOKS.glob("livre-4-*.md"), None)
    if not book:
        fail("Livre III introuvable")
    book_text = book.read_text(encoding="utf-8")
    if not (book_text.find("## Article 317") < book_text.find("## Article 318") < book_text.find("## Article 319")):
        fail("ordre des articles 317-319 incorrect ou article 318 absent du Livre III")

    print(f"OK: {len(records)} fiches; {len(nums)} numéros distincts; {len(paths)} chemins uniques.")
    print(f"INFO: doublons de numérotation: {[n for n, c in nums.items() if c > 1] or 'aucun'}")
    print(f"INFO: numéros absents entre 1 et {max(nums)}: {[n for n in range(1, max(nums)+1) if n not in nums]}")
    print("INFO: les doublons/lacunes de numérotation sont des alertes de source, pas des corrections automatiques.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
