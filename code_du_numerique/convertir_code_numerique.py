#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
convertir_code_numerique.py
===========================
Convertit le PDF du Code du numérique du Bénin (Loi n° 2017-20) en Markdown
exploitable par une IA de code :

  sortie/
    README.md               mode d'emploi + extrait à coller dans tes fichiers agentiques
    INDEX.md                livres / titres / chapitres -> articles (avec liens)
    SOMMAIRE.md             sommaire du PDF, nettoyé
    articles/article-0379.md   UN FICHIER PAR ARTICLE (métadonnées en tête)
    livres/livre-5-....md      un fichier par Livre (lecture continue)
    articles.jsonl          un article par ligne (usage programmatique)
    rapport_verification.md contrôles automatiques + points à relire à la main

Usage :
    py convertir_code_numerique.py code_du_numerique.pdf
    py convertir_code_numerique.py code_du_numerique.pdf -o sortie
    py convertir_code_numerique.py code_du_numerique.pdf --pages 340-360   # test rapide

Dépendance : pymupdf >= 2 (inclut le code de pymupdf4llm). Avec pymupdf 1.x,
installe aussi pymupdf4llm.  Le script ne fait AUCUN accès réseau.
"""

import argparse
import difflib
import json
import re
import sys
import time
from collections import Counter
from pathlib import Path

try:
    import pymupdf
    import pymupdf4llm
except ImportError:
    sys.exit("Module manquant. Installe :  py -m pip install pymupdf pymupdf4llm")

# --------------------------------------------------------------------------
# Constantes / expressions régulières
# --------------------------------------------------------------------------
OPEN, CLOSE = "\ue000", "\ue001"          # balises internes de pagination
SENT_RE = re.compile(OPEN + r"([^" + CLOSE + r"]*)" + CLOSE)

# En-tête répété en pied de chaque page du PDF (tolère les retours à la ligne)
HEADER_RE = re.compile(
    r"LOI\s+N\s*°\s*2017\s*-?\s*20\s+DU\s+20\s+AVRIL\s+2018\s+PORTANT\s+CODE\s+DU\s+"
    r"NUMERIQUE\s+EN\s+REPUBLIQUE\s+DU\s+BENIN",
    re.I,
)
LABEL_PAT = r"(\d+|[ivxlcdm]+)"
LABEL_LINE_RE = re.compile(r"^[ \t]*\**\[" + LABEL_PAT + r"\]\**[ \t]*$", re.M | re.I)

ORDINAL = (r"(PRELIMINAIRE|PREMIERE?|DEUXIEME|TROISIEME|QUATRIEME|CINQUIEME|SIXIEME|"
           r"SEPTIEME|HUITIEME|NEUVIEME|DIXIEME|[IVXL]+|\d+)")
HEAD_RE = re.compile(r"^\d*\s*(LIVRE|TITRE|CHAPITRE|SECTION|SOUS-SECTION)\s+" + ORDINAL + r"\b\s*(.*)$")
LEVELS = {"LIVRE": 1, "TITRE": 2, "CHAPITRE": 3, "SECTION": 4, "SOUS-SECTION": 5}
LEVEL_NAMES = {1: "livre", 2: "titre", 3: "chapitre", 4: "section", 5: "sous_section"}

ART_RE = re.compile(r"^Article\s*(\d+)\s*(er|ère|bis|ter|quater)?\s*[:：]?\s*(.*)$", re.I)
UPPER_LETTERS = r"[A-ZÀÂÄÉÈÊËÎÏÔÖÙÛÜÇŒ]"

SOURCE = "Loi n° 2017-20 du 20 avril 2018 portant Code du numérique en République du Bénin"


# --------------------------------------------------------------------------
# Utilitaires
# --------------------------------------------------------------------------
def write(path: Path, text: str):
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "w", encoding="utf-8", newline="\n") as f:   # \n partout, même sous Windows
        f.write(text)


def plain(line: str) -> str:
    """Ligne débarrassée du balisage Markdown (pour la détection uniquement)."""
    s = re.sub(r"</?sup>", "", line)
    s = re.sub(r"^\s*(?:#+|[-•])\s*", "", s)
    s = s.replace("*", "")
    return re.sub(r"\s+", " ", s).strip()


def tokens(s: str, lower: bool = True):
    s = re.sub(r"<[^>]+>", " ", s)
    return re.findall(r"[0-9]+|[A-Za-zÀ-ÿŒœ]+", s.lower() if lower else s)


def slug(s: str, n=50) -> str:
    s = s.lower()
    for a, b in (("é", "e"), ("è", "e"), ("ê", "e"), ("à", "a"), ("â", "a"), ("î", "i"),
                 ("ô", "o"), ("û", "u"), ("ù", "u"), ("ç", "c"), ("œ", "oe")):
        s = s.replace(a, b)
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")[:n]


# --------------------------------------------------------------------------
# 1. Extraction page par page
# --------------------------------------------------------------------------
def printed_label(page) -> str | None:
    """Numéro imprimé de la page, lu dans le pied de page ('[339]', '[xiii]')."""
    h = page.rect.height
    for b in page.get_text("blocks"):
        if b[1] < 0.8 * h:
            continue
        m = re.fullmatch(r"\[" + LABEL_PAT + r"\]", b[4].strip(), re.I)
        if m:
            return m.group(1)
    return None


def extract_pages(doc, first: int, last: int, batch: int = 25):
    """Retourne [(pdf_page, label_imprimé, texte_brut_markdown)] pour first..last (1-based)."""
    out = []
    t0 = time.time()
    for start in range(first, last + 1, batch):
        idx = list(range(start - 1, min(start - 1 + batch, last)))
        chunks = pymupdf4llm.to_markdown(doc, pages=idx, page_chunks=True,
                                         use_ocr=False, show_progress=False)
        for i, ch in zip(idx, chunks):
            page = doc[i]
            raw = ch["text"].replace("\r\n", "\n").replace("\r", "\n")
            out.append((i + 1, printed_label(page), raw))
        done = idx[-1] + 1 - first + 1
        print(f"  extraction : {done}/{last - first + 1} pages  ({time.time() - t0:.0f}s)", flush=True)
    return out


def eol_compounds(page):
    """Paires (début, fin) des mots composés coupés en fin de ligne dans la couche texte brute.
    Ex. 'sous-' / 'traitant'. Ce PDF vient de Word sans césure automatique : un tiret en fin de
    ligne est donc toujours un vrai trait d'union. pymupdf4llm (comme pdftotext) le supprime à tort
    et produit 'soustraitant', 'cidessus'... On le restaure."""
    lines = [l.rstrip() for l in page.get_text("text").split("\n")]
    pairs = []
    for a, b in zip(lines, lines[1:]):
        m = re.search(r"([A-Za-zÀ-ÿ’']+)-$", a)
        n = re.match(r"\s*([A-Za-zÀ-ÿ’']+)", b)
        if m and n:
            pairs.append((m.group(1), n.group(1)))
    return pairs


def build_vocab(doc) -> set:
    """Mots entiers (sans tiret) présents dans le PDF : sert à distinguer césure de syllabe et mot composé."""
    vocab = set()
    for page in doc:
        for w in page.get_text("words"):
            vocab.update(x.lower() for x in re.findall(r"[A-Za-zÀ-ÿŒœ’']+", w[4]) if "-" not in w[4])
    return vocab


def restore_hyphens(text: str, pairs, vocab=None):
    n = 0
    for a, b in pairs:
        if vocab is not None and (a + b).lower() in vocab:
            continue          # ex. 'confi-' / 'ance' : césure de syllabe, le mot collé existe ailleurs
        pat = r"(?<![A-Za-zÀ-ÿ])" + re.escape(a + b) + r"(?![A-Za-zÀ-ÿ])"
        text, k = re.subn(pat, f"{a}-{b}", text)
        n += k
        # variante : le tiret est gardé mais suivi d'une espace parasite ('sous- traitant')
        pat2 = r"(?<![A-Za-zÀ-ÿ])" + re.escape(a) + r"-[ \t]+(?=" + re.escape(b) + r")"
        text, k = re.subn(pat2, f"{a}-", text)
        n += k
    return text, n


def ref_text(page) -> str:
    """Texte brut de la page (couche texte du PDF), sans en-tête ni numéro de page."""
    ref = " ".join(w[4] for w in page.get_text("words"))
    ref = HEADER_RE.sub(" ", ref)
    ms = list(re.finditer(r"\[" + LABEL_PAT + r"\]", ref))
    if ms:
        ref = ref[:ms[-1].start()] + " " + ref[ms[-1].end():]
    return ref


def repair_missing_words(text: str, page, pno: int):
    """pymupdf4llm perd parfois un mot (ex. « le lien hypertexte » -> « le hypertexte », mot séparé par une
    grande espace de justification). On compare au texte brut du PDF et on réinsère le mot, UNIQUEMENT si
    l'endroit est sans ambiguïté (mot avant + mot après trouvés une seule fois). Chaque réparation est listée."""
    ref_o, md_l = tokens(ref_text(page), lower=False), tokens(text)
    ref_l = [x.lower() for x in ref_o]
    done, todo = [], []
    real_miss = Counter(ref_l) - Counter(md_l)          # mots réellement absents (indépendamment de l'ordre)
    for tag, i1, i2, j1, j2 in difflib.SequenceMatcher(None, ref_l, md_l, autojunk=False).get_opcodes():
        if tag != "delete":
            continue
        missing = ref_o[i1:i2]
        if not any(w.lower() in real_miss for w in missing):
            continue                                     # simple différence d'ordre de lecture, rien de perdu
        if i1 == 0 or i2 >= len(ref_l) or len(ref_l[i1 - 1]) < 2 or len(ref_l[i2]) < 2:
            todo.append(f"p.{pno} : mot(s) absent(s) {missing} (contexte insuffisant)")
            continue
        prev, nxt = ref_l[i1 - 1], ref_l[i2]
        pat = re.compile(r"(?<![A-Za-zÀ-ÿ0-9])(" + re.escape(prev) + r")([^A-Za-zÀ-ÿ0-9]+)(" + re.escape(nxt)
                         + r")(?![A-Za-zÀ-ÿ0-9])", re.I)
        found = pat.findall(text)
        if len(found) == 1:
            text = pat.sub(lambda m: m.group(1) + m.group(2) + " ".join(missing) + m.group(2) + m.group(3), text, count=1)
            done.append(f"p.{pno} : « {' '.join(missing)} » réinséré entre « {prev} » et « {nxt} »")
        else:
            todo.append(f"p.{pno} : mot(s) absent(s) {missing} entre « {prev} » et « {nxt} » ({len(found)} emplacements possibles)")
    return text, done, todo


