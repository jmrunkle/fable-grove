#!/usr/bin/env python3
"""Batch-import Aesop's Fables Markdown expositions into Fable Grove JSON shards.

Supports both the real Expositions folder layout:
  # Aesop’s Fables. Fable N. Title   (or # Title)
  ## The Fable
  ## Understanding this Fable
  ## The Moral of this Fable
  ## The Characters and Events of this Fable
  ## Applying this Fable to Our Lives

And generic simplified layouts:
  # Title
  ## The Fable (or ## Story)
  ## The Moral
  ## Exposition
"""

from __future__ import annotations

import argparse
import json
import random
import re
import sys
from pathlib import Path
from typing import Any

# Ensure clean UTF-8 output on Windows consoles
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

# =============================================================================
# Curated Taxonomy, Classic Proverbs & Showcase Quizzes
# =============================================================================

THEME_KEYWORDS: dict[str, list[str]] = {
    "Prudence": [
        "prudence", "prudent", "foresight", "caution", "cautious", "deliberat",
        "rash", "impuls", "look ahead", "consequence", "vigilant", "vigilance",
        "prepared", "preparation", "forethought", "careful", "providentia",
    ],
    "Perseverance": [
        "persever", "diligen", "steady", "persist", "patience", "patient",
        "endur", "effort", "hard work", "industry", "industrious", "sloth",
        "laziness", "lazy", "steadfast", "fortitude",
    ],
    "Gratitude": [
        "gratitude", "grateful", "thankful", "appreciat", "ingratitude",
        "ungrateful", "blessings", "gifts", "complain", "grumbl",
    ],
    "Humility": [
        "humil", "humble", "pride", "proud", "vanity", "vain", "boast",
        "arrogance", "arrogant", "conceit", "overconfiden", "flatter",
        "pretend", "pretension", "ambition", "ego", "hubris",
    ],
    "Justice": [
        "justice", "just ", "injustice", "unfair", "tyrant", "tyranny",
        "abuse of power", "oppress", "calumny", "slander", "right ",
        "wicked", "cruel", "revenge", "mercy", "compassion", "kindness",
        "generosit", "charity",
    ],
    "Truth & Honesty": [
        "truth", "honest", "dishonest", "deceit", "decept", "lie ", "lying",
        "liar", "hypocrit", "hypocrisy", "false", "fraud", "sincer",
        "integrity", "trust", "boastful", "illusion", "appearance",
    ],
    "Contentment": [
        "content", "greed", "avarice", "covet", "envy", "envious",
        "jealous", "satisfied", "enough", "desire", "wealth", "riches",
        "possess", "simple", "moderation",
    ],
    "Discernment": [
        "discern", "wisdom", "wise", "folly", "foolish", "judgment",
        "judge", "true value", "superficial", "worth", "appearances",
        "clever", "cunning", "trap", "skeptic", "reason",
    ],
    "Unity & Friendship": [
        "unity", "united", "interdepend", "harmony", "coop", "common good",
        "friend", "loyalty", "loyal", "betray", "solidarity", "together",
        "community", "peace", "quarrel", "division", "discord",
    ],
    "Self-Control": [
        "temperance", "self-control", "restraint", "moderation", "anger",
        "wrath", "passion", "appetite", "discipline", "impulse", "sobriety",
        "calm", "patience", "haste",
    ],
}

CANONICAL_MORALS_PATH = Path(__file__).resolve().parent.parent / "data" / "canonical_morals.json"


def load_canonical_morals(path: Path | None = None) -> dict[int, tuple[str, str]]:
    """Load the curated canonical (theme, shortMoral) map from data/canonical_morals.json."""
    target = path or CANONICAL_MORALS_PATH
    if not target.exists():
        return {}
    raw = json.loads(target.read_text(encoding="utf-8"))
    morals: dict[int, tuple[str, str]] = {}
    for key, value in raw.items():
        morals[int(key)] = (str(value["theme"]).strip(), str(value["shortMoral"]).strip())
    return morals


CLASSIC_MORALS: dict[int, tuple[str, str]] = load_canonical_morals()

