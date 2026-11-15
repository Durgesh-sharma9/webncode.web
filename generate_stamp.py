import math
from PIL import Image, ImageDraw, ImageFont

SIZE = 2000
CENTER = (SIZE // 2, SIZE // 2)
# Rich authoritative stamp blue
STAMP_COLOR = (11, 60, 155, 255)

im = Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0))
draw = ImageDraw.Draw(im)

font_top = ImageFont.truetype('C:/Windows/Fonts/arialbd.ttf', 106)
font_bottom = ImageFont.truetype('C:/Windows/Fonts/arialbd.ttf', 82)
font_center_small = ImageFont.truetype('C:/Windows/Fonts/arialbd.ttf', 54)
font_center_bold = ImageFont.truetype('C:/Windows/Fonts/arialbd.ttf', 64)

def draw_circle(radius, width):
    bbox = [CENTER[0] - radius, CENTER[1] - radius, CENTER[0] + radius, CENTER[1] + radius]
    draw.ellipse(bbox, outline=STAMP_COLOR, width=width)

# Concentric outer rings
draw_circle(940, width=28)
draw_circle(895, width=8)

# Decorative bead ring
for i in range(144):
    a = 2 * math.pi * i / 144
    bx = CENTER[0] + 865 * math.cos(a)
    by = CENTER[1] + 865 * math.sin(a)
    draw.ellipse([bx - 5.5, by - 5.5, bx + 5.5, by + 5.5], fill=STAMP_COLOR)

# Inner double rings
draw_circle(580, width=12)
draw_circle(550, width=6)

# Top text: WEB N CODE TECHNOLOGIES
top_text = 'WEB N CODE TECHNOLOGIES'
char_widths = [draw.textlength(ch, font=font_top) for ch in top_text]
spacing = 18
total_w = sum(char_widths) + spacing * (len(top_text) - 1)
R_top = 720
total_angle = total_w / R_top

start_angle = -math.pi/2 - total_angle / 2
curr_angle = start_angle

for ch, w in zip(top_text, char_widths):
    mid_angle = curr_angle + (w / 2) / R_top
    curr_angle += (w + spacing) / R_top
    
    char_im = Image.new('RGBA', (int(w + 60), int(font_top.size * 1.5)), (0, 0, 0, 0))
    char_draw = ImageDraw.Draw(char_im)
    char_draw.text((30, 10), ch, font=font_top, fill=STAMP_COLOR)
    
    deg = math.degrees(mid_angle) + 90
    rotated = char_im.rotate(-deg, expand=True, resample=Image.Resampling.BICUBIC)
    
    x = CENTER[0] + R_top * math.cos(mid_angle) - rotated.width / 2
    y = CENTER[1] + R_top * math.sin(mid_angle) - rotated.height / 2
    im.paste(rotated, (int(x), int(y)), rotated)

# Bottom text: ★ OFFICIAL SEAL • JAIPUR ★
bottom_text = '★ OFFICIAL SEAL • JAIPUR ★'
char_widths_b = [draw.textlength(ch, font=font_bottom) for ch in bottom_text]
spacing_b = 14
total_w_b = sum(char_widths_b) + spacing_b * (len(bottom_text) - 1)
R_bottom = 720
total_angle_b = total_w_b / R_bottom

start_angle_b = math.pi/2 + total_angle_b / 2
curr_angle_b = start_angle_b

for ch, w in zip(bottom_text, char_widths_b):
    mid_angle = curr_angle_b - (w / 2) / R_bottom
    curr_angle_b -= (w + spacing_b) / R_bottom
    
    char_im = Image.new('RGBA', (int(w + 60), int(font_bottom.size * 1.5)), (0, 0, 0, 0))
    char_draw = ImageDraw.Draw(char_im)
    char_draw.text((30, 10), ch, font=font_bottom, fill=STAMP_COLOR)
    
    deg = math.degrees(mid_angle) - 90
    rotated = char_im.rotate(-deg, expand=True, resample=Image.Resampling.BICUBIC)
    
    x = CENTER[0] + R_bottom * math.cos(mid_angle) - rotated.width / 2
    y = CENTER[1] + R_bottom * math.sin(mid_angle) - rotated.height / 2
    im.paste(rotated, (int(x), int(y)), rotated)

# Center Logo: Load and tint onlylogoo.png
logo_src = Image.open('D:/code/webncode.web/src/assets/onlylogoo.png')
bbox = logo_src.getbbox()
logo_cropped = logo_src.crop(bbox)

target_w = 460
target_h = int(logo_cropped.height * (target_w / logo_cropped.width))
logo_resized = logo_cropped.resize((target_w, target_h), Image.Resampling.LANCZOS)

# Tint using Pillow split/merge
r, g, b, a = logo_resized.split()
solid_r = Image.new('L', logo_resized.size, STAMP_COLOR[0])
solid_g = Image.new('L', logo_resized.size, STAMP_COLOR[1])
solid_b = Image.new('L', logo_resized.size, STAMP_COLOR[2])
tinted_logo = Image.merge('RGBA', (solid_r, solid_g, solid_b, a))

lx = CENTER[0] - target_w // 2
ly = CENTER[1] - target_h // 2 - 35
im.paste(tinted_logo, (lx, ly), tinted_logo)

# Center Top 3 stars
stars_text = '★ ★ ★'
sw = draw.textlength(stars_text, font=font_center_small)
draw.text((CENTER[0] - sw/2, CENTER[1] - 380), stars_text, font=font_center_small, fill=STAMP_COLOR)

# Center Bottom text: • ESTD. 2026 •
estd_text = '• ESTD. 2026 •'
ew = draw.textlength(estd_text, font=font_center_small)
draw.text((CENTER[0] - ew/2, CENTER[1] + 160), estd_text, font=font_center_small, fill=STAMP_COLOR)

# Center Bottom text: AUTHORIZED SIGNATORY
auth_text = 'AUTHORIZED SIGNATORY'
aw = draw.textlength(auth_text, font=font_center_bold)
draw.text((CENTER[0] - aw/2, CENTER[1] + 250), auth_text, font=font_center_bold, fill=STAMP_COLOR)

# Downsample to 1000x1000 for ultra crisp edges
final_im = im.resize((1000, 1000), Image.Resampling.LANCZOS)
final_im.save('D:/code/webncode.web/public/intern-assets/webncode_seal_stamp.png')
print('Generated webncode_seal_stamp.png successfully!')