def fix_split_bold(text: str, vocab: set, pno: int):
    """'**…de confi** ance :' -> '**…de confiance** :'. La balise de gras se ferme parfois au milieu d'un mot.
    Corrigé seulement si le mot recollé existe dans le PDF et que le fragment de gauche n'est pas un mot."""
    fixes = []

    def _f(m):
        left, right = m.group(1), m.group(2)
        if (left + right).lower() in vocab and left.lower() not in vocab:
            fixes.append(f"p.{pno} : gras coupé dans un mot, « {left}** {right} » -> « {left}{right}** »")
            return f"{left}{right}**"
        return m.group(0)
    text = re.sub(r"([A-Za-zÀ-ÿ]+)\*\*[ \t]+([a-zà-ÿ]+)\b", _f, text)
    return text, fixes


def clean_page(raw: str, label: str | None, page=None, vocab=None) -> tuple[str, str | None, int]:
    """Retire en-tête + numéro de page. Retourne (texte, label_trouvé_dans_le_texte, nb_tirets_restaurés)."""
    t = raw.replace("\xa0", " ")
    nfix = 0
    if page is not None:
        t, nfix = restore_hyphens(t, eol_compounds(page), vocab)
    t = HEADER_RE.sub("", t)
    # « …présent code. **Article 7** : Titre » : pymupdf4llm colle parfois l'en-tête au paragraphe précédent
    t = re.sub(r"(?<=[^\s\-•])[ \t]+(?=\*\*Article\s*\d+(?:\*\*<sup>|\*\*\s*:|\s*:\*\*))", "\n\n", t)
    found = None
    matches = list(LABEL_LINE_RE.finditer(t))
    if matches:
        m = matches[-1]                      # le pied de page est la dernière occurrence
        found = m.group(1)
        t = t[:m.start()] + t[m.end():]
    t = re.sub(r"[ \t]+\n", "\n", t)
    t = re.sub(r"\n{3,}", "\n\n", t)
    return t.strip(), found, nfix