SHOWCASE_QUIZZES: dict[int, list[dict[str, Any]]] = {
    1: [
        {
            "question": "Why did the second Frog hesitate before jumping into the cool well?",
            "choices": [
                "He worried that if the well dried up, they would be trapped with no way out.",
                "He thought the water inside the well looked muddy and bitter.",
                "He wanted to invite more animals from the forest to join them first.",
            ],
            "answerIndex": 0,
            "explanation": "The cautious Frog practiced foresight by looking beyond immediate comfort to a possible trap.",
        },
        {
            "question": "Which cardinal virtue does the exposition highlight in this fable?",
            "choices": [
                "Prudence — discerning the true good and choosing the right means.",
                "Boldness — acting quickly before others can take the best spot.",
                "Ambition — seeking the deepest well in the entire countryside.",
            ],
            "answerIndex": 0,
            "explanation": "Prudence is called the 'charioteer of the virtues' because it guides decisions with foresight and circumspection.",
        },
        {
            "question": "What does the fable warn against in everyday decision-making?",
            "choices": [
                "Rushing into seemingly easy solutions without considering long-term consequences.",
                "Ever leaving home when circumstances become difficult.",
                "Listening to advice from cautious companions.",
            ],
            "answerIndex": 0,
            "explanation": "Careful deliberation helps us avoid dangers hidden inside immediate gratification.",
        },
    ],
    2: [
        {
            "question": "Why did the Camel approach Jupiter with a complaint?",
            "choices": [
                "He envied the horns and features given to other animals and forgot his own strengths.",
                "He had lost his way across the desert and needed directions.",
                "He wanted to thank Jupiter for giving him great endurance.",
            ],
            "answerIndex": 0,
            "explanation": "Fixating on what he lacked blinded the Camel to his unique gifts and endurance.",
        },
        {
            "question": "What did Jupiter tell the Camel to do?",
            "choices": [
                "Take the trouble to think and appreciate what he had already been given.",
                "Trade places with the bull for a single season.",
                "Ask the other beasts to share their gifts equally.",
            ],
            "answerIndex": 0,
            "explanation": "Self-reflection and gratitude reveal how each creature is fitted for its own purpose.",
        },
        {
            "question": "According to the exposition, what vice lies behind the Camel's grumbling?",
            "choices": [
                "Envy and ingratitude toward one's own lot.",
                "Excessive caution in unfamiliar places.",
                "Overconfidence in running a race.",
            ],
            "answerIndex": 0,
            "explanation": "Complaining about what others have distracts us from gratitude for our own blessings.",
        },
    ],
    6: [
        {
            "question": "Why did the Wolf keep inventing new accusations against the Lamb?",
            "choices": [
                "He had already decided to harm the Lamb and only wanted a pretext.",
                "He was sincerely trying to solve a mystery about the stream.",
                "He mistook the Lamb for another animal from a distant flock.",
            ],
            "answerIndex": 0,
            "explanation": "Even when the Lamb disproved each charge, the Wolf's malice turned to another false excuse.",
        },
        {
            "question": "Which injustices does the exposition emphasize in this fable?",
            "choices": [
                "Abuse of power and calumny (false accusation).",
                "Impatience and lack of preparation before winter.",
                "Careless spending and foolish pride in clothing.",
            ],
            "answerIndex": 0,
            "explanation": "A malevolent will can twist truth itself to justify harming someone weaker.",
        },
        {
            "question": "How did the Lamb respond to the Wolf's claims?",
            "choices": [
                "With calm reason and truthful facts showing his innocence.",
                "By running upstream to muddy the water on purpose.",
                "By making counter-accusations against the Wolf's family.",
            ],
            "answerIndex": 0,
            "explanation": "The Lamb's polite, honest answers expose how unjust the Wolf's behavior truly is.",
        },
    ],
    9: [
        {
            "question": "What caused the Dog to lose the meat he was carrying?",
            "choices": [
                "He opened his mouth to snap at his own reflection, thinking it was a bigger piece.",
                "He stopped to share his meal with a hungry passing fox.",
                "A sudden wave swept the meat from the bridge.",
            ],
            "answerIndex": 0,
            "explanation": "Greed fooled the Dog into mistaking a shadow for a real treasure.",
        },
        {
            "question": "Which vice does the exposition warn against most directly here?",
            "choices": [
                "Greed and covetousness.",
                "Timidity and excessive caution.",
                "Lack of loyalty to friends.",
            ],
            "answerIndex": 0,
            "explanation": "Covetousness makes us lose gratitude for what we truly possess.",
        },
        {
            "question": "How can someone avoid making the Dog's mistake in real life?",
            "choices": [
                "Practice contentment and value real blessings over illusions.",
                "Always grab more whenever anything looks shiny.",
                "Avoid crossing bridges when carrying anything important.",
            ],
            "answerIndex": 0,
            "explanation": "Contentment protects us from risking real goods for empty appearances.",
        },
    ],
    12: [
        {
            "question": "Why did the Frog keep puffing herself up?",
            "choices": [
                "She wanted to appear as grand and large as the Ox.",
                "She was trying to frighten away a hungry crane.",
                "She needed to swim faster across the pond.",
            ],
            "answerIndex": 0,
            "explanation": "Driven by pride and vanity, she refused to accept her own natural limits.",
        },
        {
            "question": "What lesson does the exposition draw from her disaster?",
            "choices": [
                "Pride and foolish ambition beyond our nature destroy us.",
                "Hard work guarantees we can change our physical size.",
                "Small creatures should never live near larger animals.",
            ],
            "answerIndex": 0,
            "explanation": "True greatness grows from humility and living well within our own gifts.",
        },
        {
            "question": "What wise role could the young frogs have played?",
            "choices": [
                "Honest voices gently pointing out reality instead of feeding pride.",
                "Encouraging her to try even harder to swell bigger.",
                "Competing with each other to copy the Ox.",
            ],
            "answerIndex": 0,
            "explanation": "Truthful honesty from those around us can curb vanity before it causes harm.",
        },
    ],
    14: [
        {
            "question": "Why did the hands, mouth, and teeth stop working for the Belly?",
            "choices": [
                "They resented doing all the work while thinking the Belly did nothing.",
                "They believed the Belly had asked them to rest for a festival.",
                "They wanted to help the feet grow stronger on their own.",
            ],
            "answerIndex": 0,
            "explanation": "Envy and shortsightedness kept them from seeing the Belly's hidden service.",
        },
        {
            "question": "What happened once the body parts refused to cooperate?",
            "choices": [
                "The entire body grew weak, proving every part depends on the others.",
                "The hands and feet grew twice as strong independently.",
                "Only the Belly suffered while the other parts thrived.",
            ],
            "answerIndex": 0,
            "explanation": "Nourishing the whole body required the Belly's quiet work just as much as the limbs' visible labor.",
        },
        {
            "question": "What principle does the exposition emphasize?",
            "choices": [
                "Interdependence and unity for the common good.",
                "Always seeking the most visible job in a group.",
                "Working completely alone so nobody takes credit.",
            ],
            "answerIndex": 0,
            "explanation": "Communities flourish when every role—seen or unseen—is respected and carried out faithfully.",
        },
    ],
    120: [
        {
            "question": "Why did the Fox call the grapes 'nasty sour things' as he walked away?",
            "choices": [
                "To hide his disappointment and pride after failing to reach them.",
                "Because he actually tasted one and found it unripe.",
                "Because a passing crow warned him the vine was spoiled.",
            ],
            "answerIndex": 0,
            "explanation": "Rather than admit defeat humbly, the Fox belittled the very prize he had just tried so hard to win.",
        },
        {
            "question": "Which flaws does the exposition highlight in the Fox's reaction?",
            "choices": [
                "Pride, intellectual dishonesty, and lack of humility.",
                "Too much generosity toward other hungry animals.",
                "Excessive hesitation before ever trying to jump.",
            ],
            "answerIndex": 0,
            "explanation": "Rationalizing failure as 'sour grapes' bends honesty to protect our ego.",
        },
        {
            "question": "What is a healthier response when we truly cannot reach a goal?",
            "choices": [
                "Admit the limitation honestly, learn from it, and move forward with peace.",
                "Pretend the goal was worthless all along.",
                "Blame the people who set the goal too high.",
            ],
            "answerIndex": 0,
            "explanation": "Humility and honesty keep our judgment clear even after disappointment.",
        },
    ],
    136: [
        {
            "question": "Why did the Hare lose the race to the much slower Tortoise?",
            "choices": [
                "Overconfidence led him to stop and nap while the Tortoise kept moving steadily.",
                "The Hare took a wrong turn at the crossroads in the woods.",
                "The Fox changed the finish line halfway through the race.",
            ],
            "answerIndex": 0,
            "explanation": "Pride made the Hare careless, whereas steady perseverance carried the Tortoise to victory.",
        },
        {
            "question": "Which virtues and vices does the exposition contrast in this fable?",
            "choices": [
                "Diligence and perseverance versus pride and sloth.",
                "Speed and wit versus silence and secrecy.",
                "Wealth and influence versus humble poverty.",
            ],
            "answerIndex": 0,
            "explanation": "Natural talent is wasted without steady effort, while faithfulness completes great tasks.",
        },
        {
            "question": "How does the exposition suggest students apply this fable at home or school?",
            "choices": [
                "By keeping up steady, consistent effort on daily responsibilities and studies.",
                "By waiting until the very last hour so they can sprint to finish.",
                "By only attempting tasks they are already naturally fastest at.",
            ],
            "answerIndex": 0,
            "explanation": "Consistent daily habits accomplish far more than occasional bursts of prideful energy.",
        },
    ],
}

