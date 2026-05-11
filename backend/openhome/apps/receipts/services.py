import re
from decimal import Decimal


class OCRService:
    @staticmethod
    def extract_text_from_image(image_path):
        try:
            from PIL import Image
            import pytesseract

            image = Image.open(image_path)
            text = pytesseract.image_to_string(image)
            return {"text": text, "confidence": 85}
        except ImportError:
            return {"text": "", "confidence": 0, "error": "OCR library not installed"}
        except Exception as e:
            return {"text": "", "confidence": 0, "error": str(e)}

    @staticmethod
    def parse_line_items(text):
        line_items = []
        lines = text.strip().split("\n")
        price_pattern = r"(\S+)\s+\$?(\d+[.,]\d{2})(?:\s|$)"

        for line in lines:
            line = line.strip()
            if not line or len(line) < 2:
                continue

            if any(skip in line.lower() for skip in ["total", "subtotal", "tax", "tip", "cash", "card", "change", "thank"]):
                continue

            match = re.search(price_pattern, line)
            if match:
                name = match.group(1).strip()
                price_str = match.group(2).replace(",", ".")
                try:
                    price = float(price_str)
                    if 0 < price < 10000 and len(name) > 1:
                        line_items.append({
                            "name": name[:100],
                            "unit_price": Decimal(str(price)),
                            "quantity": Decimal("1"),
                        })
                except ValueError:
                    continue

        return line_items

    @staticmethod
    def extract_merchant(text):
        lines = text.strip().split("\n")
        for line in lines[:3]:
            line = line.strip()
            if line and len(line) > 3 and not re.match(r"^\d+\s", line):
                return line[:100]
        return ""

    @staticmethod
    def extract_total(text):
        patterns = [
            r"(?:total|amount\s*due)[\s:]*\$?(\d+[.,]\d{2})",
            r"(\d+[.,]\d{2})\s*$",
        ]
        for pattern in patterns:
            match = re.search(pattern, text, re.IGNORECASE)
            if match:
                return Decimal(match.group(1).replace(",", "."))
        return None