def assemble(pages_clean):
    """Recolle les pages ; une phrase coupée par un saut de page est rejointe.
    Chaque page commence par une balise invisible (n° imprimé | n° page PDF)."""
    buf = ""
    n_join = 0
    for pdfp, label, text in pages_clean:
        tag = f"{OPEN}{label or '?'}|{pdfp}{CLOSE}"
        if buf and text and text[0].islower():          # suite d'une phrase coupée
            if re.search(r"[A-Za-zÀ-ÿ]-$", buf.rstrip()):   # 'sous-' | 'traitant' : on garde le trait d'union
                buf = buf.rstrip() + tag + text
            else:
                buf = buf.rstrip() + " " + tag + text
            n_join += 1
        else:
            buf += ("\n\n" if buf else "") + tag + text
    return buf, n_join


# --------------------------------------------------------------------------
# 2. Découpage hiérarchique + articles
# --------------------------------------------------------------------------
def fix_body(text: str):
    """Nettoyages légers du corps d'un article (aucune fusion de lignes : les listes restent intactes)."""
    t = re.sub(r"<sup>\**(.*?)\**</sup>", r"\1", text)
    t = re.sub(r"(?<=\S)[ \t]{2,}", " ", t)
    t = re.sub(r"\n{3,}", "\n\n", t)
    return t.strip(), 0