THEME_DESCRIPTIONS: dict[str, tuple[str, str]] = {
    "Prudence": (
        "Prudence — thinking ahead and weighing consequences before acting.",
        "Practicing foresight and wise deliberation helps us avoid careless traps.",
    ),
    "Perseverance": (
        "Perseverance — steady, faithful effort even when progress feels slow.",
        "Diligence and patience succeed where overconfidence or laziness fail.",
    ),
    "Gratitude": (
        "Gratitude — appreciating our own gifts instead of complaining or envying others.",
        "Thankfulness turns our eyes from what we lack to the blessings we hold.",
    ),
    "Humility": (
        "Humility — knowing our true measure and resisting pride or vanity.",
        "Pride blinds us and invites a fall, whereas humility keeps us grounded in truth.",
    ),
    "Justice": (
        "Justice — fairness, kindness, and refusing to abuse power over the weak.",
        "True strength protects what is right instead of twisting excuses for gain.",
    ),
    "Truth & Honesty": (
        "Truth & Honesty — speaking plainly and seeing past flattery or deceit.",
        "Dishonesty and flattery break trust; sincerity endures.",
    ),
    "Contentment": (
        "Contentment — valuing real, present blessings over greed or illusion.",
        "Chasing what we do not need often costs us the peace we already have.",
    ),
    "Discernment": (
        "Discernment — judging true worth instead of being fooled by appearances.",
        "Wisdom looks past outward show to what is genuinely good and useful.",
    ),
    "Unity & Friendship": (
        "Unity & Friendship — working together for the common good.",
        "Mutual loyalty and cooperation keep a community strong.",
    ),
    "Self-Control": (
        "Self-Control — mastering impulses, anger, and appetite with calm reason.",
        "Gentle restraint achieves more than hasty force or unchecked desire.",
    ),
}

# =============================================================================
# Parsing Helpers
# =============================================================================

def parse_filename_number(path: Path, fallback: int) -> int:
    m = re.match(r"^(\d+)", path.stem)
    return int(m.group(1)) if m else fallback


def parse_h1_title(header_block: str, path: Path) -> tuple[int | None, str]:
    for line in header_block.splitlines():
        m = re.match(r"^#\s+(.+)$", line.strip())
        if not m:
            continue
        raw = m.group(1).strip()
        fable_match = re.match(r"^Aesop[’']s\s+Fables\.\s+Fable\s+(\d+)\.\s*(.+)$", raw, re.IGNORECASE)
        if fable_match:
            return int(fable_match.group(1)), fable_match.group(2).strip()
        return None, raw
    # Fallback to filename
    cleaned = re.sub(r"^\d+\s*[-_.]\s*", "", path.stem).strip()
    return None, cleaned


def split_sections(markdown: str) -> tuple[str, dict[str, str]]:
    text = markdown.replace("\r\n", "\n").strip()
    parts = re.split(r"(?m)^##\s+", text)
    header = parts[0].strip()
    sections: dict[str, str] = {}
    for part in parts[1:]:
        lines = part.splitlines()
        if not lines:
            continue
        heading = lines[0].strip().lower()
        body = "\n".join(lines[1:]).strip()
        sections[heading] = body
    return header, sections


def get_section(sections: dict[str, str], *candidates: str) -> str:
    for cand in candidates:
        c = cand.lower()
        if c in sections and sections[c].strip():
            return sections[c].strip()
    for cand in candidates:
        c = cand.lower()
        for key, val in sections.items():
            if c in key and val.strip():
                return val.strip()
    return ""


