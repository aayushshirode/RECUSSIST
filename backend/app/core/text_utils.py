"""UTF-8 safe Oracle VARCHAR2 truncation and RFC 5987 Content-Disposition header helpers."""

from urllib.parse import quote


def truncate_utf8_bytes(value: str | None, max_bytes: int) -> str | None:
    """Truncate a string so its UTF-8 byte length never exceeds Oracle VARCHAR2 BYTE bounds."""
    if value is None:
        return None
    encoded = value.encode("utf-8")
    if len(encoded) <= max_bytes:
        return value
    return encoded[:max_bytes].decode("utf-8", errors="ignore")


def safe_content_disposition(disposition: str, filename: str) -> str:
    """Build HTTP Content-Disposition header safe against non-Latin-1 Unicode characters."""
    cleaned = (filename or "document.pdf").replace('"', "").replace("\r", "").replace("\n", "")
    ascii_fallback = cleaned.encode("ascii", "ignore").decode("ascii").strip() or "document.pdf"
    utf8_encoded = quote(cleaned, safe="")
    return f"{disposition}; filename=\"{ascii_fallback}\"; filename*=UTF-8''{utf8_encoded}"
