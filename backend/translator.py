from fastapi import Request
from deep_translator import GoogleTranslator
from functools import lru_cache

@lru_cache(maxsize=1024)
def _do_translate(text: str, target: str) -> str:
    """Internal cached translation function."""
    if not text or not str(text).strip():
        return text
    if target == 'en':
        return text
    try:
        translated = GoogleTranslator(source='en', target=target).translate(str(text))
        return translated if translated else text
    except Exception as e:
        print(f"Translation error for '{text}' to '{target}': {e}")
        return text

def translate_text(text: str, target_lang: str) -> str:
    """Translate text to the target language, utilizing memory cache."""
    if not text or target_lang in ('en', '', None):
        return text
    return _do_translate(str(text), target_lang)

def get_target_lang(request: Request) -> str:
    """Dependency to extract the target language from the Accept-Language header."""
    lang = request.headers.get("Accept-Language", "en")
    # Simplify language code (e.g., 'en-US' -> 'en', 'ta,en;q=0.9' -> 'ta')
    base_lang = lang.split(',')[0].split('-')[0].strip().lower()
    
    # Restrict to supported languages just to be safe
    if base_lang in ('en', 'ta', 'hi', 'te'):
        return base_lang
    return 'en'