def strip_markdown_inline(text: str) -> str:
    s = re.sub(r"\*\*([^*]+)\*\*", r"\1", text)
    s = re.sub(r"\*([^*]+)\*", r"\1", s)
    s = re.sub(r"`([^`]+)`", r"\1", s)
    s = re.sub(r"\s+", " ", s)
    return s.strip()


def first_sentence(text: str, max_len: int = 210) -> str:
    clean = strip_markdown_inline(text)
    if not clean:
        return ""
    # Split on sentence boundary while preserving common abbreviations
    parts = re.split(r"(?<=[.!?])\s+(?=[A-Z“\"])", clean)
    sent = parts[0].strip() if parts else clean
    if len(sent) > max_len:
        cut = sent[: max_len - 1].rsplit(" ", 1)[0].rstrip(",;:")
        sent = f"{cut}…"
    return sent


def clean_short_sentence(text: str, max_len: int = 135) -> str:
    """Trim a moral statement cleanly on a clause boundary rather than mid-phrase."""
    clean = strip_markdown_inline(text).strip()
    if not clean:
        return ""
    parts = re.split(r"(?<=[.!?])\s+(?=[A-Z“\"])", clean)
    sent = parts[0].strip() if parts else clean
    if len(sent) <= max_len:
        return sent if sent.endswith((".", "!", "?")) else f"{sent}."

    # Try cutting cleanly at a comma/semicolon/dash clause boundary
    window = sent[:max_len]
    for sep in ("; ", ", which ", ", who ", ", especially ", ", rather than ", ", emphasizing ", ", warning ", ", highlighting ", ", advocating ", ", showing ", ", while ", "—", ", "):
        pos = window.rfind(sep)
        if pos >= 38:
            candidate = window[:pos].rstrip(",;: ").strip()
            if not candidate.endswith((".", "!", "?")):
                candidate += "."
            return candidate

    # Last resort: clean word boundary ellipsis
    cut = window.rsplit(" ", 1)[0].rstrip(",;: ")
    return f"{cut}…"


def title_in_text(title: str, text: str) -> bool:
    t_norm = re.sub(r"[^a-z0-9\s]", "", title.lower()).strip()
    x_norm = re.sub(r"[^a-z0-9\s]", "", text.lower()).strip()
    if len(t_norm) < 4:
        return False
    return t_norm in x_norm


def classify_theme(number: int, moral_text: str, understanding_text: str) -> str:
    if number in CLASSIC_MORALS:
        return CLASSIC_MORALS[number][0]

    # Weight moral opening heavily, rest lightly
    moral_opening = moral_text.split("\n\n")[0].lower() if moral_text else ""
    haystack = f"{moral_opening} {moral_opening} {moral_text[:1200].lower()} {understanding_text[:600].lower()}"

    best_theme = "Discernment"
    best_score = 0
    for theme, keywords in THEME_KEYWORDS.items():
        score = sum(haystack.count(kw) for kw in keywords)
        if score > best_score:
            best_score = score
            best_theme = theme
    return best_theme


