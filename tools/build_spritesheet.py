#!/usr/bin/env python3
"""
Builds the single-page transparent RGBA master spritesheet (assets/spritesheet.png)
and atlas metadata + character catalog (assets/spritesheet.json) for Popeye.Smoke.
"""

from __future__ import annotations

import json
import math
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
ASSETS_DIR = ROOT / "assets"
SHEET_W = 640
SHEET_H = 512

# Curated crisp maritime pixel palette
INK = (23, 19, 36, 255)
INK_SOFT = (44, 34, 60, 255)
WHITE = (250, 247, 236, 255)
CREAM = (232, 223, 198, 255)
CREAM_SH = (196, 182, 152, 255)

SKIN = (246, 190, 143, 255)
SKIN_HI = (255, 214, 176, 255)
SKIN_SH = (209, 142, 95, 255)

NAVY = (28, 49, 98, 255)
NAVY_HI = (46, 78, 146, 255)
NAVY_DK = (18, 31, 66, 255)

PANTS_BLUE = (42, 94, 158, 255)
PANTS_SH = (27, 62, 112, 255)

RED = (217, 56, 41, 255)
RED_HI = (244, 96, 75, 255)
RED_DK = (148, 30, 24, 255)

CRIMSON = (176, 36, 44, 255)
CRIMSON_DK = (114, 20, 29, 255)

GOLD = (247, 201, 62, 255)
GOLD_HI = (255, 235, 130, 255)
GOLD_SH = (204, 138, 24, 255)
BRASS = (214, 156, 52, 255)
BRASS_DK = (148, 98, 24, 255)

WOOD_HI = (186, 125, 68, 255)
WOOD = (142, 88, 42, 255)
WOOD_DK = (92, 54, 24, 255)

SPINACH = (42, 186, 82, 255)
SPINACH_HI = (142, 246, 114, 255)
SPINACH_DK = (22, 118, 48, 255)

STEEL_HI = (220, 232, 242, 255)
STEEL = (154, 170, 186, 255)
STEEL_DK = (92, 106, 122, 255)

HAIR_BLK = (36, 32, 44, 255)
HAIR_BRN = (104, 62, 34, 255)
HAIR_RED = (196, 68, 34, 255)
BEARD_BLK = (32, 28, 40, 255)

PURPLE_SH = (104, 62, 128, 255)
TEAL = (34, 166, 184, 255)
TEAL_HI = (94, 214, 224, 255)
TEAL_DK = (20, 112, 134, 255)

SAND_HI = (247, 222, 154, 255)
SAND = (232, 198, 122, 255)
SAND_SH = (204, 166, 92, 255)
WET_SAND = (178, 142, 84, 255)

SMOKE_W = (240, 244, 248, 220)
SMOKE_G = (182, 196, 210, 200)
FLAME_Y = (255, 224, 72, 255)
FLAME_O = (248, 124, 34, 255)

# Global atlas containers
SHEET = Image.new("RGBA", (SHEET_W, SHEET_H), (0, 0, 0, 0))
FRAMES: dict[str, dict[str, int]] = {}


def new_cell(w: int = 32, h: int = 32) -> tuple[Image.Image, ImageDraw.ImageDraw]:
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    return img, ImageDraw.Draw(img)


def add_outline(img: Image.Image, color: tuple[int, int, int, int] = INK) -> Image.Image:
    """Applies a clean 1px 4-connected dark maritime ink outline around opaque pixels."""
    w, h = img.size
    src = img.load()
    out = img.copy()
    dst = out.load()
    for y in range(h):
        for x in range(w):
            if src[x, y][3] == 0:
                has_neighbor = False
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < w and 0 <= ny < h and src[nx, ny][3] > 180:
                        has_neighbor = True
                        break
                if has_neighbor:
                    dst[x, y] = color
    return out


def commit(
    name: str,
    img: Image.Image,
    x: int,
    y: int,
    outline: bool = True,
    anchor_x: float = 0.5,
    anchor_y: float = 0.84,
) -> None:
    if outline:
        img = add_outline(img)
    w, h = img.size
    assert x + w <= SHEET_W and y + h <= SHEET_H, f"{name} exceeds sheet bounds"
    SHEET.paste(img, (x, y))
    FRAMES[name] = {
        "x": x,
        "y": y,
        "w": w,
        "h": h,
        "anchorX": anchor_x,
        "anchorY": anchor_y,
    }


def px(d: ImageDraw.ImageDraw, x: int, y: int, c: tuple[int, int, int, int]) -> None:
    d.point((x, y), fill=c)


def rect(
    d: ImageDraw.ImageDraw,
    x0: int,
    y0: int,
    x1: int,
    y1: int,
    c: tuple[int, int, int, int],
) -> None:
    d.rectangle([x0, y0, x1, y1], fill=c)


def ell(
    d: ImageDraw.ImageDraw,
    x0: int,
    y0: int,
    x1: int,
    y1: int,
    c: tuple[int, int, int, int],
) -> None:
    d.ellipse([x0, y0, x1, y1], fill=c)


def line(
    d: ImageDraw.ImageDraw,
    x0: int,
    y0: int,
    x1: int,
    y1: int,
    c: tuple[int, int, int, int],
    width: int = 1,
) -> None:
    d.line([x0, y0, x1, y1], fill=c, width=width)


def draw_flintlock(d: ImageDraw.ImageDraw, x: int, y: int, dx: int, dy: int) -> None:
    """Draws a crisp little sailor flintlock / pistol aimed along (dx, dy)."""
    bx = x + dx * 4
    by = y + dy * 4
    line(d, x, y, bx, by, STEEL_HI, width=2)
    px(d, x, y, WOOD)
    px(d, bx, by, GOLD)


# ---------------------------------------------------------------------------
# ROW 0 & ROW 1: POPEYE & SUPER SPINACH POPEYE (32x32)
# ---------------------------------------------------------------------------
def draw_popeye_frame(
    pose: str = "walk_0",
    super_mode: bool = False,
) -> Image.Image:
    img, d = new_cell(32, 32)
    stride = 0
    bob = 0
    if pose == "walk_1":
        stride = 2
        bob = -1
    elif pose == "walk_2":
        stride = 0
        bob = 0
    elif pose == "walk_3":
        stride = -2
        bob = -1
    elif pose == "dash_0":
        bob = 1
    elif pose == "dash_1":
        bob = 0
    elif pose == "victory_0":
        bob = -1
    elif pose == "victory_1":
        bob = -2
    elif pose == "gulp":
        bob = -1

    # Super mode aura behind body
    if super_mode:
        ell(d, 4, 2, 27, 29, (142, 246, 114, 150))
        px(d, 3, 7, GOLD_HI)
        px(d, 28, 6, GOLD_HI)
        px(d, 4, 22, SPINACH_HI)
        px(d, 27, 21, SPINACH_HI)

    jersey = SPINACH_DK if super_mode else NAVY
    jersey_hi = SPINACH if super_mode else NAVY_HI
    collar = GOLD if super_mode else RED
    pants = NAVY if super_mode else PANTS_BLUE
    arm_scale = 1 if super_mode else 0

    # Boots & Legs (clear stride contrast for animated walk cycle)
    ly_h = 28 + bob + (2 if stride > 0 else (-2 if stride < 0 else 0))
    ry_h = 28 + bob + (2 if stride < 0 else (-2 if stride > 0 else 0))
    rect(d, 10, 21 + bob, 14, ly_h - 2, pants)
    rect(d, 9, ly_h - 2, 14, ly_h, HAIR_BLK)
    rect(d, 17, 21 + bob, 21, ry_h - 2, pants)
    rect(d, 17, ry_h - 2, 22, ry_h, HAIR_BLK)

    # Torso (sailor jersey + red/gold collar)
    rect(d, 9, 13 + bob, 22, 21 + bob, jersey)
    rect(d, 11, 14 + bob, 20, 19 + bob, jersey_hi)
    # Sailor flap collar
    rect(d, 10, 12 + bob, 21, 14 + bob, collar)
    rect(d, 14, 14 + bob, 17, 16 + bob, WHITE)
    # Gold buttons
    px(d, 13, 17 + bob, GOLD)
    px(d, 18, 17 + bob, GOLD)

    # Head & iconic Popeye chin + squint + sailor cap
    hy = 4 + bob
    # Big lower chin & jaw
    rect(d, 10, hy + 2, 21, hy + 8, SKIN)
    rect(d, 11, hy + 7, 20, hy + 9, SKIN_SH)
    # Cheek highlight
    px(d, 12, hy + 5, SKIN_HI)
    px(d, 19, hy + 5, SKIN_HI)
    # Eyes (facing mostly up/front in top-down 3/4 view; one squinting eye)
    px(d, 13, hy + 4, INK)
    px(d, 18, hy + 4, WHITE)
    px(d, 19, hy + 4, INK)
    # Iconic crooked corncob pipe on right cheek + little smoke puff
    line(d, 19, hy + 7, 24, hy + 6, WOOD_HI)
    rect(d, 23, hy + 4, 25, hy + 6, GOLD)
    if pose in ("walk_0", "walk_2", "victory_0", "victory_1", "gulp"):
        rect(d, 24, hy + 1, 25, hy + 2, WHITE)
        px(d, 26, hy, SMOKE_W)

    # White tilted sailor cap
    rect(d, 10, hy - 1, 21, hy + 2, WHITE)
    rect(d, 11, hy - 2, 20, hy, CREAM)
    rect(d, 9, hy + 1, 22, hy + 2, NAVY_HI)

    # Arms & Bulging Popeye Forearms + Pistols
    if pose == "shoot_left":
        # Both arms & pistols thrust up-left
        rect(d, 4 - arm_scale, 9 + bob, 10, 15 + bob, SKIN)
        rect(d, 5 - arm_scale, 10 + bob, 8, 13 + bob, SKIN_HI)
        px(d, 6, 12 + bob, NAVY)  # Anchor tattoo
        draw_flintlock(d, 6, 9 + bob, -1, -1)
        rect(d, 18, 11 + bob, 24 + arm_scale, 16 + bob, SKIN)
        draw_flintlock(d, 19, 10 + bob, -1, -1)
    elif pose == "shoot_up":
        # Both bulging forearms thrust upward firing twin pistols
        rect(d, 5 - arm_scale, 8 + bob, 10, 15 + bob, SKIN)
        px(d, 7, 11 + bob, NAVY)
        draw_flintlock(d, 7, 8 + bob, 0, -1)
        rect(d, 21, 8 + bob, 26 + arm_scale, 15 + bob, SKIN)
        px(d, 23, 11 + bob, NAVY)
        draw_flintlock(d, 23, 8 + bob, 0, -1)
    elif pose == "shoot_right":
        rect(d, 8 - arm_scale, 11 + bob, 14, 16 + bob, SKIN)
        draw_flintlock(d, 12, 10 + bob, 1, -1)
        rect(d, 21, 9 + bob, 27 + arm_scale, 15 + bob, SKIN)
        rect(d, 23, 10 + bob, 26 + arm_scale, 13 + bob, SKIN_HI)
        px(d, 24, 12 + bob, NAVY)
        draw_flintlock(d, 25, 9 + bob, 1, -1)
    elif pose in ("dash_0", "dash_1"):
        # Tuck & roll / anchor dash
        ell(d, 6, 8, 25, 25, jersey_hi)
        ell(d, 9, 10, 22, 22, WHITE)
        line(d, 5, 16, 26, 16, GOLD, width=2)
        px(d, 4, 12, TEAL_HI)
        px(d, 27, 20, TEAL_HI)
    elif pose == "hurt":
        rect(d, 6, 12, 10, 18, SKIN_SH)
        rect(d, 21, 12, 25, 18, SKIN_SH)
        rect(d, 10, hy + 2, 21, hy + 8, RED_HI)
        px(d, 13, hy + 4, WHITE)
        px(d, 18, hy + 4, WHITE)
    elif pose in ("victory_0", "victory_1"):
        # Bulging anchor-flexed arms up!
        rect(d, 4, 6 + bob, 9, 15 + bob, SKIN)
        rect(d, 5, 7 + bob, 8, 12 + bob, SKIN_HI)
        px(d, 6, 10 + bob, NAVY)
        rect(d, 22, 6 + bob, 27, 15 + bob, SKIN)
        rect(d, 23, 7 + bob, 26, 12 + bob, SKIN_HI)
        px(d, 24, 10 + bob, NAVY)
        if pose == "victory_1":
            px(d, 6, 4, GOLD_HI)
            px(d, 25, 4, GOLD_HI)
    elif pose == "gulp":
        # Squeezing spinach can upward into mouth
        rect(d, 5, 9, 10, 16, SKIN_HI)
        rect(d, 21, 8, 27, 16, SKIN_HI)
        rect(d, 12, 1, 19, 6, SPINACH)
        rect(d, 13, 2, 18, 4, GOLD)
        px(d, 15, 7, SPINACH_HI)
    else:
        # Walk idle arms swaying
        l_swing = stride
        r_swing = -stride
        rect(d, 4 - arm_scale, 13 + bob + l_swing, 9, 19 + bob + l_swing, SKIN)
        rect(d, 5 - arm_scale, 15 + bob + l_swing, 8, 18 + bob + l_swing, SKIN_HI)
        px(d, 6, 16 + bob + l_swing, NAVY)
        rect(d, 22, 13 + bob + r_swing, 27 + arm_scale, 19 + bob + r_swing, SKIN)
        rect(d, 23, 15 + bob + r_swing, 26 + arm_scale, 18 + bob + r_swing, SKIN_HI)
        px(d, 24, 16 + bob + r_swing, NAVY)

    return img