def parse(full_text: str):
    # lignes avec leur page courante
    items, page = [], ("?", "?")
    for line in full_text.split("\n"):
        for m in SENT_RE.finditer(line):
            lab, _, pdfp = m.group(1).partition("|")
            page = (lab, pdfp)
        items.append((page, SENT_RE.sub("", line)))

    hier = {name: None for name in LEVEL_NAMES.values()}
    articles, pre = [], []
    cur = None
    i = 0

    def finalize(last_page):
        nonlocal cur
        if cur is None:
            return
        cur["page_fin"], cur["pdf_fin"] = last_page
        body, nfix = fix_body("\n".join(cur.pop("lines")))
        cur["texte"], cur["fusions_puces"] = body, nfix
        articles.append(cur)
        cur = None

    while i < len(items):
        pg, raw = items[i]
        p = plain(raw)

        # --- en-tête de niveau (LIVRE / TITRE / CHAPITRE / SECTION) ---
        hm = HEAD_RE.match(p) if p and p == p.upper() else None
        if hm:
            finalize(pg)
            lvl = LEVELS[hm.group(1)]
            label = f"{hm.group(1)} {hm.group(2)}"
            parts = [hm.group(3)] if hm.group(3) else []
            j = i + 1
            while j < len(items) and len(parts) < 4:
                q = plain(items[j][1])
                if not q:
                    j += 1
                    continue
                if (q == q.upper() and re.search(UPPER_LETTERS + "{2}", q) and not HEAD_RE.match(q)
                        and not q.upper().startswith("ARTICLE") and len(q) < 160):
                    parts.append(q)
                    j += 1
                else:
                    break
            hier[LEVEL_NAMES[lvl]] = {"label": label, "intitule": " ".join(parts), "page": pg[0]}
            for k, name in LEVEL_NAMES.items():           # reset des niveaux inférieurs
                if k > lvl:
                    hier[name] = None
            i = j
            continue

        # --- en-tête d'article ---
        am = ART_RE.match(p)  # Le titre d’article peut être extrait sans balisage Markdown **...**.
        if am:
            finalize(pg)
            cur = {
                "numero": int(am.group(1)),
                "suffixe": (am.group(2) or "").lower(),
                "intitule": am.group(3).strip(),
                "hier": {k: (dict(v) if v else None) for k, v in hier.items()},
                "page_debut": pg[0], "pdf_debut": pg[1],
                "lines": [],
            }
            i += 1
            continue

        if cur is not None:
            cur["lines"].append(raw)
        else:
            pre.append(raw)
        i += 1

    finalize(items[-1][0] if items else ("?", "?"))
    return articles, "\n".join(pre).strip()


# --------------------------------------------------------------------------
# 3. Écriture des fichiers
# --------------------------------------------------------------------------
def art_label(a):
    n = a["numero"]
    return ("1er" if n == 1 and a["suffixe"] in ("", "er") else f"{n}{(' ' + a['suffixe']) if a['suffixe'] else ''}")