def distill_short_moral(number: int, title: str, theme: str, explicit_short_moral: str, moral_text: str) -> str:
    # Priority 1: Curated canonical proverb map (data/canonical_morals.json)
    if number in CLASSIC_MORALS:
        return CLASSIC_MORALS[number][1]

    # Priority 2: Explicit short `## The Moral` section
    if explicit_short_moral:
        candidate = clean_short_sentence(explicit_short_moral.split("\n\n")[0], max_len=135)
        if candidate and not title_in_text(title, candidate):
            return candidate

    # Priority 3: Cleanly distilled 1-sentence maxim from `## The Moral of this Fable`
    if moral_text:
        para = strip_markdown_inline(moral_text.split("\n\n")[0])
        # Remove framing clauses that leak the fable title (including quoted titles containing "The")
        title_esc = re.escape(title)
        cleaned = para
        framing_patterns = [
            rf'^(?:The\s+)?(?:central|core|primary|ultimate|overarching|timeless|key|main|essential)?\s*moral\s+(?:lesson\s+)?of\s+(?:the\s+fable\s+|the\s+tale\s+)?(?:[“"]{title_esc}[”"]|{title_esc}|[“"][^”"]+[”"]|this\s+(?:fable|tale|story))\s*',
            rf'^(?:The\s+)?(?:fable|tale|story)\s+(?:of\s+)?(?:[“"]{title_esc}[”"]|{title_esc}|[“"][^”"]+[”"])\s*',
            r'^(?:The\s+)?(?:fable|tale|story)\s+of\s+the\s+[^.,:]+?(?=\s+(?:serves|teaches|warns|cautions|reminds|shows|highlights|illustrates|underscores|emphasizes|reveals|critiques|illuminates|demonstrates|conveys|offers|presents|exposes|is\b))\s*',
            r'^This\s+(?:fable|tale|story)\s+',
            r'^Aesop[’\']s\s+(?:fable|tale)\s+(?:of\s+[“"][^”"]+[”"]\s*)?',
        ]
        for pat in framing_patterns:
            updated = re.sub(pat, "", cleaned, flags=re.IGNORECASE).strip()
            if updated != cleaned:
                cleaned = updated
                break

        # Strip any leftover leading adverbs before verb normalization
        cleaned = re.sub(
            r"^(?:powerfully|primarily|vividly|strongly|deeply|sharply|clearly|profoundly|poignantly|ultimately|directly|cogently|eloquently|succinctly|starkly|gently|firmly|simply|essentially)\s+",
            "",
            cleaned,
            flags=re.IGNORECASE,
        ).strip()

        # Strip leftover quoted titles anywhere in the sentence
        cleaned = re.sub(rf'[“"]?{title_esc}[”"]?', "", cleaned, flags=re.IGNORECASE).strip()
        cleaned = re.sub(r"\s{2,}", " ", cleaned)

        # Remove scholarly framing tails
        cleaned = re.sub(
            r",?\s*(?:all of which are |as )?(?:deeply rooted|illuminated|echoed|underscored|grounded)\s+in\s+.*$",
            ".",
            cleaned,
            flags=re.IGNORECASE,
        )

        # Normalize leading verbs into crisp standalone maxim phrasing
        verb_prefixes = [
            (r"^(?:serves as|stands as|acts as)\s+(?:a\s+)?(?:powerful|timeless|clear|stark|cautionary|poignant|profound|classic|vivid)?\s*(?:lesson|caution|cautionary tale|warning|reminder|critique|illustration)\s+(?:against|about|in|on|of)\s+", "Guard against "),
            (r"^(?:is\s+(?:a\s+)?(?:profound|powerful|timeless|clear|stark|gentle|vital|crucial)?\s*(?:lesson|caution|warning|reminder)\s+(?:in|against|about|of)\s+)", "Take heed of "),
            (r"^(?:warns(?:\s+us)?\s+against|cautions(?:\s+us)?\s+against)\s+", "Beware of "),
            (r"^(?:warns(?:\s+us)?\s+that|cautions(?:\s+us)?\s+that)\s+", ""),
            (r"^(?:critiques|condemns|exposes)\s+", "Guard against "),
            (r"^(?:highlights|underscores|emphasizes|illuminates|illustrates|reveals|demonstrates)\s+the\s+(?:critical\s+|vital\s+|profound\s+|essential\s+)?(?:importance|value|necessity|wisdom|power)\s+of\s+", "Remember the importance of "),
            (r"^(?:highlights|underscores|emphasizes|illuminates|illustrates|reveals|demonstrates)\s+(?:the\s+)?(?:nature\s+of\s+)?", "Recognize "),
            (r"^(?:centers on|revolves around|focuses on|delves into|speaks to|lies in|is rooted in)\s+", "Reflect on "),
            (r"^(?:resounds with|conveys|offers|presents)\s+(?:timeless\s+truths\s+about\s+|a\s+lesson\s+in\s+)?", "Take to heart "),
            (r"^(?:extols|praises|celebrates|commends|advocates)\s+", "Practice "),
            (r"^is\s+the\s+", "Seek the "),
            (r"^is\s+to\s+", "Strive to "),
            (r"^encourages(?:\s+us)?\s+to\s+", "Strive to "),
            (r"^teaches(?:\s+us)?\s+(?:that\s+|to\s+)?", ""),
            (r"^reminds(?:\s+us)?\s+(?:that\s+|to\s+)?", ""),
            (r"^shows(?:\s+us)?\s+(?:that\s+)?", ""),
        ]
        for pat, repl in verb_prefixes:
            if re.match(pat, cleaned, flags=re.IGNORECASE):
                cleaned = re.sub(pat, repl, cleaned, flags=re.IGNORECASE).strip()
                break

        cleaned = re.sub(r"\b(?:Recognize|Remember the importance of)\s+(?:the\s+)?(?:dangers|perils|folly)\s+of\s+", "Beware the dangers of ", cleaned, flags=re.IGNORECASE)
        cleaned = re.sub(r"^Guard against\s+(?:the\s+)?(?:sin|vice|dangers|perils)\s+of\s+", "Guard against ", cleaned, flags=re.IGNORECASE)
        cleaned = re.sub(r"^Beware of\s+(?:the\s+)?(?:dangers|perils)\s+of\s+", "Beware of ", cleaned, flags=re.IGNORECASE)
        cleaned = re.sub(r"^Remember the importance of\s+(?:the\s+)?cardinal virtue of\s+", "Practice the virtue of ", cleaned, flags=re.IGNORECASE)

        cleaned = clean_short_sentence(cleaned, max_len=135).strip()
        if cleaned:
            cleaned = cleaned[0].upper() + cleaned[1:]
            bad_starts = ("is ", "are ", "was ", "and ", "of ", "in ", "that ", "to ", "\"", "”", "'")
            if (
                len(cleaned) >= 20
                and not title_in_text(title, cleaned)
                and not cleaned.lower().startswith(bad_starts)
                and '"' not in cleaned[:3]
                and '”' not in cleaned
                and not cleaned.endswith("…")
            ):
                return cleaned

    return THEME_DESCRIPTIONS.get(theme, THEME_DESCRIPTIONS["Discernment"])[1]


def build_summary(title: str, understanding_text: str, story_text: str) -> str:
    if understanding_text:
        para = strip_markdown_inline(understanding_text.split("\n\n")[0])
        parts = re.split(r"(?<=[.!?])\s+(?=[A-Z“\"])", para)
        if parts:
            sent = parts[0].strip()
            if len(sent) < 75 and len(parts) > 1:
                sent = f"{sent} {parts[1].strip()}"
            if len(sent) > 210:
                sent = clean_short_sentence(sent, max_len=205)
            if len(sent) >= 35:
                return sent
    return clean_short_sentence(story_text, max_len=190)


def strip_trailing_list_number(text: str) -> str:
    return re.sub(r"\s+\d+\.$", ".", text).strip()


def normalize_moral_key(text: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9\s]", "", text.lower())).strip()


def extract_application_snippet(app_text: str) -> str:
    if not app_text:
        return ""
    for line in app_text.splitlines():
        m = re.match(r"^\d+\.\s+\*\*([^*]+)\*\*:?\s*(.*)$", line.strip())
        if m:
            area = m.group(1).rstrip(":").strip()
            body = strip_markdown_inline(m.group(2))
            if body:
                return strip_trailing_list_number(f"In {area.lower()}: {first_sentence(body, 150)}")
    return strip_trailing_list_number(first_sentence(app_text.split("\n\n")[0], 160))