# ---------------------------------------------------------------------------
# ROW 2: ALLIES — OLIVE OYL, WIMPY, SWEE'PEA (32x32)
# ---------------------------------------------------------------------------
def draw_olive(trapped: bool, frame: int) -> Image.Image:
    img, d = new_cell(32, 32)
    bob = -1 if frame == 1 else 0
    # Long black skirt
    rect(d, 11, 18 + bob, 20, 27 + bob, HAIR_BLK)
    rect(d, 12, 26 + bob, 14, 28 + bob, SKIN)
    rect(d, 17, 26 + bob, 19, 28 + bob, SKIN)
    # Red blouse w/ gold trim
    rect(d, 11, 11 + bob, 20, 18 + bob, RED)
    rect(d, 13, 12 + bob, 18, 16 + bob, RED_HI)
    rect(d, 11, 17 + bob, 20, 18 + bob, GOLD)
    # Head & iconic black bun
    rect(d, 12, 5 + bob, 19, 11 + bob, SKIN)
    rect(d, 12, 3 + bob, 19, 6 + bob, HAIR_BLK)
    ell(d, 19, 4 + bob, 23, 8 + bob, HAIR_BLK)
    px(d, 14, 7 + bob, INK)
    px(d, 17, 7 + bob, INK)
    # Arms
    if trapped:
        line(d, 9, 13 + bob, 12, 15 + bob, SKIN, width=2)
        line(d, 20, 15 + bob, 23, 13 + bob, SKIN, width=2)
        # Rope bindings
        rect(d, 10, 14 + bob, 21, 16 + bob, WOOD_HI)
        if frame == 1:
            px(d, 8, 6, GOLD_HI)
            px(d, 7, 4, RED_HI)
    else:
        line(d, 8, 9 + bob, 11, 14 + bob, SKIN, width=2)
        line(d, 20, 14 + bob, 23, 9 + bob, SKIN, width=2)
        if frame == 1:
            px(d, 15, 2, RED_HI)
            px(d, 17, 2, RED_HI)
    return img


def draw_wimpy(wave: bool, frame: int) -> Image.Image:
    img, d = new_cell(32, 32)
    bob = -1 if frame == 1 else 0
    # Round belly brown coat & cream shirt
    ell(d, 7, 12 + bob, 24, 24 + bob, WOOD)
    ell(d, 11, 13 + bob, 20, 22 + bob, CREAM)
    rect(d, 14, 14 + bob, 17, 17 + bob, RED)  # bow tie
    # Short legs
    rect(d, 11, 24 + bob, 14, 28 + bob, HAIR_BLK)
    rect(d, 17, 24 + bob, 20, 28 + bob, HAIR_BLK)
    # Head + big nose + bowler hat
    rect(d, 11, 6 + bob, 20, 12 + bob, SKIN)
    px(d, 14, 8 + bob, INK)
    px(d, 17, 8 + bob, INK)
    rect(d, 14, 10 + bob, 18, 12 + bob, HAIR_BRN)  # mustache
    rect(d, 9, 5 + bob, 22, 6 + bob, HAIR_BLK)
    ell(d, 11, 2 + bob, 20, 6 + bob, HAIR_BLK)
    # Burger in left hand!
    rect(d, 5, 14 + bob, 9, 18 + bob, GOLD)
    rect(d, 5, 15 + bob, 9, 16 + bob, WOOD_DK)
    px(d, 6, 15 + bob, SPINACH)
    if wave:
        line(d, 22, 14 + bob, 26, 8 + bob, WOOD, width=2)
        px(d, 26, 7 + bob, SKIN)
    else:
        rect(d, 22, 15 + bob, 25, 20 + bob, WOOD)
    return img


def draw_sweepea(frame: int) -> Image.Image:
    img, d = new_cell(32, 32)
    bob = -1 if frame == 1 else 0
    # Tiny sailor baby
    ell(d, 10, 16 + bob, 21, 26 + bob, WHITE)
    rect(d, 12, 17 + bob, 19, 20 + bob, PANTS_BLUE)
    ell(d, 11, 9 + bob, 20, 17 + bob, SKIN_HI)
    px(d, 14, 12 + bob, INK)
    px(d, 17, 12 + bob, INK)
    px(d, 15, 14 + bob, RED_HI)
    # Cute oversized sailor cap
    rect(d, 10, 6 + bob, 21, 9 + bob, WHITE)
    rect(d, 11, 8 + bob, 20, 9 + bob, NAVY_HI)
    # Waving tiny arms
    line(d, 8, 15 + bob, 11, 18 + bob, SKIN, width=2)
    line(d, 20, 18 + bob, 23, 15 + bob if frame == 1 else 19 + bob, SKIN, width=2)
    return img


# ---------------------------------------------------------------------------
# ROW 3–5: PIRATE ENEMIES (32x32)
# ---------------------------------------------------------------------------
def draw_pirate_gunner(pose: str) -> Image.Image:
    img, d = new_cell(32, 32)
    bob = -1 if pose == "walk_1" else 0
    stride = 2 if pose == "walk_1" else (-2 if pose == "walk_2" else 0)
    # Boots & striped trousers
    rect(d, 10, 21 + bob, 14, 27 + bob + max(0, stride), CREAM)
    rect(d, 17, 21 + bob, 21, 27 + bob + max(0, -stride), CREAM)
    rect(d, 9, 26 + bob, 14, 28 + bob, HAIR_BLK)
    rect(d, 17, 26 + bob, 22, 28 + bob, HAIR_BLK)
    # Vest & striped shirt
    rect(d, 10, 13 + bob, 21, 21 + bob, WHITE)
    rect(d, 10, 15 + bob, 21, 16 + bob, CRIMSON)
    rect(d, 10, 18 + bob, 21, 19 + bob, CRIMSON)
    rect(d, 9, 20 + bob, 22, 22 + bob, GOLD_SH)
    # Head + red bandana
    rect(d, 11, 6 + bob, 20, 12 + bob, SKIN)
    rect(d, 10, 4 + bob, 21, 7 + bob, RED)
    px(d, 22, 6 + bob, RED_DK)
    px(d, 13, 9 + bob, INK)
    px(d, 18, 9 + bob, INK)
    if pose == "hurt":
        rect(d, 11, 6, 20, 12, RED_HI)
        line(d, 6, 10, 10, 15, SKIN, width=2)
        line(d, 21, 15, 25, 10, SKIN, width=2)
    elif pose == "shoot":
        rect(d, 7, 13, 11, 19, SKIN)
        rect(d, 20, 13, 24, 19, SKIN)
        line(d, 15, 16, 15, 25, STEEL_HI, width=2)
        px(d, 15, 26, FLAME_Y)
    else:
        rect(d, 7, 14 + bob, 10, 19 + bob, SKIN)
        rect(d, 21, 14 + bob, 24, 19 + bob, SKIN)
        line(d, 23, 17 + bob, 25, 22 + bob, STEEL, width=2)
    return img


def draw_pirate_cutlass(pose: str) -> Image.Image:
    img, d = new_cell(32, 32)
    bob = -1 if pose == "run_1" else 0
    stride = 2 if pose == "run_1" else (-2 if pose == "run_2" else 0)
    # Fast sleeveless purple/crimson raider
    rect(d, 10, 20 + bob, 14, 27 + bob + max(0, stride), HAIR_BLK)
    rect(d, 17, 20 + bob, 21, 27 + bob + max(0, -stride), HAIR_BLK)
    rect(d, 10, 12 + bob, 21, 20 + bob, CRIMSON)
    rect(d, 12, 13 + bob, 19, 18 + bob, SKIN_SH)  # bare chest V
    rect(d, 10, 19 + bob, 21, 21 + bob, GOLD)
    # Head + black headscarf + gold earring
    rect(d, 11, 5 + bob, 20, 12 + bob, SKIN_SH)
    rect(d, 10, 4 + bob, 21, 7 + bob, HAIR_BLK)
    px(d, 10, 9 + bob, GOLD)
    px(d, 13, 8 + bob, INK)
    px(d, 18, 8 + bob, INK)
    if pose == "hurt":
        rect(d, 11, 5, 20, 12, RED_HI)
        line(d, 6, 9, 10, 14, SKIN_SH, width=2)
        line(d, 21, 14, 25, 9, SKIN_SH, width=2)
    elif pose == "slash":
        rect(d, 6, 13, 10, 18, SKIN_SH)
        rect(d, 21, 12, 25, 17, SKIN_SH)
        # Wide cutlass arc downward
        line(d, 6, 20, 25, 24, STEEL_HI, width=2)
        line(d, 8, 22, 23, 26, WHITE, width=1)
    else:
        rect(d, 6, 12 + bob, 10, 17 + bob, SKIN_SH)
        rect(d, 21, 12 + bob, 25, 17 + bob, SKIN_SH)
        line(d, 24, 14 + bob, 27, 8 + bob, STEEL_HI, width=2)
        px(d, 25, 14 + bob, GOLD)
    return img


