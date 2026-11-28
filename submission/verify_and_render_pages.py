import fitz
import os

pdf_path = 'submission/MediVerse_BUILD2036_Prototype_Submission.pdf'
if not os.path.exists(pdf_path):
    print("Error: PDF does not exist at", pdf_path)
    exit(1)

file_size_bytes = os.path.getsize(pdf_path)
file_size_mb = file_size_bytes / (1024 * 1024)
print(f"PDF File Size: {file_size_mb:.2f} MB ({file_size_bytes} bytes)")

doc = fitz.open(pdf_path)
page_count = len(doc)
print(f"Total Pages: {page_count}")

assert page_count == 15, f"Expected exactly 15 pages, but got {page_count}!"
assert file_size_mb < 25.0, f"Expected file size under 25 MB, but got {file_size_mb:.2f} MB!"

out_dir = 'submission/rendered_pages'
os.makedirs(out_dir, exist_ok=True)

# Render each page at 1920x1080 (zoom = 1920 / 1440 = 1.3333333333 since rect is 1440x810 pt)
zoom = 1920.0 / doc[0].rect.width
mat = fitz.Matrix(zoom, zoom)

for i, page in enumerate(doc):
    pix = page.get_pixmap(matrix=mat, alpha=False)
    out_img = os.path.join(out_dir, f"slide_{i+1:02d}.png")
    pix.save(out_img)
    text = page.get_text().strip()
    first_line = text.split('\n')[0] if text else '(No text)'
    print(f"Slide {i+1:02d}: rect={page.rect.width}x{page.rect.height} pt, rendered={pix.width}x{pix.height} px, text_chars={len(text)}, sample={repr(first_line[:50])}")

print("\nAll 15 pages successfully verified and rendered to PNG!")
