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
            return {"text": "", "confidence": 0, "error": "pytesseract not installed"}
        except Exception as e:
            return {"text": "", "confidence": 0, "error": str(e)}

    @staticmethod
    def parse_line_items(text):
        line_items = []
        lines = text.strip().split("\n")

        skip_words = [
            "total", "subtotal", "tax", "tip", "cash", "card", "change", "thank",
            "balance", "payment", "visa", "mastercard", "debit", "credit", "approved",
            "receipt", "www.", "http", "tel:", "phone",
        ]

        # Captures full item name before price at end of line (with optional dot leaders)
        price_pattern = re.compile(r"^(.+?)\s*\.{0,3}\s*\$?(\d{1,4}[.,]\d{2})\s*$")

        for line in lines:
            line = line.strip()
            if not line or len(line) < 3:
                continue

            lower = line.lower()
            if any(skip in lower for skip in skip_words):
                continue

            match = price_pattern.match(line)
            if match:
                name = re.sub(r"[\.\-\s]+$", "", match.group(1)).strip()
                price_str = match.group(2).replace(",", ".")
                try:
                    price = float(price_str)
                    if 0.01 <= price <= 10000 and len(name) >= 2:
                        line_items.append({
                            "name": name[:200],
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
            if line and len(line) > 2 and not re.match(r"^\d+\s", line):
                return line[:100]
        return ""

    @staticmethod
    def extract_total(text):
        patterns = [
            r"(?:total|amount\s*due|balance\s*due|grand\s*total)[\s:]*\$?(\d+[.,]\d{2})",
        ]
        for pattern in patterns:
            match = re.search(pattern, text, re.IGNORECASE)
            if match:
                return Decimal(match.group(1).replace(",", "."))
        return None

    @staticmethod
    def extract_tax(text):
        match = re.search(r"tax[\s:]*\$?(\d+[.,]\d{2})", text, re.IGNORECASE)
        if match:
            return Decimal(match.group(1).replace(",", "."))
        return None