def draw_pirate_bomber(pose: str) -> Image.Image:
    img, d = new_cell(32, 32)
    bob = -1 if pose == "walk_1" else 0
    # Heavy build powder bomber
    rect(d, 9, 21 + bob, 14, 28 + bob, WOOD_DK)
    rect(d, 17, 21 + bob, 22, 28 + bob, WOOD_DK)
    ell(d, 8, 11 + bob, 23, 22 + bob, WOOD)
    line(d, 10, 12 + bob, 21, 20 + bob, GOLD_SH, width=2)
    # Head + beard + cap
    rect(d, 11, 5 + bob, 20, 12 + bob, SKIN)
    rect(d, 11, 9 + bob, 20, 12 + bob, HAIR_BRN)
    rect(d, 10, 3 + bob, 21, 6 + bob, TEAL_DK)
    px(d, 13, 7 + bob, INK)
    px(d, 18, 7 + bob, INK)
    if pose == "hurt":
        rect(d, 11, 5, 20, 12, RED_HI)
        line(d, 5, 10, 9, 15, SKIN, width=2)
        line(d, 22, 15, 26, 10, SKIN, width=2)
    elif pose == "throw":
        line(d, 21, 14, 26, 8, SKIN, width=2)
        ell(d, 23, 3, 28, 8, HAIR_BLK)
        px(d, 26, 2, FLAME_Y)
    else:
        # Holding bomb
        rect(d, 6, 13 + bob, 10, 18 + bob, SKIN)
        rect(d, 21, 13 + bob, 25, 18 + bob, SKIN)
        ell(d, 20, 14 + bob, 26, 20 + bob, HAIR_BLK)
        px(d, 24, 12 + bob, FLAME_O)
    return img


def draw_pirate_sniper(pose: str) -> Image.Image:
    img, d = new_cell(32, 32)
    if pose == "hide":
        # Crouching behind spyglass & cloak
        ell(d, 8, 14, 23, 27, NAVY_DK)
        rect(d, 11, 11, 20, 16, SKIN)
        rect(d, 9, 9, 22, 12, HAIR_BLK)
        px(d, 14, 13, INK)
        px(d, 18, 13, GOLD)
        return img
    # Standing/aiming sniper with long musket & tricorn
    rect(d, 11, 20, 14, 27, NAVY_DK)
    rect(d, 17, 20, 20, 27, NAVY_DK)
    rect(d, 10, 12, 21, 20, TEAL_DK)
    rect(d, 11, 6, 20, 12, SKIN)
    rect(d, 8, 4, 23, 7, HAIR_BLK)
    rect(d, 12, 2, 19, 5, HAIR_BLK)
    px(d, 14, 8, INK)
    px(d, 18, 8, GOLD)  # brass monocle
    if pose == "hurt":
        rect(d, 11, 6, 20, 12, RED_HI)
        line(d, 6, 10, 10, 15, TEAL_DK, width=2)
        line(d, 21, 15, 25, 10, TEAL_DK, width=2)
    else:
        # Long rifle pointing down
        line(d, 15, 14, 15, 28, WOOD_HI, width=2)
        line(d, 15, 22, 15, 29, STEEL_HI, width=1)
        if pose == "aim":
            px(d, 15, 29, GOLD_HI)
        elif pose == "shoot":
            px(d, 15, 29, FLAME_Y)
            px(d, 14, 30, FLAME_O)
            px(d, 16, 30, FLAME_O)
    return img


def draw_pirate_shield(pose: str) -> Image.Image:
    img, d = new_cell(32, 32)
    bob = -1 if pose == "walk_1" else 0
    # Armored pirate behind ship-wheel buckler
    rect(d, 10, 20 + bob, 14, 28 + bob, STEEL_DK)
    rect(d, 17, 20 + bob, 21, 28 + bob, STEEL_DK)
    rect(d, 9, 11 + bob, 22, 21 + bob, CRIMSON_DK)
    rect(d, 11, 5 + bob, 20, 12 + bob, SKIN)
    rect(d, 9, 3 + bob, 22, 6 + bob, STEEL)
    px(d, 13, 8 + bob, INK)
    px(d, 18, 8 + bob, INK)
    if pose == "hurt":
        rect(d, 11, 5, 20, 12, RED_HI)
        line(d, 5, 11, 9, 16, SKIN, width=2)
        line(d, 22, 16, 26, 11, SKIN, width=2)
    elif pose == "open":
        # Swings shield aside to shoot!
        ell(d, 4, 13, 13, 22, WOOD)
        ell(d, 6, 15, 11, 20, GOLD)
        line(d, 20, 15, 20, 25, STEEL_HI, width=2)
        px(d, 20, 26, FLAME_Y)
    else:
        # Giant wooden/iron buckler in front
        ell(d, 8, 12 + bob, 23, 25 + bob, WOOD)
        ell(d, 10, 14 + bob, 21, 23 + bob, WOOD_HI)
        ell(d, 13, 16 + bob, 18, 21 + bob, STEEL_HI)
        px(d, 15, 18 + bob, GOLD)
    return img


def draw_rowboat(pose: str) -> Image.Image:
    img, d = new_cell(32, 32)
    bob = -1 if pose == "row_1" else 0
    # Boat hull
    ell(d, 4, 8 + bob, 27, 25 + bob, WOOD)
    ell(d, 7, 10 + bob, 24, 23 + bob, WOOD_DK)
    rect(d, 9, 13 + bob, 22, 16 + bob, WOOD_HI)
    # Oars
    oar_shift = 3 if pose == "row_1" else 0
    line(d, 8, 16 + bob, 2, 12 + oar_shift, CREAM, width=2)
    line(d, 23, 16 + bob, 29, 12 + oar_shift, CREAM, width=2)
    # Pirate rower inside
    rect(d, 12, 11 + bob, 19, 17 + bob, CRIMSON)
    rect(d, 13, 7 + bob, 18, 12 + bob, SKIN)
    rect(d, 12, 5 + bob, 19, 8 + bob, RED)
    if pose == "fire":
        px(d, 27, 16, FLAME_Y)
        px(d, 29, 16, FLAME_O)
    elif pose == "sink":
        rect(d, 3, 21, 28, 28, TEAL_HI)
        rect(d, 6, 18, 25, 24, TEAL)
    return img


def draw_cannon(pose: str) -> Image.Image:
    img, d = new_cell(32, 32)
    # Sandbag & timber base
    ell(d, 5, 16, 26, 27, WOOD)
    ell(d, 8, 18, 23, 25, WOOD_DK)
    if pose == "broken":
        rect(d, 7, 19, 15, 24, WOOD_DK)
        rect(d, 16, 17, 24, 23, STEEL_DK)
        px(d, 12, 15, SMOKE_G)
        px(d, 18, 13, SMOKE_G)
        return img
    # Iron cannon barrel pointing downward toward beach
    rect(d, 12, 8, 19, 25, STEEL_DK)
    rect(d, 13, 9, 18, 24, STEEL)
    rect(d, 11, 23, 20, 26, GOLD_SH)
    if pose == "fire":
        ell(d, 11, 25, 20, 30, FLAME_O)
        ell(d, 13, 26, 18, 29, FLAME_Y)
    return img


def draw_crab(pose: str) -> Image.Image:
    img, d = new_cell(32, 32)
    shift = 1 if pose == "walk_1" else 0
    # Legs
    for lx in (6, 8, 10):
        line(d, lx, 16, lx - 3, 20 + shift, RED_DK, width=2)
    for rx in (25, 23, 21):
        line(d, rx, 16, rx + 3, 20 - shift, RED_DK, width=2)
    # Shell
    ell(d, 8, 11, 23, 22, RED)
    ell(d, 10, 13, 21, 19, RED_HI)
    # Stalk eyes
    px(d, 13, 9, WHITE)
    px(d, 13, 10, INK)
    px(d, 18, 9, WHITE)
    px(d, 18, 10, INK)
    # Claws
    if pose == "snap":
        ell(d, 4, 6, 10, 12, RED_HI)
        ell(d, 21, 6, 27, 12, RED_HI)
        px(d, 7, 8, GOLD_HI)
        px(d, 24, 8, GOLD_HI)
    else:
        ell(d, 5, 8 + shift, 10, 13 + shift, RED_HI)
        ell(d, 21, 8 - shift, 26, 13 - shift, RED_HI)
    return img


# ---------------------------------------------------------------------------
# ROW 6: TUG-SKIFF MOUNT "S.S. ISPANAK" (48x48)
# ---------------------------------------------------------------------------
def draw_skiff(pose: str) -> Image.Image:
    img, d = new_cell(48, 48)
    bob = -1 if pose in ("ride_1", "dmg_1") else 0
    hull_c = WOOD_HI if "dmg" not in pose else WOOD_DK
    trim_c = GOLD if "dmg" not in pose else CRIMSON
    # Wake foam at stern
    rect(d, 16, 39 + bob, 31, 43 + bob, TEAL_HI)
    rect(d, 19, 41 + bob, 28, 45 + bob, WHITE)
    # Boat hull
    d.polygon([(24, 5 + bob), (37, 18 + bob), (35, 39 + bob), (12, 39 + bob), (10, 18 + bob)], fill=hull_c)
    d.polygon([(24, 9 + bob), (33, 20 + bob), (31, 36 + bob), (16, 36 + bob), (14, 20 + bob)], fill=WOOD_DK)
    rect(d, 13, 18 + bob, 34, 21 + bob, trim_c)
    # Bow swivel harpoon cannon
    rect(d, 22, 4 + bob, 25, 13 + bob, STEEL_HI)
    if pose == "shoot":
        ell(d, 20, 1, 27, 6, FLAME_Y)
    if pose == "pickup":
        # Empty waiting skiff with glowing Spinach emblem
        ell(d, 19, 21 + bob, 28, 30 + bob, SPINACH)
        px(d, 23, 25 + bob, GOLD_HI)
        return img
    # Popeye piloting inside!
    rect(d, 19, 23 + bob, 28, 32 + bob, NAVY)
    rect(d, 20, 22 + bob, 27, 24 + bob, RED)
    rect(d, 20, 16 + bob, 27, 22 + bob, SKIN)
    rect(d, 19, 14 + bob, 28, 17 + bob, WHITE)
    px(d, 22, 19 + bob, INK)
    px(d, 25, 19 + bob, INK)
    if "dmg" in pose:
        line(d, 14, 27, 21, 34, RED_HI, width=2)
        px(d, 30, 29, SMOKE_W)
    return img