def fmt_level(h):
    if not h:
        return None
    return f"{h['label']} — {h['intitule']}" if h["intitule"] else h["label"]


def pages_str(a):
    return a["page_debut"] if a["page_debut"] == a["page_fin"] else f"{a['page_debut']}-{a['page_fin']}"


def write_outputs(articles, pre, sommaire, out: Path, stats):
    seen = Counter()
    for a in articles:
        base = f"article-{a['numero']:04d}" + (f"-{a['suffixe']}" if a["suffixe"] not in ("", "er") else "")
        seen[base] += 1
        a["fichier"] = f"articles/{base}" + (f"-doublon{seen[base]}" if seen[base] > 1 else "") + ".md"

    # un fichier par article
    for a in articles:
        meta = {
            "article": art_label(a),
            "intitule": a["intitule"],
            **{k: fmt_level(a["hier"][k]) for k in ("livre", "titre", "chapitre", "section", "sous_section")
               if a["hier"][k]},
            "pages_imprimees": str(pages_str(a)),
            "page_pdf_debut": a["pdf_debut"],
            "source": SOURCE,
        }
        front = "---\n" + "\n".join(f"{k}: {json.dumps(v, ensure_ascii=False)}" for k, v in meta.items()) + "\n---\n\n"
        title = f"# Article {art_label(a)}" + (f" : {a['intitule']}" if a["intitule"] else "")
        write(out / a["fichier"], front + title + "\n\n" + a["texte"] + "\n")

    # JSONL
    with open(out / "articles.jsonl", "w", encoding="utf-8", newline="\n") as f:
        for a in articles:
            rec = {
                "article": art_label(a), "numero": a["numero"], "intitule": a["intitule"],
                **{k: fmt_level(a["hier"][k]) for k in ("livre", "titre", "chapitre", "section", "sous_section")},
                "pages_imprimees": str(pages_str(a)), "page_pdf_debut": a["pdf_debut"],
                "fichier": a["fichier"], "texte": a["texte"],
            }
            f.write(json.dumps(rec, ensure_ascii=False) + "\n")

    # INDEX + livres (en suivant les changements de hiérarchie)
    index = ["# Code du numérique du Bénin — index des articles", "",
             f"_{SOURCE}_", "",
             "Un fichier par article dans `articles/`. Pages = numérotation imprimée du Code.", ""]
    livres, cur_livre, last_h = {}, None, {k: None for k in LEVEL_NAMES.values()}
    for a in articles:
        for lvl, name in LEVEL_NAMES.items():
            h = a["hier"][name]
            key = h["label"] + "|" + h["intitule"] if h else None
            if key != last_h[name] and h:
                hashes = "#" * (lvl + 1)
                index += ["", f"{hashes} {fmt_level(h)} (p. {h['page']})"]
                if name == "livre":
                    cur_livre = fmt_level(h)
                    livres[cur_livre] = [f"# {cur_livre}", ""]
                elif cur_livre:
                    livres[cur_livre] += [f"{'#' * lvl} {fmt_level(h)}", ""]
            last_h[name] = key
        index.append(f"- [Art. {art_label(a)}{' — ' + a['intitule'] if a['intitule'] else ''}]({a['fichier']}) · p. {pages_str(a)}")
        if cur_livre is None:
            cur_livre = "Avant le premier livre"
            livres[cur_livre] = [f"# {cur_livre}", ""]
        livres[cur_livre] += [f"## Article {art_label(a)}" + (f" : {a['intitule']}" if a["intitule"] else ""), "",
                              a["texte"], ""]
    write(out / "INDEX.md", "\n".join(index) + "\n")
    for n, (name, lines) in enumerate(livres.items(), 1):
        write(out / "livres" / f"livre-{n}-{slug(name)}.md", "\n".join(lines) + "\n")

    if sommaire:
        write(out / "SOMMAIRE.md", "# Sommaire (extrait du PDF, à titre indicatif)\n\n" + sommaire + "\n")
    if pre:
        write(out / "PREAMBULE.md", "# Texte précédant l'article 1\n\n" + pre + "\n")

    write(out / "README.md", README.format(source=SOURCE, n=len(articles), date=time.strftime("%Y-%m-%d")))


