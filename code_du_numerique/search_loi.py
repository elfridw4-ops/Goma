"""Recherche locale dans les articles extraits du Code du numérique."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path


BASE_DIR = Path(__file__).resolve().parent
DEFAULT_SOURCE = BASE_DIR / "articles.jsonl"
REPORT_PATH = BASE_DIR / "rapport_verification.md"
DEFAULT_LIMIT = 8
CONTEXT_LENGTH = 220


def load_records(source: Path) -> list[dict]:
    records = []
    with source.open(encoding="utf-8") as corpus:
        for line_number, line in enumerate(corpus, start=1):
            if not line.strip():
                continue
            try:
                record = json.loads(line)
            except json.JSONDecodeError as exc:
                raise ValueError(f"JSON invalide à la ligne {line_number}: {exc}") from exc
            if not isinstance(record, dict):
                raise ValueError(f"Enregistrement non objet à la ligne {line_number}.")
            if not isinstance(record.get("numero"), int) or not isinstance(record.get("texte"), str):
                raise ValueError(f"Champs numero/texte invalides à la ligne {line_number}.")
            records.append(record)
    return records


def article_heading(record: dict) -> str:
    label = record.get("article", str(record["numero"]))
    title = record.get("intitule", "")
    return f"Article {label}" + (f" — {title}" if title else "")


def print_article(record: dict) -> None:
    print(article_heading(record))
    for key, label in (("livre", "Livre"), ("pages_imprimees", "Pages")):
        if record.get(key):
            print(f"{label} : {record[key]}")
    if record.get("fichier"):
        print(f"Fichier : {record['fichier']}")
    if record.get("version_juridique"):
        print(f"Statut juridique : {record['version_juridique']}")
    if record.get("modifie_par"):
        print("Modifié par : " + "; ".join(record["modifie_par"]))
    if record.get("note_extraction"):
        print("Note : " + record["note_extraction"])
    print()
    print(record["texte"])


def print_query_match(record: dict, query: str) -> None:
    text = record["texte"]
    position = text.casefold().find(query.casefold())
    start = max(0, position - CONTEXT_LENGTH // 2) if position >= 0 else 0
    end = (
        position + len(query) + CONTEXT_LENGTH // 2
        if position >= 0
        else CONTEXT_LENGTH
    )
    source = text[start:end]
    if start:
        source = "…" + source
    if end < len(text):
        source += "…"
    print(article_heading(record))
    if record.get("pages_imprimees"):
        print(f"Pages : {record['pages_imprimees']}")
    if record.get("version_juridique"):
        print(f"Statut juridique : {record['version_juridique']}")
    if record.get("modifie_par"):
        print("Modifié par : " + "; ".join(record["modifie_par"]))
    print(source.replace("\n", " "))
    print()


def main() -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    if hasattr(sys.stderr, "reconfigure"):
        sys.stderr.reconfigure(encoding="utf-8")

    parser = argparse.ArgumentParser(
        description="Recherche un article ou une expression dans le corpus local."
    )
    selection = parser.add_mutually_exclusive_group(required=True)
    selection.add_argument("--article", type=int, help="Numéro d'article à afficher")
    selection.add_argument("--query", help="Expression à rechercher, sans distinction de casse")
    parser.add_argument("--source", type=Path, default=DEFAULT_SOURCE, help="Fichier JSONL du corpus")
    parser.add_argument("--limit", type=int, default=DEFAULT_LIMIT, help="Nombre maximal de résultats")
    args = parser.parse_args()

    if args.article is not None and args.article < 1:
        parser.error("--article doit être un entier positif.")
    if args.limit < 1:
        parser.error("--limit doit être supérieur ou égal à 1.")

    try:
        records = load_records(args.source)
    except OSError as exc:
        print(f"Impossible de lire le corpus {args.source}: {exc}", file=sys.stderr)
        return 2
    except (UnicodeError, ValueError) as exc:
        print(f"Corpus invalide {args.source}: {exc}", file=sys.stderr)
        return 2

    if not records:
        print(f"Le corpus {args.source} ne contient aucun article.", file=sys.stderr)
        return 2

    print(
        "AVERTISSEMENT : corpus fondé sur la loi n° 2017-20 (2018), avec une "
        "consolidation non officielle et partielle de la loi n° 2020-35 (2021) "
        "pour les articles 121, 125, 464 et les substitutions terminologiques repérées. "
        "Les autres textes et actes d’application ne sont pas certifiés à jour. "
        "Consulte code_du_numerique/ETAT_JURIDIQUE_ET_SOURCES.md et le Journal officiel "
        "avant toute conclusion juridique.",
        file=sys.stderr,
    )
    if args.source.resolve() == DEFAULT_SOURCE.resolve() and REPORT_PATH.is_file():
        print(
            "Contrôle de couverture : consulte code_du_numerique/rapport_verification.md.",
            file=sys.stderr,
        )

    if args.article is not None:
        matches = [record for record in records if record["numero"] == args.article]
        if not matches:
            print(
                f"Article {args.article} absent du corpus disponible ; "
                "cela ne prouve pas son absence du texte officiel.",
                file=sys.stderr,
            )
            return 1
        if len(matches) > 1:
            print(
                f"AVERTISSEMENT : {len(matches)} entrées portent le numéro "
                f"{args.article} dans le corpus.",
                file=sys.stderr,
            )
        for index, record in enumerate(matches):
            if index:
                print("\n" + "=" * 72 + "\n")
            print_article(record)
        return 0

    query = args.query.strip()
    if not query:
        parser.error("--query ne peut pas être vide.")
    matches = [
        record
        for record in records
        if query.casefold() in article_heading(record).casefold()
        or query.casefold() in record["texte"].casefold()
    ]
    if not matches:
        print(
            "Aucune occurrence dans le corpus disponible ; "
            "cela ne prouve pas que le sujet est absent du texte officiel.",
            file=sys.stderr,
        )
        return 1

    print(f"{len(matches)} article(s) trouvé(s) ; affichage limité à {args.limit} résultat(s).\n")
    for record in matches[: args.limit]:
        print_query_match(record, query)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