def pick_moral_distractors(
    target_shard: dict[str, Any],
    all_shards: list[dict[str, Any]],
    rng: random.Random,
    count: int = 2,
) -> list[str]:
    target_id = target_shard["id"]
    target_theme = target_shard["theme"]
    target_norm = normalize_moral_key(target_shard["shortMoral"])
    used_norms = {target_norm}

    diff_theme: list[str] = []
    same_theme: list[str] = []
    for cand in all_shards:
        if cand["id"] == target_id:
            continue
        moral = str(cand.get("shortMoral", "")).strip()
        norm = normalize_moral_key(moral)
        if not norm or len(norm) < 8 or norm in used_norms:
            continue
        if norm in target_norm or target_norm in norm:
            continue
        if cand["theme"] != target_theme:
            diff_theme.append(moral)
        else:
            same_theme.append(moral)

    picked: list[str] = []
    for bucket in (diff_theme, same_theme):
        pool = list(bucket)
        rng.shuffle(pool)
        for moral in pool:
            if len(picked) >= count:
                return picked
            norm = normalize_moral_key(moral)
            if norm in used_norms:
                continue
            used_norms.add(norm)
            picked.append(moral)

    # Tiny-limit fallback using theme descriptions
    for t_name, (_, t_moral) in THEME_DESCRIPTIONS.items():
        if len(picked) >= count:
            break
        if t_name != target_theme and normalize_moral_key(t_moral) not in used_norms:
            used_norms.add(normalize_moral_key(t_moral))
            picked.append(t_moral)
    return picked