README = """# Code du numérique du Bénin — version Markdown

Source : {source}. Généré le {date} à partir du PDF ({n} entrées d’article détectées ; les doublons et lacunes doivent être contrôlés).

## Contenu
- `INDEX.md` : table des matières avec liens vers chaque article (commencer par là).
- `articles/article-XXXX.md` : un article par fichier, métadonnées (livre, titre, chapitre, pages) en tête.
- `livres/` : un fichier par Livre, pour lecture continue.
- `articles.jsonl` : un article par ligne, pour du traitement par script.
- `rapport_verification.md` : contrôles automatiques et points à relire à la main.

## À coller dans tes fichiers de direction agentique (CLAUDE.md / AGENTS.md…)
```
## Source juridique : Code du numérique (Bénin)
- Le texte de référence est dans `docs/code_du_numerique/` (un fichier par article ; `INDEX.md` pour naviguer).
- Avant d'affirmer quoi que ce soit sur un article, ouvre `articles/article-XXXX.md` et cite son numéro.
  Ne cite jamais le Code de mémoire.
- Si un article est introuvable ou semble tronqué, dis-le au lieu de deviner.
```

## Limites
- Ce convertisseur extrait le texte source de 2018. Après toute régénération, réapplique et recontrôle les textes modificatifs répertoriés dans `ETAT_JURIDIQUE_ET_SOURCES.md` ; ne publie pas directement la sortie comme droit en vigueur.
- Extraction automatique d'un PDF : relis à la main les articles que tu utilises pour une décision
  juridique ou une conformité (voir `rapport_verification.md`).
- Ce PDF date de 2018-2019 (métadonnées) : vérifie qu'il s'agit de la version en vigueur.
"""