# ---------------------------------------------------------------------------
# ROW 7 & ROW 8: STAGE BOSSES 1–5 (48x48)
# ---------------------------------------------------------------------------
def draw_boss_frame(boss_id: int, pose: str) -> Image.Image:
    img, d = new_cell(48, 48)
    bob = -1 if pose == "walk_1" else 0
    atk = pose == "attack"
    hurt = pose == "hurt"

    if boss_id == 1:
        # Tek Göz Barnacle Bill — bicorne hat, eyepatch, twin flintlocks
        coat = NAVY_DK
        trim = GOLD
        hat = HAIR_BLK
        # Legs
        rect(d, 16, 32 + bob, 21, 42 + bob, CREAM_SH)
        rect(d, 26, 32 + bob, 31, 42 + bob, CREAM_SH)
        rect(d, 15, 40 + bob, 21, 44 + bob, HAIR_BLK)
        rect(d, 26, 40 + bob, 32, 44 + bob, HAIR_BLK)
        # Captain coat
        rect(d, 14, 17 + bob, 33, 33 + bob, coat)
        rect(d, 19, 18 + bob, 28, 31 + bob, CRIMSON)
        rect(d, 14, 28 + bob, 33, 30 + bob, trim)
        # Head + beard + eyepatch + bicorne hat
        rect(d, 17, 9 + bob, 30, 18 + bob, SKIN)
        rect(d, 17, 15 + bob, 30, 20 + bob, HAIR_BRN)
        line(d, 17, 11 + bob, 24, 13 + bob, INK, width=2)  # eyepatch strap
        rect(d, 19, 11 + bob, 22, 14 + bob, INK)
        px(d, 27, 12 + bob, INK)
        d.polygon([(10, 9 + bob), (24, 2 + bob), (37, 9 + bob)], fill=hat)
        rect(d, 22, 5 + bob, 25, 7 + bob, WHITE)  # skull pin
        # Arms & Twin Flintlocks
        if atk:
            rect(d, 7, 16, 14, 23, coat)
            rect(d, 33, 16, 40, 23, coat)
            line(d, 8, 22, 8, 34, STEEL_HI, width=3)
            line(d, 39, 22, 39, 34, STEEL_HI, width=3)
            px(d, 8, 35, FLAME_Y)
            px(d, 39, 35, FLAME_Y)
        else:
            rect(d, 9, 18 + bob, 14, 27 + bob, coat)
            rect(d, 33, 18 + bob, 38, 27 + bob, coat)
            line(d, 10, 26 + bob, 10, 32 + bob, STEEL, width=2)
            line(d, 37, 26 + bob, 37, 32 + bob, STEEL, width=2)

    elif boss_id == 2:
        # Barutçu Pete — bulky powder-keg vest, red beard, barrel heave
        rect(d, 15, 33 + bob, 21, 43 + bob, WOOD_DK)
        rect(d, 26, 33 + bob, 32, 43 + bob, WOOD_DK)
        ell(d, 12, 16 + bob, 35, 34 + bob, RED_DK)
        line(d, 14, 18 + bob, 33, 32 + bob, GOLD_SH, width=3)
        line(d, 33, 18 + bob, 14, 32 + bob, GOLD_SH, width=3)
        rect(d, 17, 8 + bob, 30, 17 + bob, SKIN)
        rect(d, 16, 13 + bob, 31, 19 + bob, HAIR_RED)
        rect(d, 16, 5 + bob, 31, 9 + bob, CRIMSON)
        px(d, 20, 11 + bob, INK)
        px(d, 27, 11 + bob, INK)
        if atk:
            # Holding giant explosive powder keg overhead
            rect(d, 11, 10, 16, 20, SKIN_SH)
            rect(d, 31, 10, 36, 20, SKIN_SH)
            ell(d, 16, 1, 31, 12, WOOD)
            rect(d, 17, 4, 30, 6, STEEL_HI)
            px(d, 23, 0, FLAME_Y)
        else:
            rect(d, 8, 19 + bob, 13, 27 + bob, SKIN_SH)
            rect(d, 34, 19 + bob, 39, 27 + bob, SKIN_SH)
            ell(d, 33, 23 + bob, 42, 32 + bob, WOOD)
            px(d, 38, 21 + bob, FLAME_O)

    elif boss_id == 3:
        # Zıpkıncı İkizler — agile sea-raider with twin harpoon & anchor boomerang
        rect(d, 16, 32 + bob, 21, 43 + bob, TEAL_DK)
        rect(d, 26, 32 + bob, 31, 43 + bob, TEAL_DK)
        rect(d, 15, 17 + bob, 32, 32 + bob, WHITE)
        rect(d, 15, 20 + bob, 32, 22 + bob, TEAL)
        rect(d, 15, 25 + bob, 32, 27 + bob, TEAL)
        rect(d, 17, 8 + bob, 30, 17 + bob, SKIN_SH)
        rect(d, 15, 5 + bob, 32, 9 + bob, GOLD)
        px(d, 20, 11 + bob, INK)
        px(d, 27, 11 + bob, INK)
        if atk:
            rect(d, 8, 17, 15, 23, SKIN_SH)
            rect(d, 32, 17, 39, 23, SKIN_SH)
            line(d, 7, 23, 7, 39, STEEL_HI, width=3)
            line(d, 39, 21, 43, 33, GOLD, width=3)
        else:
            rect(d, 10, 18 + bob, 15, 26 + bob, SKIN_SH)
            rect(d, 32, 18 + bob, 37, 26 + bob, SKIN_SH)
            line(d, 9, 10 + bob, 9, 34 + bob, STEEL_HI, width=2)
            px(d, 9, 9 + bob, TEAL_HI)

    elif boss_id == 4:
        # Kaptan Kara Mürekkep — tentacle tricorn & brass swivel cannon
        rect(d, 15, 33 + bob, 21, 43 + bob, HAIR_BLK)
        rect(d, 26, 33 + bob, 32, 43 + bob, HAIR_BLK)
        rect(d, 13, 17 + bob, 34, 34 + bob, PURPLE_SH)
        rect(d, 17, 19 + bob, 30, 31 + bob, NAVY_DK)
        rect(d, 17, 9 + bob, 30, 18 + bob, SKIN_SH)
        # Ink beard tentacles
        for tx in (18, 21, 24, 27, 29):
            line(d, tx, 15 + bob, tx + (-1 if tx % 2 else 1), 23 + bob, HAIR_BLK, width=2)
        d.polygon([(10, 10 + bob), (24, 2 + bob), (37, 10 + bob)], fill=NAVY_DK)
        px(d, 20, 12 + bob, GOLD_HI)
        px(d, 27, 12 + bob, GOLD_HI)
        # Heavy brass swivel gun on right shoulder/arm
        rect(d, 29, 17 + bob, 41, 25 + bob, BRASS)
        rect(d, 31, 18 + bob, 40, 22 + bob, GOLD)
        if atk:
            ell(d, 34, 24, 42, 32, FLAME_Y)

    elif boss_id == 5:
        # Çelik Kol Vance — hulking scarred first mate with giant iron gauntlet
        rect(d, 14, 33 + bob, 21, 44 + bob, HAIR_BLK)
        rect(d, 26, 33 + bob, 33, 44 + bob, HAIR_BLK)
        rect(d, 12, 16 + bob, 35, 34 + bob, CRIMSON_DK)
        rect(d, 16, 17 + bob, 31, 31 + bob, SKIN_SH)
        line(d, 18, 19 + bob, 28, 28 + bob, RED, width=2)  # chest scar
        rect(d, 17, 7 + bob, 30, 16 + bob, SKIN_SH)
        rect(d, 15, 4 + bob, 32, 8 + bob, CRIMSON)
        px(d, 20, 11 + bob, WHITE)
        px(d, 27, 11 + bob, WHITE)
        # Giant iron gauntlet arm
        if atk:
            rect(d, 32, 16, 44, 34, STEEL_DK)
            rect(d, 34, 18, 42, 31, STEEL_HI)
            rect(d, 7, 18, 13, 27, SKIN_SH)
        else:
            rect(d, 33, 18 + bob, 42, 31 + bob, STEEL)
            rect(d, 34, 20 + bob, 41, 29 + bob, STEEL_HI)
            rect(d, 7, 18 + bob, 13, 27 + bob, SKIN_SH)

    if hurt:
        rect(d, 17, 9, 30, 17, RED_HI)
        px(d, 20, 12, WHITE)
        px(d, 27, 12, WHITE)
    return img


# ---------------------------------------------------------------------------
# ROW 9: FINAL BOSS 6 — AMİRAL BRUTUS (64x64)
# ---------------------------------------------------------------------------
def draw_brutus(pose: str) -> Image.Image:
    img, d = new_cell(64, 64)
    bob = -2 if pose == "walk_1" else (2 if pose == "charge" else 0)
    if pose == "defeat":
        # Knocked flat on his back with dizzy stars!
        ell(d, 10, 26, 53, 52, CRIMSON_DK)
        ell(d, 18, 22, 44, 42, HAIR_BLK)
        rect(d, 22, 26, 40, 36, SKIN_SH)
        px(d, 26, 30, WHITE)
        px(d, 35, 30, WHITE)
        px(d, 14, 18, GOLD_HI)
        px(d, 48, 18, GOLD_HI)
        px(d, 32, 14, GOLD_HI)
        return img

    # Huge boots & trousers
    rect(d, 20, 44 + bob, 29, 57 + bob, HAIR_BLK)
    rect(d, 34, 44 + bob, 43, 57 + bob, HAIR_BLK)
    rect(d, 18, 54 + bob, 29, 59 + bob, GOLD_SH)
    rect(d, 34, 54 + bob, 45, 59 + bob, GOLD_SH)
    # Massive Admiral coat (crimson & gold epaulets)
    rect(d, 15, 22 + bob, 48, 46 + bob, CRIMSON)
    rect(d, 23, 24 + bob, 40, 44 + bob, NAVY_DK)
    rect(d, 12, 21 + bob, 21, 26 + bob, GOLD)
    rect(d, 42, 21 + bob, 51, 26 + bob, GOLD)
    rect(d, 15, 40 + bob, 48, 43 + bob, GOLD)
    # Broad grimacing face & massive black beard
    rect(d, 21, 10 + bob, 42, 23 + bob, SKIN_SH if pose != "hurt" else RED_HI)
    d.polygon([(19, 18 + bob), (44, 18 + bob), (39, 31 + bob), (24, 31 + bob)], fill=BEARD_BLK)
    rect(d, 25, 19 + bob, 38, 21 + bob, WHITE)  # toothy scowl
    px(d, 26, 15 + bob, INK)
    px(d, 37, 15 + bob, INK)
    line(d, 24, 13 + bob, 29, 15 + bob, BEARD_BLK, width=2)
    line(d, 39, 13 + bob, 34, 15 + bob, BEARD_BLK, width=2)
    # Grand Admiral Tricorn with skull & gold trim
    d.polygon([(11, 12 + bob), (32, 2 + bob), (52, 12 + bob)], fill=NAVY_DK)
    line(d, 12, 12 + bob, 51, 12 + bob, GOLD, width=2)
    rect(d, 29, 5 + bob, 34, 9 + bob, WHITE)

    # Twin hand cannons / charging fists
    if pose == "cannon":
        rect(d, 6, 25, 16, 37, CRIMSON)
        rect(d, 47, 25, 57, 37, CRIMSON)
        rect(d, 5, 33, 14, 46, STEEL_DK)
        rect(d, 49, 33, 58, 46, STEEL_DK)
        ell(d, 5, 45, 14, 52, FLAME_Y)
        ell(d, 49, 45, 58, 52, FLAME_Y)
    elif pose == "charge":
        rect(d, 6, 28, 16, 42, SKIN_SH)
        rect(d, 47, 28, 57, 42, SKIN_SH)
        line(d, 8, 22, 8, 48, GOLD_HI, width=2)
        line(d, 55, 22, 55, 48, GOLD_HI, width=2)
    else:
        rect(d, 8, 25 + bob, 15, 38 + bob, CRIMSON_DK)
        rect(d, 48, 25 + bob, 55, 38 + bob, CRIMSON_DK)
        rect(d, 7, 35 + bob, 14, 42 + bob, STEEL)
        rect(d, 49, 35 + bob, 56, 42 + bob, STEEL)
    return img