def build_quiz(
    shard: dict[str, Any],
    all_shards: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    number = shard["number"]
    title = shard["title"]
    theme = shard["theme"]
    short_moral = shard["shortMoral"]
    sections = shard.get("sections", {})
    moral_text = sections.get("moral", "")
    understanding_text = sections.get("understanding", "")
    app_text = sections.get("application", "")

    rng = random.Random(number * 7919 + 17)

    # Clean exposition snippets (prevent trailing " 1." from numbered lists)
    moral_opening = moral_text.split("\n\n")[0] if moral_text else ""
    moral_tieback = strip_trailing_list_number(first_sentence(moral_opening, 200)) if moral_opening else ""
    understanding_opening = understanding_text.split("\n\n")[0] if understanding_text else ""
    understanding_snip = strip_trailing_list_number(first_sentence(understanding_opening, 180)) if understanding_opening else ""
    app_snippet = extract_application_snippet(app_text)

    # Question 1 (ALL 399 fables): Explicit Key Moral question
    distractor_morals = pick_moral_distractors(shard, all_shards, rng, count=2)
    q1_items = [(short_moral, True)] + [(m, False) for m in distractor_morals]
    rng.shuffle(q1_items)
    q1_explanation = f'The moral of "{title}" is: “{short_moral}”'
    if moral_tieback:
        q1_explanation = f"{q1_explanation} — {moral_tieback}"
    q1_explanation = strip_trailing_list_number(q1_explanation)
    q1 = {
        "isMoralQuestion": True,
        "question": f'What is the main moral of "{title}"?',
        "choices": [item[0] for item in q1_items],
        "answerIndex": next(i for i, item in enumerate(q1_items) if item[1]),
        "explanation": q1_explanation,
    }

    # Remaining questions:
    # - 8 showcase fables: 2 handcrafted story/exposition questions (3 total)
    # - Other 391 fables: 1 core virtue/exposition question (2 total)
    if number in SHOWCASE_QUIZZES:
        questions: list[dict[str, Any]] = [q1]
        for q in SHOWCASE_QUIZZES[number][:2]:
            tagged = [(text, i == q["answerIndex"]) for i, text in enumerate(q["choices"])]
            rng.shuffle(tagged)
            questions.append({
                "question": q["question"],
                "choices": [item[0] for item in tagged],
                "answerIndex": next(i for i, item in enumerate(tagged) if item[1]),
                "explanation": strip_trailing_list_number(q["explanation"]),
            })
        return questions

    all_themes = list(THEME_DESCRIPTIONS.keys())
    other_themes = [t for t in all_themes if t != theme]
    distractor_themes = rng.sample(other_themes, 2)

    q2_items = [
        (THEME_DESCRIPTIONS[theme][0], True),
        (THEME_DESCRIPTIONS[distractor_themes[0]][0], False),
        (THEME_DESCRIPTIONS[distractor_themes[1]][0], False),
    ]
    rng.shuffle(q2_items)
    q2_exp = strip_trailing_list_number(" ".join(p for p in [understanding_snip, app_snippet] if p)[:280])
    if not q2_exp:
        q2_exp = moral_tieback or short_moral
    q2 = {
        "question": f'Which virtue or lesson from the exposition best fits "{title}"?',
        "choices": [item[0] for item in q2_items],
        "answerIndex": next(i for i, item in enumerate(q2_items) if item[1]),
        "explanation": q2_exp,
    }

    return [q1, q2]


def find_audio_numbers(audio_dir: Path | None) -> set[int]:
    if not audio_dir or not audio_dir.exists():
        return set()
    found: set[int] = set()
    for p in audio_dir.iterdir():
        if p.is_file() and p.suffix.lower() == ".mp3":
            m = re.match(r"^(?:fable_)?(\d+)", p.stem, re.IGNORECASE)
            if m:
                found.add(int(m.group(1)))
    return found


def build_combined_exposition(understanding: str, moral: str, characters: str, application: str) -> str:
    parts: list[str] = []
    if understanding:
        parts.append(f"### Understanding this Fable\n\n{understanding}")
    if moral:
        parts.append(f"### The Moral of this Fable\n\n{moral}")
    if characters:
        parts.append(f"### Characters and Events\n\n{characters}")
    if application:
        parts.append(f"### Applying this Fable to Our Lives\n\n{application}")
    return "\n\n".join(parts)


# =============================================================================
# Main Batch Importer
# =============================================================================

def parse_fable_file(path: Path, seq: int, audio_numbers: set[int]) -> dict[str, Any]:
    raw = path.read_text(encoding="utf-8-sig")
    header, sections = split_sections(raw)

    h1_num, title = parse_h1_title(header, path)
    number = parse_filename_number(path, h1_num or seq)
    fable_id = f"fable_{number:03d}"

    story = get_section(sections, "the fable", "story", "fable")
    understanding = get_section(sections, "understanding this fable", "understanding")
    moral_full = get_section(sections, "the moral of this fable", "moral of this fable")
    explicit_short = sections.get("the moral", "").strip()
    characters = get_section(sections, "the characters and events of this fable", "characters")
    application = get_section(sections, "applying this fable to our lives", "applying this fable", "application")
    generic_exposition = sections.get("exposition", "").strip()

    theme = classify_theme(number, moral_full or explicit_short, understanding or generic_exposition)
    short_moral = distill_short_moral(number, title, theme, explicit_short, moral_full or generic_exposition)
    summary = strip_trailing_list_number(build_summary(title, understanding or generic_exposition, story))

    exposition = build_combined_exposition(understanding, moral_full, characters, application)
    if not exposition:
        exposition = generic_exposition or understanding or moral_full

    has_audio = (number in audio_numbers) if audio_numbers else False

    shard: dict[str, Any] = {
        "id": fable_id,
        "number": number,
        "title": title,
        "theme": theme,
        "shortMoral": short_moral,
        "summary": summary,
        "audioFile": f"{fable_id}.mp3",
        "imageFile": f"{fable_id}.webp",
        "hasAudio": has_audio,
        "story": story,
        "exposition": exposition,
        "sections": {
            "understanding": understanding,
            "moral": moral_full or explicit_short,
            "characters": characters,
            "application": application,
        },
        "quiz": [],
    }
    return shard


BROKEN_MORAL_PREFIX_RE = re.compile(
    r"^(?:The\s+(?:enduring|profound|deeper|central|core)\s+moral\s+of"
    r"|Resonates\s+deeply"
    r"|Serves\s+as\s+a"
    r"|About\s+the\s+"
    r"|About\s+gratitude"
    r"|Guard\s+against\s+the\s+virtues"
    r"|Particularly\s+with\s+)",
    re.IGNORECASE,
)


def validate_shard(shard: dict[str, Any]) -> list[str]:
    issues: list[str] = []
    fid = shard.get("id", "?")
    for field in ("title", "theme", "shortMoral", "story", "exposition", "imageFile"):
        if not str(shard.get(field, "")).strip():
            issues.append(f"{fid}: missing {field}")
    theme = str(shard.get("theme", "")).strip()
    if theme and theme not in THEME_KEYWORDS:
        issues.append(f"{fid}: invalid theme '{theme}'")
    short_moral = str(shard.get("shortMoral", "")).strip()
    if short_moral:
        if not (15 <= len(short_moral) <= 145):
            issues.append(f"{fid}: shortMoral length {len(short_moral)} out of range [15, 145]: '{short_moral}'")
        if not short_moral.endswith((".", "!", "?")):
            issues.append(f"{fid}: shortMoral missing terminal punctuation: '{short_moral}'")
        if BROKEN_MORAL_PREFIX_RE.search(short_moral):
            issues.append(f"{fid}: shortMoral has broken fragment prefix: '{short_moral}'")
        if "…" in short_moral or "..." in short_moral:
            issues.append(f"{fid}: shortMoral contains ellipsis/truncation: '{short_moral}'")
    if title_in_text(shard.get("title", ""), short_moral):
        issues.append(f"{fid}: shortMoral leaks title '{shard['title']}' -> '{short_moral}'")
    quiz = shard.get("quiz", [])
    if not isinstance(quiz, list) or len(quiz) < 2:
        issues.append(f"{fid}: expected >=2 quiz questions, got {len(quiz)}")
    else:
        q0 = quiz[0]
        if q0.get("isMoralQuestion") is not True:
            issues.append(f"{fid}: Q1 missing isMoralQuestion=True")
        elif q0.get("choices", [None])[q0.get("answerIndex", 0)] != short_moral:
            issues.append(f"{fid}: Q1 correct choice does not match canonical shortMoral")
        q0_choices = q0.get("choices", [])
        if len({normalize_moral_key(c) for c in q0_choices}) != len(q0_choices):
            issues.append(f"{fid}: Q1 has duplicate normalized choices")
        for i, q in enumerate(quiz):
            choices = q.get("choices", [])
            ans = q.get("answerIndex")
            if not isinstance(ans, int) or not (0 <= ans < len(choices)):
                issues.append(f"{fid}: Q{i+1} invalid answerIndex={ans}")
            expl = str(q.get("explanation", "")).strip()
            if not expl:
                issues.append(f"{fid}: Q{i+1} missing explanation")
            elif re.search(r"\s+\d+\.$", expl):
                issues.append(f"{fid}: Q{i+1} explanation ends with stray numeral: '{expl[-20:]}'")
    return issues


def validate_corpus(shards: list[dict[str, Any]]) -> list[str]:
    issues: list[str] = []
    seen: dict[str, tuple[str, str]] = {}
    items: list[tuple[str, str, str]] = []
    for shard in shards:
        fid = str(shard.get("id", "?"))
        moral = str(shard.get("shortMoral", "")).strip()
        norm = normalize_moral_key(moral)
        if not norm:
            continue
        if norm in seen:
            prev_id, prev_moral = seen[norm]
            issues.append(f"duplicate shortMoral between {prev_id} ('{prev_moral}') and {fid} ('{moral}')")
        else:
            seen[norm] = (fid, moral)
            items.append((fid, norm, moral))

    for i in range(len(items)):
        fid_a, norm_a, moral_a = items[i]
        for j in range(i + 1, len(items)):
            fid_b, norm_b, moral_b = items[j]
            if norm_a in norm_b or norm_b in norm_a:
                issues.append(
                    f"substring collision between {fid_a} ('{moral_a}') and {fid_b} ('{moral_b}')"
                )
    return issues


def load_existing_shards(output_dir: Path, limit: int | None = None) -> list[dict[str, Any]]:
    shard_files = sorted(
        (p for p in output_dir.glob("fable_*.json") if re.match(r"^fable_\d+\.json$", p.name)),
        key=lambda p: parse_filename_number(p, 999999),
    )
    if limit is not None:
        shard_files = shard_files[:limit]
    shards: list[dict[str, Any]] = []
    for path in shard_files:
        shard = json.loads(path.read_text(encoding="utf-8"))
        number = int(shard["number"])
        if number in CLASSIC_MORALS:
            theme, short_moral = CLASSIC_MORALS[number]
            shard["theme"] = theme
            shard["shortMoral"] = short_moral
        shards.append(shard)
    return shards


def main() -> int:
    parser = argparse.ArgumentParser(description="Parse Aesop's Fables Markdown expositions into JSON shards.")
    parser.add_argument("--input", type=Path, default=Path(r"C:\Users\jmrun\Downloads\Expositions"), help="Folder of Markdown files")
    parser.add_argument("--output", type=Path, default=Path("data/fables"), help="Output directory for JSON shards")
    parser.add_argument("--audio-dir", type=Path, default=None, help="Optional folder of compressed MP3s to mark hasAudio")
    parser.add_argument("--limit", type=int, default=None, help="Optional limit on number of files to import")
    parser.add_argument("--preserve-quizzes", action="store_true", help="Preserve existing quiz arrays when regenerating shards")
    parser.add_argument("--update-shards", action="store_true", help="Refresh existing JSON shards in --output using data/canonical_morals.json without reading --input")
    args = parser.parse_args()

    audio_numbers: set[int] = set()
    if args.update_shards:
        if not args.output.exists():
            print(f"ERROR: Output directory not found: {args.output}", file=sys.stderr)
            return 1
        shards = load_existing_shards(args.output, args.limit)
        if not shards:
            print(f"ERROR: No fable_*.json shards found in {args.output}", file=sys.stderr)
            return 1
        action_label = "Updated"
    else:
        if not args.input.exists():
            print(f"ERROR: Input directory not found: {args.input}", file=sys.stderr)
            return 1

        md_files = sorted(args.input.glob("*.md"), key=lambda p: (parse_filename_number(p, 999999), p.name.lower()))
        if args.limit is not None:
            md_files = md_files[: args.limit]

        if not md_files:
            print(f"ERROR: No .md files found in {args.input}", file=sys.stderr)
            return 1

        args.output.mkdir(parents=True, exist_ok=True)
        audio_numbers = find_audio_numbers(args.audio_dir)

        # Pass 1: parse all Markdown files so Pass 2 can sample real distractor morals across the corpus
        shards = [
            parse_fable_file(md_path, seq, audio_numbers)
            for seq, md_path in enumerate(md_files, start=1)
        ]
        action_label = "Imported"

    index_entries: list[dict[str, Any]] = []
    all_issues: list[str] = []
    theme_tally: dict[str, int] = {}

    # Pass 2: build quizzes (with explicit Key Moral Q1), validate, and write shards
    for shard in shards:
        shard_path = args.output / f"{shard['id']}.json"

        preserved = False
        if args.preserve_quizzes and shard_path.exists():
            try:
                old = json.loads(shard_path.read_text(encoding="utf-8"))
                if isinstance(old.get("quiz"), list) and old["quiz"]:
                    shard["quiz"] = old["quiz"]
                    preserved = True
            except Exception:
                pass

        if not preserved:
            shard["quiz"] = build_quiz(shard, shards)

        issues = validate_shard(shard)
        all_issues.extend(issues)

        shard_path.write_text(json.dumps(shard, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        theme_tally[shard["theme"]] = theme_tally.get(shard["theme"], 0) + 1

        index_entries.append({
            "id": shard["id"],
            "number": shard["number"],
            "title": shard["title"],
            "theme": shard["theme"],
            "shortMoral": shard["shortMoral"],
            "summary": shard["summary"],
            "audioFile": shard["audioFile"],
            "imageFile": shard["imageFile"],
            "hasAudio": shard["hasAudio"],
            "file": f"data/fables/{shard['id']}.json",
        })

    all_issues.extend(validate_corpus(shards))

    index_path = args.output / "index.json"
    index_path.write_text(json.dumps(index_entries, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    print(f"{action_label} {len(index_entries)} fables -> {args.output}")
    if audio_numbers:
        with_audio = sum(1 for e in index_entries if e["hasAudio"])
        print(f"Audio matched: {with_audio} / {len(index_entries)} fables (from {len(audio_numbers)} MP3 files)")
    print("Theme distribution:")
    for theme, count in sorted(theme_tally.items(), key=lambda kv: (-kv[1], kv[0])):
        print(f"  {theme:20s} {count:3d}")

    if all_issues:
        print(f"\nValidation warnings ({len(all_issues)}):", file=sys.stderr)
        for msg in all_issues[:20]:
            print(f"  - {msg}", file=sys.stderr)
        if len(all_issues) > 20:
            print(f"  ... and {len(all_issues) - 20} more", file=sys.stderr)
        return 2

    print("Validation: 0 issues found.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
