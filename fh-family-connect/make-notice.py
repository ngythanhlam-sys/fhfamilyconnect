#!/usr/bin/env python3
"""
Render the official cascade-screening notice as a PNG link-preview card.

WhatsApp, iMessage, Telegram and email clients build their preview card from the
og:image tag, and they will not render SVG. This produces the 1200x630 PNG that
those clients fetch, so the infographic appears inside the chat bubble before the
recipient opens anything.

It is a build step, not a runtime dependency: the resulting notice.png is checked
in and served as a static file, so the app itself still installs nothing.

    python3 make-notice.py
"""

from PIL import Image, ImageDraw, ImageFont

W, H = 1200, 630
NAVY = (27, 47, 75)
TEAL = (52, 129, 124)
TEAL_LIGHT = (230, 241, 240)
TEAL_DARK = (37, 102, 98)
ORANGE_DARK = (162, 105, 26)
ORANGE_LIGHT = (253, 240, 221)
GREEN = (31, 138, 91)
INK = (22, 32, 44)
MUTED = (106, 119, 132)
LINE = (226, 231, 236)
RED = (192, 57, 43)

FONT_DIR = "/usr/share/fonts/truetype/google-fonts"


def font(name, size):
    return ImageFont.truetype(f"{FONT_DIR}/Poppins-{name}.ttf", size)


def rounded(d, box, r, fill):
    d.rounded_rectangle(box, radius=r, fill=fill)


img = Image.new("RGB", (W, H), "white")
d = ImageDraw.Draw(img)

# ---------------------------------------------------------------- header ----
d.rectangle([0, 0, W, 104], fill=NAVY)
d.text((56, 26), "Ministry of Health  ·  HealthHub", font=font("Bold", 30), fill="white")
d.text((56, 65), "National FH Genetic Testing Programme",
       font=font("Regular", 20), fill=(180, 192, 205))

# verification tick
cx, cy, r = W - 84, 52, 27
d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=GREEN)
d.line([(cx - 12, cy + 1), (cx - 4, cy + 10), (cx + 13, cy - 11)], fill="white", width=6)

# ----------------------------------------------------------------- title ----
d.text((56, 142), "Familial Hypercholesterolaemia", font=font("Bold", 46), fill=INK)
d.text((56, 200), "An inherited condition. Detectable. Treatable. Preventable.",
       font=font("Regular", 24), fill=MUTED)

# ------------------------------------------------------------ stat cards ----
card_y, card_h = 252, 148
rounded(d, [56, card_y, 580, card_y + card_h], 18, TEAL_LIGHT)
rounded(d, [620, card_y, 1144, card_y + card_h], 18, ORANGE_LIGHT)


def centred(text, cx, y, f, fill):
    w = d.textbbox((0, 0), text, font=f)[2]
    d.text((cx - w / 2, y), text, font=f, fill=fill)


centred("1 in 2", 318, card_y + 18, font("Bold", 62), TEAL_DARK)
centred("first-degree relatives carry the same variant", 318, card_y + 98,
        font("Regular", 19), TEAL_DARK)

centred("<5%", 882, card_y + 18, font("Bold", 62), ORANGE_DARK)
centred("of cases in Singapore are currently identified", 882, card_y + 98,
        font("Regular", 19), ORANGE_DARK)

# ------------------------------------------------------------- next steps ---
d.text((56, 432), "Your next step", font=font("Bold", 26), fill=INK)
steps = [
    "One subsidised blood test at a polyclinic",
    "Under 30 minutes, no referral letter needed",
    "Early treatment restores normal heart risk",
]
for i, s in enumerate(steps):
    y = 480 + i * 40
    d.ellipse([56, y, 84, y + 28], fill=TEAL)
    centred(str(i + 1), 70, y + 3, font("Bold", 17), (255, 255, 255))
    d.text((100, y + 1), s, font=font("Regular", 22), fill=(53, 65, 79))

# ---------------------------------------------------------------- footer ----
d.line([56, 604, W - 56, 604], fill=LINE, width=2)
d.text((56, 597), "Data handled under PDPA 2012 and MOH data governance.",
       font=font("Regular", 16), fill=MUTED)
d.text((640, 597), "PROTOTYPE — INFS3605 student project, not a real MOH communication.",
       font=font("Medium", 15), fill=RED)

img.save("notice.png", optimize=True)
print(f"notice.png written ({W}x{H})")
