"""Brand the Capacitor Android wrapper with Lumen's own icon and splash screens."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter

root = Path(__file__).resolve().parent.parent
res = root / 'android' / 'app' / 'src' / 'main' / 'res'
icon_src = Image.open(root / 'public' / 'icon-512.png').convert('RGBA')
font_bold_path = r'C:\Windows\Fonts\georgia.ttf'
font_small_path = r'C:\Windows\Fonts\segoeui.ttf'

def rounded_mask(size, radius):
    m = Image.new('L', (size, size), 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, size - 1, size - 1), radius=radius, fill=255)
    return m

def circle_mask(size):
    m = Image.new('L', (size, size), 0)
    ImageDraw.Draw(m).ellipse((0, 0, size - 1, size - 1), fill=255)
    return m

# Legacy launcher icons and round icons
for folder in sorted(res.glob('mipmap-*')):
    if not folder.is_dir() or folder.name == 'mipmap-anydpi-v26':
        continue
    normal = folder / 'ic_launcher.png'
    if not normal.exists():
        continue
    size = Image.open(normal).size[0]
    full = icon_src.resize((size, size), Image.LANCZOS)
    # Standard launcher icon with softly transparent corners
    full.putalpha(rounded_mask(size, int(size * 0.24)))
    full.save(normal)
    # Round launcher icon
    rounded = icon_src.resize((size, size), Image.LANCZOS)
    rounded.putalpha(circle_mask(size))
    rounded.save(folder / 'ic_launcher_round.png')
    # Adaptive foreground: artwork centered in the safe zone on a transparent 108dp canvas
    fg = folder / 'ic_launcher_foreground.png'
    dim = Image.open(fg).size[0]
    canvas = Image.new('RGBA', (dim, dim), (0, 0, 0, 0))
    art_dim = int(dim * 0.70)
    art = icon_src.resize((art_dim, art_dim), Image.LANCZOS)
    art.putalpha(rounded_mask(art_dim, int(art_dim * 0.24)))
    canvas.alpha_composite(art, ((dim - art_dim) // 2, (dim - art_dim) // 2))
    canvas.save(fg)

# Splash screens: deep forest background, Lumen mark + wordmark, matching the in-app splash
def make_splash(width, height):
    img = Image.new('RGB', (width, height), '#153b30')
    d = ImageDraw.Draw(img)
    # soft halo rings
    cx, cy = width // 2, int(height * 0.42)
    radius = int(min(width, height) * 0.39)
    for k, alpha in [(1.0, 25), (0.82, 22), (0.64, 18)]:
        r = int(radius * k)
        d.ellipse((cx - r, cy - r, cx + r, cy + r), outline=(231, 185, 108), width=max(1, min(width, height) // 420))
    glow = Image.new('RGBA', img.size, (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gr = int(min(width, height) * 0.25)
    gd.ellipse((cx - gr, cy - gr, cx + gr, cy + gr), fill=(220, 170, 91, 34))
    glow = glow.filter(ImageFilter.GaussianBlur(max(8, gr // 3)))
    img = Image.alpha_composite(img.convert('RGBA'), glow).convert('RGB')
    # icon
    icon_dim = int(min(width, height) * 0.24)
    x = cx - icon_dim // 2
    y = cy - int(icon_dim * 0.66)
    art = icon_src.resize((icon_dim, icon_dim), Image.LANCZOS)
    img.paste(art, (x, y), art)
    d = ImageDraw.Draw(img)
    # wordmark
    title_size = max(26, int(min(width, height) * 0.082))
    font_title = ImageFont.truetype(font_bold_path, title_size)
    title = 'Lumen'
    bbox = d.textbbox((0, 0), title, font=font_title)
    tw = bbox[2] - bbox[0]
    ty = cy + int(icon_dim * 0.10)
    d.text((cx - tw // 2, ty), title, font=font_title, fill=(247, 236, 214))
    # subtitle letterspaced
    sub_size = max(11, int(min(width, height) * 0.021))
    font_sub = ImageFont.truetype(font_small_path, sub_size)
    sub = 'R E A D E R'
    sb = d.textbbox((0, 0), sub, font=font_sub)
    d.text((cx - (sb[2] - sb[0]) // 2, ty + int(title_size * 1.06)), sub, font=font_sub, fill=(226, 185, 118))
    # thin line and tagline
    line_w = int(min(width, height) * 0.075)
    ly = ty + int(title_size * 1.65)
    d.line((cx - line_w // 2, ly, cx + line_w // 2, ly), fill=(213, 168, 100), width=max(1, min(width, height) // 480))
    if min(width, height) > 420:
        tag_size = max(12, int(min(width, height) * 0.025))
        font_tag = ImageFont.truetype(font_small_path, tag_size)
        tag = 'Baca pelan-pelan. Tinggalkan jejak yang berarti.'
        tb = d.textbbox((0, 0), tag, font=font_tag)
        d.text((cx - (tb[2] - tb[0]) // 2, ly + int(tag_size * 1.6)), tag, font=font_tag, fill=(222, 208, 179))
    return img

for folder in sorted(res.glob('drawable*/')):
    spl = folder / 'splash.png'
    if spl.exists():
        w, h = Image.open(spl).size
        make_splash(w, h).save(spl)

print('Android launcher icons and splash screens branded with Lumen artwork.')