# --------------------------------------------------------------------------
# 4. Vérifications
# --------------------------------------------------------------------------
def verify(doc, pages_clean, full_text, articles, pre, stats):
    rep = ["# Rapport de vérification", ""]
    body_pdf_pages = [p for p, _, _ in pages_clean]

    # (a) numérotation + recoupement avec la couche texte brute du PDF
    nums = [a["numero"] for a in articles]
    seen, dups = set(), []
    for n in nums:
        if n in seen:
            dups.append(n)
        seen.add(n)
    gaps = [n for n in range(min(nums), max(nums) + 1) if n not in seen] if nums else []
    order = [f"{x} → {y}" for x, y in zip(nums, nums[1:]) if y != x + 1]

    raw_all = "\n".join(doc[i - 1].get_text("text") for i in body_pdf_pages)
    raw_heads = Counter(int(m.group(1)) for m in
                        re.finditer(r"(?<![A-Za-zÀ-ÿ’'])Article\s*(\d+)\s*(?:er)?\s*:", raw_all))
    got = Counter(nums)
    only_raw = sorted(n for n in raw_heads if raw_heads[n] > got.get(n, 0))
    only_md = sorted(n for n in got if got[n] > raw_heads.get(n, 0))

    rep += ["## 1. Numérotation des articles", "",
            f"- Articles détectés : **{len(articles)}** (du n° {min(nums) if nums else '-'} au n° {max(nums) if nums else '-'})",
            f"- Numéros absents de la séquence : {gaps if gaps else 'aucun'}",
            f"- Numéros en double : {dups if dups else 'aucun'}",
            f"- Ruptures de séquence : {order if order else 'aucune'}",
            "",
            "Recoupement avec la couche texte brute du PDF (en-têtes « Article N : » lus directement dans le PDF) :",
            f"- En-têtes présents dans le PDF mais **non détectés** par le script (anomalie d'extraction, à corriger) : "
            f"**{only_raw if only_raw else 'aucun'}**",
            f"- En-têtes détectés par le script mais absents de la couche brute : {only_md if only_md else 'aucun'}",
            "- Donc : un numéro absent de la séquence **et** absent du PDF brut est une anomalie du PDF source "
            "(numérotation sautée ou répétée dans le texte officiel tel que fourni), pas de l'extraction.", ""]

    # (b) intégrité du découpage : aucun mot perdu entre texte assemblé et articles
    assembled = SENT_RE.sub("", full_text)
    uniq_heads = {}
    for a in articles:
        for h in a["hier"].values():
            if h:
                uniq_heads[(h["label"], h["intitule"], h["page"])] = 1
    heads = "\n".join(f"{l} {t}" for (l, t, _) in uniq_heads)
    rebuilt = pre + "\n" + heads + "\n" + "\n".join(
        (f"Article {art_label(a)} {a['intitule']}\n" + a["texte"]) for a in articles)
    ca, cb = Counter(tokens(assembled)), Counter(tokens(rebuilt))
    lost, added = ca - cb, cb - ca
    rep += ["## 2. Intégrité du découpage en articles", "",
            "Mots du texte nettoyé qui ne se retrouvent pas dans les fichiers (articles + intitulés + préambule), et inversement :",
            f"- perdus : **{sum(lost.values())}** {list(lost.items())[:15]} ; ajoutés : **{sum(added.values())}** "
            f"{list(added.items())[:15]} (sur {sum(ca.values())} mots)", ""]

    # (c) comparaison avec la couche texte brute du PDF
    rep += ["## 3. Comparaison page par page avec la couche texte brute du PDF", "",
            "Mots du PDF (lus directement) absents du Markdown, ou ajoutés par lui. Seuil de signalement : "
            "plus de 5 mots **et** plus de 1,5 % de la page.", ""]
    flagged, allpages, tot_ref, tot_miss, tot_extra = [], [], 0, 0, 0
    for pdfp, label, text in pages_clean:
        cr, cm = Counter(tokens(ref_text(doc[pdfp - 1]))), Counter(tokens(text))
        miss, extra = cr - cm, cm - cr
        nm, ne, nr = sum(miss.values()), sum(extra.values()), max(sum(cr.values()), 1)
        tot_ref += nr
        tot_miss += nm
        tot_extra += ne
        if nm or ne:
            allpages.append((pdfp, label, dict(miss), dict(extra)))
        if nm + ne > 5 and (nm + ne) / nr > 0.015:
            flagged.append((pdfp, label, nm, ne, list(miss)[:6], list(extra)[:6]))
    rep += [f"- Total : {tot_ref} mots de référence ; {tot_miss} absents du Markdown ; {tot_extra} ajoutés.",
            f"- Pages avec un écart important (seuil ci-dessus) : **{len(flagged)}**",
            f"- Pages avec au moins un écart mot à mot (listées ci-dessous, à relire) : **{len(allpages)}**", ""]
    for pdfp, label, ms_, es_ in allpages[:80]:
        rep.append(f"  - PDF p.{pdfp} (imprimée [{label}]) : absents {ms_} / ajoutés {es_}")
    rep.append("")

    # (d) points de vigilance
    short = [a for a in articles if len(a["texte"]) < 40]
    noti = [a for a in articles if not a["intitule"]]
    resid = [a for a in articles if HEADER_RE.search(a["texte"])]
    tables = [a for a in articles if re.search(r"^\|.*\|\s*$", a["texte"], re.M)]
    hyph = [a for a in articles if re.search(r"[A-Za-zÀ-ÿ]- [a-zà-ÿ]", a["texte"])]
    susp = []
    for a in articles:
        prev = ""
        for ln in a["texte"].split("\n"):
            s_ = ln.strip()
            if re.match(r"- [a-zàâçéèêëîïôûùüÿœ]", s_) and prev and not re.search(r"[.;:,!?»)]$", prev):
                susp.append((art_label(a), prev[-45:], s_[:45]))
            if s_:
                prev = s_
    rep += ["## 4. Points à relire à la main", "",
            f"- Phrases recollées à travers un saut de page : {stats['joins']}",
            f"- Traits d'union de fin de ligne restaurés (ex. « sous-traitant ») : {stats['hyph']}",
            f"- Mots perdus par l'extraction et réinsérés depuis la couche brute du PDF : {len(stats['repaired'])}",
            *[f"  - {x}" for x in stats["repaired"]],
            f"- Mots perdus NON réparés automatiquement (à corriger à la main) : {len(stats['unrepaired']) or 'aucun'}",
            *[f"  - {x}" for x in stats["unrepaired"]],
            f"- Articles très courts (< 40 caractères, possible troncature) : {[art_label(a) for a in short] or 'aucun'}",
            f"- Articles sans intitulé détecté : {len(noti)} {[art_label(a) for a in noti[:30]]}",
            f"- Articles contenant un tableau Markdown (à vérifier visuellement) : {[art_label(a) for a in tables] or 'aucun'}",
            f"- Articles avec « mot- suite » (trait d'union suivi d'une espace ; si le PDF a lui-même l'espace, "
            f"c'est une coquille de la source) : {[art_label(a) for a in hyph] or 'aucun'}",
            f"- Articles contenant encore l'en-tête de page : {[art_label(a) for a in resid] or 'aucun'}",
            f"- Pages dont le numéro imprimé (lu sur la page) diffère de celui du texte : {stats['mism'] or 'aucune'}",
            f"- Puces « - minuscule » précédées d'une ligne sans ponctuation finale (liste mal découpée ou "
            f"phrase coupée ; **non modifiées**) : {len(susp)}"]
    for lab, a_, b_ in susp[:40]:
        rep.append(f"  - art. {lab} : …{a_!r} / - {b_!r}")
    rep += ["", "## 5. Repères pour contrôle manuel", "",
            "Compare le début de chaque Livre au sommaire du PDF (page imprimée) :", ""]
    firsts = {}
    for a in articles:
        h = a["hier"]["livre"]
        if h and h["label"] not in firsts:
            firsts[h["label"]] = (a["numero"], a["page_debut"], h["page"])
    for k, (n, pg, hp) in firsts.items():
        rep.append(f"- {k} : en-tête vu p. {hp} ; premier article n° {n} p. {pg}")
    rep.append("")
    return "\n".join(rep), len(flagged)


