"""Server-owned text routes. This module also runs before dependencies are installed."""

import json
import os
import re
from urllib.parse import urlsplit

# Route name, base URL. The operator chooses every model.
BASES = {
    "Groq": "https://api.groq.com/openai/v1",
    "Gemini": "https://generativelanguage.googleapis.com/v1beta/openai",
    "OpenAI": "https://api.openai.com/v1",
    "Anthropic": "https://api.anthropic.com/v1",
    "OpenRouter": "https://openrouter.ai/api/v1",
    "DeepSeek": "https://api.deepseek.com",
    "Mistral": "https://api.mistral.ai/v1",
    "Cerebras": "https://api.cerebras.ai/v1",
    "Together": "https://api.together.ai/v1",
    "HuggingFace": "https://router.huggingface.co/v1",
    "Ollama": "http://127.0.0.1:11434/v1",
    "LMStudio": "http://127.0.0.1:1234/v1",
}
LOCAL = {"Ollama", "LMStudio"}
URLS = {
    name: base + ("/messages" if name == "Anthropic" else "/chat/completions")
    for name, base in BASES.items()
}
FIELDS = ("max_tokens", "max_completion_tokens")


def custom_url(base):
    # Only an operator can configure this, never an HTTP client.
    if not isinstance(base, str) or not re.fullmatch(
        r"https?://[A-Za-z0-9.\-:]+(?:/[A-Za-z0-9._~/-]*)?", base
    ):
        raise ValueError(
            "Use an HTTPS base URL or a loopback URL without credentials, query or fragment."
        )
    parts = urlsplit(base)
    host = parts.hostname
    if (
        not host
        or parts.port == 0
        or not re.fullmatch(r"[a-z0-9.-]+", host)
        or ".." in parts.path.split("/")
    ):
        raise ValueError("Invalid custom base URL.")
    if parts.scheme != "https" and host not in ("localhost", "127.0.0.1"):
        raise ValueError("HTTP requires localhost or 127.0.0.1.")
    if parts.path.rstrip("/").endswith("/chat/completions"):
        raise ValueError("Enter the base URL without /chat/completions.")
    return base.rstrip("/") + "/chat/completions"


def validate_model(model):
    if not isinstance(model, str) or not re.fullmatch(
        r"[a-zA-Z0-9_.:/@+~\-]{1,192}", model
    ):
        raise ValueError("Enter a valid text model ID.")
    return model


def routes(source=None, *, credentials=None):
    env = os.environ if source is None else source
    # Explicit lists isolate a session from unrelated keys in the environment.
    raw = env.get("QP_ROUTES")
    if raw is None:
        specs = [
            {"provider": n, "model": env[n.upper() + "_MODEL"]}
            for n in ("Groq", "Gemini")
            if env.get(n.upper() + "_MODEL")
            and (n in LOCAL or env.get(n.upper() + "_API_KEY"))
        ]
    else:
        try:
            specs = json.loads(raw)
        except ValueError:
            raise ValueError("QP_ROUTES must be a JSON array.") from None
    if not isinstance(specs, list) or not 1 <= len(specs) <= 32:
        raise ValueError("Choose between 1 and 32 approved routes.")
    seen = set()
    for spec in specs:
        if not isinstance(spec, dict) or set(spec) - {
            "provider",
            "model",
            "base_url",
            "token_field",
            "alias",
            "key_count",
        }:
            raise ValueError("Invalid route fields.")
        name = spec.get("provider")
        if not isinstance(name, str) or name not in (*BASES, "Custom"):
            raise ValueError("Unknown provider. Use Custom for a compatible service.")
        alias = spec.get("alias", name)
        if (
            not isinstance(alias, str)
            or not re.fullmatch(r"[a-zA-Z][a-zA-Z0-9_-]{0,19}", alias)
            or alias.lower()
            in seen
            | {"pilot-text", "auto", "constructor", "prototype", "tostring", "valueof"}
        ):
            raise ValueError("Choose a unique, short route alias.")
        if any(alias.lower() == n.lower() and n != name for n in BASES):
            raise ValueError("Alias conflicts with another preset.")
        seen.add(alias.lower())
        model = validate_model(spec.get("model"))
        if name == "Custom":
            url = custom_url(spec.get("base_url"))
            variable = "QP_" + alias.upper() + "_API_KEY"
            optional = urlsplit(url).hostname in ("localhost", "127.0.0.1")
        else:
            if "base_url" in spec:
                raise ValueError("Preset endpoints cannot be overridden.")
            url = URLS[name]
            variable = name.upper() + "_API_KEY"
            optional = name in LOCAL
        count = spec.get("key_count", 1)
        if type(count) is not int or not 1 <= count <= 8:
            raise ValueError("Choose 1 to 8 keys per route.")
        if credentials is None:
            keys = (env.get(variable, ""),) + tuple(
                env.get(f"{variable}_{i}", "") for i in range(2, count + 1)
            )
        else:
            keys = credentials[alias]
        if not 1 <= len(keys) <= 8 or len(set(keys)) != len(keys):
            raise ValueError("Choose 1 to 8 distinct keys per route.")
        if not (optional and keys == ("",)) and any(
            not re.fullmatch(r"[!-~]{1,8192}", key) for key in keys
        ):
            raise ValueError("Missing or invalid provider key for " + alias)
        field = spec.get("token_field", FIELDS[int(name in ("Groq", "OpenAI"))])
        if field not in FIELDS or (name == "Anthropic" and field != "max_tokens"):
            raise ValueError("Unsupported token field.")
        yield alias, model, keys, name, url, field