# ---------------------------------------------------------------------------
# ROW 10: PROPS & PICKUPS (32x32)
# ---------------------------------------------------------------------------
def draw_barrel(state: str) -> Image.Image:
    img, d = new_cell(32, 32)
    if state == "broken":
        rect(d, 5, 19, 15, 25, WOOD)
        rect(d, 17, 17, 26, 24, WOOD_DK)
        rect(d, 10, 23, 22, 27, WOOD_HI)
        return img
    ell(d, 6, 4, 25, 27, WOOD)
    ell(d, 8, 5, 23, 25, WOOD_HI)
    rect(d, 6, 10, 25, 12, STEEL_DK)
    rect(d, 6, 20, 25, 22, STEEL_DK)
    ell(d, 9, 5, 22, 9, WOOD_DK)
    if state == "cracked":
        line(d, 14, 7, 18, 17, INK, width=2)
        line(d, 18, 17, 13, 24, INK, width=2)
    return img


def draw_crate(opened: bool) -> Image.Image:
    img, d = new_cell(32, 32)
    rect(d, 5, 6, 26, 26, WOOD)
    rect(d, 7, 8, 24, 24, WOOD_HI)
    if opened:
        rect(d, 8, 9, 23, 18, INK_SOFT)
    else:
        line(d, 7, 8, 24, 24, WOOD_DK, width=2)
        line(d, 24, 8, 7, 24, WOOD_DK, width=2)
    return img


def draw_chest(opened: bool) -> Image.Image:
    img, d = new_cell(32, 32)
    rect(d, 4, 11, 27, 26, WOOD_DK)
    rect(d, 6, 13, 25, 24, WOOD)
    rect(d, 4, 14, 27, 16, GOLD)
    rect(d, 13, 13, 18, 18, GOLD_HI)
    if opened:
        rect(d, 6, 7, 25, 14, WOOD_HI)
        rect(d, 8, 14, 23, 18, GOLD_HI)
    return img


def draw_item(kind: str) -> Image.Image:
    img, d = new_cell(32, 32)
    if kind == "spinach":
        rect(d, 8, 6, 23, 26, STEEL_HI)
        rect(d, 8, 10, 23, 22, SPINACH)
        rect(d, 10, 12, 21, 16, GOLD)
        ell(d, 12, 16, 19, 21, SPINACH_HI)
        rect(d, 8, 5, 23, 7, STEEL)
    elif kind == "boots":
        rect(d, 8, 8, 15, 22, WOOD_HI)
        rect(d, 8, 20, 22, 25, WOOD)
        rect(d, 7, 24, 23, 26, GOLD)
        px(d, 23, 13, TEAL_HI)
        px(d, 25, 11, TEAL_HI)
    elif kind == "spyglass":
        line(d, 6, 22, 23, 9, BRASS, width=5)
        line(d, 16, 14, 24, 8, GOLD_HI, width=6)
        ell(d, 22, 6, 27, 11, TEAL_HI)
    elif kind == "gold_0":
        ell(d, 7, 7, 24, 24, GOLD)
        ell(d, 10, 10, 21, 21, GOLD_HI)
        rect(d, 14, 12, 17, 19, GOLD_SH)
    elif kind == "gold_1":
        ell(d, 11, 7, 20, 24, GOLD)
        ell(d, 13, 10, 18, 21, GOLD_HI)
    elif kind == "wanted":
        rect(d, 7, 5, 24, 26, CREAM)
        rect(d, 9, 7, 22, 9, RED)
        rect(d, 11, 11, 20, 18, WOOD_DK)
        rect(d, 10, 20, 21, 22, GOLD_SH)
    elif kind == "burger":
        ell(d, 6, 9, 25, 17, GOLD_SH)
        rect(d, 6, 15, 25, 18, SPINACH_HI)
        rect(d, 6, 18, 25, 21, WOOD_DK)
        rect(d, 6, 21, 25, 24, GOLD)
    elif kind == "skull":
        rect(d, 10, 8, 21, 25, PURPLE_SH)
        rect(d, 12, 4, 19, 8, CREAM)
        ell(d, 11, 12, 20, 20, WHITE)
        px(d, 13, 15, INK)
        px(d, 18, 15, INK)
        px(d, 15, 18, INK)
    elif kind == "1up":
        ell(d, 6, 7, 25, 24, RED)
        rect(d, 10, 11, 21, 20, SKIN)
        rect(d, 9, 8, 22, 11, WHITE)
        px(d, 14, 14, INK)
        px(d, 18, 14, INK)
    elif kind == "cage_sweepea":
        rect(d, 5, 5, 26, 27, STEEL_DK)
        rect(d, 7, 7, 24, 25, INK_SOFT)
        ell(d, 11, 13, 20, 22, SKIN_HI)
        rect(d, 11, 10, 20, 13, WHITE)
        for bx in (9, 15, 21):
            line(d, bx, 6, bx, 26, STEEL_HI, width=1)
    elif kind == "skiff_bell":
        d.polygon([(16, 6), (24, 22), (8, 22)], fill=GOLD)
        ell(d, 13, 21, 19, 25, GOLD_SH)
        px(d, 16, 4, RED)
    return img


# ---------------------------------------------------------------------------
# ROW 11: WEAPON ICONS, PROJECTILES & EXPLOSIONS (32x32)
# ---------------------------------------------------------------------------
def draw_row11_item(name: str) -> Image.Image:
    img, d = new_cell(32, 32)
    if name == "icon_pistol":
        line(d, 7, 17, 24, 13, STEEL_HI, width=4)
        line(d, 7, 17, 11, 25, WOOD, width=4)
    elif name == "icon_blunderbuss":
        line(d, 5, 18, 21, 14, WOOD, width=4)
        d.polygon([(18, 12), (27, 9), (27, 19), (18, 16)], fill=GOLD)
    elif name == "icon_gatling":
        rect(d, 6, 12, 26, 19, BRASS)
        rect(d, 14, 10, 26, 13, STEEL_HI)
        rect(d, 14, 18, 26, 21, STEEL_HI)
        rect(d, 7, 19, 12, 25, WOOD_DK)
    elif name == "icon_magnum":
        line(d, 6, 15, 26, 15, STEEL_HI, width=5)
        line(d, 6, 16, 10, 25, WOOD_HI, width=4)
        px(d, 25, 14, GOLD_HI)
    elif name == "icon_compass":
        ell(d, 6, 6, 25, 25, GOLD)
        ell(d, 9, 9, 22, 22, CREAM)
        d.polygon([(16, 8), (19, 16), (16, 23), (13, 16)], fill=RED)
        px(d, 16, 16, NAVY)
    elif name == "proj_bullet":
        ell(d, 13, 8, 18, 22, GOLD_HI)
        ell(d, 14, 10, 17, 19, WHITE)
    elif name == "proj_magnum":
        rect(d, 13, 5, 18, 25, STEEL_HI)
        rect(d, 14, 6, 17, 14, GOLD_HI)
    elif name == "proj_harpoon":
        line(d, 16, 4, 16, 27, STEEL_HI, width=2)
        d.polygon([(16, 3), (20, 10), (12, 10)], fill=TEAL_HI)
    elif name == "proj_compass":
        ell(d, 10, 10, 21, 21, GOLD_HI)
        d.polygon([(16, 5), (19, 16), (16, 26), (13, 16)], fill=TEAL_HI)
    elif name == "proj_anchor_fist":
        ell(d, 8, 8, 23, 23, SPINACH_HI)
        rect(d, 10, 10, 21, 21, SKIN_HI)
        px(d, 15, 15, NAVY)
    elif name == "proj_enemy_shot":
        ell(d, 11, 11, 20, 20, RED_HI)
        ell(d, 13, 13, 18, 18, FLAME_Y)
    elif name == "proj_cannonball":
        ell(d, 8, 8, 23, 23, HAIR_BLK)
        ell(d, 11, 10, 17, 15, STEEL)
    elif name == "proj_bomb_0":
        ell(d, 9, 10, 22, 24, HAIR_BLK)
        rect(d, 14, 7, 17, 11, BRASS)
        px(d, 16, 5, FLAME_Y)
    elif name == "proj_bomb_1":
        ell(d, 9, 10, 22, 24, RED_DK)
        rect(d, 14, 7, 17, 11, BRASS)
        ell(d, 14, 3, 18, 7, FLAME_O)
    elif name == "fx_explosion_0":
        ell(d, 10, 10, 21, 21, FLAME_Y)
        ell(d, 13, 13, 18, 18, WHITE)
    elif name == "fx_explosion_1":
        ell(d, 5, 5, 26, 26, FLAME_O)
        ell(d, 9, 9, 22, 22, FLAME_Y)
        ell(d, 13, 13, 18, 18, WHITE)
    elif name == "fx_explosion_2":
        ell(d, 3, 4, 28, 27, SMOKE_G)
        ell(d, 7, 8, 24, 23, FLAME_O)
        ell(d, 12, 12, 19, 19, FLAME_Y)
    elif name == "fx_explosion_3":
        ell(d, 5, 7, 15, 17, SMOKE_G)
        ell(d, 15, 5, 26, 16, SMOKE_W)
        ell(d, 9, 15, 21, 26, SMOKE_G)
    return img