# --------------------------------------------------------------------------
# main
# --------------------------------------------------------------------------
def main():
    ap = argparse.ArgumentParser(description="PDF du Code du numérique -> Markdown par article")
    ap.add_argument("pdf")
    ap.add_argument("-o", "--out", default="code_du_numerique_md")
    ap.add_argument("--pages", help="plage de pages PDF (1-based) pour un test, ex. 340-360")
    args = ap.parse_args()

    pdf = Path(args.pdf)
    if not pdf.exists():
        sys.exit(f"Fichier introuvable : {pdf.resolve()}\nVérifie le nom exact avec la commande  dir")
    doc = pymupdf.open(pdf)
    first, last = 1, len(doc)
    if args.pages:
        a, _, b = args.pages.partition("-")
        first, last = int(a), int(b or a)
    print(f"PDF : {pdf.name} — {len(doc)} pages ; traitement des pages {first} à {last}")

    pages_raw = extract_pages(doc, first, last)

    pages_clean, labels, front, body = [], [], [], []
    n_hyph, repaired, unrepaired = 0, [], []
    vocab = build_vocab(doc)
    for pdfp, label, raw in pages_raw:
        text, found, nfix = clean_page(raw, label, doc[pdfp - 1], vocab)
        text, fx = fix_split_bold(text, vocab, pdfp)
        text, done, todo = repair_missing_words(text, doc[pdfp - 1], pdfp)
        repaired += fx + done
        unrepaired += todo
        n_hyph += nfix
        mism_l = [] if (not found or not label or found == label) else [(pdfp, label, found)]
        label = label or found
        pages_clean.append((pdfp, label, text))
        labels.append((pdfp, label, text, found, mism_l))
        (front if (label and re.fullmatch(r"[ivxlcdm]+", label, re.I)) else body).append((pdfp, label, text))

    full_text, joins = assemble(body)
    articles, pre = parse(full_text)
    sommaire = "\n\n".join(t for _, _, t in front)

    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    stats = {"joins": joins, "hyph": n_hyph, "repaired": repaired, "unrepaired": unrepaired, "mism": [m for *_, ml in labels for m in ml]}
    write_outputs(articles, pre, sommaire, out, stats)

    report, nflag = verify(doc, body, full_text, articles, pre, stats)
    write(out / "rapport_verification.md", report)

    nums = [a["numero"] for a in articles]
    print(f"\nTerminé : {len(articles)} articles (n° {min(nums, default='-')} à {max(nums, default='-')}) "
          f"→ {out.resolve()}")
    print(f"Pages signalées par la comparaison avec le PDF brut : {nflag}")
    print("Lis d'abord : rapport_verification.md")


if __name__ == "__main__":
    main()