# ---------------------------------------------------------------------------
# ROW 12: COASTAL ENVIRONMENT TILES & LANDMARKS (32x32)
# ---------------------------------------------------------------------------
def draw_row12_tile(name: str) -> tuple[Image.Image, bool]:
    """Returns (image, should_outline)."""
    img, d = new_cell(32, 32)
    if name.startswith("tile_sand"):
        rect(d, 0, 0, 31, 31, SAND)
        variant = name.split("_")[-1]
        for sx, sy in ((4, 5), (18, 11), (9, 23), (26, 20)):
            px(d, sx, sy, SAND_HI)
            px(d, sx + 2, sy + 3, SAND_SH)
        if variant == "1":
            ell(d, 12, 12, 18, 16, SAND_SH)
        elif variant == "2":
            rect(d, 6, 18, 11, 20, SAND_HI)
            rect(d, 20, 6, 25, 8, SAND_SH)
        elif variant == "shell":
            ell(d, 11, 13, 18, 19, CREAM)
            px(d, 14, 15, RED_HI)
            ell(d, 22, 22, 26, 26, SAND_HI)
        return img, False

    if name == "tile_wet_sand":
        rect(d, 0, 0, 31, 31, WET_SAND)
        for sx in (3, 11, 21, 28):
            px(d, sx, 9, SAND_SH)
            px(d, (sx + 4) % 30, 24, TEAL_DK)
        return img, False

    if name.startswith("tile_water"):
        rect(d, 0, 0, 31, 31, TEAL)
        idx = int(name.split("_")[-1])
        off = idx * 4
        for y in (6, 15, 24):
            x0 = (y + off) % 24
            line(d, x0, y, min(31, x0 + 8), y, TEAL_HI, width=2)
            line(d, (x0 + 12) % 26, y + 3, min(31, (x0 + 12) % 26 + 5), y + 3, TEAL_DK, width=1)
        return img, False

    if name.startswith("tile_foam"):
        rect(d, 0, 0, 31, 31, TEAL)
        idx = int(name.split("_")[-1])
        for y in range(0, 32, 4):
            w = 10 + ((y + idx * 5) % 9)
            rect(d, 31 - w, y, 31, y + 3, TEAL_HI)
            rect(d, 31 - max(4, w - 4), y, 31, y + 2, WHITE)
        return img, False

    if name == "tile_pier_plank":
        rect(d, 0, 0, 31, 31, WOOD)
        for y in range(0, 32, 8):
            line(d, 0, y, 31, y, WOOD_DK, width=1)
            rect(d, 2, y + 1, 29, y + 3, WOOD_HI)
            px(d, 3, y + 4, STEEL_DK)
            px(d, 28, y + 4, STEEL_DK)
        return img, False

    if name == "tile_pier_post":
        rect(d, 8, 6, 23, 27, WOOD)
        ell(d, 8, 4, 23, 11, WOOD_HI)
        rect(d, 7, 15, 24, 19, CREAM_SH)  # wrapped mooring rope
        return img, True

    if name == "prop_palm":
        # Trunk base + lush fronds
        rect(d, 13, 14, 18, 29, WOOD)
        rect(d, 14, 16, 17, 27, WOOD_HI)
        for pts in (
            [(16, 13), (4, 7), (9, 14)],
            [(16, 13), (27, 7), (22, 14)],
            [(16, 12), (6, 20), (13, 17)],
            [(16, 12), (25, 20), (19, 17)],
            [(16, 12), (16, 3), (21, 9)],
        ):
            d.polygon(pts, fill=SPINACH)
        ell(d, 12, 11, 19, 16, WOOD_DK)  # coconuts!
        return img, True

    if name == "prop_driftwood":
        d.polygon([(3, 18), (14, 12), (28, 15), (26, 22), (8, 24)], fill=CREAM_SH)
        line(d, 7, 18, 24, 17, WOOD_HI, width=2)
        return img, True

    if name == "prop_shack_roof":
        rect(d, 0, 0, 31, 31, WOOD_DK)
        for x in range(0, 32, 6):
            rect(d, x, 2, x + 4, 29, WOOD_HI if (x // 6) % 2 == 0 else GOLD_SH)
        return img, False

    if name == "prop_shack_wall":
        rect(d, 0, 0, 31, 31, WOOD)
        rect(d, 2, 2, 29, 29, WOOD_HI)
        rect(d, 10, 9, 21, 21, INK_SOFT)  # shuttered window
        line(d, 10, 15, 21, 15, WOOD_DK, width=2)
        return img, False

    if name == "prop_fort_wall":
        rect(d, 0, 0, 31, 31, CREAM_SH)
        for row in range(0, 32, 8):
            line(d, 0, row, 31, row, WOOD_DK, width=1)
            off = 8 if (row // 8) % 2 else 0
            line(d, off, row, off, row + 7, WOOD_DK, width=1)
            line(d, off + 16, row, off + 16, row + 7, WOOD_DK, width=1)
        rect(d, 0, 0, 31, 5, CREAM)
        return img, False

    if name == "prop_shipwreck_rib":
        d.polygon([(6, 27), (10, 6), (17, 4), (15, 27)], fill=WOOD_DK)
        d.polygon([(12, 27), (15, 8), (21, 6), (18, 27)], fill=WOOD)
        rect(d, 5, 19, 26, 23, WOOD_HI)
        return img, True

    if name == "prop_lighthouse_base":
        rect(d, 5, 6, 26, 29, WHITE)
        rect(d, 6, 13, 25, 20, RED)
        rect(d, 9, 22, 22, 29, WOOD_DK)
        rect(d, 4, 3, 27, 7, GOLD)
        return img, True

    return img, True


# ---------------------------------------------------------------------------
# BUILD ALL ROWS
# ---------------------------------------------------------------------------
def build() -> None:
    ASSETS_DIR.mkdir(parents=True, exist_ok=True)

    # Row 0: Popeye (12 frames, 32x32, y=0)
    row0 = [
        ("popeye_walk_0", "walk_0"),
        ("popeye_walk_1", "walk_1"),
        ("popeye_walk_2", "walk_2"),
        ("popeye_walk_3", "walk_3"),
        ("popeye_shoot_left", "shoot_left"),
        ("popeye_shoot_up", "shoot_up"),
        ("popeye_shoot_right", "shoot_right"),
        ("popeye_dash_0", "dash_0"),
        ("popeye_dash_1", "dash_1"),
        ("popeye_hurt", "hurt"),
        ("popeye_victory_0", "victory_0"),
        ("popeye_victory_1", "victory_1"),
    ]
    for i, (name, pose) in enumerate(row0):
        commit(name, draw_popeye_frame(pose, False), i * 32, 0)

    # Row 1: Super Spinach Popeye (8 frames, 32x32, y=32)
    row1 = [
        ("super_walk_0", "walk_0"),
        ("super_walk_1", "walk_1"),
        ("super_walk_2", "walk_2"),
        ("super_walk_3", "walk_3"),
        ("super_shoot_left", "shoot_left"),
        ("super_shoot_up", "shoot_up"),
        ("super_shoot_right", "shoot_right"),
        ("super_gulp", "gulp"),
    ]
    for i, (name, pose) in enumerate(row1):
        commit(name, draw_popeye_frame(pose, True), i * 32, 32)

    # Row 2: Allies (10 frames, 32x32, y=64)
    row2_imgs = [
        ("olive_trapped_0", draw_olive(True, 0)),
        ("olive_trapped_1", draw_olive(True, 1)),
        ("olive_happy_0", draw_olive(False, 0)),
        ("olive_happy_1", draw_olive(False, 1)),
        ("wimpy_idle_0", draw_wimpy(False, 0)),
        ("wimpy_idle_1", draw_wimpy(False, 1)),
        ("wimpy_wave_0", draw_wimpy(True, 0)),
        ("wimpy_wave_1", draw_wimpy(True, 1)),
        ("sweepea_0", draw_sweepea(0)),
        ("sweepea_1", draw_sweepea(1)),
    ]
    for i, (name, im) in enumerate(row2_imgs):
        commit(name, im, i * 32, 64)

    # Row 3: Pirate Gunner & Cutlass (10 frames, 32x32, y=96)
    row3_imgs = [
        ("pirate_gunner_walk_0", draw_pirate_gunner("walk_0")),
        ("pirate_gunner_walk_1", draw_pirate_gunner("walk_1")),
        ("pirate_gunner_walk_2", draw_pirate_gunner("walk_2")),
        ("pirate_gunner_shoot", draw_pirate_gunner("shoot")),
        ("pirate_gunner_hurt", draw_pirate_gunner("hurt")),
        ("pirate_cutlass_run_0", draw_pirate_cutlass("run_0")),
        ("pirate_cutlass_run_1", draw_pirate_cutlass("run_1")),
        ("pirate_cutlass_run_2", draw_pirate_cutlass("run_2")),
        ("pirate_cutlass_slash", draw_pirate_cutlass("slash")),
        ("pirate_cutlass_hurt", draw_pirate_cutlass("hurt")),
    ]
    for i, (name, im) in enumerate(row3_imgs):
        commit(name, im, i * 32, 96)

    # Row 4: Bomber, Sniper, Shield (12 frames, 32x32, y=128)
    row4_imgs = [
        ("pirate_bomber_walk_0", draw_pirate_bomber("walk_0")),
        ("pirate_bomber_walk_1", draw_pirate_bomber("walk_1")),
        ("pirate_bomber_throw", draw_pirate_bomber("throw")),
        ("pirate_bomber_hurt", draw_pirate_bomber("hurt")),
        ("pirate_sniper_hide", draw_pirate_sniper("hide")),
        ("pirate_sniper_aim", draw_pirate_sniper("aim")),
        ("pirate_sniper_shoot", draw_pirate_sniper("shoot")),
        ("pirate_sniper_hurt", draw_pirate_sniper("hurt")),
        ("pirate_shield_walk_0", draw_pirate_shield("walk_0")),
        ("pirate_shield_walk_1", draw_pirate_shield("walk_1")),
        ("pirate_shield_open", draw_pirate_shield("open")),
        ("pirate_shield_hurt", draw_pirate_shield("hurt")),
    ]
    for i, (name, im) in enumerate(row4_imgs):
        commit(name, im, i * 32, 128)

    # Row 5: Rowboat, Cannon, Crab (10 frames, 32x32, y=160)
    row5_imgs = [
        ("pirate_boat_row_0", draw_rowboat("row_0")),
        ("pirate_boat_row_1", draw_rowboat("row_1")),
        ("pirate_boat_fire", draw_rowboat("fire")),
        ("pirate_boat_sink", draw_rowboat("sink")),
        ("cannon_idle", draw_cannon("idle")),
        ("cannon_fire", draw_cannon("fire")),
        ("cannon_broken", draw_cannon("broken")),
        ("crab_walk_0", draw_crab("walk_0")),
        ("crab_walk_1", draw_crab("walk_1")),
        ("crab_snap", draw_crab("snap")),
    ]
    for i, (name, im) in enumerate(row5_imgs):
        commit(name, im, i * 32, 160)

    # Row 6: Tug-Skiff Mount (6 frames, 48x48, y=192)
    row6 = ["skiff_ride_0", "skiff_ride_1", "skiff_shoot", "skiff_dmg_0", "skiff_dmg_1", "skiff_pickup"]
    for i, name in enumerate(row6):
        pose = name.replace("skiff_", "")
        commit(name, draw_skiff(pose), i * 48, 192, anchor_y=0.8)

    # Row 7: Bosses 1-3 (12 frames, 48x48, y=240)
    b13 = [
        ("boss1_walk_0", 1, "walk_0"), ("boss1_walk_1", 1, "walk_1"), ("boss1_attack", 1, "attack"), ("boss1_hurt", 1, "hurt"),
        ("boss2_walk_0", 2, "walk_0"), ("boss2_walk_1", 2, "walk_1"), ("boss2_attack", 2, "attack"), ("boss2_hurt", 2, "hurt"),
        ("boss3_walk_0", 3, "walk_0"), ("boss3_walk_1", 3, "walk_1"), ("boss3_attack", 3, "attack"), ("boss3_hurt", 3, "hurt"),
    ]
    for i, (name, bid, pose) in enumerate(b13):
        commit(name, draw_boss_frame(bid, pose), i * 48, 240, anchor_y=0.88)

    # Row 8: Bosses 4-5 (8 frames, 48x48, y=288)
    b45 = [
        ("boss4_walk_0", 4, "walk_0"), ("boss4_walk_1", 4, "walk_1"), ("boss4_attack", 4, "attack"), ("boss4_hurt", 4, "hurt"),
        ("boss5_walk_0", 5, "walk_0"), ("boss5_walk_1", 5, "walk_1"), ("boss5_attack", 5, "attack"), ("boss5_hurt", 5, "hurt"),
    ]
    for i, (name, bid, pose) in enumerate(b45):
        commit(name, draw_boss_frame(bid, pose), i * 48, 288, anchor_y=0.88)

    # Row 9: Final Boss 6 Admiral Brutus (6 frames, 64x64, y=336)
    b6 = ["boss6_walk_0", "boss6_walk_1", "boss6_cannon", "boss6_charge", "boss6_hurt", "boss6_defeat"]
    for i, name in enumerate(b6):
        pose = name.replace("boss6_", "")
        commit(name, draw_brutus(pose), i * 64, 336, anchor_y=0.9)

    # Row 10: Props & Pickups (18 frames, 32x32, y=400)
    row10 = [
        ("barrel_intact", draw_barrel("intact")),
        ("barrel_cracked", draw_barrel("cracked")),
        ("barrel_broken", draw_barrel("broken")),
        ("crate_intact", draw_crate(False)),
        ("crate_open", draw_crate(True)),
        ("chest_closed", draw_chest(False)),
        ("chest_open", draw_chest(True)),
        ("item_spinach", draw_item("spinach")),
        ("item_boots", draw_item("boots")),
        ("item_spyglass", draw_item("spyglass")),
        ("item_gold_0", draw_item("gold_0")),
        ("item_gold_1", draw_item("gold_1")),
        ("item_wanted", draw_item("wanted")),
        ("item_burger", draw_item("burger")),
        ("item_skull", draw_item("skull")),
        ("item_1up", draw_item("1up")),
        ("cage_sweepea", draw_item("cage_sweepea")),
        ("item_skiff_bell", draw_item("skiff_bell")),
    ]
    for i, (name, im) in enumerate(row10):
        commit(name, im, i * 32, 400, anchor_y=0.8)

    # Row 11: Weapon Icons, Projectiles & VFX (18 frames, 32x32, y=432)
    row11_names = [
        "icon_pistol", "icon_blunderbuss", "icon_gatling", "icon_magnum", "icon_compass",
        "proj_bullet", "proj_magnum", "proj_harpoon", "proj_compass", "proj_anchor_fist",
        "proj_enemy_shot", "proj_cannonball", "proj_bomb_0", "proj_bomb_1",
        "fx_explosion_0", "fx_explosion_1", "fx_explosion_2", "fx_explosion_3",
    ]
    for i, name in enumerate(row11_names):
        commit(name, draw_row11_item(name), i * 32, 432, anchor_y=0.5)

    # Row 12: Coastal Environment Tiles & Landmarks (20 frames, 32x32, y=464)
    row12_names = [
        "tile_sand_0", "tile_sand_1", "tile_sand_2", "tile_sand_shell", "tile_wet_sand",
        "tile_water_0", "tile_water_1", "tile_water_2",
        "tile_foam_0", "tile_foam_1", "tile_foam_2",
        "tile_pier_plank", "tile_pier_post",
        "prop_palm", "prop_driftwood", "prop_shack_roof", "prop_shack_wall",
        "prop_fort_wall", "prop_shipwreck_rib", "prop_lighthouse_base",
    ]
    for i, name in enumerate(row12_names):
        im, should_outline = draw_row12_tile(name)
        commit(name, im, i * 32, 464, outline=should_outline, anchor_y=0.5)

    sheet_path = ASSETS_DIR / "spritesheet.png"
    SHEET.save(sheet_path)

    animations = {
        "popeye_walk": {"frames": ["popeye_walk_0", "popeye_walk_1", "popeye_walk_2", "popeye_walk_3"], "fps": 9},
        "popeye_dash": {"frames": ["popeye_dash_0", "popeye_dash_1"], "fps": 14},
        "popeye_victory": {"frames": ["popeye_victory_0", "popeye_victory_1"], "fps": 6},
        "super_walk": {"frames": ["super_walk_0", "super_walk_1", "super_walk_2", "super_walk_3"], "fps": 12},
        "olive_trapped": {"frames": ["olive_trapped_0", "olive_trapped_1"], "fps": 4},
        "olive_happy": {"frames": ["olive_happy_0", "olive_happy_1"], "fps": 5},
        "wimpy_idle": {"frames": ["wimpy_idle_0", "wimpy_idle_1"], "fps": 3},
        "wimpy_wave": {"frames": ["wimpy_wave_0", "wimpy_wave_1"], "fps": 5},
        "sweepea": {"frames": ["sweepea_0", "sweepea_1"], "fps": 4},
        "pirate_gunner_walk": {"frames": ["pirate_gunner_walk_0", "pirate_gunner_walk_1", "pirate_gunner_walk_2"], "fps": 8},
        "pirate_cutlass_run": {"frames": ["pirate_cutlass_run_0", "pirate_cutlass_run_1", "pirate_cutlass_run_2"], "fps": 11},
        "pirate_bomber_walk": {"frames": ["pirate_bomber_walk_0", "pirate_bomber_walk_1"], "fps": 6},
        "pirate_shield_walk": {"frames": ["pirate_shield_walk_0", "pirate_shield_walk_1"], "fps": 6},
        "pirate_boat_row": {"frames": ["pirate_boat_row_0", "pirate_boat_row_1"], "fps": 5},
        "crab_walk": {"frames": ["crab_walk_0", "crab_walk_1"], "fps": 8},
        "skiff_ride": {"frames": ["skiff_ride_0", "skiff_ride_1"], "fps": 7},
        "boss1_walk": {"frames": ["boss1_walk_0", "boss1_walk_1"], "fps": 6},
        "boss2_walk": {"frames": ["boss2_walk_0", "boss2_walk_1"], "fps": 6},
        "boss3_walk": {"frames": ["boss3_walk_0", "boss3_walk_1"], "fps": 8},
        "boss4_walk": {"frames": ["boss4_walk_0", "boss4_walk_1"], "fps": 6},
        "boss5_walk": {"frames": ["boss5_walk_0", "boss5_walk_1"], "fps": 6},
        "boss6_walk": {"frames": ["boss6_walk_0", "boss6_walk_1"], "fps": 6},
        "item_gold": {"frames": ["item_gold_0", "item_gold_1"], "fps": 6},
        "proj_bomb": {"frames": ["proj_bomb_0", "proj_bomb_1"], "fps": 8},
        "fx_explosion": {"frames": ["fx_explosion_0", "fx_explosion_1", "fx_explosion_2", "fx_explosion_3"], "fps": 12},
        "tile_water": {"frames": ["tile_water_0", "tile_water_1", "tile_water_2"], "fps": 4},
        "tile_foam": {"frames": ["tile_foam_0", "tile_foam_1", "tile_foam_2"], "fps": 5},
    }

    catalog = [
        {
            "id": "popeye",
            "group": "heroes",
            "nameTr": "Temel Reis (Popeye)",
            "nameEn": "Popeye the Sailor",
            "roleTr": "Ana Kahraman • Tatlı Liman Koruyucusu",
            "roleEn": "Hero • Defender of Sweet Haven",
            "loreTr": "Mısır koçanı piposu ve çifte denizci tabancasıyla üç yöne (sol, düz, sağ) mermi yağdırır.",
            "loreEn": "Armed with his corncob pipe and twin pistols, firing across three classic Gun.Smoke lanes.",
            "hp": "3–6 ♥",
            "previewFrames": ["popeye_walk_0", "popeye_walk_1", "popeye_shoot_left", "popeye_shoot_up", "popeye_shoot_right", "popeye_victory_0"],
            "row": 0, "col": 0,
        },
        {
            "id": "super_popeye",
            "group": "heroes",
            "nameTr": "Süper Ispanaklı Popeye",
            "nameEn": "Super Spinach Popeye",
            "roleTr": "Öfke Modu (Space)",
            "roleEn": "Spinach Overdrive (Space)",
            "loreTr": "Ispanak konservesini yutunca mermileri delen dev Çapa Yumrukları fırlatır ve yenilmez olur!",
            "loreEn": "Gulps spinach to deflect enemy fire and unleash rapid piercing Anchor-Fists across all lanes!",
            "hp": "∞ (8s)",
            "previewFrames": ["super_gulp", "super_walk_0", "super_shoot_left", "super_shoot_up", "super_shoot_right"],
            "row": 1, "col": 0,
        },
        {
            "id": "olive",
            "group": "heroes",
            "nameTr": "Safinaz (Olive Oyl)",
            "nameEn": "Olive Oyl",
            "roleTr": "Kaçırılan Kurtarılacak Kahraman",
            "roleEn": "Kidnapped Sweetheart",
            "loreTr": "Amiral Brutus tarafından Kuru Kafa Kalyonu'nda esir tutuluyor. Altıncı aşamanın sonunda kurtar!",
            "loreEn": "Held captive aboard Admiral Brutus's flagship. Rescue her at the end of Stage 6!",
            "hp": "Müttefik",
            "previewFrames": ["olive_trapped_0", "olive_trapped_1", "olive_happy_0", "olive_happy_1"],
            "row": 2, "col": 0,
        },
        {
            "id": "wimpy",
            "group": "heroes",
            "nameTr": "Kabak (Wimpy)",
            "nameEn": "J. Wellington Wimpy",
            "roleTr": "İskele Tüccarı & Malzemeci",
            "roleEn": "Dock Quartermaster & Shopkeeper",
            "loreTr": "Salı günü ödersin diye söz vermezsen de altın dublonların karşılığında silah, tekne ve yükseltme satar.",
            "loreEn": "Trades upgrades, tug-skiff rentals, weapons, and burgers for your hard-won gold doubloons.",
            "hp": "Tüccar",
            "previewFrames": ["wimpy_idle_0", "wimpy_idle_1", "wimpy_wave_0", "wimpy_wave_1"],
            "row": 2, "col": 4,
        },
        {
            "id": "sweepea",
            "group": "heroes",
            "nameTr": "Bücür (Swee'Pea)",
            "nameEn": "Swee'Pea",
            "roleTr": "Bonus Kafes Kurtarma",
            "roleEn": "Bonus Cage Rescue",
            "loreTr": "Korsan kafeslerini kırarak Bücür'ü kurtar; +1000 puan ve ekstra Ispanak enerjisi kazan!",
            "loreEn": "Smash pirate cages to rescue Swee'Pea for +1000 score and bonus Spinach gauge!",
            "hp": "+Bonus",
            "previewFrames": ["sweepea_0", "sweepea_1", "cage_sweepea"],
            "row": 2, "col": 8,
        },
        {
            "id": "skiff",
            "group": "heroes",
            "nameTr": "S.S. Ispanak Şalupası",
            "nameEn": "S.S. Spinach Tug-Skiff",
            "roleTr": "Zırhlı Deniz Bineği (3 Darbe)",
            "roleEn": "Armored Mount (3 Armor Hits)",
            "loreTr": "Gun.Smoke'taki at mekaniğinin denizci yorumu: daha yüksek hız, baş zıpkını ve 3 zırh darbesi koruması!",
            "loreEn": "Our coastal answer to Gun.Smoke's horse: faster speed, bow harpoon support, and 3 armor hits!",
            "hp": "3 Zırh",
            "previewFrames": ["skiff_ride_0", "skiff_ride_1", "skiff_shoot", "skiff_pickup"],
            "row": 6, "col": 0,
        },
        {
            "id": "gunner",
            "group": "pirates",
            "nameTr": "Korsan Nişancı",
            "nameEn": "Pirate Deckhand Gunner",
            "roleTr": "Çifte Tabancalı Tayfa",
            "roleEn": "Flintlock Raider",
            "loreTr": "Kulübelerden ve palmiyelerin arkasından fırlayıp Popeye'a nişan alarak ateş eder.",
            "loreEn": "Emerges from beach shacks and palms, pauses to aim, and fires flintlock rounds.",
            "hp": "2 HP",
            "previewFrames": ["pirate_gunner_walk_0", "pirate_gunner_walk_1", "pirate_gunner_walk_2", "pirate_gunner_shoot"],
            "row": 3, "col": 0,
        },
        {
            "id": "cutlass",
            "group": "pirates",
            "nameTr": "Pala Hücumcusu",
            "nameEn": "Cutlass Charger",
            "roleTr": "Hızlı Yakın Dövüş Korsanı",
            "roleEn": "Agile Melee Rusher",
            "loreTr": "Zikzak çizerek kumsalda koşar ve pala savurur. Hızlı yan atışlarla (J/L) durdur!",
            "loreEn": "Sprints in zigzags down the beach with a raised cutlass. Intercept with diagonal fire!",
            "hp": "2 HP",
            "previewFrames": ["pirate_cutlass_run_0", "pirate_cutlass_run_1", "pirate_cutlass_run_2", "pirate_cutlass_slash"],
            "row": 3, "col": 5,
        },
        {
            "id": "bomber",
            "group": "pirates",
            "nameTr": "Barutçu Korsan",
            "nameEn": "Powder Bomber",
            "roleTr": "Fitilli Bomba Atıcı",
            "roleEn": "Arcing Bomb Thrower",
            "loreTr": "Orta mesafede kalır ve kumsala düşen fitilli bombalar fırlatır. Gölgesinden kaç!",
            "loreEn": "Holds mid-range and lobs arcing gunpowder bombs onto the sand. Dodge the shadow ring!",
            "hp": "3 HP",
            "previewFrames": ["pirate_bomber_walk_0", "pirate_bomber_walk_1", "pirate_bomber_throw"],
            "row": 4, "col": 0,
        },
        {
            "id": "sniper",
            "group": "pirates",
            "nameTr": "Gözcü Keskin Nişancı",
            "nameEn": "Crow's-Nest Sniper",
            "roleTr": "Çatı / Kayalık Pusucusu",
            "roleEn": "Rooftop Ambusher",
            "loreTr": "Yüksek çatılardan dürbün parıltısıyla uyarı verip hızlı tüfek mermisi yollar.",
            "loreEn": "Lurks atop roofs and cliffs, flashes a golden glint telegraph, then fires fast rounds.",
            "hp": "2 HP",
            "previewFrames": ["pirate_sniper_hide", "pirate_sniper_aim", "pirate_sniper_shoot"],
            "row": 4, "col": 4,
        },
        {
            "id": "shield",
            "group": "pirates",
            "nameTr": "Dümen Kalkanlı Korsan",
            "nameEn": "Buckler Buccaneer",
            "roleTr": "Önden Kalkanlı Savunmacı",
            "roleEn": "Shielded Frontliner",
            "loreTr": "Önden gelen normal mermileri durdurur! J/L çapraz açılarla yanından vur ya da Magnum ile del.",
            "loreEn": "Blocks straight-up bullets! Flank diagonally with J/L or pierce with the Anchor Magnum.",
            "hp": "4 HP",
            "previewFrames": ["pirate_shield_walk_0", "pirate_shield_walk_1", "pirate_shield_open"],
            "row": 4, "col": 8,
        },
        {
            "id": "rowboat",
            "group": "pirates",
            "nameTr": "Filika Akıncısı",
            "nameEn": "Rowboat Raider",
            "roleTr": "Deniz Tarafı Saldırganı",
            "roleEn": "Turquoise Surf Flanker",
            "loreTr": "Sol taraftaki sığ sulardan kürek çekerek gelir ve kumsala yaylım ateşi açar.",
            "loreEn": "Rows in from the turquoise ocean flank to fire twin broadsides onto the beach.",
            "hp": "3 HP",
            "previewFrames": ["pirate_boat_row_0", "pirate_boat_row_1", "pirate_boat_fire", "pirate_boat_sink"],
            "row": 5, "col": 0,
        },
        {
            "id": "cannon",
            "group": "pirates",
            "nameTr": "Sahil Topu",
            "nameEn": "Coastal Swivel Cannon",
            "roleTr": "Sabit Ağır Batarya",
            "roleEn": "Fortified Emplacement",
            "loreTr": "İskelelerde ve kale duvarlarında yuvarlanan ağır demir gülleler ateşler.",
            "loreEn": "Stationary coastal artillery firing heavy iron cannonballs down the shore.",
            "hp": "5 HP",
            "previewFrames": ["cannon_idle", "cannon_fire", "cannon_broken"],
            "row": 5, "col": 4,
        },
        {
            "id": "crab",
            "group": "pirates",
            "nameTr": "Dev Kumsal Yengeci",
            "nameEn": "Giant Beach Crab",
            "roleTr": "Kıyı Yaratığı • Bol Altın",
            "roleEn": "Shore Critter • Gold Drop",
            "loreTr": "Kumsalda yan yan koşar; yenildiğinde ekstra altın dublon düşürür.",
            "loreEn": "Scuttles sideways across sandbars and drops extra gold doubloons when defeated.",
            "hp": "2 HP",
            "previewFrames": ["crab_walk_0", "crab_walk_1", "crab_snap"],
            "row": 5, "col": 7,
        },
        {
            "id": "boss1",
            "group": "bosses",
            "nameTr": "Tek Göz Barnacle Bill",
            "nameEn": "One-Eyed Barnacle Bill",
            "roleTr": "Bölüm 1 Patronu • Altın Kum Koyu",
            "roleEn": "Stage 1 Boss • Golden Sand Cove",
            "loreTr": "Altın Kum Koyu'nun yağmacı kaptanı. Çifte tabancayla 3 yönlü yelpaze ateşi açar.",
            "loreEn": "Raider of Golden Sand Cove. Fires 3-way flintlock fans while darting behind driftwood.",
            "hp": "38 HP",
            "previewFrames": ["boss1_walk_0", "boss1_walk_1", "boss1_attack", "boss1_hurt"],
            "row": 7, "col": 0,
        },
        {
            "id": "boss2",
            "group": "bosses",
            "nameTr": "Barutçu Pete",
            "nameEn": "Gunpowder Pete",
            "roleTr": "Bölüm 2 Patronu • Çürük İskele Limanı",
            "roleEn": "Stage 2 Boss • Rotten Pier Harbor",
            "loreTr": "Rıhtımı ateşe veren deli kundakçı. Dev barut fıçıları ve çapraz bomba yağmuru yollar.",
            "loreEn": "Harbor arsonist throwing explosive powder kegs and cross-pattern bomb barrages.",
            "hp": "52 HP",
            "previewFrames": ["boss2_walk_0", "boss2_walk_1", "boss2_attack", "boss2_hurt"],
            "row": 7, "col": 4,
        },
        {
            "id": "boss3",
            "group": "bosses",
            "nameTr": "Zıpkıncı İkizler (Kanca & Çene)",
            "nameEn": "Harpoon Twins (Hook & Jaw)",
            "roleTr": "Bölüm 3 Patronları • Batık Gemi Kumsalı",
            "roleEn": "Stage 3 Bosses • Shipwreck Shoals",
            "loreTr": "Aynı anda saldıran ikiz korsanlar! Geri dönen bumerang çapalar fırlatırlar.",
            "loreEn": "Twin pirates fighting together! They throw curving boomerang anchors and cross-harpoons.",
            "hp": "34+34 HP",
            "previewFrames": ["boss3_walk_0", "boss3_walk_1", "boss3_attack", "boss3_hurt"],
            "row": 7, "col": 8,
        },
        {
            "id": "boss4",
            "group": "bosses",
            "nameTr": "Kaptan Kara Mürekkep",
            "nameEn": "Captain Inkbeard",
            "roleTr": "Bölüm 4 Patronu • Mercan Feneri",
            "roleEn": "Stage 4 Boss • Coral Lighthouse",
            "loreTr": "Pirinç döner topuyla kumsalı tarar, mürekkep mayınları bırakır ve filikalar çağırır.",
            "loreEn": "Sweeps the cliffs with a brass swivel gun, ink mines, and rowboat reinforcements.",
            "hp": "74 HP",
            "previewFrames": ["boss4_walk_0", "boss4_walk_1", "boss4_attack", "boss4_hurt"],
            "row": 8, "col": 0,
        },
        {
            "id": "boss5",
            "group": "bosses",
            "nameTr": "Çelik Kol Vance",
            "nameEn": "Iron-Arm Vance",
            "roleTr": "Bölüm 5 Patronu • Şafak Kızılı Koyu",
            "roleEn": "Stage 5 Boss • Crimson Tide Bay",
            "loreTr": "Brutus'un sağ kolu. Zırhlı eldiveniyle şok dalgaları ve zincirli gülleler savurur.",
            "loreEn": "Brutus's first mate. Unleashes armored rushes, shockwaves, and chained iron balls.",
            "hp": "92 HP",
            "previewFrames": ["boss5_walk_0", "boss5_walk_1", "boss5_attack", "boss5_hurt"],
            "row": 8, "col": 4,
        },
        {
            "id": "boss6",
            "group": "bosses",
            "nameTr": "Amiral Brutus",
            "nameEn": "Admiral Brutus",
            "roleTr": "Bölüm 6 Final Patronu • Kuru Kafa Kalyonu",
            "roleEn": "Final Boss • Skull-Sand Flagship",
            "loreTr": "2 Aşamalı destansı son savaş! Çifte el topu, güverte sarsıntısı ve hiddetli halka yaylımı.",
            "loreEn": "2-phase final duel! Twin brass hand-cannons, deck stomps, and radial cannonball rings.",
            "hp": "145 HP",
            "previewFrames": ["boss6_walk_0", "boss6_walk_1", "boss6_cannon", "boss6_charge", "boss6_defeat"],
            "row": 9, "col": 0,
        },
        {
            "id": "props_items",
            "group": "items",
            "nameTr": "Fıçılar, Silahlar & Güçlendirmeler",
            "nameEn": "Barrels, Weapons & Power-Ups",
            "roleTr": "Kıyı Ganimetleri ve Silah İkonları",
            "roleEn": "Coastal Loot & Weapon Arsenal",
            "loreTr": "Kumsal fıçılarını ve sandıkları vurarak Çizme (Hız), Dürbün (Menzil), Ispanak, Şalupa Zili ve Aranıyor Parşömeni bul!",
            "loreEn": "Shoot barrels & crates for Boots (Speed), Spyglass (Range), Spinach, Skiff Bell, and Wanted Scrolls!",
            "hp": "Eşyalar",
            "previewFrames": [
                "barrel_intact", "crate_intact", "chest_closed", "item_spinach", "item_boots",
                "item_spyglass", "item_gold_0", "item_wanted", "item_burger", "item_skiff_bell",
                "icon_pistol", "icon_blunderbuss", "icon_gatling", "icon_magnum", "icon_compass",
            ],
            "row": 10, "col": 0,
        },
        {
            "id": "coastal_tiles",
            "group": "items",
            "nameTr": "Denizli & Kumlu Sahne Karoları",
            "nameEn": "Coastal Sand & Surf Tiles",
            "roleTr": "Vahşi Batısız %100 Denizci Ortam",
            "roleEn": "100% Sunlit Maritime Tileset",
            "loreTr": "Altın kum, turkuaz dalgalar, köpüklü kıyı şeridi, ahşap iskeleler, palmiyeler ve batık gemi iskeletleri.",
            "loreEn": "Golden sand, turquoise waves, foaming surf, timber piers, palms, and shipwreck ribs.",
            "hp": "Zemin",
            "previewFrames": [
                "tile_sand_0", "tile_sand_shell", "tile_wet_sand", "tile_water_0",
                "tile_foam_0", "tile_pier_plank", "prop_palm", "prop_shipwreck_rib", "prop_lighthouse_base",
            ],
            "row": 12, "col": 0,
        },
    ]

    atlas = {
        "meta": {
            "image": "assets/spritesheet.png",
            "width": SHEET_W,
            "height": SHEET_H,
            "frameCount": len(FRAMES),
            "gridNote": "Single-page multi-sprite character sheet for Popeye.Smoke",
        },
        "frames": FRAMES,
        "animations": animations,
        "catalog": catalog,
    }
    json_path = ASSETS_DIR / "spritesheet.json"
    json_path.write_text(json.dumps(atlas, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"Built {sheet_path} ({SHEET_W}x{SHEET_H}) and {json_path} with {len(FRAMES)} frames.")


if __name__ == "__main__":
    build()
